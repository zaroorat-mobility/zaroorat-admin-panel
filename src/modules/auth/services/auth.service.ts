import { postLogin, postLogout, postAdminOtpSend, postAdminOtpVerify, getMe } from '../api'
import type { LoginFormData, AdminOtpVerifyData } from '../schemas'
import type { AdminLoginResponse, LoginResponse } from '../types'
import { toSessionUser } from '@/infrastructure/auth/session-user'
import type { User } from '@/store/auth.store'

export { toSessionUser }

export function toLoginResponse(result: AdminLoginResponse): LoginResponse {
  return {
    token: result.accessToken,
    refreshToken: result.refreshToken,
    user: toSessionUser(result.user),
    accessTokenExpiresInSec: result.accessTokenExpiresInSec,
  }
}

export const AuthService = {
  async login(credentials: LoginFormData): Promise<LoginResponse> {
    return toLoginResponse(await postLogin(credentials))
  },

  async sendOtp(phoneNumber: string) {
    return postAdminOtpSend(phoneNumber)
  },

  async verifyOtp(payload: AdminOtpVerifyData): Promise<LoginResponse> {
    return toLoginResponse(await postAdminOtpVerify(payload))
  },

  async logout(): Promise<void> {
    return postLogout()
  },

  async fetchMe(): Promise<User> {
    return toSessionUser(await getMe())
  },
}

export default AuthService
