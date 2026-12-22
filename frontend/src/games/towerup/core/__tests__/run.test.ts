import { beforeEach, describe, expect, it } from 'vitest'
import { seededRng } from '@/games/woodcutter/core/rng'
import { BALANCE, EVENTS, eventName, type EventKind, TOWER_BLESSINGS, WORLDS, worldForFloors } from '../../config'
import { emptyTowerRecords, loadTowerRecords, parseTowerRecords, recordTowerRun } from '../../records'
import { TowerRun, type RunNews } from '../run'

const DT = 1 / 240

/** Moves the crane until it is `offset` pixels from the centre of the tower top, then drops. */
function dropAt(run: TowerRun, offset: number) {
  for (let i = 0; i < 40_000; i++) {
    run.update(DT)
    const top = run.floors.at(-1)!
    const target = top.x + top.width / 2 + run.topOffset + offset
    if (run.phase === 'playing' && Math.abs(run.craneX - target) < 0.3) {
      run.release()
      return run.land()!
    }
  }
  throw new Error(`crane never reached offset ${offset}`)
}

/** Drops far from the tower, after making it narrow enough to miss. */
function narrow(run: TowerRun) {
  while (run.nextWidth > 30) dropAt(run, run.floors.length % 2 ? 12 : -12)
}

const make = (seed = 1) => new TowerRun(seededRng(seed), false)

describe('TowerRun', () => {
  it('starts with the lobby built and full-width floors', () => {
    const run = make()
    expect(run.floors).toHaveLength(1)
    expect(run.nextWidth).toBe(BALANCE.maxWidth)
  })

  it('keeps the crane inside its range', () => {
    const run = make()
    for (let i = 0; i < 5000; i++) {
      run.update(DT)
      expect(Math.abs(run.craneX - BALANCE.sceneWidth / 2)).toBeLessThanOrEqual(BALANCE.craneRange)
    }
  })

  it('keeps the width and raises the combo on a Perfect', () => {
    const run = make()
    expect(dropAt(run, 2).kind).toBe('perfect')
    expect(run.combo).toBe(1)
    expect(run.floors[1]).toEqual(run.floors[0])
  })

  it('cuts off the overhang and resets the combo', () => {
    const run = make()
    dropAt(run, 0)
    const result = dropAt(run, 20)
    expect(result.kind).toBe('placed')
    expect(run.combo).toBe(0)
    expect(run.nextWidth).toBeGreaterThan(BALANCE.maxWidth - 21)
    expect(run.nextWidth).toBeLessThan(BALANCE.maxWidth - 19)
    if (result.kind === 'placed') expect(result.cut!.width + result.floor.width).toBeCloseTo(BALANCE.maxWidth)
  })

  it('widens after three Perfects in a row, never past the maximum', () => {
    const run = make()
    dropAt(run, 30)
    const before = run.nextWidth
    for (let i = 0; i < 3; i++) dropAt(run, 0)
    expect(run.nextWidth).toBeCloseTo(before + BALANCE.widenBy)
    for (let i = 0; i < 9; i++) dropAt(run, 0)
    expect(run.nextWidth).toBeLessThanOrEqual(BALANCE.maxWidth)
  })

  it('ends on a complete miss and accepts no more input', () => {
    const run = make()
    narrow(run)
    const floors = run.floors.length
    expect(dropAt(run, run.craneX > 120 ? -45 : 45).kind).toBe('miss')
    expect(run.phase).toBe('over')
    expect(run.floors).toHaveLength(floors)
    expect(run.release()).toBe(false)
  })

  it('a Safety Net saves one miss', () => {
    const run = make()
    narrow(run)
    run.shields = 1
    expect(dropAt(run, 45).kind).toBe('saved')
    expect(run.phase).toBe('playing')
    expect(run.shields).toBe(0)
  })

  it('ignores a second tap while the floor is falling', () => {
    const run = make()
    expect(run.release()).toBe(true)
    expect(run.release()).toBe(false)
    const x = run.craneX
    run.update(1)
    expect(run.craneX).toBe(x)
  })

  it('a widened floor is trimmed to the tower when it is off centre', () => {
    const run = make()
    dropAt(run, 40)
    const top = run.floors.at(-1)!
    run.nextWidth = top.width * 1.15
    const result = dropAt(run, 6)
    expect(result.kind).toBe('placed')
    expect(run.nextWidth).toBeLessThanOrEqual(top.width)
  })
})

