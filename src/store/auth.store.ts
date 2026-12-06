import { create } from 'zustand'
import { decodeJwtExpiryMs, resolveTokenExpiryMs } from '@/infrastructure/auth/token-utils'
import { storage } from '@/infrastructure/storage'

export type AdminRole =
  | 'system_admin'
  | 'admin'
  | 'support'
  | 'finance'
  | 'dispatcher'
  | (string & {})

export interface User {
  id: string
  name: string
  email: string
  role: AdminRole
  roles: string[]
  permissions: string[]
}

interface SetCredentialsOptions {
  rememberMe?: boolean
}

interface AuthState {
  isAuthenticated: boolean
  token: string | null
  refreshToken: string | null
  tokenExpiresAt: number | null
  user: User | null
  isLoading: boolean
  setCredentials: (
    token: string,
    user: User,
    refreshToken?: string | null,
    options?: SetCredentialsOptions & { accessTokenExpiresInSec?: number },
  ) => void
  updateTokens: (token: string, refreshToken: string, accessTokenExpiresInSec?: number) => void
  setUser: (user: User) => void
  clearCredentials: () => void
  setLoading: (isLoading: boolean) => void
}

const AUTH_TOKEN_KEY = 'auth_token'
const AUTH_REFRESH_KEY = 'auth_refresh_token'
const AUTH_TOKEN_EXPIRES_KEY = 'auth_token_expires_at'
const AUTH_USER_KEY = 'auth_user'
const AUTH_REMEMBER_KEY = 'auth_remember_me'
const AUTH_EMAIL_KEY = 'auth_remembered_email'

type CredentialsClearedListener = () => void
const clearedListeners = new Set<CredentialsClearedListener>()

export function onCredentialsCleared(listener: CredentialsClearedListener): () => void {
  clearedListeners.add(listener)
  return () => {
    clearedListeners.delete(listener)
  }
}

function readAuthFromStorage(): {
  token: string | null
  refreshToken: string | null
  tokenExpiresAt: number | null
  user: User | null
} {
  const fromLocal = {
    token: storage.get<string>(AUTH_TOKEN_KEY),
    refreshToken: storage.get<string>(AUTH_REFRESH_KEY),
    tokenExpiresAt: storage.get<number>(AUTH_TOKEN_EXPIRES_KEY),
    user: storage.get<User>(AUTH_USER_KEY),
  }
  if (fromLocal.token) return fromLocal

  return {
    token: storage.session.get<string>(AUTH_TOKEN_KEY),
    refreshToken: storage.session.get<string>(AUTH_REFRESH_KEY),
    tokenExpiresAt: storage.session.get<number>(AUTH_TOKEN_EXPIRES_KEY),
    user: storage.session.get<User>(AUTH_USER_KEY),
  }
}

function clearAuthStorage() {
  storage.remove(AUTH_TOKEN_KEY)
  storage.remove(AUTH_REFRESH_KEY)
  storage.remove(AUTH_TOKEN_EXPIRES_KEY)
  storage.remove(AUTH_USER_KEY)
  storage.remove(AUTH_REMEMBER_KEY)
  storage.session.remove(AUTH_TOKEN_KEY)
  storage.session.remove(AUTH_REFRESH_KEY)
  storage.session.remove(AUTH_TOKEN_EXPIRES_KEY)
  storage.session.remove(AUTH_USER_KEY)
  // Keep AUTH_EMAIL_KEY so "Remember me" can prefill email after logout.
}

const cached = readAuthFromStorage()
if (cached.token && !cached.tokenExpiresAt) {
  cached.tokenExpiresAt = decodeJwtExpiryMs(cached.token)
}
const hasDeadBootToken =
  Boolean(cached.token) &&
  !cached.refreshToken &&
  cached.tokenExpiresAt !== null &&
  cached.tokenExpiresAt <= Date.now()

if (hasDeadBootToken) {
  clearAuthStorage()
  cached.token = null
  cached.refreshToken = null
  cached.tokenExpiresAt = null
  cached.user = null
}

export function getRememberedEmail(): string {
  return storage.get<string>(AUTH_EMAIL_KEY) ?? ''
}

