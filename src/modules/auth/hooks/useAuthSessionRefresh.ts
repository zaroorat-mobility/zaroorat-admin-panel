import { useEffect, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  hasUserAccessChanged,
  refreshSession,
  syncAuthenticatedUser,
} from '@/infrastructure/auth/session-refresh'
import { decodeJwtExpiryMs } from '@/infrastructure/auth/token-utils'
import { getDashboardRealtimeState } from '@/modules/dashboard/realtime'
import { onCredentialsCleared, useAuthStore } from '@/store/auth.store'

const REFRESH_BUFFER_MS = 60_000
const VISIBILITY_REFRESH_THRESHOLD_MS = 120_000
const MIN_FOCUS_SYNC_INTERVAL_MS = 2_000
const MIN_SCHEDULE_DELAY_MS = 5_000
const LIVE_RECONCILE_INTERVAL_MS = 30_000
const DEGRADED_RECONCILE_INTERVAL_MS = 5_000
const POLL_TICK_MS = 5_000

/**
 * Keeps the admin session alive by validating `/auth/me` on boot, on focus/visibility
 * return, and on a calm visibility-aware reconciliation cadence (fast backup if the
 * WebSocket is degraded, low-overhead when live), clearing query cache on logout.
 */
export function useAuthSessionRefresh(): void {
  const queryClient = useQueryClient()
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)
  const token = useAuthStore((state) => state.token)
  const refreshToken = useAuthStore((state) => state.refreshToken)
  const tokenExpiresAt = useAuthStore((state) => state.tokenExpiresAt)
  const syncedTokenRef = useRef<string | null>(null)
  const lastSyncAtRef = useRef(0)

  useEffect(() => {
    return onCredentialsCleared(() => {
      syncedTokenRef.current = null
      lastSyncAtRef.current = 0
      queryClient.clear()
    })
  }, [queryClient])

  useEffect(() => {
    if (!isAuthenticated || !token) {
      syncedTokenRef.current = null
      return
    }

    let cancelled = false
    let timeoutId: ReturnType<typeof setTimeout> | undefined
    let pollId: ReturnType<typeof setInterval> | undefined

    const reconcileIdentity = async () => {
      const prevUser = useAuthStore.getState().user
      const freshUser = await syncAuthenticatedUser()
      if (cancelled || !freshUser) return
      syncedTokenRef.current = useAuthStore.getState().token
      lastSyncAtRef.current = Date.now()
      if (hasUserAccessChanged(prevUser, freshUser)) {
        void queryClient.invalidateQueries()
      }
    }

    const bootValidate = async () => {
      const state = useAuthStore.getState()
      const expiresAt = state.tokenExpiresAt ?? decodeJwtExpiryMs(token)
      const prevUser = state.user
      if (expiresAt && expiresAt - Date.now() <= REFRESH_BUFFER_MS && state.refreshToken) {
        await refreshSession({ force: true })
        const updatedUser = useAuthStore.getState().user
        syncedTokenRef.current = useAuthStore.getState().token
        lastSyncAtRef.current = Date.now()
        if (!cancelled && updatedUser && hasUserAccessChanged(prevUser, updatedUser)) {
          void queryClient.invalidateQueries()
        }
        return
      }
      const currentToken = useAuthStore.getState().token
      if (cancelled || !currentToken || syncedTokenRef.current === currentToken) return
      if (!useAuthStore.getState().isAuthenticated) return
      await reconcileIdentity()
    }

    void bootValidate()

    const scheduleRefresh = () => {
      if (!refreshToken) return
      const state = useAuthStore.getState()
      const expiresAt =
        state.tokenExpiresAt ?? (state.token ? decodeJwtExpiryMs(state.token) : null)
      if (!expiresAt) return

      const rawDelay = expiresAt - Date.now() - REFRESH_BUFFER_MS
      const delay = rawDelay <= 0 ? MIN_SCHEDULE_DELAY_MS : rawDelay
      timeoutId = setTimeout(() => {
        if (!cancelled) void refreshSession()
      }, delay)
    }

    const syncOnReturn = async () => {
      const state = useAuthStore.getState()
      if (!state.isAuthenticated || !state.token) return

      const prevUser = state.user
      const expiresAt = state.tokenExpiresAt ?? decodeJwtExpiryMs(state.token)
      if (expiresAt && expiresAt - Date.now() <= VISIBILITY_REFRESH_THRESHOLD_MS && state.refreshToken) {
        await refreshSession({ force: true })
        const updatedUser = useAuthStore.getState().user
        syncedTokenRef.current = useAuthStore.getState().token
        lastSyncAtRef.current = Date.now()
        if (!cancelled && updatedUser && hasUserAccessChanged(prevUser, updatedUser)) {
          void queryClient.invalidateQueries()
        }
        return
      }

      if (Date.now() - lastSyncAtRef.current >= MIN_FOCUS_SYNC_INTERVAL_MS) {
        lastSyncAtRef.current = Date.now()
        await reconcileIdentity()
      }
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void syncOnReturn()
      }
    }

    const handleFocus = () => {
      void syncOnReturn()
    }

    scheduleRefresh()
    pollId = setInterval(() => {
      if (cancelled || document.visibilityState !== 'visible') return
      const realtimeStatus = getDashboardRealtimeState().status
      const interval =
        realtimeStatus === 'live' ? LIVE_RECONCILE_INTERVAL_MS : DEGRADED_RECONCILE_INTERVAL_MS
      if (Date.now() - lastSyncAtRef.current >= interval) {
        void syncOnReturn()
      }
    }, POLL_TICK_MS)

    document.addEventListener('visibilitychange', handleVisibilityChange)
    window.addEventListener('focus', handleFocus)

    return () => {
      cancelled = true
      if (timeoutId) clearTimeout(timeoutId)
      if (pollId) clearInterval(pollId)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      window.removeEventListener('focus', handleFocus)
    }
  }, [isAuthenticated, token, refreshToken, tokenExpiresAt, queryClient])
}
