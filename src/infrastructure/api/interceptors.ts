import { type AxiosResponse, type InternalAxiosRequestConfig, type AxiosError } from 'axios'
import { refreshSession } from '@/infrastructure/auth/session-refresh'
import { useAuthStore } from '@/store/auth.store'

export const requestAuthInterceptor = (config: InternalAxiosRequestConfig): InternalAxiosRequestConfig => {
  const token = useAuthStore.getState().token
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
}

export const responseSuccessInterceptor = (response: AxiosResponse): AxiosResponse => {
  return response
}

function apiErrorMessage(error: AxiosError): string {
  const data = error.response?.data as Record<string, unknown> | undefined
  const envelope = data?.error as
    | { message?: string; details?: Array<{ path?: Array<string | number>; message?: string }> }
    | undefined
  const firstDetail = envelope?.details?.[0]?.message
  if (firstDetail && envelope?.message === 'Request validation failed') {
    const path = envelope.details?.[0]?.path?.join('.')
    return path ? `${path}: ${firstDetail}` : firstDetail
  }
  return envelope?.message || error.message || 'Request failed'
}

function isAuthAttempt(url: string): boolean {
  return (
    url.includes('/auth/admin/login') ||
    url.includes('/auth/admin/otp') ||
    url.includes('/auth/otp') ||
    url.includes('/auth/token/refresh')
  )
}

export const responseErrorInterceptor = async (error: AxiosError): Promise<AxiosResponse | never> => {
  const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean }

  if (error.response?.status === 401 && originalRequest) {
    const url = originalRequest.url ?? ''
    if (!isAuthAttempt(url)) {
      if (!originalRequest._retry) {
        originalRequest._retry = true
        const newToken = await refreshSession({ force: true })
        if (newToken) {
          if (originalRequest.headers) {
            originalRequest.headers.Authorization = `Bearer ${newToken}`
          }
          const { default: apiClient } = await import('./axios')
          return apiClient.request(originalRequest)
        }
      } else {
        // A retried request with a freshly refreshed token still got 401 — session is invalid.
        useAuthStore.getState().clearCredentials()
      }
    }
  }

  if ((error.response?.status ?? 0) >= 500) {
    console.error('API Infrastructure critical server error:', error.message)
  }

  const envelopeDetails = (error.response?.data as { error?: { details?: unknown } } | undefined)
    ?.error?.details
  const authError = new Error(apiErrorMessage(error)) as Error & {
    status?: number
    code?: string
    isAuthError?: boolean
    details?: unknown
  }
  authError.status = error.response?.status
  // Keeps a timeout (ECONNABORTED / ETIMEDOUT) or a network failure (ERR_NETWORK),
  // which have no HTTP status, distinguishable from each other and from a server answer.
  authError.code = error.code
  authError.isAuthError = error.response?.status === 401
  if (envelopeDetails !== undefined) {
    authError.details = envelopeDetails
  }
  return Promise.reject(authError)
}
