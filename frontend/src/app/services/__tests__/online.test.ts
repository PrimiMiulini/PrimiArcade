import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { apiRequest } from '../api'
import { account, isSignedIn, login, logout } from '../account'
import { prepareTowerRun, submitTowerRun } from '@/games/towerup/online'
import { prepareOnlineRun, submitRun } from '@/games/woodcutter/online'
import type { RunSummary } from '@/games/woodcutter/records'

const API = 'http://api.test/api/v1'

function reply(status: number, body?: unknown) {
  return Promise.resolve(new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }))
}

const run: RunSummary = { score: 150, chops: 60, maxCombo: 40, stage: 3, durationMs: 30_000, endReason: 'branch', playedAt: '2026-12-21T10:00:00.000Z' }

let fetchMock: ReturnType<typeof vi.fn>

beforeEach(() => {
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
  vi.stubEnv('VITE_API_URL', API)
  account.token = null
  account.user = null
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('api client', () => {
  it('makes no request at all when the build has no API URL', async () => {
    vi.stubEnv('VITE_API_URL', '')
    const res = await apiRequest('GET', '/games')
    expect(res).toMatchObject({ ok: false, code: 'disabled' })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('turns network errors into an offline result instead of throwing', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))
    expect(await apiRequest('GET', '/games')).toMatchObject({ ok: false, code: 'offline' })
  })

  it('passes server error codes and field messages through', async () => {
    fetchMock.mockReturnValue(reply(422, { error: { code: 'invalid', message: 'Some fields are not valid.', fields: { username: 'Bad' } } }))
    expect(await apiRequest('POST', '/auth/register', {})).toMatchObject({ ok: false, status: 422, code: 'invalid', fields: { username: 'Bad' } })
  })
})

describe('account', () => {
  it('stores the token on login, sends it, and forgets it when the server rejects it', async () => {
    fetchMock.mockReturnValueOnce(reply(200, { token: 'tok', user: { id: 1, username: 'prama', displayName: 'Prama' } }))
    await login('prama', 'correct-horse')
    expect(isSignedIn()).toBe(true)

    fetchMock.mockReturnValueOnce(reply(401, { error: { code: 'unauthorized', message: 'Sign in to do that.' } }))
    await apiRequest('GET', '/auth/me')
    const headers = fetchMock.mock.calls[1]![1].headers as Record<string, string>
    expect(headers.Authorization).toBe('Bearer tok')
    expect(isSignedIn()).toBe(false)
  })

  it('signs out locally even when the server is unreachable', async () => {
    account.token = 'tok'
    account.user = { id: 1, username: 'p', displayName: 'P' }
    fetchMock.mockRejectedValue(new TypeError('offline'))
    await logout()
    expect(isSignedIn()).toBe(false)
  })
})

describe('score submission', () => {
  it('reports guests without calling the server', async () => {
    prepareOnlineRun()
    expect(await submitRun(run, 'axel')).toEqual({ kind: 'guest' })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('sends the run with its ticket and shows the rank', async () => {
    account.token = 'tok'
    account.user = { id: 1, username: 'p', displayName: 'P' }
    fetchMock.mockReturnValueOnce(reply(201, { runId: 'r'.repeat(36) }))
    prepareOnlineRun()
    fetchMock.mockReturnValueOnce(reply(201, { accepted: true, rank: 3, personalBest: 150, newBest: true }))
    expect(await submitRun(run, 'luna')).toEqual({ kind: 'saved', rank: 3, personalBest: 150, newBest: true })
    const sent = JSON.parse(fetchMock.mock.calls[1]![1].body as string)
    expect(sent).toEqual({ runId: 'r'.repeat(36), score: 150, chops: 60, maxCombo: 40, stage: 3, durationMs: 30_000, characterId: 'luna', endReason: 'branch' })
  })

  it('sends a Tower Up run with a Tower Up ticket', async () => {
    account.token = 'tok'
    account.user = { id: 1, username: 'p', displayName: 'P' }
    fetchMock.mockReturnValueOnce(reply(201, { runId: 't'.repeat(36) }))
    prepareTowerRun()
    fetchMock.mockReturnValueOnce(reply(201, { accepted: true, rank: 1, personalBest: 42, newBest: true }))
    const summary = { floors: 42, perfects: 20, maxCombo: 9, durationMs: 90_000, playedAt: run.playedAt }
    expect((await submitTowerRun(summary, 44)).kind).toBe('saved')
    expect(fetchMock.mock.calls[0]![0]).toBe(`${API}/games/tower-up/runs`)
    expect(JSON.parse(fetchMock.mock.calls[1]![1].body as string)).toEqual({ runId: 't'.repeat(36), floors: 42, drops: 44, maxCombo: 9, durationMs: 90_000 })
  })

  it('keeps the run local when no ticket could be had', async () => {
    account.token = 'tok'
    account.user = { id: 1, username: 'p', displayName: 'P' }
    fetchMock.mockRejectedValue(new TypeError('offline'))
    prepareOnlineRun()
    expect((await submitRun(run, 'axel')).kind).toBe('failed')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
