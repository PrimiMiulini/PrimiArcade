import { reactive, watch } from 'vue'
import { clampNumber, isRecord, readJson, writeJson } from '@/app/services/storage'
import { getAchievement, type AchievementContext } from './config/achievements'
import { CHARACTERS, DEFAULT_CHARACTER, getCharacter, isCharacterId, type CharacterId } from './config/characters'
import { getBlessing } from './config/blessings'
import { getRelic, isRelicId, RELICS } from './config/relics'
import { checkPurchase, masteryLevel, masterySoul, newAchievements, runRewards, sumRewards, type PurchaseError, type RunRewards } from './core/economy'
import { emptyLoadout, equipRelic, sanitizeLoadout, unequipRelic, type RelicLoadout } from './core/relicLoadout'

/**
 * Permanent Woodcutter progress for a guest: currencies, what the player
 * owns and has chosen, achievements and mastery. Stored as one versioned
 * object so later versions can add fields and read old saves.
 *
 * v1: characters. v2: Relics. v3: Gold, Soul, achievements, mastery.
 * v4: Codex discoveries (Blessings taken at least once).
 * Fields are read one by one, so a missing field just takes its default.
 */

export const PROGRESS_KEY = 'woodcutter:progress'
export const PROGRESS_VERSION = 4
const MAX_CURRENCY = 1_000_000_000

export interface WoodcutterProgress {
  version: number
  gold: number
  soul: number
  ownedCharacters: CharacterId[]
  selectedCharacter: CharacterId
  ownedRelics: string[]
  equippedRelics: RelicLoadout
  /** Achievement id -> ISO time it unlocked. */
  achievements: Record<string, string>
  /** Character id -> lifetime chops with that character. */
  mastery: Record<string, number>
  /** Blessings taken at least once, for the Codex. */
  discoveredBlessings: string[]
}

export function defaultProgress(): WoodcutterProgress {
  return {
    version: PROGRESS_VERSION,
    gold: 0,
    soul: 0,
    ownedCharacters: [DEFAULT_CHARACTER],
    selectedCharacter: DEFAULT_CHARACTER,
    ownedRelics: [],
    equippedRelics: emptyLoadout(),
    achievements: {},
    mastery: {},
    discoveredBlessings: [],
  }
}

function uniqueIds<T>(raw: unknown, valid: (v: unknown) => v is T): T[] {
  if (!Array.isArray(raw)) return []
  return [...new Set(raw.filter(valid))]
}

const count = (v: unknown) => Math.floor(clampNumber(v, 0, MAX_CURRENCY, 0))

export function parseProgress(raw: unknown): WoodcutterProgress {
  const d = defaultProgress()
  if (!isRecord(raw)) return d
  const owned = uniqueIds(raw.ownedCharacters, isCharacterId)
  if (!owned.includes(DEFAULT_CHARACTER)) owned.unshift(DEFAULT_CHARACTER)
  const selected = isCharacterId(raw.selectedCharacter) && owned.includes(raw.selectedCharacter) ? raw.selectedCharacter : DEFAULT_CHARACTER
  const ownedRelics = uniqueIds(raw.ownedRelics, isRelicId)
  const achievements: Record<string, string> = {}
  if (isRecord(raw.achievements)) {
    for (const [id, at] of Object.entries(raw.achievements)) {
      if (getAchievement(id) && typeof at === 'string' && !Number.isNaN(Date.parse(at))) achievements[id] = at
    }
  }
  const mastery: Record<string, number> = {}
  if (isRecord(raw.mastery)) {
    for (const [id, xp] of Object.entries(raw.mastery)) if (isCharacterId(id)) mastery[id] = count(xp)
  }
  return {
    version: PROGRESS_VERSION,
    gold: count(raw.gold),
    soul: count(raw.soul),
    ownedCharacters: owned,
    selectedCharacter: selected,
    ownedRelics,
    equippedRelics: sanitizeLoadout(raw.equippedRelics, ownedRelics),
    achievements,
    mastery,
    discoveredBlessings: uniqueIds(raw.discoveredBlessings, (v): v is string => typeof v === 'string' && getBlessing(v) !== undefined),
  }
}

export const progress = reactive<WoodcutterProgress>(parseProgress(readJson(PROGRESS_KEY)))

watch(progress, (value) => writeJson(PROGRESS_KEY, JSON.parse(JSON.stringify(value))), { deep: true })

/** Replaces progress with the default (used by "reset data", after confirmation). */
export function resetProgress(): void {
  Object.assign(progress, defaultProgress())
}

/**
 * Playtest mode (open the game with ?playtest in the URL) lets developers try
 * every character and Relic before they are earned. It is not shown in the UI.
 */
export function isPlaytest(): boolean {
  try {
    return new URLSearchParams(window.location.search).has('playtest')
  } catch {
    return false
  }
}

export function ownsCharacter(id: CharacterId): boolean {
  return isPlaytest() || progress.ownedCharacters.includes(id)
}

export function selectCharacter(id: CharacterId): boolean {
  if (!ownsCharacter(id)) return false
  progress.selectedCharacter = id
  return true
}

/** Relics the player can equip (all of them in playtest mode). */
export function ownedRelicIds(): string[] {
  return isPlaytest() ? RELICS.map((r) => r.id) : progress.ownedRelics
}

export function ownsRelic(id: string): boolean {
  return ownedRelicIds().includes(id)
}

/** Equips a Relic. Only call while no run is in progress. Returns false if refused. */
export function equip(slot: number, id: string): boolean {
  const result = equipRelic(progress.equippedRelics, slot, id, ownedRelicIds())
  if (typeof result === 'string') return false
  progress.equippedRelics = result
  return true
}

export function unequip(slot: number): void {
  progress.equippedRelics = unequipRelic(progress.equippedRelics, slot)
}

