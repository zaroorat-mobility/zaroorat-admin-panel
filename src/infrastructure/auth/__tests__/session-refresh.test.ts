import assert from 'node:assert/strict'
import { afterEach, beforeEach, describe, it } from 'node:test'
import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { refreshSession } from '../session-refresh'
import { responseErrorInterceptor } from '@/infrastructure/api/interceptors'
import { useAuthStore, type User } from '@/store/auth.store'

const testUser: User = {
  id: 'u-admin',
  name: 'Admin User',
  email: 'admin@zaroorat.test',
  role: 'admin',
  roles: ['admin'],
  permissions: ['operations:read'],
}

function makeAxiosError(status?: number, code?: string, headers?: Record<string, string>): AxiosError {
  return Object.assign(new Error(`Request failed (${status ?? code ?? 'unknown'})`), {
    isAxiosError: true,
    code,
    ...(status !== undefined ? { response: { status, data: {}, headers: headers ?? {} } } : {}),
  }) as AxiosError
}

describe('session refresh & interceptor logout resilience', () => {
  const originalPost = axios.post
  const originalGet = axios.get

  beforeEach(() => {
    useAuthStore.getState().setCredentials('expired-token', testUser, 'refresh-1', {
      rememberMe: true,
      accessTokenExpiresInSec: 10,
    })
  })

  afterEach(() => {
    axios.post = originalPost
    axios.get = originalGet
    useAuthStore.getState().clearCredentials()
  })

  it('keeps credentials on transient 429, 503, and network errors even when force=true', async () => {
    for (const err of [
      makeAxiosError(429, undefined, { 'retry-after': '10' }),
      makeAxiosError(503),
      makeAxiosError(undefined, 'ERR_NETWORK'),
    ]) {
      useAuthStore.getState().setCredentials('token-live', testUser, 'refresh-live', {
        rememberMe: true,
        accessTokenExpiresInSec: 10,
      })
      axios.post = (async () => {
        throw err
      }) as never

      const result = await refreshSession({ force: true, skipUserSync: true })
      assert.equal(result, null)
      assert.equal(useAuthStore.getState().isAuthenticated, true)
      assert.equal(useAuthStore.getState().refreshToken, 'refresh-live')
    }
  })

  it('applies transient backoff for proactive refreshes after a 429 failure', async () => {
    let calls = 0
    axios.post = (async () => {
      calls += 1
      throw makeAxiosError(429, undefined, { 'retry-after': '30' })
    }) as never

    assert.equal(await refreshSession({ force: true, skipUserSync: true }), null)
    assert.equal(calls, 1)

    // Proactive refresh inside the backoff window must NOT immediately hammer the endpoint again.
    assert.equal(await refreshSession({ skipUserSync: true }), null)
    assert.equal(calls, 1)
  })

  it('clears credentials on fatal 401 refresh failure', async () => {
    axios.post = (async () => {
      throw makeAxiosError(401)
    }) as never

    const result = await refreshSession({ force: true, skipUserSync: true })
    assert.equal(result, null)
    assert.equal(useAuthStore.getState().isAuthenticated, false)
    assert.equal(useAuthStore.getState().token, null)
  })

  it('interceptor does not log out on 429 refresh failure, but does if retried request still gets 401', async () => {
    axios.post = (async () => {
      throw makeAxiosError(429, undefined, { 'retry-after': '10' })
    }) as never

    const firstConfig = { url: '/dashboard/overview', headers: {} } as InternalAxiosRequestConfig
    await assert.rejects(() =>
      responseErrorInterceptor(
        Object.assign(makeAxiosError(401), { config: firstConfig }),
      ),
    )
    assert.equal(useAuthStore.getState().isAuthenticated, true)

    const retriedConfig = {
      url: '/dashboard/overview',
      headers: {},
      _retry: true,
    } as InternalAxiosRequestConfig & { _retry?: boolean }
    await assert.rejects(() =>
      responseErrorInterceptor(
        Object.assign(makeAxiosError(401), { config: retriedConfig }),
      ),
    )
    assert.equal(useAuthStore.getState().isAuthenticated, false)
  })
})
