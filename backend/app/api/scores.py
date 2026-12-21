"""Run tickets, score submission and the Woodcutter leaderboard."""
from __future__ import annotations

from datetime import timedelta

from flask import g, jsonify, request
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError

from ..auth import login_required, optional_user
from ..errors import ApiError
from ..extensions import db, limiter
from ..models import Game, GameRun, GameScore, PlayerStatistics, User, iso, utcnow
from ..validation import fail, int_field, json_body, str_field
from ..woodcutter_rules import (
    CHARACTER_IDS,
    END_REASONS,
    MAX_CHOPS,
    MAX_DURATION_MS,
    MAX_SCORE,
    RUN_TICKET_TTL_HOURS,
    ScoreClaim,
    check_plausible,
)
from . import api_bp

GAME_SLUG = "woodcutter"


def woodcutter() -> Game:
    game = db.session.execute(db.select(Game).filter_by(slug=GAME_SLUG, is_active=True)).scalar_one_or_none()
    if game is None:
        raise ApiError(503, "not_ready", "The game catalogue is empty. Run `flask --app wsgi seed`.")
    return game


@api_bp.post("/games/woodcutter/runs")
@login_required
@limiter.limit("30 per minute")
def start_run():
    run = GameRun(user_id=g.user.id, game_id=woodcutter().id)
    db.session.add(run)
    db.session.commit()
    return jsonify({"runId": run.public_id, "startedAt": iso(run.started_at)}), 201


def _claim_from(body: dict) -> ScoreClaim:
    errors: dict[str, str] = {}
    claim = ScoreClaim(
        score=int_field(body, "score", 0, MAX_SCORE, errors),
        chops=int_field(body, "chops", 0, MAX_CHOPS, errors),
        max_combo=int_field(body, "maxCombo", 0, MAX_CHOPS, errors),
        stage=int_field(body, "stage", 1, 10_000, errors),
        duration_ms=int_field(body, "durationMs", 0, MAX_DURATION_MS, errors),
        character_id=str_field(body, "characterId", CHARACTER_IDS, errors),
        end_reason=str_field(body, "endReason", END_REASONS, errors),
    )
    fail(errors)
    return claim


def _same(score: GameScore, claim: ScoreClaim) -> bool:
    return (score.score, score.chops, score.max_combo, score.stage, score.duration_ms, score.character_id, score.end_reason) == (
        claim.score, claim.chops, claim.max_combo, claim.stage, claim.duration_ms, claim.character_id, claim.end_reason,
    )


def _rank(game_id: int, best: int) -> int:
    higher = db.session.execute(
        db.select(func.count()).select_from(PlayerStatistics).where(PlayerStatistics.game_id == game_id, PlayerStatistics.best_score > best)
    ).scalar_one()
    return higher + 1


def _result(score: GameScore, stats: PlayerStatistics, new_best: bool, duplicate: bool) -> dict:
    return {
        "accepted": True,
        "duplicate": duplicate,
        "score": score.score,
        "personalBest": stats.best_score,
        "newBest": new_best,
        "rank": _rank(score.game_id, stats.best_score),
    }


def _stats_for(user_id: int, game_id: int) -> PlayerStatistics:
    stats = db.session.execute(
        db.select(PlayerStatistics).filter_by(user_id=user_id, game_id=game_id).with_for_update()
    ).scalar_one_or_none()
    if stats is None:
        stats = PlayerStatistics(user_id=user_id, game_id=game_id, best_score=0, total_runs=0, total_chops=0, total_playtime_ms=0)
        db.session.add(stats)
        db.session.flush()
    return stats


