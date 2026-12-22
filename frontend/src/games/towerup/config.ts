import type { Rarity } from '@/games/woodcutter/config/blessings'

/** Every tunable Tower Up number. Distances are in game pixels (the scene is 240 wide). */
export const BALANCE = {
  sceneWidth: 240,
  /** Width of the lobby, and the widest a floor can ever be. */
  maxWidth: 92,
  /** Overlap at or below this counts as a complete miss. */
  minOverlap: 3,
  /** A drop this close to the centre is Perfect. */
  perfectZone: 4,
  /** This many Perfects in a row widen the floor. */
  widenEvery: 3,
  widenBy: 12,
  /** How far the crane travels to each side of the centre. */
  craneRange: 56,
  /** Crane speed in radians per second: base, extra per floor, and the limit. */
  craneSpeed: 1,
  craneSpeedPerFloor: 0.016,
  craneSpeedMax: 2.2,
  maxShields: 3,
  blessingEvery: 15,
  blessingChoices: 3,
  freeRerolls: 1,
} as const

/** Events. Distances in game pixels, times in seconds. */
export const EVENTS = {
  /** The first one comes at this floor, the others this many floors after the last one ended. */
  firstFloor: 6,
  gapMin: 4,
  gapRandom: 3,

  /** Drops between a warning and the event, and how many drops the event lasts. */
  windWarning: 1,
  windDrops: 4,
  /** How far the top of the tower sways to each side: base, extra per floor, and the limit. */
  windSway: 12,
  windSwayPerFloor: 0.12,
  windSwayMax: 22,
  /** Sway speed in radians per second. Slow, so the swing can be read. */
  windSpeed: 1.3,
  /** Time for the wind to build up or die down. */
  windEase: 1.2,

  quakeWarning: 3,
  quakeSeconds: 1.8,
  /** Floors that collapse if the tower was not braced. */
  quakeLoss: 3,
  /** From these heights on, bracing takes 2 and then 3 Perfects. */
  quakeHarderAt: [40, 90],

  /** Blackout and fog. */
  darkWarning: 1,
  darkDrops: 4,

  /** Time to land a Perfect before the alien takes the top floors. */
  heistSeconds: 9,
  heistLoss: 2,

  zeroGravityDrops: 4,
  /** A floating floor drifts at this share of the crane's speed. */
  zeroGravityDrift: 0.5,
  twinDrops: 3,
  /** The golden floor only shows up when the tower is narrower than this. */
  goldenBelowWidth: 76,

  /** Perfects in a row a Risky Contract asks for. */
  contractPerfects: 3,

  /** Perfects in a row that start a Rush Hour, and the floors between two of them. */
  rushStreak: 7,
  rushCooldownFloors: 20,
  rushSeconds: 5,
  /** Extra width after a Rush Hour. */
  rushBonusWidth: 12,
} as const

/** `threat` can hurt the tower, `treat` helps. They take turns. */
export const THREATS = ['wind', 'quake', 'blackout', 'fog', 'heist'] as const
export const TREATS = ['zerog', 'twin', 'golden', 'contract'] as const
export type EventKind = (typeof THREATS)[number] | (typeof TREATS)[number] | 'rush'

/** Lowest floor for events that need some practice or an open sky. */
export const EVENT_FROM_FLOOR: Partial<Record<EventKind, number>> = { heist: 10, blackout: 15, contract: 15, fog: 20 }

/** There is no weather in space, so the same events get other names up there. */
export function eventName(kind: EventKind, world: number): string {
  const space = world >= 4
  switch (kind) {
    case 'wind':
      return space ? 'Solar storm' : 'Strong wind'
    case 'quake':
      return world === 5 ? 'Moonquake' : space ? 'Meteor strike' : 'Earthquake'
    case 'fog':
      return space ? 'Nebula' : 'Fog'
    case 'blackout':
      return 'Blackout'
    case 'heist':
      return 'Alien heist'
    case 'zerog':
      return 'Zero gravity'
    case 'twin':
      return 'Twin crane'
    case 'golden':
      return 'Golden floor'
    case 'contract':
      return 'Risky contract'
    case 'rush':
      return 'Rush Hour'
  }
}

/** A new background every this many floors. */
export const FLOORS_PER_WORLD = 10
/** After the last world, the sci-fi ones repeat from this index. */
export const FIRST_LOOPING_WORLD = 6

export const WORLDS = [
  'Morning park',
  'Neighborhood',
  'Skyscrapers',
  'Above the clouds',
  'Leaving the atmosphere',
  'Through the moon',
  'Neon alien city',
  'Giant ringed planet',
  'Cosmic jellyfish sea',
  'Star factory',
  'Black hole',
  'Arcade world 1984',
] as const

/** Index into WORLDS for a tower of this many floors. */
export function worldForFloors(floors: number): number {
  const step = Math.floor(floors / FLOORS_PER_WORLD)
  if (step < WORLDS.length) return step
  return FIRST_LOOPING_WORLD + ((step - FIRST_LOOPING_WORLD) % (WORLDS.length - FIRST_LOOPING_WORLD))
}

export type TowerEffect =
  | { kind: 'perfectZone'; add: number }
  | { kind: 'craneSpeed'; mul: number }
  | { kind: 'shield'; count: number }
  | { kind: 'widenNow'; mul: number }
  | { kind: 'autoPerfect'; floors: number }
  | { kind: 'widenOnPerfect'; by: number }

export interface TowerBlessing {
  id: string
  name: string
  rarity: Rarity
  description: string
  maxStacks: number
  effect: TowerEffect
}

/** Run-only power-ups, offered every BALANCE.blessingEvery floors. */
export const TOWER_BLESSINGS: readonly TowerBlessing[] = [
  {
    id: 'quick-dry-cement',
    name: 'Quick-Dry Cement',
    rarity: 'common',
    description: 'Slightly wider Perfect zone',
    maxStacks: 4,
    effect: { kind: 'perfectZone', add: 1 },
  },
  {
    id: 'patient-operator',
    name: 'Patient Operator',
    rarity: 'common',
    description: 'Crane moves 5% slower',
    maxStacks: 5,
    effect: { kind: 'craneSpeed', mul: 0.95 },
  },
  { id: 'safety-net', name: 'Safety Net', rarity: 'rare', description: 'Saves you from one miss (max 3)', maxStacks: 10, effect: { kind: 'shield', count: 1 } },
  { id: 'renovation', name: 'Renovation', rarity: 'rare', description: 'Next floor is 15% wider', maxStacks: 10, effect: { kind: 'widenNow', mul: 1.15 } },
  {
    id: 'magnet-crane',
    name: 'Magnet Crane',
    rarity: 'epic',
    description: 'Next 5 floors are always Perfect',
    maxStacks: 5,
    effect: { kind: 'autoPerfect', floors: 5 },
  },
  {
    id: 'galactic-architect',
    name: 'Galactic Architect',
    rarity: 'legendary',
    description: 'Every Perfect widens the floor',
    maxStacks: 1,
    effect: { kind: 'widenOnPerfect', by: 4 },
  },
]
