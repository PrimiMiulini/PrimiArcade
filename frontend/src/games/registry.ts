/**
 * Arcade game metadata. Only Woodcutter is playable; the others are listed
 * as "coming soon" teasers and have no route or code behind them.
 */
export interface GameMeta {
  slug: string
  name: string
  tagline: string
  description: string
  route: string
}

export const woodcutter: GameMeta = {
  slug: 'woodcutter',
  name: 'Woodcutter',
  tagline: 'Chop fast. Dodge the branches.',
  description:
    'Chop the tree from the left or right. Switch sides before a branch comes down on your head, and keep chopping to refill the clock.',
  route: '/play/woodcutter',
}

export const comingSoon: ReadonlyArray<{ name: string; hint: string }> = [
  { name: 'Sky Hop', hint: 'Platform jumper' },
  { name: 'Tower Up', hint: 'Stacking game' },
  { name: 'Astro Dodge', hint: 'Space dodger' },
]
