import { describe, expect, it } from 'vitest'
import { BALANCE, STAGES } from '../../config/balance'
import { BranchGenerator, isFairSequence, opposite, type Branch, type Side } from '../branches'
import { seededRng } from '../rng'
import { baseStats, WoodcutterRun } from '../run'
import { stageForChops } from '../stages'
import { applyRun, emptyRecords, parseRecords, type RunSummary } from '../../records'

function newRun(seed = 1, stats = baseStats()) {
  const run = new WoodcutterRun({ rng: seededRng(seed), stats })
  run.start()
  return run
}

/** The side that survives the next chop: away from the branch at head height and the one about to drop. */
/** Picks the first Blessing card whenever an offer is open, so long runs keep going. */
function autoPick(run: WoodcutterRun) {
  if (run.phase === 'choosing') run.chooseBlessing(run.offer!.cards[0]!.id)
}

function safeSide(run: WoodcutterRun): Side {
  autoPick(run)
  const [now, next] = run.tree
  if (now) return opposite(now)
  if (next) return opposite(next)
  return run.side
}

describe('branch generation', () => {
  it('never produces an unavoidable pair over many seeds and stages', () => {
    for (let seed = 0; seed < 200; seed++) {
      const gen = new BranchGenerator(seededRng(seed))
      for (const stage of STAGES) {
        const seq: Branch[] = Array.from({ length: 400 }, () => gen.next(stage))
        expect(isFairSequence(seq)).toBe(true)
      }
    }
  })

  it('respects the maximum run of empty segments', () => {
    const gen = new BranchGenerator(seededRng(7))
    const rules = { branchChance: 0, maxEmptyRun: 2 }
    let empty = 0
    for (let i = 0; i < 300; i++) {
      // Forced branches still need a gap after a branch, so allow one extra.
      empty = gen.next(rules) === null ? empty + 1 : 0
      expect(empty).toBeLessThanOrEqual(rules.maxEmptyRun + 1)
    }
  })

  it('is deterministic for a seed', () => {
    const a = new BranchGenerator(seededRng(42))
    const b = new BranchGenerator(seededRng(42))
    const rules = STAGES[2]!
    expect(Array.from({ length: 50 }, () => a.next(rules))).toEqual(Array.from({ length: 50 }, () => b.next(rules)))
  })

  it('starts every run with safe empty segments', () => {
    const run = new WoodcutterRun({ rng: seededRng(3) })
    expect(run.tree.slice(0, BALANCE.safeStartSegments).every((b) => b === null)).toBe(true)
    expect(run.tree).toHaveLength(BALANCE.visibleSegments)
  })
})

