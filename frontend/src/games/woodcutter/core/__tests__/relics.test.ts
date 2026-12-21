import { beforeEach, describe, expect, it } from 'vitest'
import { BALANCE } from '../../config/balance'
import { getCharacter } from '../../config/characters'
import { RELIC_SLOTS, RELICS } from '../../config/relics'
import { buildRunSetup } from '../../loadout'
import { activeRelicIds, defaultProgress, equip, parseProgress, progress, PROGRESS_VERSION } from '../../progress'
import { emptyLoadout, equipRelic, sanitizeLoadout, unequipRelic } from '../relicLoadout'

const owned = ['amber-hourglass', 'lucky-acorn', 'ember-rune', 'moonstone-ring']

beforeEach(() => {
  localStorage.clear()
  Object.assign(progress, defaultProgress())
})

describe('relic data', () => {
  it('has unique ids, three slots, shop and achievement sources', () => {
    expect(new Set(RELICS.map((r) => r.id)).size).toBe(RELICS.length)
    expect(RELIC_SLOTS).toBe(3)
    expect(RELICS.some((r) => r.source.kind === 'shop')).toBe(true)
    expect(RELICS.some((r) => r.source.kind === 'achievement')).toBe(true)
  })
})

describe('loadout rules', () => {
  it('equips owned relics into slots', () => {
    const l = equipRelic(emptyLoadout(), 1, 'lucky-acorn', owned)
    expect(l).toEqual([null, 'lucky-acorn', null])
  })
  it('refuses relics the player does not own and bad slots', () => {
    expect(equipRelic(emptyLoadout(), 0, 'crown-shard', owned)).toBe('not-owned')
    expect(equipRelic(emptyLoadout(), 3, 'lucky-acorn', owned)).toBe('bad-slot')
    expect(equipRelic(emptyLoadout(), -1, 'lucky-acorn', owned)).toBe('bad-slot')
  })
  it('moves a relic instead of equipping it twice', () => {
    const l = equipRelic(['lucky-acorn', null, null], 2, 'lucky-acorn', owned)
    expect(l).toEqual([null, null, 'lucky-acorn'])
  })
  it('unequips', () => {
    expect(unequipRelic(['lucky-acorn', 'ember-rune', null], 0)).toEqual([null, 'ember-rune', null])
  })
  it('sanitizes stored loadouts: length, ownership, duplicates', () => {
    expect(sanitizeLoadout(['lucky-acorn', 'lucky-acorn', 'crown-shard', 'ember-rune'], owned)).toEqual(['lucky-acorn', null, null])
    expect(sanitizeLoadout('junk', owned)).toEqual(emptyLoadout())
  })
})

describe('progress with relics', () => {
  it('migrates a version 1 save without losing characters', () => {
    const p = parseProgress({ version: 1, ownedCharacters: ['axel', 'luna'], selectedCharacter: 'luna' })
    expect(p.version).toBe(PROGRESS_VERSION)
    expect(p.selectedCharacter).toBe('luna')
    expect(p.ownedRelics).toEqual([])
    expect(p.equippedRelics).toEqual(emptyLoadout())
  })
  it('drops equipped relics that are not owned', () => {
    const p = parseProgress({ ownedRelics: ['lucky-acorn'], equippedRelics: ['lucky-acorn', 'crown-shard', null] })
    expect(p.equippedRelics).toEqual(['lucky-acorn', null, null])
  })
  it('equip() only accepts owned relics', () => {
    expect(equip(0, 'lucky-acorn')).toBe(false)
    progress.ownedRelics = ['lucky-acorn']
    expect(equip(0, 'lucky-acorn')).toBe(true)
    expect(activeRelicIds()).toEqual(['lucky-acorn'])
  })
})

describe('relics in a run', () => {
  it('apply their modifiers on top of the character', () => {
    const setup = buildRunSetup(getCharacter('bron'), ['lucky-acorn', 'amber-hourglass'])
    expect(setup.stats.scoreMultiplier).toBeCloseTo(1.25 * 1.15)
    expect(setup.stats.maxTime).toBe(BALANCE.maxTime + 3)
    expect(setup.stats.startTime).toBe(BALANCE.startTime + 3)
    expect(setup.relics.map((r) => r.id)).toEqual(['lucky-acorn', 'amber-hourglass'])
  })
  it('stack shields with R-01', () => {
    expect(buildRunSetup(getCharacter('r01'), ['ironbark-charm']).stats.shields).toBe(2)
  })
  it('ignore unknown ids', () => {
    expect(buildRunSetup(getCharacter('axel'), ['nope']).relics).toEqual([])
  })
  it('the run keeps the loadout it started with', () => {
    progress.ownedRelics = ['lucky-acorn']
    equip(0, 'lucky-acorn')
    const setup = buildRunSetup(getCharacter('axel'))
    equip(0, 'lucky-acorn')
    progress.equippedRelics = emptyLoadout()
    expect(setup.relics.map((r) => r.id)).toEqual(['lucky-acorn'])
  })
})
