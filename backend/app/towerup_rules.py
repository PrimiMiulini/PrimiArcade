"""Server-side copy of the Tower Up rules a score is checked against.

These numbers mirror frontend/src/games/towerup (config.ts, host.ts). The score
is the highest floor reached; the lobby counts as floor 1.
"""
from __future__ import annotations

from dataclasses import dataclass

FLOORS_PER_WORLD = 10
# The twin crane is the only thing that builds two floors with one drop.
MAX_FLOORS_PER_DROP = 2
# A floor falls for about a quarter of a second, and only one can fall at a time.
MAX_DROPS_PER_SECOND = 5
MAX_FLOORS = 20_000


@dataclass(frozen=True)
class TowerClaim:
    floors: int
    drops: int
    max_combo: int
    duration_ms: int


def world_for_floors(floors: int) -> int:
    """1-based count of backgrounds reached, without looping back."""
    return floors // FLOORS_PER_WORLD + 1


def check_plausible(claim: TowerClaim, elapsed_ms: int, slack_ms: int) -> list[str]:
    """Reasons the claim can't be real; an empty list means it is accepted."""
    problems: list[str] = []
    if claim.floors - 1 > claim.drops * MAX_FLOORS_PER_DROP:
        problems.append("more floors than the drops could build")
    if claim.max_combo > claim.drops:
        problems.append("combo is higher than the number of drops")
    if claim.drops * 1000 > (claim.duration_ms + 1000) * MAX_DROPS_PER_SECOND:
        problems.append("drops are faster than floors can fall")
    if claim.duration_ms > elapsed_ms + slack_ms:
        problems.append("run lasted longer than its ticket has existed")
    return problems
