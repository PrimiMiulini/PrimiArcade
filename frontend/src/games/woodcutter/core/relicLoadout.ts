import { RELIC_SLOTS } from '../config/relics'

/** Equipped Relic ids by slot; null is an empty slot. Always RELIC_SLOTS long. */
export type RelicLoadout = (string | null)[]

export function emptyLoadout(): RelicLoadout {
  return Array.from({ length: RELIC_SLOTS }, () => null)
}

/** Cleans a stored loadout: right length, only owned Relics, no duplicates. */
export function sanitizeLoadout(raw: unknown, owned: readonly string[]): RelicLoadout {
  const out = emptyLoadout()
  if (!Array.isArray(raw)) return out
  const seen = new Set<string>()
  for (let i = 0; i < RELIC_SLOTS; i++) {
    const id = raw[i]
    if (typeof id === 'string' && owned.includes(id) && !seen.has(id)) {
      out[i] = id
      seen.add(id)
    }
  }
  return out
}

export type EquipError = 'not-owned' | 'bad-slot' | 'duplicate'

/**
 * Puts a Relic in a slot. Equipping one that sits in another slot moves it
 * there instead of duplicating it. Returns the new loadout or the reason it
 * was refused; the input is never changed.
 */
export function equipRelic(loadout: RelicLoadout, slot: number, id: string, owned: readonly string[]): RelicLoadout | EquipError {
  if (!Number.isInteger(slot) || slot < 0 || slot >= RELIC_SLOTS) return 'bad-slot'
  if (!owned.includes(id)) return 'not-owned'
  const next = [...loadout]
  const current = next.indexOf(id)
  if (current === slot) return next
  if (current >= 0) next[current] = null
  next[slot] = id
  return new Set(next.filter(Boolean)).size === next.filter(Boolean).length ? next : 'duplicate'
}

export function unequipRelic(loadout: RelicLoadout, slot: number): RelicLoadout {
  const next = [...loadout]
  if (slot >= 0 && slot < next.length) next[slot] = null
  return next
}