@api_bp.post("/scores")
@login_required
@limiter.limit("30 per minute")
def submit_score():
    body = json_body()
    run_id = body.get("runId")
    if not isinstance(run_id, str) or len(run_id) != 36:
        raise ApiError(422, "invalid", "Some fields are not valid.", {"runId": "Missing run ticket."})
    claim = _claim_from(body)

    # Lock the ticket so two copies of the same request can't both be counted.
    run = db.session.execute(db.select(GameRun).filter_by(public_id=run_id).with_for_update()).scalar_one_or_none()
    if run is None or run.user_id != g.user.id:
        raise ApiError(404, "run_not_found", "That run ticket doesn't exist.")

    if run.submitted_at is not None:
        # A locking read sees rows committed after this transaction began (MySQL's
        # REPEATABLE READ snapshot would hide a copy that committed while we waited).
        existing = db.session.execute(db.select(GameScore).filter_by(run_id=run.id).with_for_update()).scalar_one_or_none()
        if existing is not None and _same(existing, claim):
            stats = _stats_for(g.user.id, run.game_id)
            db.session.commit()
            return jsonify(_result(existing, stats, new_best=False, duplicate=True))
        raise ApiError(409, "run_already_submitted", "This run already has a different score.")

    now = utcnow()
    if now - run.started_at > timedelta(hours=RUN_TICKET_TTL_HOURS):
        raise ApiError(410, "run_expired", "This run ticket has expired.")
    elapsed_ms = int((now - run.started_at).total_seconds() * 1000)
    problems = check_plausible(claim, elapsed_ms)
    if problems:
        run.submitted_at = now  # a rejected ticket is spent, so it can't be retried with tweaked numbers
        db.session.commit()
        raise ApiError(422, "implausible_score", "The server couldn't verify this run.", {"run": "; ".join(problems)})

    score = GameScore(
        user_id=g.user.id,
        game_id=run.game_id,
        run_id=run.id,
        score=claim.score,
        chops=claim.chops,
        max_combo=claim.max_combo,
        stage=claim.stage,
        duration_ms=claim.duration_ms,
        character_id=claim.character_id,
        end_reason=claim.end_reason,
    )
    run.submitted_at = now
    db.session.add(score)
    try:
        db.session.flush()
    except IntegrityError:
        db.session.rollback()
        raise ApiError(409, "run_already_submitted", "This run was already submitted.")

    stats = _stats_for(g.user.id, run.game_id)
    new_best = claim.score > stats.best_score
    if new_best:
        stats.best_score = claim.score
        stats.best_score_id = score.id
    stats.total_runs += 1
    stats.total_chops += claim.chops
    stats.total_playtime_ms += claim.duration_ms
    db.session.commit()
    return jsonify(_result(score, stats, new_best, duplicate=False)), 201


@api_bp.get("/leaderboards/woodcutter")
def leaderboard():
    try:
        limit = min(50, max(1, int(request.args.get("limit", "20"))))
    except ValueError:
        limit = 20
    game = woodcutter()
    rows = db.session.execute(
        db.select(PlayerStatistics, User, GameScore)
        .join(User, User.id == PlayerStatistics.user_id)
        .outerjoin(GameScore, GameScore.id == PlayerStatistics.best_score_id)
        .where(PlayerStatistics.game_id == game.id, PlayerStatistics.best_score > 0)
        .order_by(PlayerStatistics.best_score.desc(), GameScore.created_at.asc(), PlayerStatistics.user_id.asc())
        .limit(limit)
    ).all()
    entries = []
    for i, (stats, user, best) in enumerate(rows):
        entries.append({
            "rank": i + 1,
            "displayName": user.display_name,
            "username": user.username,
            "score": stats.best_score,
            "chops": best.chops if best else None,
            "stage": best.stage if best else None,
            "characterId": best.character_id if best else None,
            "achievedAt": iso(best.created_at) if best else None,
        })
    me = None
    user = optional_user()
    if user is not None:
        mine = db.session.execute(db.select(PlayerStatistics).filter_by(user_id=user.id, game_id=game.id)).scalar_one_or_none()
        if mine is not None and mine.best_score > 0:
            me = {"rank": _rank(game.id, mine.best_score), "score": mine.best_score}
    return jsonify({"game": GAME_SLUG, "entries": entries, "me": me})
