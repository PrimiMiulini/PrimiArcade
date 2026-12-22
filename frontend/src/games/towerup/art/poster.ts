import type { Ctx } from '@/games/shared/pixel'
import { FLOORS_PER_WORLD, worldForFloors } from '../config'
import { storey } from './building'
import { noEffects } from './events'
import { cameraFor, drawFrame, floorY } from './render'

const FLOORS = 3
const WIDTH = 92

/** Lobby card picture (240x300): a young tower in the morning park. */
export function drawTowerUpPoster(c: Ctx): void {
  const camera = cameraFor(FLOORS)
  const y = floorY(FLOORS, camera) - 62
  c.save()
  // The game scene is taller than the card, so show its lower part.
  c.translate(0, -88)
  drawFrame(c, {
    t: 1.3,
    floors: Array.from({ length: FLOORS }, (_, i) => ({ x: 74 + Math.sin(i * 2.3) * 3, width: WIDTH, picture: storey(i, WIDTH) })),
    camera,
    world: worldForFloors(FLOORS),
    previousWorld: null,
    blend: 1,
    progress: FLOORS / FLOORS_PER_WORLD,
    previousProgress: 1,
    actors: [
      { kind: 'bird', x: 46, y: 176, dir: 1, t: 0 },
      { kind: 'bird', x: 66, y: 164, dir: 1, t: 0.2 },
      { kind: 'balloon', x: 205, y: 236, dir: 1, t: 0 },
    ],
    debris: [],
    particles: [],
    craneX: 138,
    hookY: y - 42,
    cargo: { x: 92, width: WIDTH, y, attached: true, picture: storey(FLOORS, WIDTH) },
    sway: 0,
    lean: 0,
    leanHeight: FLOORS,
    effects: noEffects(),
    thief: null,
    stolen: [],
    shake: false,
  })
  c.restore()
}
