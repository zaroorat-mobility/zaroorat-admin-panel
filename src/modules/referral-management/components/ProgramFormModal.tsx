import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  Calendar,
  Check,
  Gift,
  Info,
  Plus,
  ShieldCheck,
  Wallet,
} from 'lucide-react'
import { ConfirmationModal } from '@/shared/components/ConfirmationModal'
import { Button } from '@/shared/components/ui/Button'
import DatePicker from '@/shared/components/ui/DatePicker'
import { Modal } from '@/shared/components/ui/Modal'
import { EXECUTIVE_INPUT_CLASS, StatusPill } from '@/shared/components/executive'
import { hasRole } from '@/infrastructure/permissions'
import { useAuthStore } from '@/store/auth.store'
import type { ReferralSegmentConfig } from '../constants'
import { useCreateReferralProgram, useUpdateReferralProgram } from '../hooks'
import type { ReferralProgram, ReferralProgramInput } from '../types'
import {
  combineDateAndTimeToIso,
  extractReferralError,
  sanitizeReferralCodeInput,
  splitIsoToDateAndTime,
  validateReferralCode,
} from '../utils'

export interface ProgramFormModalProps {
  isOpen: boolean
  program: ReferralProgram | null
  segment: ReferralSegmentConfig
  onClose: () => void
  onSuccess: (notice: { title: string; message: string }) => void
}

interface ProgramDraft {
  code: string
  name: string
  referrerReward: number
  refereeReward: number
  qualifyingEvent: string
  qualifyingThreshold: number
  maxReferralsStr: string
  rewardExpiryStr: string
  validFromDate: string
  validFromTime: string
  validToDate: string
  validToTime: string
  isActive: boolean
}

const needsThreshold = (event: string) =>
  event === 'NTH_RIDE' || event === 'DRIVER_NTH_RIDE'

function getDefaultDateParts() {
  const start = new Date()
  const end = new Date(Date.now() + 90 * 86400000)
  const pad = (n: number) => String(n).padStart(2, '0')
  return {
    startDate: `${start.getFullYear()}-${pad(start.getMonth() + 1)}-${pad(start.getDate())}`,
    startTime: `${pad(start.getHours())}:${pad(start.getMinutes())}`,
    endDate: `${end.getFullYear()}-${pad(end.getMonth() + 1)}-${pad(end.getDate())}`,
    endTime: `${pad(end.getHours())}:${pad(end.getMinutes())}`,
  }
}

function buildInitialDraft(
  program: ReferralProgram | null,
  segment: ReferralSegmentConfig,
): ProgramDraft {
  const defaults = getDefaultDateParts()
  if (!program) {
    return {
      code: '',
      name: '',
      referrerReward: segment.defaultReferrerReward,
      refereeReward: segment.defaultRefereeReward,
      qualifyingEvent: segment.defaultQualifyingEvent,
      qualifyingThreshold: 2,
      maxReferralsStr: '',
      rewardExpiryStr: '',
      validFromDate: defaults.startDate,
      validFromTime: defaults.startTime,
      validToDate: defaults.endDate,
      validToTime: defaults.endTime,
      isActive: true,
    }
  }

  const fromParts = splitIsoToDateAndTime(
    program.validFrom,
    defaults.startDate,
    defaults.startTime,
  )
  const toParts = splitIsoToDateAndTime(
    program.validTo,
    defaults.endDate,
    defaults.endTime,
  )

  return {
    code: program.code,
    name: program.name ?? '',
    referrerReward: program.referrerReward,
    refereeReward: program.refereeReward,
    qualifyingEvent: program.qualifyingEvent,
    qualifyingThreshold: program.qualifyingThreshold > 1 ? program.qualifyingThreshold : 2,
    maxReferralsStr:
      program.maxReferralsPerUser != null ? String(program.maxReferralsPerUser) : '',
    rewardExpiryStr:
      program.rewardExpiryDays != null ? String(program.rewardExpiryDays) : '',
    validFromDate: fromParts.date,
    validFromTime: fromParts.time,
    validToDate: toParts.date,
    validToTime: toParts.time,
    isActive: program.isActive,
  }
}

