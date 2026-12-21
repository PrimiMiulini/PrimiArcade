from flask import g, jsonify
from sqlalchemy.exc import IntegrityError
from werkzeug.security import check_password_hash, generate_password_hash

from ..auth import issue_token, login_required
from ..errors import ApiError
from ..extensions import db, limiter
from ..models import User, UserSettings, utcnow
from ..validation import PASSWORD_MAX, PASSWORD_MIN, USERNAME_RE, clean_display_name, fail, json_body
from . import api_bp

# Compared against when the username doesn't exist, so a wrong username takes
# as long as a wrong password and doesn't reveal which accounts exist.
_DUMMY_HASH = generate_password_hash("not-a-real-password")


def _credentials(body: dict) -> tuple[str, str]:
    username, password = body.get("username"), body.get("password")
    errors: dict[str, str] = {}
    if not isinstance(username, str) or not USERNAME_RE.match(username):
        errors["username"] = "Use 3-20 letters, numbers or _."
    if not isinstance(password, str) or not PASSWORD_MIN <= len(password) <= PASSWORD_MAX:
        errors["password"] = f"Use {PASSWORD_MIN}-{PASSWORD_MAX} characters."
    fail(errors)
    return username, password  # type: ignore[return-value]


@api_bp.post("/auth/register")
@limiter.limit("5 per minute; 30 per day")
def register():
    body = json_body()
    username, password = _credentials(body)
    display_name = clean_display_name(body.get("displayName"), username)
    user = User(
        username=username,
        username_key=username.lower(),
        display_name=display_name,
        password_hash=generate_password_hash(password),
    )
    user.settings = UserSettings()
    db.session.add(user)
    try:
        db.session.flush()
    except IntegrityError:
        db.session.rollback()
        raise ApiError(409, "username_taken", "That username is taken.", {"username": "That username is taken."})
    token = issue_token(user)
    db.session.commit()
    return jsonify({"token": token, "user": user.public()}), 201


@api_bp.post("/auth/login")
@limiter.limit("10 per minute; 100 per hour")
def login():
    body = json_body()
    username, password = body.get("username"), body.get("password")
    if not isinstance(username, str) or not isinstance(password, str) or len(password) > PASSWORD_MAX or len(username) > 20:
        raise ApiError(401, "bad_credentials", "Wrong username or password.")
    user = db.session.execute(db.select(User).filter_by(username_key=username.lower())).scalar_one_or_none()
    if not check_password_hash(user.password_hash if user else _DUMMY_HASH, password) or user is None:
        raise ApiError(401, "bad_credentials", "Wrong username or password.")
    token = issue_token(user)
    db.session.commit()
    return jsonify({"token": token, "user": user.public()})


@api_bp.post("/auth/logout")
@login_required
def logout():
    g.token.revoked_at = utcnow()
    db.session.commit()
    return "", 204


@api_bp.get("/auth/me")
@login_required
def me():
    return jsonify({"user": g.user.public()})
