from app.woodcutter_rules import MAX_POINTS_PER_CHOP, ScoreClaim, check_plausible, stage_for_chops


def test_stage_matches_the_game():
    # Same thresholds as frontend config/balance.ts and core/stages.ts.
    assert [stage_for_chops(c) for c in (0, 20, 21, 50, 51, 100, 101, 200, 201, 300, 301, 401)] == [1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 7]


def test_points_cap():
    assert MAX_POINTS_PER_CHOP == 720


def claim(**kw):
    base = dict(score=120, chops=60, max_combo=30, stage=3, duration_ms=30_000, character_id="axel", end_reason="branch")
    base.update(kw)
    return ScoreClaim(**base)


def test_a_normal_run_passes():
    assert check_plausible(claim(), elapsed_ms=40_000) == []
    assert check_plausible(claim(score=0, chops=0, max_combo=0, stage=1, duration_ms=200), elapsed_ms=1_000) == []


def test_impossible_runs_are_caught():
    assert check_plausible(claim(score=59), 40_000)  # below 1 point per chop
    assert check_plausible(claim(score=60 * 721), 40_000)  # above the cap
    assert check_plausible(claim(stage=5), 40_000)
    assert check_plausible(claim(max_combo=61), 40_000)
    assert check_plausible(claim(duration_ms=2_000), 40_000)  # 60 chops in 2 s
    assert check_plausible(claim(duration_ms=60_000), 40_000)  # longer than the ticket
    assert check_plausible(claim(character_id="mario"), 40_000)