describe('Blessings', () => {
  const toOffer = (run: TowerRun) => {
    while (run.phase === 'playing') dropAt(run, 0)
  }

  it('offers three different Blessings at floor 15 and stops the crane', () => {
    const run = make()
    toOffer(run)
    expect(run.floors).toHaveLength(BALANCE.blessingEvery)
    expect(new Set(run.offer!.map((b) => b.id)).size).toBe(BALANCE.blessingChoices)
    expect(run.release()).toBe(false)
  })

  it('has one free reroll', () => {
    const run = make()
    toOffer(run)
    expect(run.reroll()).toBe(true)
    expect(run.reroll()).toBe(false)
  })

  it('refuses a Blessing that is not in the offer', () => {
    const run = make()
    toOffer(run)
    const other = TOWER_BLESSINGS.find((b) => !run.offer!.includes(b))!
    expect(run.choose(other.id)).toBe(false)
    expect(run.phase).toBe('choosing')
  })

  it.each(TOWER_BLESSINGS.map((b) => [b.name, b] as const))('%s does what it says', (_name, blessing) => {
    const run = make()
    dropAt(run, 40)
    toOffer(run)
    run.nextWidth = 50
    run.floors.at(-1)!.width = 50
    run.combo = 0
    run.offer = [blessing]
    const speed = run.craneSpeed
    expect(run.choose(blessing.id)).toBe(true)
    expect(run.phase).toBe('playing')
    switch (blessing.effect.kind) {
      case 'perfectZone':
        return expect(dropAt(run, BALANCE.perfectZone + 0.5).kind).toBe('perfect')
      case 'craneSpeed':
        return expect(run.craneSpeed).toBeCloseTo(speed * 0.95)
      case 'shield':
        return expect(run.shields).toBe(1)
      case 'widenNow':
        return expect(run.nextWidth).toBeCloseTo(57.5)
      case 'autoPerfect':
        for (let i = 0; i < 5; i++) {
          run.release()
          expect(run.land()!.kind).toBe('perfect')
        }
        return expect(run.autoPerfectLeft).toBe(0)
      case 'widenOnPerfect':
        dropAt(run, 0)
        return expect(run.nextWidth).toBeCloseTo(54)
    }
  })
})

