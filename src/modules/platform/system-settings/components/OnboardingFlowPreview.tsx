import React, { useMemo } from 'react'
import {
  AlertTriangle,
  Bell,
  Car,
  CheckCircle2,
  FileCheck2,
  Info,
  ShieldCheck,
  UserCheck,
} from 'lucide-react'
import { SpecList, SpecRow, StatusPill } from '@/shared/components/executive'
import type {
  ApplicationIdFormat,
  ApplicationIdSeparator,
} from '@/modules/platform/system-settings/types'

export type OnboardingPreviewMode = 'driver' | 'vehicle'

export const APPLICATION_ID_PREFIX_RE = /^[A-Z0-9]{2,10}$/

export interface OnboardingPreviewDraft {
  driverRequiredDocuments: string[]
  vehicleRequiredDocuments: string[]
  driverDocExpiryWarningDays: number
  requireApprovedDocuments: boolean
  applicationIdPrefix: string
  applicationIdFormat: ApplicationIdFormat
  applicationIdSeparator: ApplicationIdSeparator
  applicationIdSequenceDigits: number
  customerIdPrefix: string
  customerIdFormat: ApplicationIdFormat
  customerIdSeparator: ApplicationIdSeparator
  customerIdSequenceDigits: number
}

export function formatEntityIdPreview(
  prefix: string,
  format: ApplicationIdFormat,
  separator: ApplicationIdSeparator,
  sequenceDigits: number,
  fallbackPrefix: string,
): string {
  const cleanPrefix = prefix.trim().toUpperCase() || fallbackPrefix
  const sep = separator ?? '_'
  const digits = Math.min(8, Math.max(4, Math.trunc(sequenceDigits || 5)))
  const seq = '1'.padStart(digits, '0')
  if (format === 'DATE_SEQUENCE') {
    const now = new Date()
    const ist = new Date(now.getTime() + 330 * 60 * 1000)
    const stamp = `${ist.getUTCFullYear()}${String(ist.getUTCMonth() + 1).padStart(2, '0')}${String(ist.getUTCDate()).padStart(2, '0')}`
    return [cleanPrefix, stamp, seq].join(sep)
  }
  if (format === 'PADDED_SEQUENCE') {
    return [cleanPrefix, seq].join(sep)
  }
  return [cleanPrefix, 'MWWCX0JP', 'A1B2'].join(sep)
}

export function formatApplicationIdPreview(
  draft: Pick<
    OnboardingPreviewDraft,
    | 'applicationIdPrefix'
    | 'applicationIdFormat'
    | 'applicationIdSeparator'
    | 'applicationIdSequenceDigits'
  >,
): string {
  return formatEntityIdPreview(
    draft.applicationIdPrefix,
    draft.applicationIdFormat,
    draft.applicationIdSeparator,
    draft.applicationIdSequenceDigits,
    'DRV',
  )
}

export function formatCustomerIdPreview(
  draft: Pick<
    OnboardingPreviewDraft,
    'customerIdPrefix' | 'customerIdFormat' | 'customerIdSeparator' | 'customerIdSequenceDigits'
  >,
): string {
  return formatEntityIdPreview(
    draft.customerIdPrefix,
    draft.customerIdFormat,
    draft.customerIdSeparator,
    draft.customerIdSequenceDigits,
    'CUST',
  )
}

interface OnboardingFlowPreviewProps {
  draft: OnboardingPreviewDraft
  mode: OnboardingPreviewMode
  onModeChange: (mode: OnboardingPreviewMode) => void
  platformName?: string
}

export function formatDocKeyLabel(key: string): string {
  return key
    .trim()
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
}

/**
 * Interactive right-hand Driver & Vehicle onboarding checklist preview synced with draft state.
 */