/** The Relics a new run starts with: equipped and still owned. */
export function activeRelicIds(): string[] {
  return sanitizeLoadout(progress.equippedRelics, ownedRelicIds()).filter((id): id is string => id !== null)
}

/** The character to play with: the selection if still owned, else Axel. */
export function activeCharacterId(): CharacterId {
  return ownsCharacter(progress.selectedCharacter) ? progress.selectedCharacter : DEFAULT_CHARACTER
}

// ---- Economy ----

export interface UnlockedAchievement {
  id: string
  name: string
  reward: { soul: number; gold: number; relicName: string | null }
}

/** Unlocks any newly met achievements and pays their rewards (each only once, ever). */
function unlockAchievements(ctx: AchievementContext, now: string): UnlockedAchievement[] {
  const out: UnlockedAchievement[] = []
  for (const id of newAchievements(progress.achievements, ctx)) {
    const a = getAchievement(id)!
    progress.achievements[id] = now
    const r = sumRewards([a.reward])
    progress.soul = Math.min(MAX_CURRENCY, progress.soul + r.soul)
    progress.gold = Math.min(MAX_CURRENCY, progress.gold + r.gold)
    for (const relicId of r.relicIds) if (!progress.ownedRelics.includes(relicId)) progress.ownedRelics.push(relicId)
    const relicName = a.reward.relicId ? (getRelic(a.reward.relicId)?.name ?? null) : null
    out.push({ id, name: a.name, reward: { soul: r.soul, gold: r.gold, relicName } })
  }
  return out
}

export interface FinishedRun {
  characterId: CharacterId
  score: number
  chops: number
  maxCombo: number
  stage: number
  goldMultiplier: number
  relicsEquipped: number
  tookLegendary: boolean
  /** Ids of Blessings taken this run. */
  blessingIds?: string[]
  /** Lifetime totals from the records, after this run. */
  totalRuns: number
  totalChops: number
}

export interface Settlement {
  rewards: RunRewards
  achievements: UnlockedAchievement[]
  mastery: { characterId: string; xp: number; levelBefore: number; levelAfter: number; soul: number }
  /** Totals paid, including achievements and mastery. */
  goldEarned: number
  soulEarned: number
}

/**
 * Pays out a finished run: Gold per chop, score milestones (once each),
 * mastery, and achievements. The host calls this exactly once per run.
 */
export function settleRun(run: FinishedRun, now = new Date().toISOString()): Settlement {
  const goldBefore = progress.gold
  const soulBefore = progress.soul
  const rewards = runRewards(run.score, run.chops, run.goldMultiplier)
  progress.gold = Math.min(MAX_CURRENCY, progress.gold + rewards.gold)
  progress.soul = Math.min(MAX_CURRENCY, progress.soul + rewards.soul)

  for (const id of run.blessingIds ?? []) {
    if (getBlessing(id) && !progress.discoveredBlessings.includes(id)) progress.discoveredBlessings.push(id)
  }

  const xpBefore = progress.mastery[run.characterId] ?? 0
  const xpAfter = xpBefore + run.chops
  progress.mastery[run.characterId] = xpAfter
  const levelBefore = masteryLevel(xpBefore)
  const levelAfter = masteryLevel(xpAfter)
  const mSoul = masterySoul(levelAfter - levelBefore)
  progress.soul = Math.min(MAX_CURRENCY, progress.soul + mSoul)

  const achievements = unlockAchievements(
    {
      score: run.score,
      chops: run.chops,
      maxCombo: run.maxCombo,
      stage: run.stage,
      relicsEquipped: run.relicsEquipped,
      tookLegendary: run.tookLegendary,
      totalRuns: run.totalRuns,
      totalChops: run.totalChops,
      charactersOwned: progress.ownedCharacters.length,
    },
    now,
  )

  return {
    rewards,
    achievements,
    mastery: { characterId: run.characterId, xp: xpAfter, levelBefore, levelAfter, soul: mSoul },
    goldEarned: progress.gold - goldBefore,
    soulEarned: progress.soul - soulBefore,
  }
}

export type BuyResult = { ok: true; achievements: UnlockedAchievement[] } | { ok: false; reason: PurchaseError }

/** Lifetime-only context for achievements that can unlock outside a run (after a purchase). */
function idleContext(): AchievementContext {
  return {
    score: 0,
    chops: 0,
    maxCombo: 0,
    stage: 0,
    relicsEquipped: 0,
    tookLegendary: false,
    totalRuns: 0,
    totalChops: 0,
    charactersOwned: progress.ownedCharacters.length,
  }
}

export function buyCharacter(id: CharacterId): BuyResult {
  const c = getCharacter(id)
  const price = c.id === id && c.priceSoul > 0 ? c.priceSoul : null
  const result = checkPurchase(progress.soul, price, progress.ownedCharacters.includes(id))
  if (typeof result === 'string') return { ok: false, reason: result }
  // Balance and ownership change in one assignment, so a purchase is never half done.
  Object.assign(progress, { soul: result, ownedCharacters: [...progress.ownedCharacters, id] })
  return { ok: true, achievements: unlockAchievements(idleContext(), new Date().toISOString()) }
}

export function buyRelic(id: string): BuyResult {
  const r = getRelic(id)
  const price = r && r.source.kind === 'shop' ? r.source.priceSoul : null
  const result = checkPurchase(progress.soul, price, progress.ownedRelics.includes(id))
  if (typeof result === 'string') return { ok: false, reason: result }
  Object.assign(progress, { soul: result, ownedRelics: [...progress.ownedRelics, id] })
  return { ok: true, achievements: [] }
}

/** Characters sold in the shop (everyone but the free starter). */
export const shopCharacters = CHARACTERS.filter((c) => c.priceSoul > 0)
