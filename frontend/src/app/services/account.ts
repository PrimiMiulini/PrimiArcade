/**
 * Optional online account. Guests never need one: without a login every
 * online feature simply stays off and the game keeps saving locally.
 *
 * The login token is kept in localStorage so it survives reloads. That is
 * the usual trade-off for a static SPA: any script running on the page could
 * read it, so the app ships no third-party scripts.
 */
import { reactive } from 'vue'
import { apiRequest, setTokenSource, setUnauthorizedHandler, type ApiResult } from './api'
import { isRecord, readJson, writeJson } from './storage'

export interface AccountUser {
  id: number
  username: string
  displayName: string
}

interface StoredAccount {
  token: string | null
  user: AccountUser | null
}

const ACCOUNT_KEY = 'account'

function parseAccount(raw: unknown): StoredAccount {
  if (!isRecord(raw) || typeof raw.token !== 'string' || !isRecord(raw.user)) return { token: null, user: null }
  const u = raw.user
  if (typeof u.id !== 'number' || typeof u.username !== 'string' || typeof u.displayName !== 'string') return { token: null, user: null }
  return { token: raw.token, user: { id: u.id, username: u.username, displayName: u.displayName } }
}

export const account = reactive<StoredAccount>(parseAccount(readJson(ACCOUNT_KEY)))

function save() {
  writeJson(ACCOUNT_KEY, { token: account.token, user: account.user })
}

function clearLocal() {
  account.token = null
  account.user = null
  save()
}

setTokenSource(() => account.token)
// A rejected token means the login expired or was revoked elsewhere.
setUnauthorizedHandler(clearLocal)

export function isSignedIn(): boolean {
  return account.token !== null && account.user !== null
}

interface AuthResponse {
  token: string
  user: AccountUser
}

function adopt(res: ApiResult<AuthResponse>): ApiResult<AuthResponse> {
  if (res.ok) {
    account.token = res.data.token
    account.user = { id: res.data.user.id, username: res.data.user.username, displayName: res.data.user.displayName }
    save()
  }
  return res
}

export async function register(username: string, password: string, displayName?: string) {
  return adopt(await apiRequest<AuthResponse>('POST', '/auth/register', { username, password, ...(displayName ? { displayName } : {}) }))
}

export async function login(username: string, password: string) {
  return adopt(await apiRequest<AuthResponse>('POST', '/auth/login', { username, password }))
}

/** Signs out here even if the server can't be reached (the token then just expires). */
export async function logout(): Promise<void> {
  if (account.token) await apiRequest('POST', '/auth/logout')
  clearLocal()
}

/** Re-checks the stored login (e.g. on app start); clears it if the server says it's no longer valid. */
export async function refreshAccount(): Promise<void> {
  if (!account.token) return
  const res = await apiRequest<{ user: AccountUser }>('GET', '/auth/me')
  if (res.ok) {
    account.user = res.data.user
    save()
  }
}
