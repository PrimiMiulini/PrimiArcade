import pytest

from app import create_app
from app.cli import seed_games
from app.extensions import db, limiter


@pytest.fixture()
def app():
    # SQLite in memory by default; set TEST_DATABASE_URL to run against MySQL.
    app = create_app("testing")
    with app.app_context():
        db.drop_all()
        db.create_all()
        seed_games()
        limiter.reset()
        yield app
        db.session.remove()
        db.drop_all()


@pytest.fixture()
def client(app):
    return app.test_client()


def register(client, username="prama", password="correct-horse", display_name=None):
    body = {"username": username, "password": password}
    if display_name is not None:
        body["displayName"] = display_name
    res = client.post("/api/v1/auth/register", json=body)
    assert res.status_code == 201, res.get_json()
    return res.get_json()["token"]


def auth(token):
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture()
def token(client):
    return register(client)
