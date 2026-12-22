import { fogBank } from './events'
import { cloudBank } from './render'
import { prepareScene } from './scenery'

const WORLD_COUNT = 12
let next = 0
let extras = 0

/**
 * Draws one more picture the climb will need, a few milliseconds of work at a
 * time, so reaching a new world never stops the game. Goes up to world `last`.
 */
export function warmUp(last = WORLD_COUNT - 1): void {
  if (next > last || next >= WORLD_COUNT) return
  // The shared cloud pictures come right after the first world.
  if (next === 1 && extras < 3) {
    if (extras === 0) cloudBank()
    else fogBank(extras === 2)
    extras++
    return
  }
  if (prepareScene(next)) next++
}
