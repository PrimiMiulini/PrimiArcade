"""Run tickets, score submission and leaderboards for every game."""
from __future__ import annotations

from collections.abc import Callable
from datetime import timedelta

from flask import g, jsonify, request
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError

from ..auth import login_required, optional_user
from ..errors import ApiError
from ..extensions import db, limiter
from ..models import Game, GameRun, GameScore, PlayerStatistics, User, iso, utcnow
from ..validation import fail, int_field, json_body, str_field
from ..towerup_rules import MAX_FLOORS, TowerClaim, world_for_floors
from ..towerup_rules import check_plausible as check_tower
from ..woodcutter_rules import (
    CLOCK_SLACK_MS,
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

WOODCUTTER = "woodcutter"
TOWER_UP = "tower-up"


def _woodcutter_score(body: dict, errors: dict[str, str]) -> tuple[dict, Callable[[int], list[str]]]:
    claim = ScoreClaim(
        score=int_field(body, "score", 0, MAX_SCORE, errors),
        chops=int_field(body, "chops", 0, MAX_CHOPS, errors),
        max_combo=int_field(body, "maxCombo", 0, MAX_CHOPS, errors),
        stage=int_field(body, "stage", 1, 10_000, errors),
        duration_ms=int_field(body, "durationMs", 0, MAX_DURATION_MS, errors),
        character_id=str_field(body, "characterId", CHARACTER_IDS, errors),
        end_reason=str_field(body, "endReason", END_REASONS, errors),
    )
    return vars(claim), lambda elapsed_ms: check_plausible(claim, elapsed_ms)


def _tower_score(body: dict, errors: dict[str, str]) -> tuple[dict, Callable[[int], list[str]]]:
    claim = TowerClaim(
        floors=int_field(body, "floors", 1, MAX_FLOORS, errors),
        drops=int_field(body, "drops", 1, MAX_FLOORS, errors),
        max_combo=int_field(body, "maxCombo", 0, MAX_FLOORS, errors),
        duration_ms=int_field(body, "durationMs", 0, MAX_DURATION_MS, errors),
    )
    # Same table for every game: `chops` holds the player's actions, `stage` how far they got.
    row = {
        "score": claim.floors,
        "chops": claim.drops,
        "max_combo": claim.max_combo,
        "stage": world_for_floors(claim.floors),
        "duration_ms": claim.duration_ms,
        "character_id": "-",
        "end_reason": "miss",
    }
    return row, lambda elapsed_ms: check_tower(claim, elapsed_ms, CLOCK_SLACK_MS)


# How each game turns a request body into a game_scores row and a plausibility check.
SCORE_READERS = {WOODCUTTER: _woodcutter_score, TOWER_UP: _tower_score}


def active_game(slug: str) -> Game:
    if slug not in SCORE_READERS:
        raise ApiError(404, "unknown_game", "That game doesn't exist.")
    game = db.session.execute(db.select(Game).filter_by(slug=slug, is_active=True)).scalar_one_or_none()
    if game is None:
        raise ApiError(503, "not_ready", "The game catalogue is out of date. Run `flask --app wsgi seed`.")
    return game


def woodcutter() -> Game:
    return active_game(WOODCUTTER)


@api_bp.post("/games/<slug>/runs")
@login_required
@limiter.limit("30 per minute")
def start_run(slug: str):
    run = GameRun(user_id=g.user.id, game_id=active_game(slug).id)
    db.session.add(run)
    db.session.commit()
    return jsonify({"runId": run.public_id, "startedAt": iso(run.started_at)}), 201


def _same(score: GameScore, row: dict) -> bool:
    return all(getattr(score, column) == value for column, value in row.items())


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
    # The ticket says which game this is, and with that how to read the body.
    slug = db.session.execute(
        db.select(Game.slug).join(GameRun, GameRun.game_id == Game.id).where(GameRun.public_id == run_id, GameRun.user_id == g.user.id)
    ).scalar_one_or_none()
    if slug is None:
        raise ApiError(404, "run_not_found", "That run ticket doesn't exist.")
    errors: dict[str, str] = {}
    row, problems_after = SCORE_READERS[slug](body, errors)
    fail(errors)

    # Lock the ticket so two copies of the same request can't both be counted. End the
    # transaction first: MySQL would otherwise keep reading from the snapshot taken above.
    user_id = g.user.id
    db.session.commit()
    run = db.session.execute(db.select(GameRun).filter_by(public_id=run_id).with_for_update()).scalar_one_or_none()
    if run is None or run.user_id != user_id:
        raise ApiError(404, "run_not_found", "That run ticket doesn't exist.")

    if run.submitted_at is not None:
        # A locking read sees rows committed after this transaction began (MySQL's
        # REPEATABLE READ snapshot would hide a copy that committed while we waited).
        existing = db.session.execute(db.select(GameScore).filter_by(run_id=run.id).with_for_update()).scalar_one_or_none()
        if existing is not None and _same(existing, row):
            stats = _stats_for(user_id, run.game_id)
            db.session.commit()
            return jsonify(_result(existing, stats, new_best=False, duplicate=True))
        raise ApiError(409, "run_already_submitted", "This run already has a different score.")

    now = utcnow()
    if now - run.started_at > timedelta(hours=RUN_TICKET_TTL_HOURS):
        raise ApiError(410, "run_expired", "This run ticket has expired.")
    elapsed_ms = int((now - run.started_at).total_seconds() * 1000)
    problems = problems_after(elapsed_ms)
    if problems:
        run.submitted_at = now  # a rejected ticket is spent, so it can't be retried with tweaked numbers
        db.session.commit()
        raise ApiError(422, "implausible_score", "The server couldn't verify this run.", {"run": "; ".join(problems)})

    score = GameScore(user_id=user_id, game_id=run.game_id, run_id=run.id, **row)
    run.submitted_at = now
    db.session.add(score)
    try:
        db.session.flush()
    except IntegrityError:
        db.session.rollback()
        raise ApiError(409, "run_already_submitted", "This run was already submitted.")

    stats = _stats_for(user_id, run.game_id)
    new_best = score.score > stats.best_score
    if new_best:
        stats.best_score = score.score
        stats.best_score_id = score.id
    stats.total_runs += 1
    stats.total_chops += score.chops
    stats.total_playtime_ms += score.duration_ms
    db.session.commit()
    return jsonify(_result(score, stats, new_best, duplicate=False)), 201


@api_bp.get("/leaderboards/<slug>")
def leaderboard(slug: str):
    try:
        limit = min(50, max(1, int(request.args.get("limit", "20"))))
    except ValueError:
        limit = 20
    game = active_game(slug)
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
    return jsonify({"game": slug, "entries": entries, "me": me})
