import type { Actor, ActorKind } from './art/actors'
import { W } from './art/size'

/** What can pass by in each world, same order as WORLDS. Repeats are more likely. */
const PASSERS_BY: readonly (readonly ActorKind[])[] = [
  ['bird', 'bird', 'butterfly', 'balloon'],
  ['blue', 'bird', 'balloon'],
  ['bird', 'heli', 'plane'],
  ['plane', 'balloon'],
  ['ufo', 'ufo', 'sat'],
  ['alien', 'alien', 'astro'],
  ['alien', 'car', 'alien'],
  ['alien', 'ufo'],
  ['alien', 'astro'],
  ['alien', 'ufo'],
  ['alien', 'astro'],
  ['alien', 'car'],
]

/** Pixels per second. */
const SPEED: Record<ActorKind, number> = {
  bird: 42,
  blue: 42,
  butterfly: 20,
  balloon: 12,
  plane: 58,
  heli: 36,
  ufo: 62,
  sat: 18,
  astro: 14,
  car: 80,
  alien: 75,
}
/** How strongly and how fast each one bobs up and down. */
const BOB: Partial<Record<ActorKind, [size: number, rate: number]>> = { butterfly: [26, 7], ufo: [16, 3], balloon: [5, 1.2], astro: [5, 1.5] }

/** An alien waits this long before it gets a shock on its own. */
const ALIEN_PATIENCE = 2.2
const ALIEN_FLEES_AFTER = 1.2

interface LiveActor extends Actor {
  /** Where an alien stops to watch, and for how long it has been there. */
  watchX?: number
  watched?: number
}

/** Birds, UFOs and curious aliens drifting past the tower. Purely decorative. */
export class Ambient {
  readonly actors: LiveActor[] = []
  private nextIn = 0.8

  update(dt: number, world: number): void {
    this.nextIn -= dt
    if (this.nextIn <= 0) {
      this.spawn(world)
      this.nextIn = 2.2 + Math.random() * 2.4
    }
    for (const a of this.actors) {
      this.move(a, dt)
      // Left over from the world below (a balloon on the moon): hurry off screen.
      if (!PASSERS_BY[world]!.includes(a.kind)) a.x += a.dir * 90 * dt
    }
    for (let i = this.actors.length - 1; i >= 0; i--) {
      const a = this.actors[i]!
      if (a.x < -90 || a.x > W + 90 || a.y < -70) this.actors.splice(i, 1)
    }
  }

  /** A floor just landed: every alien watching the tower jumps. */
  startle(): void {
    for (const a of this.actors) if (a.watched && !a.shock) a.shock = 0.01
  }

  /** The thief gives up and joins the others on their way out. */
  chaseAway(alien: Actor): void {
    this.actors.push({ ...alien, watchX: alien.x, watched: 1, shock: 0.01 })
  }

  private spawn(world: number): void {
    const pool = PASSERS_BY[world]!
    const kind = pool[Math.floor(Math.random() * pool.length)]!
    const dir = Math.random() < 0.5 ? 1 : -1
    const x = dir > 0 ? -34 : W + 34
    const y = 80 + Math.random() * 130
    if (kind === 'bird' || kind === 'blue') {
      ;[0, -10, 9].forEach((dy, i) => this.actors.push({ kind, x: x - dir * i * 17, y: y + dy, dir, t: i * 0.13 }))
    } else if (kind === 'alien') {
      if (this.actors.some((a) => a.kind === 'alien')) return
      this.actors.push({ kind, x, y: 190 + Math.random() * 40, dir, t: 0, species: Math.floor(Math.random() * 3), watchX: dir > 0 ? 34 : W - 34 })
    } else {
      this.actors.push({ kind, x, y: kind === 'butterfly' ? 265 + Math.random() * 40 : y, dir, t: 0, beam: kind === 'ufo' && Math.random() < 0.6 })
    }
  }

  private move(a: LiveActor, dt: number): void {
    a.t += dt
    if (a.watchX === undefined) {
      const [size, rate] = BOB[a.kind] ?? [5, 2]
      a.x += a.dir * SPEED[a.kind] * dt
      a.y += Math.sin(a.t * rate) * size * dt
      return
    }
    if (a.shock) {
      a.shock += dt
      if (a.shock > ALIEN_FLEES_AFTER) {
        a.y -= (a.shock - 1.1) * 900 * dt
        a.x -= a.dir * 60 * dt
      }
    } else if (a.watched) {
      a.watched += dt
      a.y += Math.sin(a.t * 4) * 6 * dt
      if (a.watched > ALIEN_PATIENCE) a.shock = 0.01
    } else {
      a.x += a.dir * SPEED.alien * dt
      if ((a.watchX - a.x) * a.dir <= 0) {
        a.x = a.watchX
        a.watched = 0.01
      }
    }
  }
}
