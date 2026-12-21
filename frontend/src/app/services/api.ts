/**
 * Thin client for the PRIMI ARCADE API.
 *
 * Every call resolves to an ApiResult and never throws, so a missing or
 * broken server can only ever turn online features off; guest play keeps
 * working. When VITE_API_URL is unset the build is offline-only and no
 * request is ever made.
 */
import { isRecord } from './storage'

export type ApiErrorCode =
  | 'disabled' // this build has no API URL
  | 'offline' // network error or timeout
  | 'unauthorized'
  | 'rate_limited'
  | 'invalid'
  | 'conflict'
  | 'not_found'
  | 'server'
  | string

export interface ApiFailure {
  ok: false
  status: number
  code: ApiErrorCode
  message: string
  fields?: Record<string, string>
}

export type ApiResult<T> = { ok: true; status: number; data: T } | ApiFailure

const TIMEOUT_MS = 8000

export function apiBaseUrl(): string {
  return (import.meta.env.VITE_API_URL ?? '').trim().replace(/\/+$/, '')
}

export function apiEnabled(): boolean {
  return apiBaseUrl() !== ''
}

/** Token getter set by the account service, so this module has no state of its own. */
let tokenSource: () => string | null = () => null
export function setTokenSource(fn: () => string | null): void {
  tokenSource = fn
}

/** Called on any 401 from a request that sent a token (expired or revoked login). */
let onUnauthorized: () => void = () => {}
export function setUnauthorizedHandler(fn: () => void): void {
  onUnauthorized = fn
}

function failure(status: number, code: ApiErrorCode, message: string, fields?: Record<string, string>): ApiFailure {
  return fields ? { ok: false, status, code, message, fields } : { ok: false, status, code, message }
}

function fromStatus(status: number): ApiErrorCode {
  if (status === 401) return 'unauthorized'
  if (status === 404) return 'not_found'
  if (status === 409) return 'conflict'
  if (status === 422 || status === 400) return 'invalid'
  if (status === 429) return 'rate_limited'
  return 'server'
}

export async function apiRequest<T>(method: 'GET' | 'POST' | 'PUT', path: string, body?: unknown): Promise<ApiResult<T>> {
  if (!apiEnabled()) return failure(0, 'disabled', 'Online features are off in this build.')
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const token = tokenSource()
  if (token) headers.Authorization = `Bearer ${token}`

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  let res: Response
  try {
    res = await fetch(apiBaseUrl() + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    })
  } catch {
    return failure(0, 'offline', "Couldn't reach the server.")
  } finally {
    clearTimeout(timer)
  }

  let json: unknown = undefined
  if (res.status !== 204) {
    try {
      json = await res.json()
    } catch {
      json = undefined
    }
  }
  if (res.ok) return { ok: true, status: res.status, data: json as T }

  if (res.status === 401 && token) onUnauthorized()
  const err = isRecord(json) && isRecord(json.error) ? json.error : {}
  const code = typeof err.code === 'string' ? err.code : fromStatus(res.status)
  const message = typeof err.message === 'string' ? err.message : `Server error (${res.status}).`
  const fields = isRecord(err.fields) ? (Object.fromEntries(Object.entries(err.fields).filter(([, v]) => typeof v === 'string')) as Record<string, string>) : undefined
  return failure(res.status, code, message, fields)
}
