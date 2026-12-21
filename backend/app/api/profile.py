"""Signed-in player's statistics, settings and cloud save."""
import json

from flask import g, jsonify

from ..auth import login_required
from ..errors import ApiError
from ..extensions import db, limiter
from ..models import CloudSave, PlayerStatistics, UserSettings, iso
from ..validation import clean_progress, clean_records, clean_settings, json_body
from . import api_bp
from .scores import _rank, woodcutter


@api_bp.get("/profile/statistics")
@login_required
def statistics():
    game = woodcutter()
    stats = db.session.execute(db.select(PlayerStatistics).filter_by(user_id=g.user.id, game_id=game.id)).scalar_one_or_none()
    body = {"game": game.slug, "bestScore": 0, "totalRuns": 0, "totalChops": 0, "totalPlaytimeMs": 0, "rank": None}
    if stats is not None:
        body.update(stats.public())
        body["rank"] = _rank(game.id, stats.best_score) if stats.best_score > 0 else None
    return jsonify(body)


def _settings_row() -> UserSettings:
    row = db.session.get(UserSettings, g.user.id)
    if row is None:
        row = UserSettings(user_id=g.user.id)
        db.session.add(row)
        db.session.flush()
    return row


@api_bp.get("/profile/settings")
@login_required
def get_settings():
    row = _settings_row()
    db.session.commit()
    return jsonify({"settings": row.public()})


@api_bp.put("/profile/settings")
@login_required
@limiter.limit("60 per minute")
def put_settings():
    row = _settings_row()
    clean = clean_settings(json_body(), row.public())
    row.music_volume, row.sfx_volume = clean["musicVolume"], clean["sfxVolume"]
    row.muted, row.crt_effects, row.reduced_motion = clean["muted"], clean["crtEffects"], clean["reducedMotion"]
    db.session.commit()
    return jsonify({"settings": row.public()})


@api_bp.get("/profile/save")
@login_required
def get_save():
    game = woodcutter()
    row = db.session.execute(db.select(CloudSave).filter_by(user_id=g.user.id, game_id=game.id)).scalar_one_or_none()
    if row is None:
        return jsonify({"save": None, "revision": 0, "updatedAt": None})
    return jsonify({"save": json.loads(row.data), "revision": row.revision, "updatedAt": iso(row.updated_at)})


@api_bp.put("/profile/save")
@login_required
@limiter.limit("20 per minute")
def put_save():
    """Body: {"baseRevision": n, "progress": {...}, "records": {...}}.

    baseRevision must equal the stored revision (0 for the first save);
    otherwise 409 tells the client another device saved in between.
    """
    body = json_body()
    base = body.get("baseRevision")
    if isinstance(base, bool) or not isinstance(base, int) or base < 0:
        raise ApiError(422, "invalid", "Some fields are not valid.", {"baseRevision": "Must be a whole number."})
    data = {"progress": clean_progress(body.get("progress")), "records": clean_records(body.get("records"))}
    game = woodcutter()
    row = db.session.execute(
        db.select(CloudSave).filter_by(user_id=g.user.id, game_id=game.id).with_for_update()
    ).scalar_one_or_none()
    current = row.revision if row else 0
    if base != current:
        raise ApiError(409, "save_conflict", "Your cloud save changed on another device.", {"revision": str(current)})
    if row is None:
        row = CloudSave(user_id=g.user.id, game_id=game.id, data="{}", revision=0)
        db.session.add(row)
    row.data = json.dumps(data, separators=(",", ":"))
    row.revision = current + 1
    db.session.commit()
    return jsonify({"revision": row.revision, "updatedAt": iso(row.updated_at)})
