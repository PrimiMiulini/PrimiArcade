from app.extensions import db
from app.models import AuthToken, User

from .conftest import auth, register


def test_register_hashes_password_and_returns_token(client, app):
    token = register(client, "Prama", "s3cret-pass", display_name="  Prama   P ")
    user = db.session.execute(db.select(User)).scalar_one()
    assert user.password_hash != "s3cret-pass" and user.password_hash.startswith(("scrypt:", "pbkdf2:"))
    assert user.display_name == "Prama P"
    stored = db.session.execute(db.select(AuthToken)).scalar_one()
    assert stored.token_hash != token and len(stored.token_hash) == 64
    me = client.get("/api/v1/auth/me", headers=auth(token)).get_json()
    assert me["user"]["username"] == "Prama"


def test_username_is_unique_ignoring_case(client):
    register(client, "prama")
    res = client.post("/api/v1/auth/register", json={"username": "PRAMA", "password": "another-pass"})
    assert res.status_code == 409
    assert res.get_json()["error"]["code"] == "username_taken"


def test_register_validates_fields(client):
    res = client.post("/api/v1/auth/register", json={"username": "a b", "password": "short"})
    assert res.status_code == 422
    fields = res.get_json()["error"]["fields"]
    assert set(fields) == {"username", "password"}
    assert client.post("/api/v1/auth/register", data="nope", content_type="text/plain").status_code == 400


def test_login_and_logout(client):
    register(client, "prama", "correct-horse")
    bad = client.post("/api/v1/auth/login", json={"username": "prama", "password": "wrong-horse"})
    missing = client.post("/api/v1/auth/login", json={"username": "nobody", "password": "wrong-horse"})
    assert bad.status_code == missing.status_code == 401
    assert bad.get_json() == missing.get_json()  # no hint which part was wrong

    token = client.post("/api/v1/auth/login", json={"username": "PRAMA", "password": "correct-horse"}).get_json()["token"]
    assert client.get("/api/v1/auth/me", headers=auth(token)).status_code == 200
    assert client.post("/api/v1/auth/logout", headers=auth(token)).status_code == 204
    assert client.get("/api/v1/auth/me", headers=auth(token)).status_code == 401


def test_protected_routes_need_a_valid_token(client):
    assert client.get("/api/v1/auth/me").status_code == 401
    assert client.get("/api/v1/auth/me", headers=auth("made-up")).status_code == 401
    assert client.post("/api/v1/games/woodcutter/runs").status_code == 401


def test_login_is_rate_limited(client):
    codes = [client.post("/api/v1/auth/login", json={"username": "x" * 3, "password": "y" * 8}).status_code for _ in range(11)]
    assert codes[:10] == [401] * 10
    assert codes[10] == 429


def test_health_and_games(client):
    assert client.get("/api/v1/health").get_json() == {"ok": True}
    assert client.get("/api/v1/games").get_json()["games"][0]["slug"] == "woodcutter"