export const useAuthStore = create<AuthState>((set) => ({
  isAuthenticated: Boolean(cached.token && (cached.user || cached.refreshToken)),
  token: cached.token,
  refreshToken: cached.refreshToken,
  tokenExpiresAt: cached.tokenExpiresAt,
  user: cached.user,
  isLoading: false,
  setCredentials: (token, user, refreshToken = null, options = {}) => {
    const rememberMe = options.rememberMe !== false
    const tokenExpiresAt = resolveTokenExpiryMs(token, options.accessTokenExpiresInSec)
    clearAuthStorage()

    if (rememberMe) {
      storage.set(AUTH_TOKEN_KEY, token)
      storage.set(AUTH_USER_KEY, user)
      storage.set(AUTH_TOKEN_EXPIRES_KEY, tokenExpiresAt)
      if (refreshToken) storage.set(AUTH_REFRESH_KEY, refreshToken)
      storage.set(AUTH_REMEMBER_KEY, true)
      if (user.email) storage.set(AUTH_EMAIL_KEY, user.email)
    } else {
      storage.session.set(AUTH_TOKEN_KEY, token)
      storage.session.set(AUTH_USER_KEY, user)
      storage.session.set(AUTH_TOKEN_EXPIRES_KEY, tokenExpiresAt)
      if (refreshToken) storage.session.set(AUTH_REFRESH_KEY, refreshToken)
      storage.remove(AUTH_EMAIL_KEY)
    }

    set({ isAuthenticated: true, token, user, refreshToken, tokenExpiresAt })
  },
  updateTokens: (token, refreshToken, accessTokenExpiresInSec) => {
    const tokenExpiresAt = resolveTokenExpiryMs(token, accessTokenExpiresInSec)
    const persistToLocal = Boolean(storage.get<string>(AUTH_TOKEN_KEY) || storage.get<boolean>(AUTH_REMEMBER_KEY))
    if (persistToLocal) {
      storage.set(AUTH_TOKEN_KEY, token)
      storage.set(AUTH_REFRESH_KEY, refreshToken)
      storage.set(AUTH_TOKEN_EXPIRES_KEY, tokenExpiresAt)
    } else {
      storage.session.set(AUTH_TOKEN_KEY, token)
      storage.session.set(AUTH_REFRESH_KEY, refreshToken)
      storage.session.set(AUTH_TOKEN_EXPIRES_KEY, tokenExpiresAt)
    }
    set({ token, refreshToken, tokenExpiresAt })
  },
  setUser: (user) => {
    const persistToLocal = Boolean(storage.get<string>(AUTH_TOKEN_KEY) || storage.get<boolean>(AUTH_REMEMBER_KEY))
    if (persistToLocal) {
      storage.set(AUTH_USER_KEY, user)
    } else {
      storage.session.set(AUTH_USER_KEY, user)
    }
    set({ user })
  },
  clearCredentials: () => {
    clearAuthStorage()
    set({
      isAuthenticated: false,
      token: null,
      refreshToken: null,
      tokenExpiresAt: null,
      user: null,
    })
    for (const listener of clearedListeners) {
      try {
        listener()
      } catch {
        // Ignore cleanup listener errors
      }
    }
  },
  setLoading: (isLoading) => set({ isLoading }),
}))

function syncAuthFromStorageEvent(): void {
  const cached = readAuthFromStorage()
  const state = useAuthStore.getState()

  if (!cached.token) {
    if (state.isAuthenticated) state.clearCredentials()
    return
  }

  const userChanged = JSON.stringify(cached.user ?? null) !== JSON.stringify(state.user ?? null)

  if (
    cached.token !== state.token ||
    cached.refreshToken !== state.refreshToken ||
    cached.tokenExpiresAt !== state.tokenExpiresAt ||
    userChanged
  ) {
    useAuthStore.setState({
      isAuthenticated: true,
      token: cached.token,
      refreshToken: cached.refreshToken,
      tokenExpiresAt: cached.tokenExpiresAt,
      user: cached.user ?? state.user,
    })
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (
      event.key === AUTH_TOKEN_KEY ||
      event.key === AUTH_REFRESH_KEY ||
      event.key === AUTH_TOKEN_EXPIRES_KEY ||
      event.key === AUTH_USER_KEY
    ) {
      syncAuthFromStorageEvent()
    }
  })
}
