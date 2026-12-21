import { watch } from 'vue'
import { audioContext } from './sfx'
import { settings } from './settings'

/**
 * A short original chiptune loop for The Forgotten Woods, played with Web
 * Audio oscillators (no audio files). There is only ever one loop: starting
 * it again while it plays does nothing, so restarts can't stack music.
 */

const BPM = 126
const STEP = 60 / BPM / 4 // sixteenth note, seconds
const LOOKAHEAD_S = 0.12
const TICK_MS = 30

// 4 bars x 16 steps. Note numbers are MIDI; 0 = rest.
const LEAD = [
  69, 0, 72, 0, 76, 0, 74, 72, 69, 0, 67, 0, 69, 0, 0, 0,
  69, 0, 72, 0, 76, 0, 79, 76, 74, 0, 72, 0, 74, 0, 0, 0,
  76, 0, 74, 0, 72, 0, 69, 72, 74, 0, 72, 0, 69, 0, 67, 0,
  64, 0, 67, 0, 69, 0, 72, 0, 69, 0, 0, 0, 0, 0, 0, 0,
]
const BASS = [
  45, 0, 0, 45, 0, 0, 52, 0, 45, 0, 0, 45, 0, 0, 52, 0,
  41, 0, 0, 41, 0, 0, 48, 0, 41, 0, 0, 41, 0, 0, 48, 0,
  43, 0, 0, 43, 0, 0, 50, 0, 43, 0, 0, 43, 0, 0, 50, 0,
  40, 0, 0, 40, 0, 0, 47, 0, 45, 0, 0, 45, 0, 0, 52, 0,
]

const freq = (midi: number) => 440 * 2 ** ((midi - 69) / 12)

let timer: number | undefined
let master: GainNode | null = null
let nextTime = 0
let step = 0
/** True between startMusic() and stopMusic(), even while the context is still waking up. */
let wanted = false

function targetVolume(): number {
  return settings.muted ? 0 : (settings.musicVolume / 100) * 0.18
}

watch(
  () => [settings.muted, settings.musicVolume],
  () => {
    const c = audioContext()
    if (master && c) master.gain.setTargetAtTime(targetVolume(), c.currentTime, 0.05)
  },
)

function note(c: AudioContext, midi: number, at: number, length: number, type: OscillatorType, gain: number) {
  if (!master) return
  const osc = c.createOscillator()
  const g = c.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq(midi), at)
  g.gain.setValueAtTime(gain, at)
  g.gain.exponentialRampToValueAtTime(0.0001, at + length)
  osc.connect(g).connect(master)
  osc.start(at)
  osc.stop(at + length + 0.02)
}

function schedule() {
  const c = audioContext()
  if (!c) return
  while (nextTime < c.currentTime + LOOKAHEAD_S) {
    const lead = LEAD[step]!
    const bass = BASS[step]!
    if (lead) note(c, lead, nextTime, STEP * 1.8, 'square', 0.35)
    if (bass) note(c, bass, nextTime, STEP * 2.5, 'triangle', 0.8)
    nextTime += STEP
    step = (step + 1) % LEAD.length
  }
}

export function isMusicPlaying(): boolean {
  return timer !== undefined
}

/** Starts the loop (after a user gesture). Does nothing if it is already playing. */
export function startMusic(): void {
  wanted = true
  if (timer !== undefined) return
  const c = audioContext()
  if (!c) return
  if (c.state !== 'running') {
    // Browsers wake audio asynchronously after a gesture; start once it is running.
    void c.resume().then(() => {
      if (wanted && timer === undefined && c.state === 'running') startMusic()
    })
    return
  }
  master = c.createGain()
  master.gain.value = targetVolume()
  master.connect(c.destination)
  nextTime = c.currentTime + 0.05
  timer = window.setInterval(schedule, TICK_MS)
  schedule()
}

export function stopMusic(): void {
  wanted = false
  if (timer === undefined) return
  window.clearInterval(timer)
  timer = undefined
  const c = audioContext()
  const m = master
  master = null
  if (c && m) {
    m.gain.setTargetAtTime(0, c.currentTime, 0.05)
    window.setTimeout(() => m.disconnect(), 300)
  }
}
