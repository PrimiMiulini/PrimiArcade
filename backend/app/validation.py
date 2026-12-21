"""Small, explicit request validators. Each returns clean values or raises ApiError(422)."""
from __future__ import annotations

import re
from datetime import datetime
from typing import Any

from flask import request

from .errors import ApiError

USERNAME_RE = re.compile(r"^[A-Za-z0-9_]{3,20}$")
ID_RE = re.compile(r"^[a-z0-9-]{1,32}$")
PASSWORD_MIN, PASSWORD_MAX = 8, 128
DISPLAY_NAME_MAX = 16


def json_body() -> dict:
    body = request.get_json(silent=True)
    if not isinstance(body, dict):
        raise ApiError(400, "bad_request", "Send a JSON object.")
    return body


def fail(fields: dict[str, str]) -> None:
    if fields:
        raise ApiError(422, "invalid", "Some fields are not valid.", fields)


def clean_display_name(raw: Any, fallback: str) -> str:
    if raw is None or raw == "":
        return fallback[:DISPLAY_NAME_MAX]
    if not isinstance(raw, str):
        raise ApiError(422, "invalid", "Some fields are not valid.", {"displayName": "Must be text."})
    name = " ".join(raw.split())[:DISPLAY_NAME_MAX]
    if not name or any(ord(c) < 32 for c in name):
        raise ApiError(422, "invalid", "Some fields are not valid.", {"displayName": "Must be 1-16 visible characters."})
    return name


def int_field(body: dict, key: str, low: int, high: int, errors: dict[str, str]) -> int:
    value = body.get(key)
    # bool is an int in Python; reject it explicitly.
    if isinstance(value, bool) or not isinstance(value, int):
        errors[key] = "Must be a whole number."
        return 0
    if not low <= value <= high:
        errors[key] = f"Must be between {low} and {high}."
    return value


def str_field(body: dict, key: str, allowed: frozenset[str] | None, errors: dict[str, str]) -> str:
    value = body.get(key)
    if not isinstance(value, str) or (allowed is not None and value not in allowed):
        errors[key] = "Not a valid value." if allowed else "Must be text."
        return ""
    return value


# ---- Cloud save ----------------------------------------------------------

MAX_CURRENCY = 1_000_000_000
MAX_IDS = 64
MAX_RECENT_RUNS = 20


def _ids(raw: Any) -> list[str]:
    if not isinstance(raw, list):
        return []
    out: list[str] = []
    for item in raw[:MAX_IDS]:
        if isinstance(item, str) and ID_RE.match(item) and item not in out:
            out.append(item)
    return out


def _count(raw: Any, high: int = MAX_CURRENCY) -> int:
    if isinstance(raw, bool) or not isinstance(raw, (int, float)) or raw != raw:
        return 0
    return int(min(high, max(0, raw)))


def _iso(raw: Any) -> str | None:
    if not isinstance(raw, str) or len(raw) > 40:
        return None
    try:
        datetime.fromisoformat(raw.replace("Z", "+00:00"))
    except ValueError:
        return None
    return raw


def _id_map(raw: Any, value) -> dict:
    out: dict = {}
    if isinstance(raw, dict):
        for key, item in list(raw.items())[:MAX_IDS]:
            if isinstance(key, str) and ID_RE.match(key):
                v = value(item)
                if v is not None:
                    out[key] = v
    return out


def clean_progress(raw: Any) -> dict:
    """Keeps only the known fields of a Woodcutter progress save, with bounded values.

    The game re-checks every id against its own tables when it loads the save.
    """
    if not isinstance(raw, dict):
        raise ApiError(422, "invalid", "Some fields are not valid.", {"progress": "Must be an object."})
    equipped = raw.get("equippedRelics")
    slots = [s if isinstance(s, str) and ID_RE.match(s) else None for s in (equipped if isinstance(equipped, list) else [])[:3]]
    slots += [None] * (3 - len(slots))
    selected = raw.get("selectedCharacter")
    return {
        "version": _count(raw.get("version"), 1000),
        "gold": _count(raw.get("gold")),
        "soul": _count(raw.get("soul")),
        "ownedCharacters": _ids(raw.get("ownedCharacters")),
        "selectedCharacter": selected if isinstance(selected, str) and ID_RE.match(selected) else "axel",
        "ownedRelics": _ids(raw.get("ownedRelics")),
        "equippedRelics": slots,
        "achievements": _id_map(raw.get("achievements"), _iso),
        "mastery": _id_map(raw.get("mastery"), lambda v: _count(v)),
        "discoveredBlessings": _ids(raw.get("discoveredBlessings")),
    }


def _clean_run(raw: Any) -> dict | None:
    if not isinstance(raw, dict) or raw.get("endReason") not in ("branch", "timeout"):
        return None
    played = _iso(raw.get("playedAt"))
    if played is None:
        return None
    run = {
        "score": _count(raw.get("score")),
        "chops": _count(raw.get("chops")),
        "maxCombo": _count(raw.get("maxCombo")),
        "stage": max(1, _count(raw.get("stage"))),
        "durationMs": _count(raw.get("durationMs")),
        "endReason": raw["endReason"],
        "playedAt": played,
    }
    character = raw.get("characterId")
    if isinstance(character, str) and ID_RE.match(character):
        run["characterId"] = character
    return run


def clean_records(raw: Any) -> dict:
    if not isinstance(raw, dict):
        raise ApiError(422, "invalid", "Some fields are not valid.", {"records": "Must be an object."})
    runs = raw.get("recentRuns") if isinstance(raw.get("recentRuns"), list) else []
    return {
        "personalBest": _count(raw.get("personalBest")),
        "totalRuns": _count(raw.get("totalRuns")),
        "totalChops": _count(raw.get("totalChops")),
        "totalPlaytimeMs": _count(raw.get("totalPlaytimeMs"), 2**53 - 1),
        "recentRuns": [r for r in (_clean_run(x) for x in runs[:MAX_RECENT_RUNS]) if r is not None],
    }


def clean_settings(raw: Any, current: dict) -> dict:
    """Partial update: only fields present are changed, each must be valid."""
    if not isinstance(raw, dict):
        raise ApiError(400, "bad_request", "Send a JSON object.")
    errors: dict[str, str] = {}
    out = dict(current)
    for key in ("musicVolume", "sfxVolume"):
        if key in raw:
            out[key] = int_field(raw, key, 0, 100, errors)
    for key in ("muted", "crtEffects", "reducedMotion"):
        if key in raw:
            if isinstance(raw[key], bool):
                out[key] = raw[key]
            else:
                errors[key] = "Must be true or false."
    fail(errors)
    return out