export const ProgramFormModal: React.FC<ProgramFormModalProps> = ({
  isOpen,
  program,
  segment,
  onClose,
  onSuccess,
}) => {
  const isEdit = Boolean(program)
  const isSuperAdmin = hasRole(useAuthStore((s) => s.user), ['system_admin'])
  const canEditCode = !isEdit || isSuperAdmin
  const wasOpenRef = useRef(false)
  const create = useCreateReferralProgram()
  const update = useUpdateReferralProgram()

  const [initialDraft, setInitialDraft] = useState<ProgramDraft>(() =>
    buildInitialDraft(program, segment),
  )
  const [draft, setDraft] = useState<ProgramDraft>(initialDraft)
  const [error, setError] = useState<string | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)

  useEffect(() => {
    const justOpened = isOpen && !wasOpenRef.current
    wasOpenRef.current = isOpen
    if (!justOpened) return
    const next = buildInitialDraft(program, segment)
    setInitialDraft(next)
    setDraft(next)
    setError(null)
    setConfirmOpen(false)
  }, [isOpen, program, segment])

  const pending = create.isPending || update.isPending
  const showThreshold = needsThreshold(draft.qualifyingEvent)
  const validFromIso = combineDateAndTimeToIso(draft.validFromDate, draft.validFromTime)
  const validToIso = combineDateAndTimeToIso(draft.validToDate, draft.validToTime)

  const durationDays = useMemo(() => {
    const startMs = new Date(validFromIso).getTime()
    const endMs = new Date(validToIso).getTime()
    if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) return 0
    return Math.ceil((endMs - startMs) / 86400000)
  }, [validFromIso, validToIso])

  const isDirty = useMemo(() => {
    if (!isEdit) return true
    return JSON.stringify(draft) !== JSON.stringify(initialDraft)
  }, [draft, initialDraft, isEdit])

  const totalRewardPerRecruit = segment.monetary
    ? (Number(draft.referrerReward) || 0) + (Number(draft.refereeReward) || 0)
    : 0

  const validateAndOpenConfirm = () => {
    setError(null)
    if (canEditCode) {
      const codeError = validateReferralCode(draft.code, isEdit)
      if (codeError) {
        setError(codeError)
        return
      }
    }
    if (!draft.validFromDate || !draft.validToDate) {
      setError('Both Valid From and Valid To dates are required.')
      return
    }
    if (new Date(validToIso).getTime() <= new Date(validFromIso).getTime()) {
      setError('Valid To timestamp must be after Valid From.')
      return
    }
    if (segment.monetary && (draft.referrerReward < 0 || draft.refereeReward < 0)) {
      setError('Reward amounts cannot be negative.')
      return
    }
    if (showThreshold && draft.qualifyingThreshold < 2) {
      setError('Minimum 2 completed rides are required for Nth-ride triggers.')
      return
    }
    setConfirmOpen(true)
  }

  const handleConfirmSave = async () => {
    setConfirmOpen(false)
    setError(null)

    const normalizedCode = draft.code.trim().toUpperCase()
    const payload: ReferralProgramInput = {
      ...(!isEdit && normalizedCode ? { code: normalizedCode } : {}),
      ...(isEdit && isSuperAdmin && normalizedCode !== (program?.code ?? '')
        ? { code: normalizedCode }
        : {}),
      audience: segment.audience,
      name: draft.name.trim() || null,
      referrerReward: segment.monetary ? Number(draft.referrerReward) || 0 : 0,
      refereeReward: segment.monetary ? Number(draft.refereeReward) || 0 : 0,
      rewardType: 'WALLET',
      ...(segment.monetary ? { rewardWallet: 'DRIVER' as const } : {}),
      qualifyingEvent: draft.qualifyingEvent,
      qualifyingThreshold: showThreshold
        ? Math.max(2, Number(draft.qualifyingThreshold) || 2)
        : 1,
      maxReferralsPerUser: draft.maxReferralsStr.trim()
        ? Number(draft.maxReferralsStr)
        : null,
      rewardExpiryDays:
        segment.monetary && draft.rewardExpiryStr.trim()
          ? Number(draft.rewardExpiryStr)
          : null,
      validFrom: validFromIso,
      validTo: validToIso,
      isActive: draft.isActive,
    }

    try {
      if (isEdit && program) {
        await update.mutateAsync({ id: program.id, updates: payload })
        onSuccess({
          title: 'Program Updated',
          message: `${draft.name.trim() || program.code} settings have been updated.`,
        })
      } else {
        const created = await create.mutateAsync(payload)
        onSuccess({
          title: 'Program Created',
          message: `${created?.name || created?.code || 'New referral program'} is saved and ready for invite attribution.`,
        })
      }
    } catch (err) {
      setError(extractReferralError(err))
    }
  }

  const handleClose = () => {
    if (!pending) onClose()
  }

  const deactivatingProgram = isEdit && Boolean(program?.isActive) && !draft.isActive

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={handleClose}
        size="xl"
        icon={<Gift className="w-5 h-5" />}
        title={
          isEdit
            ? `Edit ${segment.programsTitle}`
            : `Create ${segment.segment === 'driver' ? 'Driver Recruitment' : 'Rider Referral'} Program`
        }
        subtitle={segment.description.form}
        footer={
          <div className="flex items-center justify-between w-full gap-3">
            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              {segment.monetary ? (
                <span>
                  Base cost/recruit:{' '}
                  <strong className="font-mono text-[#1F2B6D] dark:text-white">
                    ₹{totalRewardPerRecruit.toFixed(2)}
                  </strong>
                </span>
              ) : (
                <span>Non-monetary ride attribution · ₹0 payout</span>
              )}
            </div>
            <div className="flex items-center gap-2.5 ml-auto">
              <Button variant="outline" size="md" onClick={handleClose} disabled={pending}>
                Cancel
              </Button>
              <Button
                type="button"
                variant="primary"
                size="md"
                loading={pending}
                disabled={pending || !isDirty}
                onClick={validateAndOpenConfirm}
                icon={isEdit ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              >
                {isEdit ? 'Save Changes' : 'Create Program'}
              </Button>
            </div>
          </div>
        }
      >
        <div className="space-y-4 text-left">
          {error && (
            <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 px-4 py-3 text-xs font-medium text-rose-700 dark:text-rose-300 flex items-center gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Section 1: Identity & Qualification */}
          <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
            <div className="flex items-center gap-2.5">
              <span className="w-7 h-7 rounded-lg bg-[#1F2B6D]/[0.07] dark:bg-slate-800 text-[#1F2B6D] dark:text-blue-400 flex items-center justify-center shrink-0">
                <Gift className="w-3.5 h-3.5" />
              </span>
              <div>
                <h4 className="text-xs sm:text-sm font-bold text-[#1F2B6D] dark:text-white leading-tight">
                  1. Program Identity &amp; Qualification
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Name the program and choose which event qualifies an invite.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label
                  htmlFor="program-manual-code-input"
                  className="text-[11px] sm:text-xs font-semibold text-slate-700 dark:text-slate-300 block"
                >
                  {segment.monetary ? 'Program / Reward Code' : 'Program Code'}{' '}
                  {!isEdit ? (
                    <span className="text-slate-400 font-normal">(manual or blank = auto)</span>
                  ) : isSuperAdmin ? (
                    <span className="text-rose-500">*</span>
                  ) : (
                    <span className="text-amber-600 dark:text-amber-400 font-normal">
                      (SuperAdmin only to edit)
                    </span>
                  )}
                </label>
                <input
                  id="program-manual-code-input"
                  placeholder={segment.monetary ? 'e.g. DRIVER_BONUS500' : 'e.g. RIDER_INVITE26'}
                  value={draft.code}
                  maxLength={50}
                  readOnly={isEdit && !isSuperAdmin}
                  onChange={(e) => {
                    if (isEdit && !isSuperAdmin) return
                    setDraft((prev) => ({
                      ...prev,
                      code: sanitizeReferralCodeInput(e.target.value),
                    }))
                  }}
                  className={`${EXECUTIVE_INPUT_CLASS} font-mono uppercase ${
                    isEdit && !isSuperAdmin
                      ? 'bg-slate-100/80 dark:bg-slate-800/80 opacity-85 cursor-not-allowed'
                      : ''
                  }`}
                />
                <span className="text-[10.5px] text-slate-400 block">
                  {isEdit && !isSuperAdmin
                    ? 'Only SuperAdmin (system_admin) can change an existing program code.'
                    : '3–50 characters: A–Z, 0–9, underscore (_), or hyphen (-).'}
                </span>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] sm:text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                  Program Display Name
                </label>
                <input
                  placeholder={
                    segment.segment === 'driver'
                      ? 'e.g. Verified Driver Launch Bonus'
                      : 'e.g. Friend Invite Tracking Program'
                  }
                  value={draft.name}
                  onChange={(e) => setDraft((prev) => ({ ...prev, name: e.target.value }))}
                  className={EXECUTIVE_INPUT_CLASS}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] sm:text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                Qualifies When
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {segment.qualifyingOptions.map((opt) => {
                  const selected = draft.qualifyingEvent === opt.value
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({ ...prev, qualifyingEvent: opt.value }))
                      }
                      className={`p-3 rounded-xl border text-left flex items-start gap-2.5 transition cursor-pointer ${
                        selected
                          ? 'border-2 border-[#1F2B6D] bg-[#1F2B6D]/5 text-[#1F2B6D] dark:bg-[#1F2B6D]/15 dark:border-blue-400 dark:text-blue-300 shadow-2xs'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span
                        className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                          selected
                            ? 'bg-[#1F2B6D] text-white'
                            : 'bg-[#1F2B6D]/[0.07] dark:bg-slate-800 text-[#1F2B6D] dark:text-blue-400'
                        }`}
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold leading-snug">{opt.label}</p>
                        <p className="text-[10px] font-mono text-slate-400 mt-0.5">{opt.value}</p>
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>

            {showThreshold && (
              <div className="max-w-xs space-y-1">
                <label className="text-[11px] sm:text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                  Required Completed Rides <span className="text-rose-500">*</span>
                </label>
                <input
                  type="number"
                  min={2}
                  value={draft.qualifyingThreshold}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      qualifyingThreshold: Number(e.target.value),
                    }))
                  }
                  onWheel={(e) => e.currentTarget.blur()}
                  className={`${EXECUTIVE_INPUT_CLASS} font-mono`}
                />
                <p className="text-[11px] text-slate-400">
                  Minimum 2 rides required before this trigger fires.
                </p>
              </div>
            )}
          </div>

          {/* Section 2: Rewards or Non-Monetary Policy */}
          <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-lg bg-[#1F2B6D]/[0.07] dark:bg-slate-800 text-[#1F2B6D] dark:text-blue-400 flex items-center justify-center shrink-0">
                  <Wallet className="w-3.5 h-3.5" />
                </span>
                <div>
                  <h4 className="text-xs sm:text-sm font-bold text-[#1F2B6D] dark:text-white leading-tight">
                    2. {segment.monetary ? 'Wallet Reward Amounts' : 'Reward Settlement Policy'}
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {segment.monetary
                      ? 'Wallet incentives credited into Driver wallets upon qualification.'
                      : 'Rider referral programs track invite attribution without wallet payouts.'}
                  </p>
                </div>
              </div>
              {segment.monetary && (
                <StatusPill label="DRIVER Wallet" tone="blue" showDot={false} />
              )}
            </div>

            {segment.monetary ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] sm:text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                    Referrer Reward (₹) <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-500 font-mono">
                      ₹
                    </span>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={draft.referrerReward}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          referrerReward: Number(e.target.value),
                        }))
                      }
                      onWheel={(e) => e.currentTarget.blur()}
                      className={`${EXECUTIVE_INPUT_CLASS} pl-7 font-mono`}
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] sm:text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                    {segment.newUserLabel} (₹) <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-500 font-mono">
                      ₹
                    </span>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={draft.refereeReward}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          refereeReward: Number(e.target.value),
                        }))
                      }
                      onWheel={(e) => e.currentTarget.blur()}
                      className={`${EXECUTIVE_INPUT_CLASS} pl-7 font-mono`}
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] sm:text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                    Reward Expiry (Days)
                  </label>
                  <input
                    type="number"
                    min={1}
                    placeholder="No expiry"
                    value={draft.rewardExpiryStr}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, rewardExpiryStr: e.target.value }))
                    }
                    onWheel={(e) => e.currentTarget.blur()}
                    className={`${EXECUTIVE_INPUT_CLASS} font-mono`}
                  />
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-[#1F2B6D]/20 bg-blue-50/60 dark:bg-blue-950/30 p-3.5 flex items-start gap-2.5 text-xs text-[#1F2B6D] dark:text-blue-200">
                <Info className="w-4 h-4 shrink-0 mt-0.5" />
                <p className="text-[11.5px] leading-relaxed">
                  Customer wallets are retired on this platform, so rider referrals pay ₹0 and
                  track invites from signup through qualification without cash payouts.
                </p>
              </div>
            )}
          </div>

          {/* Section 3: Participation Caps & Validity Window */}
          <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-lg bg-[#1F2B6D]/[0.07] dark:bg-slate-800 text-[#1F2B6D] dark:text-blue-400 flex items-center justify-center shrink-0">
                  <Calendar className="w-3.5 h-3.5" />
                </span>
                <div>
                  <h4 className="text-xs sm:text-sm font-bold text-[#1F2B6D] dark:text-white leading-tight">
                    3. Participation Caps &amp; Validity Window
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Set invite quotas, active dates, and runtime availability.
                  </p>
                </div>
              </div>
              <StatusPill
                label={durationDays > 0 ? `${durationDays} days` : 'Invalid range'}
                tone={durationDays > 0 ? 'blue' : 'rose'}
                showDot={false}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
              <div className="space-y-1">
                <label className="text-[11px] sm:text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                  Max Invites Per User
                </label>
                <input
                  type="number"
                  min={1}
                  placeholder="Unlimited invites"
                  value={draft.maxReferralsStr}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, maxReferralsStr: e.target.value }))
                  }
                  onWheel={(e) => e.currentTarget.blur()}
                  className={`${EXECUTIVE_INPUT_CLASS} font-mono`}
                />
              </div>

              <div className="grid grid-cols-5 gap-2">
                <div className="col-span-3">
                  <DatePicker
                    label="Valid From Date"
                    value={draft.validFromDate}
                    onChange={(v) => setDraft((prev) => ({ ...prev, validFromDate: v }))}
                  />
                </div>
                <div className="col-span-2 space-y-1">
                  <label className="text-[11px] sm:text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                    Time
                  </label>
                  <input
                    type="time"
                    value={draft.validFromTime}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, validFromTime: e.target.value }))
                    }
                    className={`${EXECUTIVE_INPUT_CLASS} font-mono`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-5 gap-2">
                <div className="col-span-3">
                  <DatePicker
                    label="Valid To Date"
                    value={draft.validToDate}
                    onChange={(v) => setDraft((prev) => ({ ...prev, validToDate: v }))}
                  />
                </div>
                <div className="col-span-2 space-y-1">
                  <label className="text-[11px] sm:text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                    Time
                  </label>
                  <input
                    type="time"
                    value={draft.validToTime}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, validToTime: e.target.value }))
                    }
                    className={`${EXECUTIVE_INPUT_CLASS} font-mono`}
                  />
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-bold text-[#1F2B6D] dark:text-white">
                  Program Active Status
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {draft.isActive
                    ? 'Active — users can generate invite codes and qualify referrals.'
                    : 'Paused — program stays saved without issuing new rewards.'}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={draft.isActive}
                onClick={() =>
                  setDraft((prev) => ({ ...prev, isActive: !prev.isActive }))
                }
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                  draft.isActive ? 'bg-[#1F2B6D]' : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                    draft.isActive ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>
        </div>
      </Modal>

      <ConfirmationModal
        isOpen={confirmOpen}
        title={
          deactivatingProgram
            ? 'Save & Pause Active Program?'
            : isEdit
              ? 'Save Program Changes?'
              : 'Create Referral Program?'
        }
        description={
          deactivatingProgram
            ? 'Saving with Active Status off will immediately pause new code issuance and prevent pending referrals from qualifying under this program.'
            : isEdit
              ? 'Updated qualification rules, reward amounts, and validity timestamps will apply to future referral activity.'
              : `This will publish the new ${segment.segment} program for invite code generation and attribution.`
        }
        itemName={
          draft.name.trim() ||
          program?.code ||
          (segment.monetary ? 'Driver Recruitment Program' : 'Rider Referral Program')
        }
        confirmText={isEdit ? 'Save Changes' : 'Create Program'}
        cancelText="Go Back"
        variant={deactivatingProgram ? 'warning' : 'info'}
        loading={pending}
        onConfirm={() => void handleConfirmSave()}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  )
}

export default ProgramFormModal
