import { reactive, watch } from 'vue'
import { clampNumber, isRecord, readJson, writeJson } from './storage'

export interface Settings {
  musicVolume: number // 0..100
  sfxVolume: number // 0..100
  muted: boolean
  crtEffects: boolean
  reducedMotion: boolean
}

const SETTINGS_KEY = 'settings'

function prefersReducedMotion(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}

export function defaultSettings(): Settings {
  return {
    musicVolume: 60,
    sfxVolume: 80,
    muted: false,
    crtEffects: true,
    reducedMotion: prefersReducedMotion(),
  }
}

/** Turns whatever is in storage into valid settings, keeping good fields and defaulting bad ones. */
export function parseSettings(raw: unknown): Settings {
  const d = defaultSettings()
  if (!isRecord(raw)) return d
  return {
    musicVolume: Math.round(clampNumber(raw.musicVolume, 0, 100, d.musicVolume)),
    sfxVolume: Math.round(clampNumber(raw.sfxVolume, 0, 100, d.sfxVolume)),
    muted: typeof raw.muted === 'boolean' ? raw.muted : d.muted,
    crtEffects: typeof raw.crtEffects === 'boolean' ? raw.crtEffects : d.crtEffects,
    reducedMotion: typeof raw.reducedMotion === 'boolean' ? raw.reducedMotion : d.reducedMotion,
  }
}

/** App-wide settings. A plain reactive object is enough here; Pinia isn't needed yet. */
export const settings = reactive<Settings>(parseSettings(readJson(SETTINGS_KEY)))

export function resetSettings(): void {
  Object.assign(settings, defaultSettings())
}

watch(settings, (value) => writeJson(SETTINGS_KEY, { ...value }), { deep: true })

/** Mirrors visual settings onto <html> so CSS can react to them. */
export function applySettingsToDocument(): void {
  const root = document.documentElement
  watch(
    () => [settings.crtEffects, settings.reducedMotion] as const,
    ([crt, reduced]) => {
      root.dataset.crt = crt ? 'on' : 'off'
      root.dataset.reducedMotion = reduced ? 'on' : 'off'
    },
    { immediate: true },
  )
}
