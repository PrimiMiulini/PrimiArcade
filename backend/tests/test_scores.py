from datetime import timedelta

from app.extensions import db
from app.models import GameRun, PlayerStatistics

from .conftest import auth, register


def start_run(client, token, seconds_ago=60):
    run_id = client.post("/api/v1/games/woodcutter/runs", headers=auth(token)).get_json()["runId"]
    run = db.session.execute(db.select(GameRun).filter_by(public_id=run_id)).scalar_one()
    run.started_at -= timedelta(seconds=seconds_ago)  # pretend the run was played
    db.session.commit()
    return run_id


def body(run_id, **kw):
    b = dict(runId=run_id, score=150, chops=60, maxCombo=40, stage=3, durationMs=30_000, characterId="luna", endReason="branch")
    b.update(kw)
    return b


def test_valid_score_is_saved_and_updates_statistics(client, token):
    run_id = start_run(client, token)
    res = client.post("/api/v1/scores", json=body(run_id), headers=auth(token))
    assert res.status_code == 201
    data = res.get_json()
    assert data["accepted"] and data["newBest"] and data["rank"] == 1 and data["personalBest"] == 150

    stats = client.get("/api/v1/profile/statistics", headers=auth(token)).get_json()
    assert stats["bestScore"] == 150 and stats["totalRuns"] == 1 and stats["totalChops"] == 60 and stats["rank"] == 1


def test_same_submission_twice_is_idempotent(client, token):
    run_id = start_run(client, token)
    assert client.post("/api/v1/scores", json=body(run_id), headers=auth(token)).status_code == 201
    again = client.post("/api/v1/scores", json=body(run_id), headers=auth(token))
    assert again.status_code == 200 and again.get_json()["duplicate"] is True
    changed = client.post("/api/v1/scores", json=body(run_id, score=999), headers=auth(token))
    assert changed.status_code == 409
    stats = db.session.execute(db.select(PlayerStatistics)).scalar_one()
    assert stats.total_runs == 1 and stats.best_score == 150


def test_implausible_score_is_rejected_and_spends_the_ticket(client, token):
    run_id = start_run(client, token)
    res = client.post("/api/v1/scores", json=body(run_id, score=10_000_000), headers=auth(token))
    assert res.status_code == 422 and res.get_json()["error"]["code"] == "implausible_score"
    retry = client.post("/api/v1/scores", json=body(run_id), headers=auth(token))
    assert retry.status_code == 409


def test_run_cannot_be_longer_than_its_ticket(client, token):
    run_id = start_run(client, token, seconds_ago=5)
    res = client.post("/api/v1/scores", json=body(run_id, durationMs=30_000), headers=auth(token))
    assert res.status_code == 422


def test_expired_and_foreign_tickets(client, token):
    old = start_run(client, token, seconds_ago=7 * 3600)
    assert client.post("/api/v1/scores", json=body(old), headers=auth(token)).status_code == 410
    other = register(client, "someone", "other-pass")
    theirs = start_run(client, other)
    assert client.post("/api/v1/scores", json=body(theirs), headers=auth(token)).status_code == 404
    fake = "00000000-0000-0000-0000-000000000000"
    assert client.post("/api/v1/scores", json=body(fake), headers=auth(token)).status_code == 404


def test_bad_types_are_422(client, token):
    run_id = start_run(client, token)
    res = client.post("/api/v1/scores", json=body(run_id, score="150", chops=True, characterId="ghost"), headers=auth(token))
    assert res.status_code == 422
    assert set(res.get_json()["error"]["fields"]) == {"score", "chops", "characterId"}


def test_leaderboard_keeps_each_players_best(client, token):
    for score, chops in ((150, 60), (90, 40)):
        client.post("/api/v1/scores", json=body(start_run(client, token), score=score, chops=chops, maxCombo=10), headers=auth(token))
    rival = register(client, "rival", "rival-pass", display_name="Rival")
    client.post("/api/v1/scores", json=body(start_run(client, rival), score=300, chops=110, stage=4, maxCombo=10), headers=auth(rival))

    board = client.get("/api/v1/leaderboards/woodcutter", headers=auth(token)).get_json()
    assert [(e["rank"], e["displayName"], e["score"]) for e in board["entries"]] == [(1, "Rival", 300), (2, "prama", 150)]
    assert board["entries"][0]["stage"] == 4 and board["entries"][0]["characterId"] == "luna"
    assert board["me"] == {"rank": 2, "score": 150}
    assert client.get("/api/v1/leaderboards/woodcutter").get_json()["me"] is None
