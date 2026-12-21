"""All endpoints live under /api/v1."""
from flask import Blueprint

api_bp = Blueprint("api", __name__, url_prefix="/api/v1")

from . import auth, games, profile, scores  # noqa: E402,F401
