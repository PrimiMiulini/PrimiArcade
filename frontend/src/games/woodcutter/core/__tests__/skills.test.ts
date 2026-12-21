import { beforeEach, describe, expect, it } from 'vitest'
import { BALANCE, STAGES } from '../../config/balance'
import { CHARACTERS, getCharacter } from '../../config/characters'
import { buildRunSetup } from '../../loadout'
import { defaultProgress, parseProgress } from '../../progress'
import { opposite, type Side } from '../branches'
import { applyModifiers } from '../modifiers'
import { seededRng } from '../rng'
import { baseStats, WoodcutterRun } from '../run'

function runFor(id: string, seed = 1) {
  const setup = buildRunSetup(getCharacter(id))
  const run = new WoodcutterRun({ rng: seededRng(seed), stats: setup.stats, skills: setup.skills })
  run.start()
  return run
}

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

beforeEach(() => localStorage.clear())

describe('modifiers', () => {
  it('adds before multiplying, whatever the order', () => {
    const a = applyModifiers(baseStats(), [{ stat: 'scoreMultiplier', mul: 2 }, { stat: 'scoreMultiplier', add: 1 }])
    const b = applyModifiers(baseStats(), [{ stat: 'scoreMultiplier', add: 1 }, { stat: 'scoreMultiplier', mul: 2 }])
    expect(a.scoreMultiplier).toBe(4)
    expect(b.scoreMultiplier).toBe(4)
  })
  it('clamps extreme stacks', () => {
    const s = applyModifiers(baseStats(), Array.from({ length: 20 }, () => ({ stat: 'drainMultiplier' as const, mul: 0.5 })))
    expect(s.drainMultiplier).toBe(0.3)
    expect(applyModifiers(baseStats(), [{ stat: 'shields', add: 99 }]).shields).toBe(5)
  })
})

describe('characters', () => {
  it('has the six characters with the prompt prices', () => {
    expect(CHARACTERS.map((c) => [c.id, c.priceSoul])).toEqual([
      ['axel', 0],
      ['luna', 30],
      ['bron', 40],
      ['nyx', 55],
      ['r01', 65],
      ['vex', 90],
    ])
  })

  it('applies each passive to the run stats', () => {
    expect(buildRunSetup(getCharacter('axel')).stats.timeBonusPerChop).toBeCloseTo(BALANCE.timeBonusPerChop + 0.05)
    expect(buildRunSetup(getCharacter('luna')).stats.comboWindowMs).toBe(BALANCE.comboWindowMs + 250)
    expect(buildRunSetup(getCharacter('bron')).stats.scoreMultiplier).toBe(1.25)
    expect(buildRunSetup(getCharacter('nyx')).stats.drainMultiplier).toBe(0.9)
    expect(buildRunSetup(getCharacter('r01')).stats.shields).toBe(1)
    const vex = buildRunSetup(getCharacter('vex')).stats
    expect(vex.scoreMultiplier).toBe(1.5)
    expect(vex.timeBonusPerChop).toBeCloseTo(BALANCE.timeBonusPerChop - 0.1)
  })

  it('unknown ids fall back to Axel', () => {
    expect(getCharacter('nobody').id).toBe('axel')
  })
})

describe('active skills', () => {
  it('cannot be used before the run starts, and then goes on cooldown', () => {
    const setup = buildRunSetup(getCharacter('axel'))
    const run = new WoodcutterRun({ rng: seededRng(1), stats: setup.stats, skills: setup.skills })
    expect(run.useActive()).toBe(false)
    run.start()
    run.tick(10_000)
    const before = run.timeLeft
    expect(run.useActive()).toBe(true)
    expect(run.timeLeft).toBeCloseTo(before + 5)
    expect(run.useActive()).toBe(false)
    run.tick(setup.skills.active.cooldownMs)
    expect(run.activeReady).toBe(true)
  })

  it('Nyx freezes the timer', () => {
    const run = runFor('nyx')
    run.useActive()
    const t = run.timeLeft
    run.tick(3900)
    expect(run.timeLeft).toBe(t)
    run.tick(200) // the freeze runs out during this frame
    run.tick(100)
    expect(run.timeLeft).toBeLessThan(t)
  })

  it('Bron clears the next branches', () => {
    const run = runFor('bron')
    run.tree[0] = 'left'
    run.tree[2] = 'left'
    run.tree[3] = 'right'
    run.useActive()
    expect(run.tree.slice(0, 3)).toEqual([null, null, null])
    expect(run.tree[3]).toBe('right')
  })

  it('Luna keeps the combo alive', () => {
    const run = runFor('luna')
    run.chop(safeSide(run))
    run.useActive()
    run.tick(3000)
    run.chop(safeSide(run))
    expect(run.combo).toBe(2)
  })

  it('R-01 starts shielded and Barrier caps at 3 shields', () => {
    const run = runFor('r01')
    expect(run.shieldsLeft).toBe(1)
    run.useActive()
    expect(run.shieldsLeft).toBe(2)
    run.shieldsLeft = 3
    run.tick(40_000)
    run.useActive()
    expect(run.shieldsLeft).toBe(3)
  })

  it('Vex Overdrive triples score and speeds the clock', () => {
    const run = runFor('vex')
    run.useActive()
    expect(run.currentScoreMultiplier()).toBeCloseTo(1.5 * 3)
    expect(run.currentDrain()).toBeCloseTo(STAGES[0]!.drain * 1.6)
    run.tick(5001)
    expect(run.buffs).toHaveLength(0)
  })
})

describe('ultimates', () => {
  it('charges one point per chop and resets after use', () => {
    const run = runFor('axel', 4)
    const need = getCharacter('axel').ultimate.chargeChops
    expect(run.useUltimate()).toBe(false)
    for (let i = 0; i < need; i++) {
      run.tick(100)
      expect(run.chop(safeSide(run)).kind).toBe('chop')
    }
    expect(run.ultimateReady).toBe(true)
    expect(run.useUltimate()).toBe(true)
    expect(run.ultimateCharge).toBe(0)
    expect(run.tree.slice(0, 6).every((b) => b === null)).toBe(true)
  })

  it('a used ultimate keeps the tree fair', () => {
    const run = runFor('bron', 8)
    run.ultimateCharge = 999
    run.useUltimate()
    for (let i = 0; i < 300; i++) expect(run.chop(safeSide(run)).kind).toBe('chop')
  })
})

describe('progress', () => {
  it('always owns Axel and drops unknown or unowned selections', () => {
    expect(parseProgress(null)).toEqual(defaultProgress())
    const p = parseProgress({ ownedCharacters: ['luna', 'ghost', 'luna'], selectedCharacter: 'vex' })
    expect(p.ownedCharacters).toEqual(['axel', 'luna'])
    expect(p.selectedCharacter).toBe('axel')
    expect(parseProgress({ ownedCharacters: ['luna'], selectedCharacter: 'luna' }).selectedCharacter).toBe('luna')
  })
})
