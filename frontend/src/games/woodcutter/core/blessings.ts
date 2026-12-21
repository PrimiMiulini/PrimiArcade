import { RARITIES, RARITY_WEIGHTS, type BlessingDef } from '../config/blessings'
import { weightedIndex, type Rng } from './rng'

/**
 * Rolls a Blessing offer: each card first rolls a rarity by weight, then a
 * Blessing of that rarity. Cards in one offer are all different, and
 * Blessings already at their stack limit are never offered. If a rarity has
 * nothing left, the card falls back to any available Blessing.
 */
export function rollOffer(
  pool: readonly BlessingDef[],
  stacks: Readonly<Record<string, number>>,
  count: number,
  rng: Rng,
): BlessingDef[] {
  const available = pool.filter((b) => (stacks[b.id] ?? 0) < b.maxStacks)
  const offer: BlessingDef[] = []
  const weights = RARITIES.map((r) => RARITY_WEIGHTS[r])
  while (offer.length < count) {
    const remaining = available.filter((b) => !offer.includes(b))
    if (remaining.length === 0) break
    const rarity = RARITIES[weightedIndex(weights, rng)]!
    const ofRarity = remaining.filter((b) => b.rarity === rarity)
    const from = ofRarity.length > 0 ? ofRarity : remaining
    offer.push(from[Math.floor(rng() * from.length)]!)
  }
  return offer
}
