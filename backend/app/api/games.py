from flask import jsonify

from ..extensions import db
from ..models import Game
from . import api_bp


@api_bp.get("/health")
def health():
    db.session.execute(db.text("SELECT 1"))
    return jsonify({"ok": True})


@api_bp.get("/games")
def games():
    rows = db.session.execute(db.select(Game).filter_by(is_active=True).order_by(Game.id)).scalars()
    return jsonify({"games": [g.public() for g in rows]})
