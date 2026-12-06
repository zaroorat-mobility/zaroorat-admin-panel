import type { ReferralProgram } from './types'

export const REFERRAL_CODE_PATTERN = /^[A-Z0-9_-]{3,50}$/

/**
 * Normalizes a manual referral or reward code input to uppercase allowed characters.
 */
export function sanitizeReferralCodeInput(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9_-]/g, '')
}

/**
 * Validates referral/program code format (`^[A-Z0-9_-]{3,50}$`) and returns an error string or null.
 */
export function validateReferralCode(value: string, required = true): string | null {
  const normalized = value.trim().toUpperCase()
  if (!normalized) {
    return required ? 'Referral code is required.' : null
  }
  if (!REFERRAL_CODE_PATTERN.test(normalized)) {
    return 'Code must be 3–50 characters using letters, numbers, hyphens, or underscores.'
  }
  return null
}

/**
 * Formats an ISO timestamp as a readable Indian-locale date (e.g., "29 Nov 2026").
 */
export function formatReferralDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

/**
 * Formats an ISO timestamp as date + short time (e.g., "29 Nov 2026, 11:30 am").
 */
export function formatReferralDateTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/**
 * Converts a qualifying event enum string and threshold into a concise UI label.
 */
export function formatEligibilityLabel(
  row: Pick<ReferralProgram, 'qualifyingEvent' | 'qualifyingThreshold'>,
): string {
  const base = row.qualifyingEvent
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
  return row.qualifyingThreshold > 1 ? `${base} (×${row.qualifyingThreshold})` : base
}

/**
 * Extracts a safe human-readable error message from Axios or standard Error instances.
 */
export function extractReferralError(err: unknown): string {
  return (
    (err as { response?: { data?: { error?: { message?: string }; message?: string } } })?.response
      ?.data?.error?.message ??
    (err as { response?: { data?: { message?: string } } })?.response?.data?.message ??
    (err as Error)?.message ??
    'Request failed'
  )
}

/**
 * Splits an ISO timestamp into `{ date: 'YYYY-MM-DD', time: 'HH:mm' }` using local time.
 */
export function splitIsoToDateAndTime(
  iso: string | null | undefined,
  fallbackDate: string,
  fallbackTime: string,
): { date: string; time: string } {
  if (!iso) return { date: fallbackDate, time: fallbackTime }
  const parsed = new Date(iso)
  if (Number.isNaN(parsed.getTime())) return { date: fallbackDate, time: fallbackTime }
  const pad = (n: number) => String(n).padStart(2, '0')
  return {
    date: `${parsed.getFullYear()}-${pad(parsed.getMonth() + 1)}-${pad(parsed.getDate())}`,
    time: `${pad(parsed.getHours())}:${pad(parsed.getMinutes())}`,
  }
}

/**
 * Combines `YYYY-MM-DD` and `HH:mm` into an ISO-8601 UTC string.
 */
export function combineDateAndTimeToIso(date: string, time: string): string {
  const safeTime = time && /^\d{2}:\d{2}$/.test(time) ? time : '00:00'
  const candidate = new Date(`${date}T${safeTime}:00`)
  if (Number.isNaN(candidate.getTime())) return new Date().toISOString()
  return candidate.toISOString()
}
