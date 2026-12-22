import { isSignedIn } from './account'
import { apiEnabled, apiRequest, type ApiFailure } from './api'

/**
 * Online scores, the same way for every game: a run ticket before play, the
 * score afterwards, and a leaderboard. When the player is a guest, the build
 * is offline, or the server is down, these calls report why and the game
 * carries on with local records only.
 */

export type SubmitStatus =
  | { kind: 'off' } // offline build: say nothing
  | { kind: 'guest' }
  | { kind: 'pending' }
  | { kind: 'saved'; rank: number; personalBest: number; newBest: boolean }
  | { kind: 'rejected'; message: string }
  | { kind: 'failed'; message: string }

interface SubmitResponse {
  accepted: boolean
  rank: number
  personalBest: number
  newBest: boolean
}

export interface LeaderboardEntry {
  rank: number
  displayName: string
  username: string
  score: number
  chops: number | null
  stage: number | null
  characterId: string | null
  achievedAt: string | null
}

export interface Leaderboard {
  entries: LeaderboardEntry[]
  me: { rank: number; score: number } | null
}

/** `slug` is the game's name in the API, the same as in games/registry.ts. */
export function createScoreboard(slug: string) {
  /** The server must hand out a ticket before a run for its score to count. */
  let ticket: Promise<string | null> | null = null

  return {
    prepare(): void {
      if (!apiEnabled() || !isSignedIn()) {
        ticket = null
        return
      }
      ticket = apiRequest<{ runId: string }>('POST', `/games/${slug}/runs`).then((r) => (r.ok ? r.data.runId : null))
    },

    async submit(run: Record<string, unknown>): Promise<SubmitStatus> {
      if (!apiEnabled()) return { kind: 'off' }
      if (!isSignedIn()) return { kind: 'guest' }
      const pending = ticket
      ticket = null
      const runId = pending ? await pending : null
      if (!runId) return { kind: 'failed', message: "Couldn't reach the server before this run, so its score stays on this device only." }
      const res = await apiRequest<SubmitResponse>('POST', '/scores', { runId, ...run })
      if (res.ok) return { kind: 'saved', rank: res.data.rank, personalBest: res.data.personalBest, newBest: res.data.newBest }
      if (res.code === 'implausible_score' || res.code === 'invalid') return { kind: 'rejected', message: res.message }
      return { kind: 'failed', message: describeFailure(res) }
    },
  }
}

export function fetchLeaderboard(slug: string, limit = 20) {
  return apiRequest<Leaderboard>('GET', `/leaderboards/${slug}?limit=${limit}`)
}

export function describeFailure(f: ApiFailure): string {
  switch (f.code) {
    case 'offline':
      return "Couldn't reach the server. Your progress is still saved on this device."
    case 'unauthorized':
      return 'Your sign-in expired. Sign in again from Profile.'
    case 'rate_limited':
      return 'Too many requests. Try again in a minute.'
    default:
      return f.message
  }
}
