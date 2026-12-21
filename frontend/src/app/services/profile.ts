import { reactive, watch } from 'vue'
import { isRecord, readJson, writeJson } from './storage'

export const NAME_MAX_LENGTH = 16
const PROFILE_KEY = 'profile'

export interface GuestProfile {
  displayName: string
}

/** Trims, collapses spaces and caps length. Returns '' for names that end up empty. */
export function sanitizeName(input: string): string {
  return input.replace(/\s+/g, ' ').trim().slice(0, NAME_MAX_LENGTH)
}

export function parseProfile(raw: unknown): GuestProfile {
  const name = isRecord(raw) && typeof raw.displayName === 'string' ? sanitizeName(raw.displayName) : ''
  return { displayName: name }
}

export const profile = reactive<GuestProfile>(parseProfile(readJson(PROFILE_KEY)))

watch(profile, (value) => writeJson(PROFILE_KEY, { ...value }), { deep: true })

export function playerLabel(): string {
  return profile.displayName || 'Guest'
}
