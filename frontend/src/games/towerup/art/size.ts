/** Size of the Tower Up scene in game pixels, before scaling up. */
export const W = 240
export const H = 400
/** Height of one storey. */
export const FLOOR_HEIGHT = 30
/** Screen y of the ground when the camera is at the bottom. */
export const GROUND_Y = 356

let pixelScale = 1
/** Screen pixels per game pixel, set before each frame is drawn. */
export const setPixelScale = (scale: number): void => {
  pixelScale = scale
}
/**
 * Rounds to a real screen pixel. Moving things use this instead of whole game
 * pixels, which are so big on a large screen that slow movement would stutter.
 */
export const snap = (v: number): number => Math.round(v * pixelScale) / pixelScale
