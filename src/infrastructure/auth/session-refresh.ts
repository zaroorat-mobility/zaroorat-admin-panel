import axios, { isAxiosError } from 'axios'
import { APP_CONFIG } from '@/app/config'
import { decodeJwtExpiryMs } from '@/infrastructure/auth/token-utils'
import { storage } from '@/infrastructure/storage'
import { useAuthStore, type User } from '@/store/auth.store'
import { parseTokenPair } from './token-utils'
import { toSessionUser, type SessionUserInput } from './session-user'

let refreshPromise: Promise<string | null> | null = null
let syncUserPromise: Promise<User | null> | null = null
let refreshBackoffUntilMs = 0

const REFRESH_LOCK_NAME = 'zaroorat-auth-refresh'
const DEFAULT_TRANSIENT_BACKOFF_MS = 15_000
const MAX_TRANSIENT_BACKOFF_MS = 60_000

function computeTransientBackoffMs(error: unknown): number {
  if (isAxiosError(error)) {
    const retryAfter = error.response?.headers?.['retry-after']
    const parsed = typeof retryAfter === 'string' ? Number.parseInt(retryAfter, 10) : NaN
    if (Number.isFinite(parsed) && parsed > 0) {
      return Math.min(Math.max(parsed * 1000, 5_000), MAX_TRANSIENT_BACKOFF_MS)
    }
  }
  return DEFAULT_TRANSIENT_BACKOFF_MS
}

async function withRefreshLock<T>(task: () => Promise<T>): Promise<T> {
  if (typeof navigator !== 'undefined' && typeof navigator.locks?.request === 'function') {
    return navigator.locks.request(REFRESH_LOCK_NAME, task)
  }
  return task()
}

export interface UserAccessChangeEvent {
  previousUser: User
  nextUser: User
}

type AccessChangeListener = (event: UserAccessChangeEvent) => void
const accessChangeListeners = new Set<AccessChangeListener>()

export function onUserAccessChanged(listener: AccessChangeListener): () => void {
  accessChangeListeners.add(listener)
  return () => {
    accessChangeListeners.delete(listener)
  }
}

function normalizedList(values: readonly string[] | undefined): string {
  return [...new Set(values ?? [])].sort().join('|')
}

export function hasUserAccessChanged(previousUser: User | null, nextUser: User): boolean {
  if (!previousUser || previousUser.id !== nextUser.id) return false
  return (
    previousUser.role !== nextUser.role ||
    normalizedList(previousUser.roles) !== normalizedList(nextUser.roles) ||
    normalizedList(previousUser.permissions) !== normalizedList(nextUser.permissions)
  )
}

function emitUserAccessChanged(previousUser: User | null, nextUser: User): void {
  if (!previousUser || !hasUserAccessChanged(previousUser, nextUser)) return
  for (const listener of accessChangeListeners) {
    try {
      listener({ previousUser, nextUser })
    } catch {
      // Ignore listener errors so auth refresh never aborts
    }
  }
}

type MeEndpointResponse = SessionUserInput | { user: SessionUserInput }

function unwrapSessionUser(data: MeEndpointResponse): SessionUserInput {
  if (data && typeof data === 'object' && 'user' in data && data.user) {
    return data.user
  }
  return data as SessionUserInput
}

function isRefreshFatalFailure(error: unknown): boolean {
  if (!isAxiosError(error)) {
    return error instanceof Error && error.message.includes('Invalid token refresh response')
  }
  const status = error.response?.status
  return status === 400 || status === 401 || status === 403
}

function readStoredString(key: string): string | null {
  return storage.get<string>(key) ?? storage.session.get<string>(key)
}

function readStoredNumber(key: string): number | null {
  return storage.get<number>(key) ?? storage.session.get<number>(key)
}

async function fetchMeWithToken(accessToken: string): Promise<User> {
  const response = await axios.get<MeEndpointResponse>(`${APP_CONFIG.api.baseUrl}/auth/me`, {
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
  })
  const rawUser = unwrapSessionUser(response.data)
  if (!rawUser || !Array.isArray(rawUser.roles)) {
    throw new Error('Invalid /auth/me response payload')
  }
  const previousUser = useAuthStore.getState().user
  const freshUser = toSessionUser(rawUser)
  useAuthStore.getState().setUser(freshUser)
  emitUserAccessChanged(previousUser, freshUser)
  return freshUser
}

/**
 * Fetches `/auth/me` with the active access token and updates Zustand + storage user
 * roles and permissions immediately (deduplicated across concurrent callers).
 * If the access token returns 401 (e.g. TOKEN_STALE after an admin role update),
 * rotates the session cleanly before retrying.
 */
export async function syncAuthenticatedUser(options?: { allowRefresh?: boolean }): Promise<User | null> {
  const allowRefresh = options?.allowRefresh !== false
  const { token, isAuthenticated } = useAuthStore.getState()
  if (!isAuthenticated || !token) return null

  if (!syncUserPromise) {
    syncUserPromise = (async () => {
      try {
        const currentToken = useAuthStore.getState().token
        if (!currentToken) return null
        return await fetchMeWithToken(currentToken)
      } catch (error) {
        if (isAxiosError(error)) {
          const status = error.response?.status
          if (status === 401 && allowRefresh) {
            const newToken = await refreshSession({ force: true, skipUserSync: true })
            if (!newToken) return null
            try {
              return await fetchMeWithToken(newToken)
            } catch (retryError) {
              if (
                isAxiosError(retryError) &&
                (retryError.response?.status === 401 || retryError.response?.status === 403)
              ) {
                useAuthStore.getState().clearCredentials()
              }
              return null
            }
          }
          if (status === 401 || status === 403) {
            useAuthStore.getState().clearCredentials()
          }
        }
        return null
      } finally {
        syncUserPromise = null
      }
    })()
  }

  return syncUserPromise
}

