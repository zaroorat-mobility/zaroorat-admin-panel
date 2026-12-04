import React, { useEffect, useMemo, useState } from 'react'
import { AlertCircle, Search, Tag, UserCheck } from 'lucide-react'
import { FormModal } from '@/shared/components/executive'
import { CustomSelect } from '@/shared/components/ui/CustomSelect'
import type { ReferralSegmentConfig } from '../constants'
import {
  useCreateReferralCode,
  useReferralCodeOwners,
  useUpdateReferralCode,
} from '../hooks'
import type { ReferralCodeRow, ReferralProgram } from '../types'
import {
  extractReferralError,
  sanitizeReferralCodeInput,
  validateReferralCode,
} from '../utils'

const MODAL_INPUT_CLASS =
  'w-full h-10 px-3 border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1F2B6D]/20 focus:border-[#1F2B6D] shadow-2xs transition'

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export interface CodeFormModalProps {
  isOpen: boolean
  editingCode: ReferralCodeRow | null
  segment: ReferralSegmentConfig
  programs: ReferralProgram[]
  canWrite: boolean
  isSuperAdmin: boolean
  onClose: () => void
  onSuccess: (notice: { title: string; message: string }) => void
}

export const CodeFormModal: React.FC<CodeFormModalProps> = ({
  isOpen,
  editingCode,
  segment,
  programs,
  canWrite,
  isSuperAdmin,
  onClose,
  onSuccess,
}) => {
  const isEdit = Boolean(editingCode)
  const canSubmit = isEdit ? isSuperAdmin : canWrite

  const [code, setCode] = useState('')
  const [programId, setProgramId] = useState('')
  const [ownerSearch, setOwnerSearch] = useState('')
  const [userId, setUserId] = useState('')
  const [manualUuidMode, setManualUuidMode] = useState(false)
  const [maxUsesStr, setMaxUsesStr] = useState('')
  const [isActive, setIsActive] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const createCode = useCreateReferralCode()
  const updateCode = useUpdateReferralCode()
  const isPending = createCode.isPending || updateCode.isPending

  const {
    data: ownerOptionsData,
    isLoading: isLoadingOwners,
  } = useReferralCodeOwners(
    {
      audience: segment.audience,
      ...(ownerSearch.trim() ? { search: ownerSearch.trim() } : {}),
      limit: 25,
    },
    isOpen && !isEdit && !manualUuidMode,
  )

  useEffect(() => {
    if (!isOpen) return
    setError(null)
    setOwnerSearch('')
    setManualUuidMode(false)

    if (editingCode) {
      setCode(editingCode.code)
      setProgramId(editingCode.programId)
      setUserId(editingCode.userId)
      setMaxUsesStr(editingCode.maxUses != null ? String(editingCode.maxUses) : '')
      setIsActive(editingCode.isActive)
      return
    }

    const defaultProgram = programs.find((p) => p.isActive) ?? programs[0]
    setCode('')
    setProgramId(defaultProgram?.id ?? '')
    setUserId('')
    setMaxUsesStr('')
    setIsActive(true)
  }, [isOpen, editingCode, programs])

  const programSelectOptions = useMemo(
    () =>
      programs.map((p) => ({
        value: p.id,
        label: p.name ? `${p.code} — ${p.name}` : p.code,
        description: p.isActive ? 'Active program' : 'Inactive program',
      })),
    [programs],
  )

  const ownerSelectOptions = useMemo(
    () =>
      (ownerOptionsData ?? []).map((owner) => {
        const tag = owner.codeTag ? ` · ${owner.codeTag}` : ''
        const verification =
          segment.audience === 'DRIVER' && owner.verificationStatus
            ? ` · ${owner.verificationStatus}`
            : ''
        return {
          value: owner.userId,
          label: `${owner.displayName} (${owner.phoneNumber})`,
          description: `${owner.email || owner.userId.slice(0, 8)}${tag}${verification}`,
        }
      }),
    [ownerOptionsData, segment.audience],
  )

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!canSubmit || isPending) return
    setError(null)

    const codeError = validateReferralCode(code, true)
    if (codeError) {
      setError(codeError)
      return
    }
    const normalizedCode = code.trim().toUpperCase()

    let maxUses: number | null = null
    if (maxUsesStr.trim()) {
      const parsed = Number(maxUsesStr.trim())
      if (!Number.isInteger(parsed) || parsed < 1) {
        setError('Maximum redemptions must be a whole number greater than 0.')
        return
      }
      maxUses = parsed
    }

    try {
      if (isEdit && editingCode) {
        const updated = await updateCode.mutateAsync({
          id: editingCode.id,
          updates: {
            code: normalizedCode,
            maxUses,
            isActive,
          },
        })
        onSuccess({
          title: 'Referral Code Updated',
          message: `Code "${updated.code}" has been updated while preserving historical referral records.`,
        })
        return
      }

      if (!programId) {
        setError(`Please select a ${segment.segment} referral program.`)
        return
      }
      const trimmedUserId = userId.trim()
      if (!UUID_PATTERN.test(trimmedUserId)) {
        setError(
          `Please select a valid ${segment.segment} owner or enter a valid user UUID.`,
        )
        return
      }

      const created = await createCode.mutateAsync({
        userId: trimmedUserId,
        programId,
        code: normalizedCode,
        maxUses,
        isActive,
      })
      onSuccess({
        title: 'Referral Code Created',
        message: `Manual ${segment.segment} referral code "${created.code}" has been saved and is ready for use.`,
      })
    } catch (err) {
      setError(extractReferralError(err))
    }
  }

  return (
    <FormModal
      isOpen={isOpen}
      onClose={onClose}
      icon={<Tag className="w-4 h-4" />}
      title={
        isEdit
          ? `Edit ${segment.segment === 'driver' ? 'Driver' : 'Rider'} Referral Code`
          : `Create Manual ${segment.segment === 'driver' ? 'Driver' : 'Rider'} Referral Code`
      }
      subtitle={
        isEdit
          ? 'SuperAdmin update for existing referral code without altering historical attributions'
          : `Manually assign a custom invite code under an existing ${segment.segment} program`
      }
      maxWidthClass="max-w-xl"
      onSubmit={handleSubmit}
      submitLabel={isPending ? 'Saving...' : isEdit ? 'Save Code Changes' : 'Create Code'}
      isSubmitting={isPending}
      submitDisabled={!canSubmit || (!isEdit && programs.length === 0)}
    >
      {error && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 font-semibold flex items-center gap-2 text-xs"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {isEdit && !isSuperAdmin && (
        <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-xs text-amber-800 dark:text-amber-300 font-semibold">
          SuperAdmin (system_admin) permissions are required to edit existing referral codes.
        </div>
      )}

      {isEdit && editingCode ? (
        <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-lg bg-[#1F2B6D]/[0.08] dark:bg-slate-800 text-[#1F2B6D] dark:text-blue-400 flex items-center justify-center shrink-0">
              <UserCheck className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#1F2B6D] dark:text-white truncate">
                {editingCode.userName || editingCode.userPhone || editingCode.userId}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono truncate">
                Program: {editingCode.programCode} · Uses: {editingCode.usesCount}
              </p>
            </div>
          </div>
          <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[#1F2B6D]/10 text-[#1F2B6D] dark:bg-blue-950/60 dark:text-blue-300">
            Owner &amp; history locked
          </span>
        </div>
      ) : (
        <div className="space-y-3">
          <CustomSelect
            label={`${segment.segment === 'driver' ? 'Driver' : 'Rider'} Program *`}
            options={programSelectOptions}
            value={programId}
            onChange={setProgramId}
            placeholder={
              programs.length === 0
                ? `No ${segment.segment} programs found`
                : `Select a ${segment.segment} program`
            }
            disabled={!canSubmit || programs.length === 0}
          />

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
                Assign to {segment.segment === 'driver' ? 'Driver' : 'Rider'} *
              </label>
              <button
                type="button"
                onClick={() => setManualUuidMode((prev) => !prev)}
                className="text-[11px] font-semibold text-[#1F2B6D] dark:text-blue-400 hover:underline cursor-pointer"
              >
                {manualUuidMode ? 'Search by name / phone' : 'Enter User UUID directly'}
              </button>
            </div>

            {manualUuidMode ? (
              <input
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                placeholder="Paste user UUID (e.g. 0195...)"
                disabled={!canSubmit}
                className={`${MODAL_INPUT_CLASS} font-mono`}
              />
            ) : (
              <div className="space-y-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    value={ownerSearch}
                    onChange={(e) => setOwnerSearch(e.target.value)}
                    placeholder={`Filter ${segment.segment}s by name, phone, email, or code...`}
                    disabled={!canSubmit}
                    className={`${MODAL_INPUT_CLASS} pl-8`}
                  />
                </div>
                <CustomSelect
                  options={ownerSelectOptions}
                  value={userId}
                  onChange={setUserId}
                  placeholder={
                    isLoadingOwners
                      ? `Loading ${segment.segment}s...`
                      : ownerSelectOptions.length === 0
                        ? `No matching ${segment.segment}s found`
                        : `Select a ${segment.segment}`
                  }
                  disabled={!canSubmit || isLoadingOwners}
                />
              </div>
            )}
          </div>
        </div>
      )}

      <div className="space-y-1">
        <label
          htmlFor="manual-referral-code-input"
          className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 block"
        >
          Manual Referral Code *
        </label>
        <input
          id="manual-referral-code-input"
          value={code}
          onChange={(e) => setCode(sanitizeReferralCodeInput(e.target.value))}
          placeholder={segment.segment === 'driver' ? 'e.g. DRIVER_VIP10' : 'e.g. RIDER_VIP10'}
          maxLength={50}
          disabled={!canSubmit}
          className={`${MODAL_INPUT_CLASS} font-mono uppercase`}
        />
        <span className="text-[10.5px] text-slate-400 block">
          3–50 characters: A–Z, 0–9, underscore (_), or hyphen (-). Stored in uppercase and checked
          for uniqueness.
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
        <div className="space-y-1">
          <label
            htmlFor="referral-code-max-uses"
            className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 block"
          >
            Max Redemptions <span className="text-slate-400 font-normal">(blank = unlimited)</span>
          </label>
          <input
            id="referral-code-max-uses"
            type="number"
            min={1}
            step={1}
            value={maxUsesStr}
            onChange={(e) => setMaxUsesStr(e.target.value)}
            onWheel={(e) => e.currentTarget.blur()}
            placeholder="Unlimited"
            disabled={!canSubmit}
            className={`${MODAL_INPUT_CLASS} font-mono`}
          />
        </div>

        <label className="flex items-center gap-2.5 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 cursor-pointer select-none">
          <input
            id="referral-code-active"
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            disabled={!canSubmit}
            className="h-4 w-4 rounded border-slate-300 text-[#1F2B6D] focus:ring-[#1F2B6D] cursor-pointer"
          />
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            Code is active for redemptions
          </span>
        </label>
      </div>
    </FormModal>
  )
}