export const OnboardingFlowPreview: React.FC<OnboardingFlowPreviewProps> = ({
  draft,
  mode,
  onModeChange,
  platformName = 'Zaroorat',
}) => {
  const brand = platformName.trim() || 'Zaroorat'
  const activeDocs =
    mode === 'driver' ? draft.driverRequiredDocuments : draft.vehicleRequiredDocuments

  const warnings = useMemo(() => {
    const issues: string[] = []
    if (
      draft.requireApprovedDocuments &&
      draft.driverRequiredDocuments.length === 0 &&
      draft.vehicleRequiredDocuments.length === 0
    ) {
      issues.push('Approval gate is active with zero required documents listed.')
    }
    if (draft.driverDocExpiryWarningDays === 0) {
      issues.push('Expiry warning lead time is 0 days — advance reminders are off.')
    }
    return issues
  }, [draft])

  return (
    <div className="w-full bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-sm p-4 space-y-3.5 select-none text-left">
      {/* Header matching General, Ride, and OTP Interactive Preview */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <h3 className="text-xs sm:text-sm font-bold text-[#1F2B6D] dark:text-white">
            Interactive Preview
          </h3>
          <span
            title="Live driver onboarding checklist preview synced with your draft settings"
            className="text-slate-400 hover:text-[#1F2B6D] cursor-help"
          >
            <Info className="w-3.5 h-3.5" />
          </span>
        </div>
        <StatusPill
          label={draft.requireApprovedDocuments ? 'Strict Gate' : 'Soft Gate'}
          tone={draft.requireApprovedDocuments ? 'emerald' : 'amber'}
        />
      </div>

      {/* Mode Switcher */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => onModeChange('driver')}
          className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
            mode === 'driver'
              ? 'bg-[#1F2B6D] text-white shadow-sm'
              : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
          }`}
        >
          <UserCheck className="w-3.5 h-3.5 shrink-0" />
          <span>Driver KYC</span>
        </button>
        <button
          type="button"
          onClick={() => onModeChange('vehicle')}
          className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
            mode === 'vehicle'
              ? 'bg-[#1F2B6D] text-white shadow-sm'
              : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
          }`}
        >
          <Car className="w-3.5 h-3.5 shrink-0" />
          <span>Vehicle Docs</span>
        </button>
      </div>

      {/* Executive Light-Theme Onboarding Checklist Simulation */}
      <div className="rounded-2xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/90 dark:border-slate-700/80 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold tracking-wide text-[#1F2B6D] dark:text-blue-300">
            {brand} Driver
          </span>
          <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/50 border border-blue-200/80 dark:border-blue-800 text-[#1F2B6D] dark:text-blue-300">
            {activeDocs.length} {activeDocs.length === 1 ? 'doc' : 'docs'}
          </span>
        </div>

        <div className="space-y-0.5">
          <p className="text-xs font-bold text-[#1F2B6D] dark:text-white">
            {mode === 'driver' ? 'Step 1 · Driver KYC Upload' : 'Step 2 · Vehicle Compliance'}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {draft.requireApprovedDocuments
              ? 'Admin approval required before going online.'
              : 'Drivers can submit uploads without waiting for manual approval.'}
          </p>
        </div>

        <div className="space-y-2 max-h-48 overflow-y-auto pr-0.5">
          {activeDocs.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white/80 dark:bg-slate-900/50 px-3 py-4 text-center text-[11px] text-slate-500 dark:text-slate-400">
              No {mode === 'driver' ? 'driver' : 'vehicle'} documents required.
            </div>
          ) : (
            activeDocs.map((docKey) => (
              <div
                key={docKey}
                className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 px-3 py-2 flex items-center justify-between gap-2 shadow-2xs"
              >
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-[#1F2B6D] dark:text-white truncate">
                    {formatDocKeyLabel(docKey)}
                  </p>
                  <p className="text-[10px] font-mono text-slate-400 truncate">{docKey}</p>
                </div>
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 px-2 py-0.5 rounded-full shrink-0">
                  <CheckCircle2 className="w-3 h-3" />
                  <span>{draft.requireApprovedDocuments ? 'Required' : 'Upload'}</span>
                </span>
              </div>
            ))
          )}
        </div>

        <div className="flex items-center justify-between gap-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 px-3 py-2 text-[11px] shadow-2xs">
          <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 font-medium">
            <Bell className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            <span>Expiry alert lead time</span>
          </span>
          <span className="font-mono font-bold text-[#1F2B6D] dark:text-blue-300">
            {draft.driverDocExpiryWarningDays}d prior
          </span>
        </div>
      </div>

      {/* Sanity Warnings */}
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

      {/* Telemetry Readout */}
      <SpecList>
        <SpecRow
          icon={<FileCheck2 className="w-3.5 h-3.5" />}
          label="Application ID Sample"
          value={formatApplicationIdPreview(draft)}
          valueClassName="font-mono text-[#1F2B6D] dark:text-blue-400"
        />
        <SpecRow
          icon={<UserCheck className="w-3.5 h-3.5" />}
          label="Customer ID Sample"
          value={formatCustomerIdPreview(draft)}
          valueClassName="font-mono text-[#1F2B6D] dark:text-blue-400"
        />
        <SpecRow
          icon={<UserCheck className="w-3.5 h-3.5" />}
          label="Driver KYC Keys"
          value={`${draft.driverRequiredDocuments.length} required`}
          valueClassName="font-mono"
        />
        <SpecRow
          icon={<Car className="w-3.5 h-3.5" />}
          label="Vehicle Doc Keys"
          value={`${draft.vehicleRequiredDocuments.length} required`}
          valueClassName="font-mono"
        />
        <SpecRow
          icon={<FileCheck2 className="w-3.5 h-3.5" />}
          label="Expiry Warning"
          value={`${draft.driverDocExpiryWarningDays} days`}
          valueClassName="font-mono"
        />
        <SpecRow
          icon={<ShieldCheck className="w-3.5 h-3.5" />}
          label="Approval Enforcement"
          value={draft.requireApprovedDocuments ? 'Required' : 'Optional'}
          valueClassName="font-mono text-[#1F2B6D] dark:text-blue-400"
          highlight
        />
      </SpecList>
    </div>
  )
}

export default OnboardingFlowPreview