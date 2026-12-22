import { reactive, watch } from 'vue'
import { account } from './account'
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

/** Signed in: the account's name, the same one the leaderboard shows. Otherwise this device's name, or "Guest". */
export function playerLabel(): string {
  return account.user?.displayName || profile.displayName || 'Guest'
}
