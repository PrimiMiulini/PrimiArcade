"""Bearer-token logins.

A token is 32 random bytes shown to the client once; the database keeps only
its SHA-256. Logging out revokes the row, so a stolen token stops working.
"""
from __future__ import annotations

import hashlib
import secrets
from datetime import timedelta
from functools import wraps

from flask import current_app, g, request

from .errors import ApiError
from .extensions import db
from .models import AuthToken, User, utcnow


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def issue_token(user: User) -> str:
    token = secrets.token_urlsafe(32)
    ttl = timedelta(days=current_app.config["TOKEN_TTL_DAYS"])
    db.session.add(AuthToken(user_id=user.id, token_hash=hash_token(token), expires_at=utcnow() + ttl))
    return token


def _bearer() -> str | None:
    header = request.headers.get("Authorization", "")
    scheme, _, token = header.partition(" ")
    if scheme.lower() != "bearer" or not token or len(token) > 200:
        return None
    return token.strip()


def current_token() -> AuthToken | None:
    token = _bearer()
    if token is None:
        return None
    row = db.session.execute(db.select(AuthToken).filter_by(token_hash=hash_token(token))).scalar_one_or_none()
    if row is None or row.revoked_at is not None or row.expires_at <= utcnow():
        return None
    return row


def login_required(view):
    @wraps(view)
    def wrapper(*args, **kwargs):
        row = current_token()
        if row is None:
            raise ApiError(401, "unauthorized", "Sign in to do that.")
        g.user = row.user
        g.token = row
        return view(*args, **kwargs)

    return wrapper


def optional_user() -> User | None:
    row = current_token()
    return row.user if row else None