describe('run rules', () => {
  it('waits in ready state and ignores input until started', () => {
    const run = new WoodcutterRun({ rng: seededRng(1) })
    expect(run.chop('left').kind).toBe('ignored')
    expect(run.tick(1000)).toBe(false)
    expect(run.timeLeft).toBe(BALANCE.startTime)
  })

  it('adds score and time on a successful chop', () => {
    const run = newRun()
    run.tick(5000)
    const before = run.timeLeft
    const result = run.chop(safeSide(run))
    expect(result.kind).toBe('chop')
    expect(run.score).toBe(1)
    expect(run.chops).toBe(1)
    expect(run.timeLeft).toBeCloseTo(before + BALANCE.timeBonusPerChop)
  })

  it('caps the clock at its maximum', () => {
    const run = newRun()
    run.chop(safeSide(run))
    expect(run.timeLeft).toBe(BALANCE.maxTime)
  })

  it('counts the timer down using the stage drain', () => {
    const run = newRun()
    run.tick(2000)
    expect(run.timeLeft).toBeCloseTo(BALANCE.startTime - 2 * STAGES[0]!.drain)
  })

  it('ends on timeout and ignores input afterwards', () => {
    const run = newRun()
    expect(run.tick(BALANCE.startTime * 1000 + 1)).toBe(true)
    expect(run.phase).toBe('over')
    expect(run.endReason).toBe('timeout')
    expect(run.chop('left').kind).toBe('ignored')
    expect(run.score).toBe(0)
  })

  it('ends when stepping into a branch at head height', () => {
    const run = newRun()
    run.tree[0] = 'right'
    const result = run.chop('right')
    expect(result).toEqual({ kind: 'dead', side: 'right', reason: 'branch' })
    expect(run.phase).toBe('over')
    expect(run.score).toBe(0)
  })

  it('ends when a branch drops onto the player', () => {
    const run = newRun()
    run.tree[0] = null
    run.tree[1] = 'left'
    expect(run.chop('left').kind).toBe('dead')
    expect(run.chops).toBe(1)
  })

  it('a shield breaks the branch instead of ending the run', () => {
    const run = newRun(1, { ...baseStats(), shields: 1 })
    run.tree[0] = 'left'
    const result = run.chop('left')
    expect(result.kind).toBe('chop')
    expect(result.kind === 'chop' && result.shielded).toBe(true)
    expect(run.shieldsLeft).toBe(0)
    expect(run.phase).toBe('playing')
  })

  it('builds combo within the window and resets after it', () => {
    const run = newRun()
    run.chop(safeSide(run))
    run.tick(100)
    run.chop(safeSide(run))
    expect(run.combo).toBe(2)
    run.tick(BALANCE.comboWindowMs + 50)
    run.chop(safeSide(run))
    expect(run.combo).toBe(1)
    expect(run.maxCombo).toBe(2)
  })

  it('gives combo bonus score every comboStep chops', () => {
    const run = newRun(5)
    for (let i = 0; i < BALANCE.comboStep; i++) {
      run.tick(50)
      expect(run.chop(safeSide(run)).kind).toBe('chop')
    }
    // chops 1..9 give 1 each, chop 10 reaches combo 10 and gives 2.
    expect(run.score).toBe(BALANCE.comboStep - 1 + 2)
  })

  it('pausing freezes the clock and input', () => {
    const run = newRun()
    run.pause()
    run.tick(5000)
    expect(run.timeLeft).toBe(BALANCE.startTime)
    expect(run.chop('left').kind).toBe('ignored')
    run.resume()
    expect(run.chop(safeSide(run)).kind).toBe('chop')
  })

  it('a perfect player can always survive (fair tree)', () => {
    for (let seed = 0; seed < 30; seed++) {
      const run = newRun(seed)
      for (let i = 0; i < 400; i++) {
        run.tick(150)
        const result = run.chop(safeSide(run))
        expect(result.kind, `seed ${seed} chop ${i}`).toBe('chop')
      }
      expect(run.chops).toBe(400)
    }
  })

  it('advances stages and grants the stage bonus', () => {
    const run = newRun(9)
    for (let i = 0; i < STAGES[1]!.fromChops; i++) run.chop(safeSide(run))
    expect(run.stage.number).toBe(2)
    expect(run.stage.name).toBe(STAGES[1]!.name)
  })

  it('a fresh run resets every value', () => {
    const run = newRun()
    run.chop(safeSide(run))
    run.tick(100_000)
    const again = newRun()
    expect([again.score, again.chops, again.combo, again.elapsedMs, again.phase]).toEqual([0, 0, 0, 0, 'playing'])
    expect(again.timeLeft).toBe(BALANCE.startTime)
  })
})

describe('stages', () => {
  it('maps chop counts to the configured tiers', () => {
    expect(stageForChops(0).number).toBe(1)
    expect(stageForChops(20).number).toBe(1)
    expect(stageForChops(21).number).toBe(2)
    expect(stageForChops(201).number).toBe(5)
  })
  it('keeps going endlessly with capped drain', () => {
    const deep = stageForChops(201 + 100)
    expect(deep.number).toBe(6)
    expect(deep.name).toBe('Deep Woods 1')
    expect(stageForChops(1_000_000).drain).toBeLessThanOrEqual(4.5)
  })
})

describe('records', () => {
  const run = (score: number): RunSummary => ({
    score,
    chops: score,
    maxCombo: 3,
    stage: 1,
    durationMs: 10_000,
    endReason: 'branch',
    playedAt: '2026-12-21T00:00:00.000Z',
  })

  it('updates personal best only when beaten', () => {
    let r = applyRun(emptyRecords(), run(10))
    expect(r.newBest).toBe(true)
    r = applyRun(r.records, run(10))
    expect(r.newBest).toBe(false)
    r = applyRun(r.records, run(4))
    expect(r.records.personalBest).toBe(10)
    expect(r.records.totalRuns).toBe(3)
    expect(r.records.totalChops).toBe(24)
  })

  it('keeps only the latest 20 runs, newest first', () => {
    let records = emptyRecords()
    for (let i = 1; i <= 25; i++) records = applyRun(records, run(i)).records
    expect(records.recentRuns).toHaveLength(20)
    expect(records.recentRuns[0]!.score).toBe(25)
  })

  it('drops malformed history entries', () => {
    const parsed = parseRecords({ recentRuns: [run(5), { score: 'x' }, null, { ...run(2), endReason: 'meteor' }] })
    expect(parsed.recentRuns).toHaveLength(1)
  })
})
