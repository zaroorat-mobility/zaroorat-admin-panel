import React, { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Eye, EyeOff, KeyRound, CheckCircle2, AlertCircle } from 'lucide-react'
import { api, API_ENDPOINTS } from '@/infrastructure/api'
import { passwordSchema } from '@/shared/schemas'
import { useAuthStore } from '@/store/auth.store'
import { Button } from '@/shared/components/ui/Button'
import { Input } from '@/shared/components/ui/Input'

export const SetupPasswordPage: React.FC = () => {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')?.trim() ?? ''

  const [verifying, setVerifying] = useState(true)
  const [emailMasked, setEmailMasked] = useState<string | null>(null)
  const [verifyError, setVerifyError] = useState<string | null>(null)

  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [completed, setCompleted] = useState(false)

  useEffect(() => {
    if (!token) {
      setVerifying(false)
      setVerifyError('Missing password setup token. Ask your administrator to resend your invite link.')
      return
    }

    let cancelled = false
    setVerifying(true)
    setVerifyError(null)

    api
      .get<{ data: { valid: boolean; emailMasked: string } }>(
        API_ENDPOINTS.auth.passwordSetupVerify,
        { params: { token } },
      )
      .then((res) => {
        if (!cancelled) {
          setEmailMasked(res.data.data.emailMasked)
          setVerifying(false)
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setVerifyError(
            err instanceof Error
              ? err.message
              : 'This password setup link is invalid or has expired.',
          )
          setVerifying(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [token])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitError(null)

    const parsed = passwordSchema.safeParse(password)
    if (!parsed.success) {
      setSubmitError(parsed.error.issues[0]?.message ?? 'Password does not meet security rules')
      return
    }
    if (password !== confirmPassword) {
      setSubmitError('Passwords do not match')
      return
    }

    setSubmitting(true)
    try {
      await api.post(API_ENDPOINTS.auth.passwordSetupComplete, { token, password })
      useAuthStore.getState().clearCredentials()
      setCompleted(true)
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Unable to complete password setup. Please retry.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-5 text-left">
      <div className="text-center space-y-1.5">
        <div className="mx-auto w-12 h-12 rounded-2xl bg-[#1F2B6D]/10 dark:bg-blue-500/15 text-[#1F2B6D] dark:text-blue-400 flex items-center justify-center">
          <KeyRound className="w-6 h-6" />
        </div>
        <h2 className="text-xl font-black text-slate-900 dark:text-white">
          Set Up Admin Password
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {emailMasked
            ? `Configuring credentials for ${emailMasked}`
            : 'Complete activation of your Zaroorat Admin Panel account'}
        </p>
      </div>

      {verifying ? (
        <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
          Verifying your secure setup link...
        </div>
      ) : verifyError ? (
        <div className="space-y-4">
          <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{verifyError}</span>
          </div>
          <Link
            to="/login"
            className="block w-full text-center py-2.5 px-4 rounded-xl bg-[#1F2B6D] text-white text-xs font-bold hover:bg-[#192359] transition-colors"
          >
            Back to Sign In
          </Link>
        </div>
      ) : completed ? (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200 text-xs flex items-start gap-2.5">
            <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-sm">Password Configured</p>
              <p className="mt-0.5">
                Your admin password has been set securely. You can now sign in with your email and new password.
              </p>
            </div>
          </div>
          <Link
            to="/login"
            className="block w-full text-center py-2.5 px-4 rounded-xl bg-[#1F2B6D] text-white text-xs font-bold hover:bg-[#192359] transition-colors"
          >
            Go to Sign In
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {submitError && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{submitError}</span>
            </div>
          )}

          <Input
            label="New Password"
            type={showPassword ? 'text' : 'password'}
            placeholder="Min 8 chars, uppercase, lowercase, digit & symbol"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            disabled={submitting}
            rightElement={
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="text-slate-400 hover:text-[#1F2B6D] dark:hover:text-slate-200 p-1 cursor-pointer"
                tabIndex={-1}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            }
          />

          <Input
            label="Confirm Password"
            type={showPassword ? 'text' : 'password'}
            placeholder="Re-enter your new password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
            disabled={submitting}
          />

          <Button type="submit" className="w-full" loading={submitting}>
            Save Password &amp; Activate Account
          </Button>
        </form>
      )}
    </div>
  )
}

export default SetupPasswordPage
