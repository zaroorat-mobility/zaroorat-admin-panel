import React, { useMemo } from 'react'
import {
  AlertTriangle,
  Clock,
  Info,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react'
import { SpecList, SpecRow, StatusPill } from '@/shared/components/executive'

export type OtpPreviewMode = 'verify' | 'lockout'

export interface OtpPreviewDraft {
  enabled: boolean
  codeLength: number
  ttlSeconds: number
  maxVerifyAttempts: number
  lockoutSeconds: number
  resendIntervalSeconds: number
}

interface OtpFlowPreviewProps {
  draft: OtpPreviewDraft
  mode: OtpPreviewMode
  onModeChange: (mode: OtpPreviewMode) => void
  platformName?: string
}

function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds))
  if (safe < 60) return `${safe}s`
  const mins = Math.floor(safe / 60)
  const rem = safe % 60
  return rem === 0 ? `${mins}m` : `${mins}m ${rem}s`
}

/**
 * Interactive right-hand OTP UX & lockout simulation card synced live with draft values.
 */
export const OtpFlowPreview: React.FC<OtpFlowPreviewProps> = ({
  draft,
  mode,
  onModeChange,
  platformName = 'Zaroorat',
}) => {
  const brand = platformName.trim() || 'Zaroorat'

  const warnings = useMemo(() => {
    const issues: string[] = []
    if (draft.resendIntervalSeconds > draft.ttlSeconds && draft.ttlSeconds > 0) {
      issues.push(
        `Resend cooldown (${draft.resendIntervalSeconds}s) exceeds OTP TTL (${draft.ttlSeconds}s).`,
      )
    }
    if (draft.codeLength < 4 || draft.codeLength > 8) {
      issues.push('Standard SMS OTP length is typically 4 to 8 digits.')
    }
    if (draft.maxVerifyAttempts < 1) {
      issues.push('Max verify attempts should be at least 1.')
    }
    return issues
  }, [draft])

  const digitBoxes = useMemo(() => {
    const count = Math.min(Math.max(draft.codeLength, 1), 10)
    const sample = ['4', '8', '2', '9', '1', '6', '3', '7', '5', '0']
    return Array.from({ length: count }, (_, idx) => ({
      char: idx < 2 ? sample[idx] : '',
      isActive: idx === 2,
    }))
  }, [draft.codeLength])

  const attemptSteps = useMemo(() => {
    const count = Math.min(Math.max(draft.maxVerifyAttempts, 1), 6)
    return Array.from({ length: count }, (_, idx) => idx + 1)
  }, [draft.maxVerifyAttempts])

  return (
    <div className="w-full bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-sm p-4 space-y-3.5 select-none text-left">
      {/* Header matching General & Ride Interactive Preview */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <h3 className="text-xs sm:text-sm font-bold text-[#1F2B6D] dark:text-white">
            Interactive Preview
          </h3>
          <span
            title="Live SMS OTP & brute-force lockout simulation synced with your draft"
            className="text-slate-400 hover:text-[#1F2B6D] cursor-help"
          >
            <Info className="w-3.5 h-3.5" />
          </span>
        </div>
        <StatusPill
          label={draft.enabled ? 'Enabled' : 'Disabled'}
          tone={draft.enabled ? 'emerald' : 'slate'}
          pulse={draft.enabled}
        />
      </div>

      {/* Mode Switcher matching template pills */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => onModeChange('verify')}
          className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
            mode === 'verify'
              ? 'bg-[#1F2B6D] text-white shadow-sm'
              : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
          }`}
        >
          <KeyRound className="w-3.5 h-3.5 shrink-0" />
          <span>Verify Screen</span>
        </button>
        <button
          type="button"
          onClick={() => onModeChange('lockout')}
          className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
            mode === 'lockout'
              ? 'bg-[#1F2B6D] text-white shadow-sm'
              : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
          }`}
        >
          <Lock className="w-3.5 h-3.5 shrink-0" />
          <span>Lockout Guard</span>
        </button>
      </div>

      {/* Executive Light-Theme Simulation Viewport */}
      {mode === 'verify' ? (
        <div
          className={`rounded-2xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/90 dark:border-slate-700/80 p-4 space-y-4 transition-opacity ${
            draft.enabled ? 'opacity-100' : 'opacity-65'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold tracking-wide text-[#1F2B6D] dark:text-blue-300">
              {brand}
            </span>
            <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/50 border border-blue-200/80 dark:border-blue-800 text-[#1F2B6D] dark:text-blue-300">
              {draft.codeLength}-digit SMS
            </span>
          </div>

          <div className="space-y-1">
            <p className="text-xs font-bold text-[#1F2B6D] dark:text-white">
              {draft.enabled ? 'Enter Verification Code' : 'OTP Verification Paused'}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              {draft.enabled
                ? `We sent a ${draft.codeLength}-digit PIN to +91 ••••• ••210.`
                : 'Logins and ride start PIN checks skip SMS verification while disabled.'}
            </p>
          </div>

          {/* Dynamic OTP Digit Slots */}
          <div className="flex flex-wrap items-center justify-center gap-1.5 py-1">
            {digitBoxes.map((box, idx) => (
              <div
                key={idx}
                className={`w-8 h-10 rounded-lg flex items-center justify-center font-mono text-sm font-bold border shadow-2xs transition-colors ${
                  box.isActive && draft.enabled
                    ? 'border-[#1F2B6D] bg-white dark:bg-slate-900 text-[#1F2B6D] dark:text-blue-300 ring-2 ring-[#1F2B6D]/15'
                    : box.char && draft.enabled
                      ? 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-[#1F2B6D] dark:text-white'
                      : 'border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/60 text-slate-400'
                }`}
              >
                {draft.enabled ? box.char || (box.isActive ? '|' : '•') : '–'}
              </div>
            ))}
            {draft.codeLength > 10 && (
              <span className="text-[10px] font-mono text-slate-500">
                +{draft.codeLength - 10}
              </span>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 px-3 py-2 text-[11px] shadow-2xs">
            <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 font-medium">
              <Clock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>TTL {formatDuration(draft.ttlSeconds)}</span>
            </span>
            <span className="flex items-center gap-1 text-[#1F2B6D] dark:text-blue-300 font-mono font-semibold">
              <RefreshCw className="w-3 h-3 shrink-0" />
              <span>Resend {formatDuration(draft.resendIntervalSeconds)}</span>
            </span>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/90 dark:border-slate-700/80 p-4 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-[#1F2B6D] dark:text-blue-300 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Brute-Force Lockout Flow</span>
            </span>
            <span className="text-[10px] font-mono font-semibold text-slate-500 dark:text-slate-400">
              Max {draft.maxVerifyAttempts} tries
            </span>
          </div>

          {/* Failed Attempt Sequence Visualization */}
          <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 p-3 space-y-2.5 shadow-2xs">
            <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400">
              <span>Invalid OTP attempts</span>
              <span>Threshold reached</span>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {attemptSteps.map((step) => (
                <span
                  key={step}
                  className="px-2 py-1 rounded-md bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-[10px] font-mono font-bold text-rose-700 dark:text-rose-300"
                >
                  #{step}
                </span>
              ))}
              {draft.maxVerifyAttempts > 6 && (
                <span className="text-[10px] font-mono text-slate-500">
                  +{draft.maxVerifyAttempts - 6}
                </span>
              )}
              <span className="text-slate-400 text-xs">→</span>
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-[10px] font-bold text-amber-800 dark:text-amber-300">
                <Lock className="w-3 h-3" />
                Locked
              </span>
            </div>
          </div>

          <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 px-3 py-2 flex items-center justify-between text-[11px] shadow-2xs">
            <span className="text-slate-600 dark:text-slate-300 font-medium">
              Cooldown hold duration
            </span>
            <span className="font-mono font-bold text-[#1F2B6D] dark:text-blue-300">
              {formatDuration(draft.lockoutSeconds)}
            </span>
          </div>
        </div>
      )}

      {/* Sanity Warnings (Shown only if timing/length values conflict) */}
      {warnings.length > 0 && (
        <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 p-2.5 space-y-1">
          {warnings.map((msg) => (
            <div
              key={msg}
              className="flex items-start gap-2 text-[11px] text-amber-800 dark:text-amber-300 font-medium"
            >
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600" />
              <span>{msg}</span>
            </div>
          ))}
        </div>
      )}

      {/* Real Computed Telemetry Readout */}
      <SpecList>
        <SpecRow
          icon={<KeyRound className="w-3.5 h-3.5" />}
          label="Code Format"
          value={`${draft.codeLength} numeric digits`}
          valueClassName="font-mono"
        />
        <SpecRow
          icon={<Clock className="w-3.5 h-3.5" />}
          label="TTL / Resend"
          value={`${formatDuration(draft.ttlSeconds)} · ${formatDuration(draft.resendIntervalSeconds)}`}
          valueClassName="font-mono"
        />
        <SpecRow
          icon={<Lock className="w-3.5 h-3.5" />}
          label="Lockout Policy"
          value={`${draft.maxVerifyAttempts} tries · ${formatDuration(draft.lockoutSeconds)}`}
          valueClassName="font-mono text-[#1F2B6D] dark:text-blue-400"
          highlight
        />
      </SpecList>
    </div>
  )
}

export default OtpFlowPreview