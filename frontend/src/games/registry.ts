import { loadTowerRecords } from './towerup/records'
import { loadRecords } from './woodcutter/records'

/** Everything the lobby needs to know about a game in the bowl. */
export interface GameMeta {
  slug: string
  name: string
  tagline: string
  route: string
  /** Best result as short text, or null before the first run. */
  best(): { label: string; value: number } | null
  /** Paints the lobby card (240x300). Loaded only when the lobby shows it. */
  poster(): Promise<(ctx: CanvasRenderingContext2D) => void>
}

export const woodcutter: GameMeta = {
  slug: 'woodcutter',
  name: 'Woodcutter',
  tagline: 'Chop fast. Dodge the branches.',
  route: '/play/woodcutter',
  best() {
    const r = loadRecords()
    return r.totalRuns > 0 ? { label: 'Best', value: r.personalBest } : null
  },
  poster: () => import('./woodcutter/art/poster').then((m) => m.drawWoodcutterPoster),
}

export const towerUp: GameMeta = {
  slug: 'tower-up',
  name: 'Tower Up',
  tagline: 'Stack floors, from the park to the stars.',
  route: '/play/tower-up',
  best() {
    const r = loadTowerRecords()
    return r.totalRuns > 0 ? { label: 'Best floor', value: r.bestFloors } : null
  },
  poster: () => import('./towerup/art/poster').then((m) => m.drawTowerUpPoster),
}

/** Playable games, in lobby order. */
export const games: readonly GameMeta[] = [towerUp, woodcutter]

/** Teasers only: these have no route or code behind them. */
export const comingSoon: ReadonlyArray<{ name: string; hint: string }> = [
  { name: 'Sky Hop', hint: 'Platform jumper' },
  { name: 'Astro Dodge', hint: 'Space dodger' },
]
