"""Server-side copy of the Woodcutter rules a score is checked against.

These numbers mirror frontend/src/games/woodcutter/config (balance.ts,
characters.ts, core/modifiers.ts). If those change, update this file too;
tests/test_rules.py pins the values that matter.

The client is never trusted: a score is accepted only when it could have come
from a real run of the game as it is built.
"""
from __future__ import annotations

from dataclasses import dataclass

CHARACTER_IDS = frozenset({"axel", "luna", "bron", "nyx", "r01", "vex"})
END_REASONS = frozenset({"branch", "timeout"})

# Stage thresholds (balance.ts STAGES[].fromChops) and the endless rule.
STAGE_STARTS = (0, 21, 51, 101, 201)
ENDLESS_STAGE_EVERY = 100

# Highest score one chop can give: (1 + comboBonusCap) * scoreMultiplier cap
# (modifiers.ts LIMITS, 10) * the strongest stack of timed score buffs one
# character can hold at once (Vex: active x3 and ultimate x4 = 12).
COMBO_BONUS_CAP = 5
SCORE_MULTIPLIER_CAP = 10
MAX_BUFF_PRODUCT = 12
MAX_POINTS_PER_CHOP = (1 + COMBO_BONUS_CAP) * SCORE_MULTIPLIER_CAP * MAX_BUFF_PRODUCT

# Faster than any human tapping, with headroom for fast thumbs.
MAX_CHOPS_PER_SECOND = 15
# Grace for the gap between asking for a ticket and the request landing.
CLOCK_SLACK_MS = 3_000
# A ticket is good for this long; older ones can't take a score.
RUN_TICKET_TTL_HOURS = 6
# Sanity caps on single values.
MAX_SCORE = 50_000_000
MAX_CHOPS = 100_000
MAX_DURATION_MS = RUN_TICKET_TTL_HOURS * 3600 * 1000


def stage_for_chops(chops: int) -> int:
    """1-based stage number, same as core/stages.ts stageForChops(chops).number."""
    index = 0
    for i, start in enumerate(STAGE_STARTS):
        if chops >= start:
            index = i
    last_start = STAGE_STARTS[-1]
    if index < len(STAGE_STARTS) - 1 or chops < last_start + ENDLESS_STAGE_EVERY:
        return index + 1
    return len(STAGE_STARTS) + (chops - last_start) // ENDLESS_STAGE_EVERY


@dataclass(frozen=True)
class ScoreClaim:
    score: int
    chops: int
    max_combo: int
    stage: int
    duration_ms: int
    character_id: str
    end_reason: str


def check_plausible(claim: ScoreClaim, elapsed_ms: int) -> list[str]:
    """Reasons the claim can't be real; an empty list means it is accepted.

    elapsed_ms is how long ago the server issued the run ticket.
    """
    problems: list[str] = []
    if claim.character_id not in CHARACTER_IDS:
        problems.append("unknown character")
    if claim.end_reason not in END_REASONS:
        problems.append("unknown end reason")
    if claim.max_combo > claim.chops:
        problems.append("combo is higher than the number of chops")
    if claim.stage != stage_for_chops(claim.chops):
        problems.append("stage does not match the number of chops")
    # Every chop scores at least 1, so the score can't be below the chop count.
    if claim.score < claim.chops:
        problems.append("score is lower than the number of chops")
    if claim.score > claim.chops * MAX_POINTS_PER_CHOP:
        problems.append("score is higher than the chops could give")
    if claim.chops > 0 and claim.chops * 1000 > (claim.duration_ms + 1000) * MAX_CHOPS_PER_SECOND:
        problems.append("chops are faster than humanly possible")
    if claim.duration_ms > elapsed_ms + CLOCK_SLACK_MS:
        problems.append("run lasted longer than its ticket has existed")
    return problems
