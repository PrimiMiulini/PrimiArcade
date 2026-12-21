import { beforeEach, describe, expect, it } from 'vitest'
import { ACHIEVEMENTS } from '../../config/achievements'
import { MASTERY_LEVELS, MASTERY_SOUL_PER_LEVEL, SCORE_MILESTONES } from '../../config/economy'
import { RELICS } from '../../config/relics'
import { buyCharacter, buyRelic, defaultProgress, parseProgress, progress, PROGRESS_VERSION, settleRun, type FinishedRun } from '../../progress'
import { checkPurchase, masteryLevel, milestonesCrossed, milestonesFor, runRewards } from '../economy'

const run = (over: Partial<FinishedRun> = {}): FinishedRun => ({
  characterId: 'axel',
  score: 0,
  chops: 0,
  maxCombo: 0,
  stage: 1,
  goldMultiplier: 1,
  relicsEquipped: 0,
  tookLegendary: false,
  totalRuns: 1,
  totalChops: 0,
  ...over,
})

beforeEach(() => {
  localStorage.clear()
  Object.assign(progress, defaultProgress())
})

describe('rewards', () => {
  it('pays Gold per chop plus each reached milestone once', () => {
    const r = runRewards(260, 80, 1)
    expect(r.milestones.map((m) => m.score)).toEqual([50, 100, 250])
    expect(r.gold).toBe(80 + 10 + 25 + 50)
    expect(r.soul).toBe(1)
  })
  it('applies the gold multiplier and rounds down', () => {
    expect(runRewards(0, 10, 1.25).gold).toBe(12)
  })
  it('a score never pays the same milestone twice', () => {
    const ids = milestonesFor(1_000_000).map((m) => m.score)
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids).toHaveLength(SCORE_MILESTONES.length)
  })
  it('reports milestones crossed between two scores', () => {
    expect(milestonesCrossed(40, 120).map((m) => m.score)).toEqual([50, 100])
    expect(milestonesCrossed(120, 130)).toEqual([])
  })
})

describe('mastery', () => {
  it('levels up at the configured chop totals', () => {
    expect(masteryLevel(0)).toBe(0)
    expect(masteryLevel(MASTERY_LEVELS[0]!)).toBe(1)
    expect(masteryLevel(1_000_000)).toBe(MASTERY_LEVELS.length)
  })
})

describe('purchases', () => {
  it('checks balance and ownership', () => {
    expect(checkPurchase(10, 30, false)).toBe('not-enough-soul')
    expect(checkPurchase(30, 30, false)).toBe(0)
    expect(checkPurchase(99, 30, true)).toBe('owned')
    expect(checkPurchase(99, null, false)).toBe('not-for-sale')
  })

  it('buying a character spends Soul and adds it, never going negative', () => {
    progress.soul = 29
    expect(buyCharacter('luna')).toEqual({ ok: false, reason: 'not-enough-soul' })
    expect(progress.ownedCharacters).toEqual(['axel'])
    progress.soul = 35
    const r = buyCharacter('luna')
    expect(r.ok).toBe(true)
    expect(progress.soul).toBe(5)
    expect(progress.ownedCharacters).toContain('luna')
    expect(buyCharacter('luna')).toEqual({ ok: false, reason: 'owned' })
    expect(progress.soul).toBe(5)
  })

  it('owning a second character unlocks the collector achievement', () => {
    progress.soul = 100
    const r = buyCharacter('bron')
    expect(r.ok && r.achievements.map((a) => a.id)).toEqual(['collector'])
    expect(progress.gold).toBe(200)
  })

  it('Axel is not for sale and achievement Relics cannot be bought', () => {
    progress.soul = 999
    expect(buyCharacter('axel')).toEqual({ ok: false, reason: 'owned' })
    const achievementRelic = RELICS.find((r) => r.source.kind === 'achievement')!
    expect(buyRelic(achievementRelic.id)).toEqual({ ok: false, reason: 'not-for-sale' })
    expect(buyRelic('nope')).toEqual({ ok: false, reason: 'not-for-sale' })
  })

  it('buying a shop Relic adds it to the collection', () => {
    progress.soul = 20
    expect(buyRelic('amber-hourglass').ok).toBe(true)
    expect(progress.ownedRelics).toEqual(['amber-hourglass'])
    expect(progress.soul).toBe(0)
  })
})

describe('settleRun', () => {
  it('pays rewards, mastery and first-run achievement once', () => {
    const s = settleRun(run({ score: 120, chops: 110, totalRuns: 1, totalChops: 110 }))
    // 110 chops + 10 + 25 milestone gold; first-run 5 soul; mastery level 1 (100 chops)
    expect(s.rewards.gold).toBe(145)
    expect(s.mastery.levelAfter).toBe(1)
    expect(s.achievements.map((a) => a.id)).toEqual(['first-run', 'chops-100'])
    expect(progress.ownedRelics).toContain('woodland-crest')
    expect(progress.soul).toBe(5 + MASTERY_SOUL_PER_LEVEL)
    expect(s.soulEarned).toBe(5 + MASTERY_SOUL_PER_LEVEL)
    expect(progress.gold).toBe(145)

    // Same achievements never pay twice.
    const again = settleRun(run({ score: 120, chops: 110, totalRuns: 2, totalChops: 220 }))
    expect(again.achievements).toEqual([])
    expect(progress.ownedRelics.filter((id) => id === 'woodland-crest')).toHaveLength(1)
  })

  it('every achievement can be unlocked', () => {
    const s = settleRun(
      run({ score: 5000, chops: 3000, maxCombo: 200, stage: 9, relicsEquipped: 3, tookLegendary: true, totalRuns: 50, totalChops: 5000 }),
    )
    progress.soul = 999
    const bought = buyCharacter('luna')
    const all = [...s.achievements.map((a) => a.id), ...(bought.ok ? bought.achievements.map((a) => a.id) : [])]
    expect(new Set(all)).toEqual(new Set(ACHIEVEMENTS.map((a) => a.id)))
  })

  it('progress v2 saves get zero balances and keep everything else', () => {
    const p = parseProgress({ version: 2, ownedCharacters: ['axel', 'nyx'], selectedCharacter: 'nyx', ownedRelics: ['lucky-acorn'], equippedRelics: ['lucky-acorn', null, null] })
    expect(p).toMatchObject({ version: PROGRESS_VERSION, discoveredBlessings: [], gold: 0, soul: 0, selectedCharacter: 'nyx', equippedRelics: ['lucky-acorn', null, null], achievements: {}, mastery: {} })
  })

  it('rejects corrupt balances and unknown achievements', () => {
    const p = parseProgress({ gold: -50, soul: 'lots', achievements: { 'first-run': 'not a date', fake: '2026-01-01T00:00:00Z' }, mastery: { axel: 12.9, ghost: 5 } })
    expect(p.gold).toBe(0)
    expect(p.soul).toBe(0)
    expect(p.achievements).toEqual({})
    expect(p.mastery).toEqual({ axel: 12 })
  })
})
