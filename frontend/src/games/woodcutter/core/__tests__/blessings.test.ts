import { describe, expect, it } from 'vitest'
import { BALANCE } from '../../config/balance'
import { BLESSINGS, RARITY_WEIGHTS, getBlessing, type BlessingDef } from '../../config/blessings'
import { opposite, type Side } from '../branches'
import { rollOffer } from '../blessings'
import { seededRng } from '../rng'
import { WoodcutterRun } from '../run'

function safeSide(run: WoodcutterRun): Side {
  const [now, next] = run.tree
  if (now) return opposite(now)
  if (next) return opposite(next)
  return run.side
}

function chopTo(run: WoodcutterRun, chops: number) {
  while (run.chops < chops && run.phase === 'playing') {
    run.tick(100)
    expect(run.chop(safeSide(run)).kind).toBe('chop')
  }
}

function startedRun(seed = 1, blessings?: readonly BlessingDef[]) {
  const run = new WoodcutterRun({ rng: seededRng(seed), blessings })
  run.start()
  return run
}

describe('blessing pool', () => {
  it('has unique ids and every rarity', () => {
    expect(new Set(BLESSINGS.map((b) => b.id)).size).toBe(BLESSINGS.length)
    for (const r of ['common', 'rare', 'epic', 'legendary']) expect(BLESSINGS.some((b) => b.rarity === r)).toBe(true)
  })
})

describe('rollOffer', () => {
  it('offers three different cards', () => {
    const rng = seededRng(3)
    for (let i = 0; i < 500; i++) {
      const offer = rollOffer(BLESSINGS, {}, 3, rng)
      expect(offer).toHaveLength(3)
      expect(new Set(offer.map((b) => b.id)).size).toBe(3)
    }
  })

  it('matches the rarity weights over many rolls (first card)', () => {
    const rng = seededRng(11)
    const counts: Record<string, number> = { common: 0, rare: 0, epic: 0, legendary: 0 }
    const n = 20_000
    for (let i = 0; i < n; i++) counts[rollOffer(BLESSINGS, {}, 1, rng)[0]!.rarity]! += 1
    for (const [rarity, pct] of Object.entries(RARITY_WEIGHTS)) {
      expect(Math.abs((counts[rarity]! / n) * 100 - pct)).toBeLessThan(1.5)
    }
  })

  it('never offers a Blessing at its stack limit', () => {
    const maxed = Object.fromEntries(BLESSINGS.filter((b) => b.rarity !== 'rare').map((b) => [b.id, b.maxStacks]))
    const rng = seededRng(5)
    for (let i = 0; i < 200; i++) {
      for (const card of rollOffer(BLESSINGS, maxed, 3, rng)) expect(card.rarity).toBe('rare')
    }
  })

  it('returns fewer cards when the pool runs dry', () => {
    const one = [BLESSINGS[0]!]
    expect(rollOffer(one, {}, 3, seededRng(1))).toHaveLength(1)
    expect(rollOffer(one, { [one[0]!.id]: one[0]!.maxStacks }, 3, seededRng(1))).toHaveLength(0)
  })
})

describe('offers during a run', () => {
  it(`opens every ${BALANCE.blessingEvery} chops and freezes the run`, () => {
    const run = startedRun()
    chopTo(run, BALANCE.blessingEvery)
    expect(run.phase).toBe('choosing')
    expect(run.offer?.cards).toHaveLength(3)
    const t = run.timeLeft
    run.tick(5000)
    expect(run.timeLeft).toBe(t)
    expect(run.chop('left').kind).toBe('ignored')
    expect(run.useActive()).toBe(false)
  })

  it('choosing applies the Blessing and resumes play', () => {
    const run = startedRun()
    chopTo(run, BALANCE.blessingEvery)
    const before = run.stats.scoreMultiplier
    const grit = getBlessing('woodsman-grit')!
    run.offer!.cards = [grit]
    expect(run.chooseBlessing('woodsman-grit')?.id).toBe('woodsman-grit')
    expect(run.phase).toBe('playing')
    expect(run.stats.scoreMultiplier).toBeCloseTo(before * 1.1)
    expect(run.blessingStacks['woodsman-grit']).toBe(1)
  })

  it('refuses a card that is not on offer', () => {
    const run = startedRun()
    chopTo(run, BALANCE.blessingEvery)
    const offered = new Set(run.offer!.cards.map((c) => c.id))
    const other = BLESSINGS.find((b) => !offered.has(b.id))!
    expect(run.chooseBlessing(other.id)).toBeNull()
    expect(run.phase).toBe('choosing')
  })

  it('allows one free reroll per run that replaces the cards', () => {
    const run = startedRun(2)
    chopTo(run, BALANCE.blessingEvery)
    expect(run.rerollOffer()).toBe(true)
    expect(run.offer!.rerollsLeft).toBe(0)
    expect(run.offer!.cards).toHaveLength(3)
    expect(run.rerollOffer()).toBe(false)
    run.chooseBlessing(run.offer!.cards[0]!.id)
    chopTo(run, BALANCE.blessingEvery * 2)
    expect(run.phase).toBe('choosing')
    expect(run.rerollOffer()).toBe(false)
  })

  it('instant effects happen on pick', () => {
    const run = startedRun()
    chopTo(run, BALANCE.blessingEvery)
    run.offer!.cards = [getBlessing('oak-ward')!]
    run.chooseBlessing('oak-ward')
    expect(run.shieldsLeft).toBe(1)
  })

  it('Blessings are gone in the next run', () => {
    const run = startedRun()
    chopTo(run, BALANCE.blessingEvery)
    run.chooseBlessing(run.offer!.cards[0]!.id)
    const next = startedRun()
    expect(next.blessingStacks).toEqual({})
    expect(next.stats).toEqual(next.startStats)
    expect(next.rerollsLeft).toBe(1)
  })

  it('an empty pool means no offers', () => {
    const run = startedRun(1, [])
    chopTo(run, BALANCE.blessingEvery + 1)
    expect(run.phase).toBe('playing')
  })

  it('shrinking max time trims the clock', () => {
    const run = startedRun()
    chopTo(run, BALANCE.blessingEvery)
    run.offer!.cards = [getBlessing('hourglass-sap')!]
    run.chooseBlessing('hourglass-sap')
    expect(run.stats.maxTime).toBe(BALANCE.maxTime + 5)
    expect(run.timeLeft).toBeLessThanOrEqual(run.stats.maxTime)
  })
})