describe('events', () => {
  const answer = (run: TowerRun) => {
    if (run.phase === 'choosing') run.choose(run.offer![0]!.id)
    if (run.phase === 'contract') run.answerContract(false)
  }
  /** A run in which the wanted event has just been drawn. Alternates sloppy drops, so no Rush Hour starts. */
  const widen = (run: TowerRun) => {
    const top = run.floors.at(-1)!
    top.x += (top.width - 80) / 2
    top.width = run.nextWidth = 80
  }
  const drawn = (kind: EventKind) => {
    for (let seed = 1; seed < 200; seed++) {
      const run = new TowerRun(seededRng(seed))
      for (let i = 0; i < 150 && run.phase !== 'over'; i++) {
        if (run.event?.kind === kind) {
          if (run.phase === 'choosing') run.choose(run.offer![0]!.id)
          run.autoPerfectLeft = 0
          widen(run)
          return run
        }
        answer(run)
        dropAt(run, i % 3 === 0 ? (i % 2 ? 8 : -8) : 0)
      }
    }
    throw new Error(`no ${kind}`)
  }
  /** Lets time pass until the run reports something. */
  const wait = (run: TowerRun): RunNews => {
    for (let i = 0; i < 10_000; i++) {
      const news = run.update(DT)
      if (news) return news
    }
    throw new Error('nothing happened')
  }

  it('starts with wind, announced one drop ahead', () => {
    const run = new TowerRun(seededRng(3))
    while (!run.event) dropAt(run, 0)
    expect(run.floors).toHaveLength(EVENTS.firstFloor)
    expect(run.event).toMatchObject({ kind: 'wind', warning: true, dropsLeft: 1 })
    expect(run.topOffset).toBe(0)
  })

  it('wind sways the tower within its limit, then stops', () => {
    const run = drawn('wind')
    dropAt(run, 0)
    let widest = 0
    for (let i = 0; i < 240 * 8; i++) {
      run.update(DT)
      widest = Math.max(widest, Math.abs(run.topOffset))
    }
    expect(widest).toBeGreaterThan(EVENTS.windSway - 1)
    expect(widest).toBeLessThanOrEqual(EVENTS.windSwayMax)
    for (let i = 0; i < EVENTS.windDrops; i++) dropAt(run, 5)
    expect(run.active('wind')).toBe(false)
    expect(run.survived).toBe(1)
    for (let i = 0; i < 240 * 2; i++) run.update(DT)
    expect(run.topOffset).toBe(0)
  })

  it('a Perfect on a swaying tower leaves the floors straight', () => {
    const run = drawn('wind')
    dropAt(run, 0)
    for (let i = 0; i < 240; i++) run.update(DT)
    const before = run.floors.at(-1)!
    expect(dropAt(run, 0).kind).toBe('perfect')
    const after = run.floors.at(-1)!
    expect(after.x + after.width / 2).toBeCloseTo(before.x + before.width / 2)
  })

  it('an earthquake topples three floors of an unbraced tower, but keeps the score', () => {
    const run = drawn('quake')
    for (let i = 0; i < EVENTS.quakeWarning; i++) {
      dropAt(run, i % 2 ? 8 : -8)
      answer(run)
    }
    expect(run.phase).toBe('quake')
    expect(run.release()).toBe(false)
    const height = run.floors.length
    expect(wait(run)).toMatchObject({ kind: 'quake-over', lost: { length: EVENTS.quakeLoss } })
    expect(run.floors).toHaveLength(height - EVENTS.quakeLoss)
    expect(run.peak).toBe(height)
    expect(run.nextWidth).toBe(run.floors.at(-1)!.width)
  })

  it('enough Perfects during the warning brace the tower', () => {
    const run = drawn('quake')
    run.event!.perfectsNeeded = 1
    for (const offset of [0, 8, -8]) {
      dropAt(run, offset)
      answer(run)
    }
    expect(wait(run)).toEqual({ kind: 'quake-over', lost: [] })
  })

  it.each(['blackout', 'fog'] as const)('%s is announced and lasts four drops', (kind) => {
    const run = drawn(kind)
    expect(run.event!.warning).toBe(true)
    dropAt(run, 5)
    answer(run)
    expect(run.active(kind)).toBe(true)
    for (let i = 0; i < EVENTS.darkDrops; i++) {
      answer(run)
      dropAt(run, i % 2 ? 5 : -5)
    }
    expect(run.event).toBeNull()
  })

  it('an alien steals two floors when time runs out', () => {
    const run = drawn('heist')
    const height = run.floors.length
    expect(wait(run)).toMatchObject({ kind: 'stolen', lost: { length: EVENTS.heistLoss } })
    expect(run.floors).toHaveLength(height - EVENTS.heistLoss)
    expect(run.peak).toBeGreaterThanOrEqual(height)
  })

  it('a Perfect scares the alien away', () => {
    const run = drawn('heist')
    dropAt(run, 0)
    expect(run.event).toBeNull()
  })

  it('in zero gravity a second tap stops the floor in the air', () => {
    const run = drawn('zerog')
    run.release()
    const x = run.craneX
    for (let i = 0; i < 60; i++) run.update(DT)
    expect(run.craneX).not.toBe(x)
    expect(run.release()).toBe(true)
    const stopped = run.craneX
    for (let i = 0; i < 60; i++) run.update(DT)
    expect(run.craneX).toBe(stopped)
    expect(run.release()).toBe(false)
    expect(run.drops).toBeGreaterThan(0)
  })

  it('in zero gravity a complete miss costs nothing', () => {
    const run = drawn('zerog')
    run.nextWidth = run.floors.at(-1)!.width = 20
    run.floors.at(-1)!.x = 110
    expect(dropAt(run, 45).kind).toBe('saved')
    expect(run.phase).toBe('playing')
  })

  it('a twin crane builds two equal floors per drop', () => {
    const run = drawn('twin')
    const height = run.floors.length
    const result = dropAt(run, 8)
    expect(run.floors).toHaveLength(height + 2)
    expect(result).toMatchObject({ kind: 'placed', extra: run.floors.at(-1) })
    expect(run.floors.at(-1)).toEqual(run.floors.at(-2))
  })

  it('a golden floor restores the full width on a Perfect and costs nothing otherwise', () => {
    const narrowRun = () => {
      const run = make()
      narrow(run)
      run.event = { kind: 'golden', warning: false, dropsLeft: 1, timeLeft: Infinity, perfects: 0, perfectsNeeded: 0 }
      return run
    }
    const perfect = narrowRun()
    expect(dropAt(perfect, 0).kind).toBe('perfect')
    expect(perfect.nextWidth).toBe(BALANCE.maxWidth)

    const sloppy = narrowRun()
    const width = sloppy.nextWidth
    expect(dropAt(sloppy, 9)).toMatchObject({ kind: 'placed', cut: null })
    expect(sloppy.nextWidth).toBe(width)

    const missed = narrowRun()
    expect(dropAt(missed, 45).kind).toBe('saved')
    expect(missed.phase).toBe('playing')
  })

  describe('risky contract', () => {
    it('can be turned down', () => {
      const run = drawn('contract')
      expect(run.phase).toBe('contract')
      expect(run.release()).toBe(false)
      expect(run.answerContract(false)).toBe(true)
      expect(run.phase).toBe('playing')
      expect(run.event).toBeNull()
    })
    it('pays a Rush Hour for three Perfects in a row', () => {
      const run = drawn('contract')
      run.answerContract(true)
      for (let i = 0; i < EVENTS.contractPerfects; i++) dropAt(run, 0)
      expect(run.active('rush')).toBe(true)
    })
    it('brings an earthquake after one sloppy drop', () => {
      const run = drawn('contract')
      run.answerContract(true)
      dropAt(run, 0)
      dropAt(run, 8)
      answer(run)
      expect(run.phase).toBe('quake')
      expect(wait(run)).toMatchObject({ lost: { length: EVENTS.quakeLoss } })
    })
  })

  describe('Rush Hour', () => {
    const rush = () => {
      const run = new TowerRun(seededRng(5))
      while (!run.active('rush')) {
        answer(run)
        dropAt(run, 0)
      }
      return run
    }
    it('starts after seven Perfects in a row', () => {
      const run = rush()
      expect(run.combo).toBeGreaterThanOrEqual(EVENTS.rushStreak)
      expect(run.event!.timeLeft).toBe(EVENTS.rushSeconds)
    })
    it('never cuts or misses, gives the old width back plus a bonus, and keeps the combo', () => {
      const run = rush()
      run.nextWidth = 40
      const { combo } = run
      const height = run.floors.length
      for (let i = 0; i < 12; i++) {
        for (let k = 0; k < 40; k++) run.update(DT)
        run.release()
        expect(run.land()).toMatchObject({ kind: 'placed', cut: null, floor: { width: BALANCE.maxWidth } })
      }
      expect(run.floors).toHaveLength(height + 12)
      expect(run.combo).toBe(combo)
      expect(wait(run)).toEqual({ kind: 'rush-over' })
      expect(run.nextWidth).toBe(40 + EVENTS.rushBonusWidth)
      expect(run.rushAvailable).toBe(false)
    })
    it('ends on time even when every landing is followed by a tap at once', () => {
      const run = rush()
      const height = run.floors.length
      let news: RunNews | null = null
      for (let i = 0; i < 240 * 20 && !news; i++) {
        news = run.update(DT)
        // A floor falls for a quarter of a second.
        if (!news && i % 60 === 59) {
          run.land()
          run.release()
        }
      }
      expect(news).toEqual({ kind: 'rush-over' })
      expect(run.floors.length - height).toBeLessThanOrEqual(EVENTS.rushSeconds * 4 + 1)
    })
    it('waits for a floor in the air, and saves the Blessing for afterwards', () => {
      const run = rush()
      while (run.floors.length % BALANCE.blessingEvery !== 1) {
        run.release()
        run.land()
      }
      expect(run.phase).toBe('playing')
      run.release()
      for (let i = 0; i < 240 * 6; i++) expect(run.update(DT)).toBeNull()
      expect(run.land()!.kind).toBe('placed')
      expect(wait(run).kind).toBe('rush-over')
      expect(run.phase).toBe('choosing')
    })
  })

  it('takes turns between threats and treats', () => {
    const kinds: string[] = []
    const run = new TowerRun(seededRng(11))
    let last = run.event
    for (let i = 0; i < 400 && kinds.length < 12; i++) {
      if (run.event && run.event !== last && run.event.kind !== 'rush') kinds.push(run.event.kind)
      last = run.event
      answer(run)
      if (run.phase === 'quake' || run.active('rush')) wait(run)
      else dropAt(run, i % 3 === 0 ? (i % 2 ? 5 : -5) : 0)
      if (run.nextWidth < 60) widen(run)
    }
    const threats = ['wind', 'quake', 'blackout', 'fog', 'heist']
    expect(kinds.length).toBeGreaterThan(5)
    kinds.forEach((kind, i) => expect(threats.includes(kind)).toBe(i % 2 === 0))
  })

  it('has space names above the atmosphere', () => {
    expect([0, 4].map((w) => eventName('wind', w))).toEqual(['Strong wind', 'Solar storm'])
    expect([0, 5, 8].map((w) => eventName('quake', w))).toEqual(['Earthquake', 'Moonquake', 'Meteor strike'])
  })
})

