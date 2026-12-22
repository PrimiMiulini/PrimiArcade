import { settings } from './settings'

/**
 * Tiny synthesized sound effects (Web Audio oscillators, no audio files).
 * They are original; recorded sounds could replace them later behind the
 * same `playSfx` names. Audio starts only after a user gesture.
 */

export type SfxName = 'chop' | 'branch' | 'hit' | 'stage' | 'record' | 'click' | 'shield' | 'drop' | 'land' | 'perfect' | 'float' | 'alarm' | 'wind' | 'quake'

interface Note {
  freq: number
  endFreq?: number
  duration: number
  type: OscillatorType
  gain: number
  delay?: number
}

const SOUNDS: Record<SfxName, Note[]> = {
  chop: [{ freq: 180, endFreq: 90, duration: 0.07, type: 'square', gain: 0.25 }],
  branch: [
    { freq: 180, endFreq: 90, duration: 0.07, type: 'square', gain: 0.25 },
    { freq: 520, endFreq: 300, duration: 0.06, type: 'triangle', gain: 0.15, delay: 0.03 },
  ],
  hit: [
    { freq: 220, endFreq: 40, duration: 0.45, type: 'sawtooth', gain: 0.3 },
    { freq: 110, endFreq: 30, duration: 0.5, type: 'square', gain: 0.2, delay: 0.05 },
  ],
  stage: [
    { freq: 523, duration: 0.08, type: 'square', gain: 0.15 },
    { freq: 659, duration: 0.08, type: 'square', gain: 0.15, delay: 0.08 },
    { freq: 784, duration: 0.14, type: 'square', gain: 0.15, delay: 0.16 },
  ],
  record: [
    { freq: 659, duration: 0.1, type: 'square', gain: 0.15 },
    { freq: 784, duration: 0.1, type: 'square', gain: 0.15, delay: 0.1 },
    { freq: 1047, duration: 0.25, type: 'square', gain: 0.15, delay: 0.2 },
  ],
  click: [{ freq: 880, duration: 0.03, type: 'square', gain: 0.08 }],
  drop: [{ freq: 420, endFreq: 180, duration: 0.16, type: 'triangle', gain: 0.12 }],
  land: [
    { freq: 130, endFreq: 60, duration: 0.1, type: 'square', gain: 0.22 },
    { freq: 70, endFreq: 40, duration: 0.14, type: 'triangle', gain: 0.3 },
  ],
  perfect: [
    { freq: 523, duration: 0.09, type: 'square', gain: 0.12 },
    { freq: 784, duration: 0.18, type: 'triangle', gain: 0.22, delay: 0.05 },
  ],
  float: [{ freq: 260, endFreq: 700, duration: 0.5, type: 'triangle', gain: 0.12 }],
  alarm: [
    { freq: 740, duration: 0.12, type: 'square', gain: 0.12 },
    { freq: 554, duration: 0.12, type: 'square', gain: 0.12, delay: 0.15 },
    { freq: 740, duration: 0.12, type: 'square', gain: 0.12, delay: 0.3 },
  ],
  wind: [
    { freq: 240, endFreq: 620, duration: 0.9, type: 'triangle', gain: 0.12 },
    { freq: 560, endFreq: 260, duration: 1.1, type: 'triangle', gain: 0.1, delay: 0.6 },
  ],
  quake: [
    { freq: 58, endFreq: 34, duration: 1.8, type: 'sawtooth', gain: 0.28 },
    { freq: 43, endFreq: 30, duration: 1.8, type: 'square', gain: 0.2 },
    { freq: 90, endFreq: 40, duration: 0.5, type: 'sawtooth', gain: 0.2, delay: 0.6 },
    { freq: 80, endFreq: 36, duration: 0.5, type: 'sawtooth', gain: 0.2, delay: 1.2 },
  ],
  shield: [{ freq: 300, endFreq: 1200, duration: 0.2, type: 'triangle', gain: 0.2 }],
}

let ctx: AudioContext | null = null

/** The shared AudioContext (null where Web Audio isn't available). */
export function audioContext(): AudioContext | null {
  return context()
}

function context(): AudioContext | null {
  if (ctx) return ctx
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null
  try {
    ctx = new Ctor()
  } catch {
    ctx = null
  }
  return ctx
}

/** Call from a user gesture (tap, key press) so browsers allow sound. */
export function unlockAudio(): void {
  const c = context()
  if (c && c.state === 'suspended') void c.resume()
}

/** `semitones` shifts the pitch, e.g. to climb with a combo. */
export function playSfx(name: SfxName, semitones = 0): void {
  if (settings.muted || settings.sfxVolume <= 0) return
  const c = context()
  if (!c || c.state !== 'running') return
  const volume = settings.sfxVolume / 100
  const now = c.currentTime
  const pitch = 2 ** (semitones / 12)
  for (const note of SOUNDS[name]) {
    const start = now + (note.delay ?? 0)
    const osc = c.createOscillator()
    const gain = c.createGain()
    osc.type = note.type
    osc.frequency.setValueAtTime(note.freq * pitch, start)
    if (note.endFreq) osc.frequency.exponentialRampToValueAtTime(note.endFreq * pitch, start + note.duration)
    gain.gain.setValueAtTime(note.gain * volume, start)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + note.duration)
    osc.connect(gain).connect(c.destination)
    osc.start(start)
    osc.stop(start + note.duration + 0.02)
  }
}
