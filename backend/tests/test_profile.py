from .conftest import auth


def test_settings_partial_update_and_validation(client, token):
    s = client.get("/api/v1/profile/settings", headers=auth(token)).get_json()["settings"]
    assert s["musicVolume"] == 60 and s["muted"] is False
    res = client.put("/api/v1/profile/settings", json={"musicVolume": 20, "muted": True}, headers=auth(token))
    assert res.get_json()["settings"]["musicVolume"] == 20 and res.get_json()["settings"]["muted"] is True
    bad = client.put("/api/v1/profile/settings", json={"sfxVolume": 101, "muted": "yes"}, headers=auth(token))
    assert bad.status_code == 422 and set(bad.get_json()["error"]["fields"]) == {"sfxVolume", "muted"}


PROGRESS = {
    "version": 4,
    "gold": 120,
    "soul": 7,
    "ownedCharacters": ["axel", "luna", "<script>"],
    "selectedCharacter": "luna",
    "ownedRelics": ["oak-charm"],
    "equippedRelics": ["oak-charm", None],
    "achievements": {"first-run": "2026-12-21T10:00:00.000Z", "bad": "not a date"},
    "mastery": {"luna": 80},
    "discoveredBlessings": ["mossy-boots"],
    "extra": "dropped",
}
RECORDS = {
    "personalBest": 150,
    "totalRuns": 3,
    "totalChops": 200,
    "totalPlaytimeMs": 90_000,
    "recentRuns": [{"score": 150, "chops": 60, "maxCombo": 9, "stage": 3, "durationMs": 30_000, "endReason": "branch", "characterId": "luna", "playedAt": "2026-12-21T10:00:00.000Z"}, {"junk": 1}],
}


def test_cloud_save_round_trip_is_sanitised(client, token):
    empty = client.get("/api/v1/profile/save", headers=auth(token)).get_json()
    assert empty == {"save": None, "revision": 0, "updatedAt": None}

    res = client.put("/api/v1/profile/save", json={"baseRevision": 0, "progress": PROGRESS, "records": RECORDS}, headers=auth(token))
    assert res.status_code == 200 and res.get_json()["revision"] == 1

    saved = client.get("/api/v1/profile/save", headers=auth(token)).get_json()
    p = saved["save"]["progress"]
    assert p["ownedCharacters"] == ["axel", "luna"]
    assert p["equippedRelics"] == ["oak-charm", None, None]
    assert p["achievements"] == {"first-run": "2026-12-21T10:00:00.000Z"}
    assert "extra" not in p
    assert len(saved["save"]["records"]["recentRuns"]) == 1


def test_cloud_save_detects_conflicts(client, token):
    first = {"baseRevision": 0, "progress": PROGRESS, "records": RECORDS}
    assert client.put("/api/v1/profile/save", json=first, headers=auth(token)).status_code == 200
    stale = client.put("/api/v1/profile/save", json=first, headers=auth(token))
    assert stale.status_code == 409 and stale.get_json()["error"]["code"] == "save_conflict"
    ok = client.put("/api/v1/profile/save", json={**first, "baseRevision": 1}, headers=auth(token))
    assert ok.get_json()["revision"] == 2


def test_oversized_body_is_rejected(client, token):
    huge = {"baseRevision": 0, "progress": {"x": "a" * 70_000}, "records": {}}
    assert client.put("/api/v1/profile/save", json=huge, headers=auth(token)).status_code == 413