describe('worlds', () => {
  it('changes the world every 10 floors and loops the sci-fi ones', () => {
    expect([1, 9, 10, 25, 50, 119].map(worldForFloors)).toEqual([0, 0, 1, 2, 5, 11])
    expect([120, 179, 180, 1000].map(worldForFloors)).toEqual([6, 11, 6, 6 + ((100 - 6) % 6)])
    expect(WORLDS).toHaveLength(12)
  })
})

describe('records', () => {
  beforeEach(() => localStorage.clear())
  const run = (floors: number) => ({ floors, perfects: 1, maxCombo: 2, durationMs: 1000, playedAt: '2026-12-22T00:00:00Z' })

  it('keeps the best height and adds up totals', () => {
    expect(recordTowerRun(run(12))).toEqual({ previousBest: 0, newBest: true })
    expect(recordTowerRun(run(7))).toEqual({ previousBest: 12, newBest: false })
    expect(loadTowerRecords()).toMatchObject({ bestFloors: 12, totalRuns: 2, totalFloors: 19 })
  })
  it('keeps the ten highest runs in order, and builds the list from older saves', () => {
    for (const floors of [5, 30, 12, 8, 41, 3, 9, 17, 22, 6, 11, 2]) recordTowerRun(run(floors))
    expect(loadTowerRecords().topRuns.map((r) => r.floors)).toEqual([41, 30, 22, 17, 12, 11, 9, 8, 6, 5])
    const old = { ...loadTowerRecords(), topRuns: undefined }
    expect(parseTowerRecords(old).topRuns[0]!.floors).toBe(41)
  })
  it('falls back safely on corrupt data', () => {
    expect(parseTowerRecords('nope')).toEqual(emptyTowerRecords())
    expect(parseTowerRecords({ bestFloors: 'x', recentRuns: [null, { playedAt: 'bad' }] })).toEqual(emptyTowerRecords())
  })
})