/**
 * Rotate the refresh token and persist a new access token pair + latest `/auth/me` profile.
 * Returns the new access token, or null when refresh is not possible.
 */
export async function refreshSession(options?: {
  force?: boolean
  skipUserSync?: boolean
}): Promise<string | null> {
  const { refreshToken, token, tokenExpiresAt, isAuthenticated } = useAuthStore.getState()
  if (!isAuthenticated) return null
  if (!refreshToken) {
    if (options?.force) useAuthStore.getState().clearCredentials()
    return null
  }

  // Check if another tab has already refreshed the token
  const latestStoredToken = readStoredString('auth_token')
  const latestExpiry = readStoredNumber('auth_token_expires_at')
  if (latestStoredToken && latestStoredToken !== token && latestExpiry && latestExpiry - Date.now() > 90_000) {
    const latestRefresh = readStoredString('auth_refresh_token')
    useAuthStore.getState().updateTokens(latestStoredToken, latestRefresh || refreshToken)
    if (!options?.skipUserSync) void syncAuthenticatedUser({ allowRefresh: false })
    return latestStoredToken
  }

  if (!options?.force && Date.now() < refreshBackoffUntilMs) {
    return null
  }

  if (!options?.force && token) {
    const expiresAt = tokenExpiresAt ?? decodeJwtExpiryMs(token)
    if (expiresAt && expiresAt - Date.now() > 90_000) {
      return token
    }
  }

  if (!refreshPromise) {
    refreshPromise = withRefreshLock(async () => {
      const currentState = useAuthStore.getState()
      const currentToken = currentState.token
      const currentRefresh = currentState.refreshToken
      if (!currentState.isAuthenticated) return null
      if (!currentRefresh) {
        if (options?.force) currentState.clearCredentials()
        return null
      }

      // Re-check storage inside the cross-tab lock so two tabs never rotate the same refresh token.
      const latestStoredToken = readStoredString('auth_token')
      const latestExpiry = readStoredNumber('auth_token_expires_at')
      if (
        latestStoredToken &&
        latestStoredToken !== token &&
        latestExpiry &&
        latestExpiry - Date.now() > 90_000
      ) {
        const latestRefresh = readStoredString('auth_refresh_token')
        useAuthStore.getState().updateTokens(latestStoredToken, latestRefresh || currentRefresh)
        refreshBackoffUntilMs = 0
        if (!options?.skipUserSync) void syncAuthenticatedUser({ allowRefresh: false })
        return latestStoredToken
      }

      if (!options?.force && currentToken) {
        const expiresAt = currentState.tokenExpiresAt ?? decodeJwtExpiryMs(currentToken)
        if (expiresAt && expiresAt - Date.now() > 90_000) {
          return currentToken
        }
      }

      const refreshTokenSnapshot = readStoredString('auth_refresh_token') || currentRefresh
      if (!refreshTokenSnapshot) {
        if (options?.force) useAuthStore.getState().clearCredentials()
        return null
      }

      try {
        const response = await axios.post(
          `${APP_CONFIG.api.baseUrl}/auth/token/refresh`,
          { refreshToken: refreshTokenSnapshot },
          {
            headers: {
              'Content-Type': 'application/json',
              Accept: 'application/json',
              'Idempotency-Key': crypto.randomUUID(),
            },
          },
        )

        const pair = parseTokenPair(response.data)
        if (!pair) throw new Error('Invalid token refresh response')

        refreshBackoffUntilMs = 0
        useAuthStore.getState().updateTokens(pair.accessToken, pair.refreshToken, pair.accessTokenExpiresInSec)
        if (!options?.skipUserSync) {
          await syncAuthenticatedUser({ allowRefresh: false })
        }
        return pair.accessToken
      } catch (error) {
        // Before clearing credentials, check if another tab has already refreshed successfully
        const latestToken = readStoredString('auth_token')
        const latestTokenExpiry = readStoredNumber('auth_token_expires_at')
        if (latestToken && latestToken !== token && (!latestTokenExpiry || latestTokenExpiry > Date.now())) {
          const latestRefresh = readStoredString('auth_refresh_token')
          if (latestRefresh) {
            refreshBackoffUntilMs = 0
            useAuthStore.getState().updateTokens(latestToken, latestRefresh)
            if (!options?.skipUserSync) void syncAuthenticatedUser({ allowRefresh: false })
            return latestToken
          }
        }
        // Only clear credentials on fatal auth failures (400/401/403 or invalid payload).
        // Transient errors (429 rate limit, 5xx, timeout, offline) must NOT log the admin out.
        if (isRefreshFatalFailure(error)) {
          refreshBackoffUntilMs = 0
          useAuthStore.getState().clearCredentials()
        } else {
          refreshBackoffUntilMs = Date.now() + computeTransientBackoffMs(error)
        }
        return null
      } finally {
        refreshPromise = null
      }
    })
  }

  return refreshPromise
}
