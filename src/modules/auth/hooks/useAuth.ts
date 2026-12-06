import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuthStore } from '@/store/auth.store'
import AuthService from '../services'
import type { LoginFormData, AdminOtpVerifyData } from '../schemas'
import type { LoginResponse, SendOtpResponse } from '../types'

function resolvePostLoginPath(state: unknown): string {
  const from = (state as { from?: { pathname?: string; search?: string } } | null)?.from
  if (from?.pathname && from.pathname !== '/login') {
    return `${from.pathname}${from.search ?? ''}`
  }
  return '/dashboard'
}

export const useLogin = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()
  const setCredentials = useAuthStore((state) => state.setCredentials)
  const setLoading = useAuthStore((state) => state.setLoading)

  return useMutation<LoginResponse, Error, LoginFormData>({
    mutationFn: (data) => AuthService.login(data),
    onMutate: () => {
      setLoading(true)
    },
    onSuccess: (data, variables) => {
      queryClient.clear()
      setCredentials(data.token, data.user, data.refreshToken, {
        rememberMe: variables.rememberMe === true,
        accessTokenExpiresInSec: data.accessTokenExpiresInSec,
      })
      navigate(resolvePostLoginPath(location.state), { replace: true })
    },
    onSettled: () => {
      setLoading(false)
    },
  })
}

export const useSendAdminOtp = () => {
  return useMutation<SendOtpResponse, Error, string>({
    mutationFn: (phoneNumber) => AuthService.sendOtp(phoneNumber),
  })
}

export const useVerifyAdminOtp = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()
  const setCredentials = useAuthStore((state) => state.setCredentials)
  const setLoading = useAuthStore((state) => state.setLoading)

  return useMutation<LoginResponse, Error, AdminOtpVerifyData>({
    mutationFn: (data) => AuthService.verifyOtp(data),
    onMutate: () => {
      setLoading(true)
    },
    onSuccess: (data) => {
      queryClient.clear()
      // OTP logins are session-only unless we add a remember control later.
      setCredentials(data.token, data.user, data.refreshToken, {
        rememberMe: false,
        accessTokenExpiresInSec: data.accessTokenExpiresInSec,
      })
      navigate(resolvePostLoginPath(location.state), { replace: true })
    },
    onSettled: () => {
      setLoading(false)
    },
  })
}
