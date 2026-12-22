from datetime import timedelta

import pytest

from app.extensions import db
from app.models import GameRun
from app.towerup_rules import TowerClaim, check_plausible, world_for_floors

from .conftest import auth, register


def start_run(client, token, slug="tower-up", seconds_ago=120):
    run_id = client.post(f"/api/v1/games/{slug}/runs", headers=auth(token)).get_json()["runId"]
    run = db.session.execute(db.select(GameRun).filter_by(public_id=run_id)).scalar_one()
    run.started_at -= timedelta(seconds=seconds_ago)
    db.session.commit()
    return run_id


def body(run_id, **kw):
    return {"runId": run_id, "floors": 42, "drops": 44, "maxCombo": 9, "durationMs": 90_000, **kw}


def test_tower_score_reaches_its_own_leaderboard(client, token):
    res = client.post("/api/v1/scores", json=body(start_run(client, token)), headers=auth(token))
    assert res.status_code == 201
    assert res.get_json()["rank"] == 1 and res.get_json()["personalBest"] == 42

    rival = register(client, "rival", "rival-pass", display_name="Rival")
    client.post("/api/v1/scores", json=body(start_run(client, rival), floors=60, drops=60), headers=auth(rival))
    board = client.get("/api/v1/leaderboards/tower-up", headers=auth(token)).get_json()
    assert [(e["displayName"], e["score"], e["stage"]) for e in board["entries"]] == [("Rival", 60, 7), ("prama", 42, 5)]
    assert board["me"] == {"rank": 2, "score": 42}
    assert client.get("/api/v1/leaderboards/woodcutter").get_json()["entries"] == []


def test_same_tower_run_counts_once(client, token):
    run_id = start_run(client, token)
    assert client.post("/api/v1/scores", json=body(run_id), headers=auth(token)).status_code == 201
    assert client.post("/api/v1/scores", json=body(run_id), headers=auth(token)).get_json()["duplicate"] is True
    assert client.post("/api/v1/scores", json=body(run_id, floors=43), headers=auth(token)).status_code == 409


def test_ticket_decides_the_game(client, token):
    """A Tower Up body can't be sent with a Woodcutter ticket."""
    run_id = start_run(client, token, slug="woodcutter")
    res = client.post("/api/v1/scores", json=body(run_id), headers=auth(token))
    assert res.status_code == 422 and "characterId" in res.get_json()["error"]["fields"]


def test_unknown_game_is_404(client, token):
    assert client.post("/api/v1/games/sky-hop/runs", headers=auth(token)).status_code == 404
    assert client.get("/api/v1/leaderboards/sky-hop").status_code == 404


def test_impossible_tower_is_rejected(client, token):
    res = client.post("/api/v1/scores", json=body(start_run(client, token), floors=5000), headers=auth(token))
    assert res.status_code == 422 and res.get_json()["error"]["code"] == "implausible_score"


@pytest.mark.parametrize(
    ("change", "ok"),
    [
        ({}, True),
        ({"floors": 1, "drops": 1, "max_combo": 0, "duration_ms": 300}, True),
        # Rush Hour: about four floors a second.
        ({"floors": 21, "drops": 20, "duration_ms": 5_000}, True),
        ({"floors": 90}, False),
        ({"max_combo": 45}, False),
        ({"duration_ms": 5_000}, False),
        ({"duration_ms": 200_000}, False),
    ],
)
def test_tower_rules(change, ok):
    claim = TowerClaim(**{"floors": 42, "drops": 44, "max_combo": 9, "duration_ms": 90_000, **change})
    assert (check_plausible(claim, elapsed_ms=120_000, slack_ms=3_000) == []) is ok


def test_world_matches_the_game():
    assert [world_for_floors(n) for n in (1, 9, 10, 119)] == [1, 1, 2, 12]
