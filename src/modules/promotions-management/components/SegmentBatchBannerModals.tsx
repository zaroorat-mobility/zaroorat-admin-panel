import React, { useEffect, useState } from 'react'
import {
  AlertCircle,
  Calendar,
  ChevronDown,
  CreditCard,
  Edit2,
  Hash,
  Image as ImageIcon,
  Link2,
  Tag,
  Ticket,
  Users,
} from 'lucide-react'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { Pagination } from '@/shared/components/Pagination'
import { FileUploadField } from '@/shared/components/FileUploadField'
import { useFileReadUrl } from '@/shared/hooks/useFileReadUrl'
import {
  DetailsModal,
  ExecutiveDetailsKpiCard,
  FormModal,
  SpecList,
  SpecRow,
  StatusPill,
} from '@/shared/components/executive'
import DatePicker from '@/shared/components/ui/DatePicker'
import { MultiCheckPicker, type MultiCheckOption } from './MultiCheckPicker'
import { CouponStatusPill, PlacementPill } from './PromoStatusPill'
import {
  combineDateAndTime,
  extractPromoApiError,
  splitIsoToDateTime,
} from './PromotionModals'
import type {
  AudienceSegment,
  BannerInput,
  Campaign,
  Coupon,
  CouponBatch,
  CouponBatchInput,
  CouponUpdateInput,
  ManualCouponInput,
  PromoBanner,
  Promotion,
  SegmentInput,
} from '../types'

const MODAL_INPUT_CLASS =
  'w-full h-10 px-3 border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1F2B6D]/20 focus:border-[#1F2B6D] shadow-2xs transition'

const MODAL_TEXTAREA_CLASS =
  'w-full p-3 border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100 placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1F2B6D]/20 focus:border-[#1F2B6D] shadow-2xs transition'

export const BANNER_PLACEMENTS = ['HOME', 'RIDE', 'OFFERS', 'SPLASH'] as const

const PLACEMENT_LABELS: Record<(typeof BANNER_PLACEMENTS)[number], string> = {
  HOME: 'HOME — Customer Home Screen',
  RIDE: 'RIDE — Ride Selection',
  OFFERS: 'OFFERS — Offers & Promos',
  SPLASH: 'SPLASH — App Launch',
}

const SEGMENT_CODE_PATTERN = /^[A-Z0-9_-]{3,50}$/
const COUPON_CODE_PATTERN = /^[A-Z0-9_-]{3,50}$/
const COUPON_STATUS_OPTIONS = ['ACTIVE', 'ASSIGNED', 'EXPIRED', 'VOID'] as const

function extractError(err: unknown, fallback: string): string {
  return extractPromoApiError(err, fallback)
}

export function formatSegmentRulesSummary(rules: AudienceSegment['rules']): string {
  if (!rules) return 'All users (no restriction)'
  const parts: string[] = []
  if (rules.cityCodes?.length) parts.push(`Cities: ${rules.cityCodes.join(', ')}`)
  if (rules.vehicleTypeIds?.length) parts.push(`${rules.vehicleTypeIds.length} vehicle types`)
  const rideCap = rules.maxEligibleRides ?? (rules.firstRideOnly ? 1 : null)
  if (rideCap != null) {
    parts.push(rideCap === 1 ? 'First 1 eligible ride' : `First ${rideCap} eligible rides`)
  }
  if (rules.userIds?.length) parts.push(`${rules.userIds.length} specific users`)
  return parts.length ? parts.join(' · ') : 'All users'
}

interface SwitchRowProps {
  label: string
  description?: string
  checked: boolean
  onChange: (next: boolean) => void
}

const ExecutiveSwitchRow: React.FC<SwitchRowProps> = ({
  label,
  description,
  checked,
  onChange,
}) => (
  <div className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40">
    <div>
      <span className="text-xs font-bold text-[#1F2B6D] dark:text-slate-100 block leading-tight">
        {label}
      </span>
      {description && (
        <span className="text-[11px] text-slate-400 mt-0.5 block leading-tight">
          {description}
        </span>
      )}
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full transition-colors duration-200 ease-in-out focus:outline-none ${
        checked ? 'bg-[#1F2B6D]' : 'bg-slate-300 dark:bg-slate-700'
      }`}
    >
      <span
        className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out mt-0.5 ml-0.5 ${
          checked ? 'translate-x-4' : 'translate-x-0'
        }`}
      />
    </button>
  </div>
)

// ─── AUDIENCE SEGMENTS ──────────────────────────────────────────────────────

interface SegmentFormModalProps {
  isOpen: boolean
  editingSegment: AudienceSegment | null
  cityOptions: MultiCheckOption[]
  vehicleOptions: MultiCheckOption[]
  isPending: boolean
  onClose: () => void
  onSave: (payload: SegmentInput, editingId: string | null) => Promise<void>
}

export const SegmentFormModal: React.FC<SegmentFormModalProps> = ({
  isOpen,
  editingSegment,
  cityOptions,
  vehicleOptions,
  isPending,
  onClose,
  onSave,
}) => {
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [cityCodes, setCityCodes] = useState<string[]>([])
  const [vehicleTypeIds, setVehicleTypeIds] = useState<string[]>([])
  const [limitEligibleRides, setLimitEligibleRides] = useState(false)
  const [maxEligibleRidesStr, setMaxEligibleRidesStr] = useState('')
  const [preservedUserIds, setPreservedUserIds] = useState<string[]>([])
  const [estimatedSize, setEstimatedSize] = useState('')
  const [isDynamic, setIsDynamic] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!isOpen) return
    setError(null)
    if (editingSegment) {
      const existingLimit =
        editingSegment.rules?.maxEligibleRides ??
        (editingSegment.rules?.firstRideOnly ? 1 : null)
      setCode(editingSegment.code)
      setName(editingSegment.name)
      setDescription(editingSegment.description ?? '')
      setCityCodes(editingSegment.rules?.cityCodes ?? [])
      setVehicleTypeIds(editingSegment.rules?.vehicleTypeIds ?? [])
      setLimitEligibleRides(existingLimit != null)
      setMaxEligibleRidesStr(existingLimit != null ? String(existingLimit) : '')
      setPreservedUserIds(editingSegment.rules?.userIds ?? [])
      setEstimatedSize(
        editingSegment.estimatedSize != null ? String(editingSegment.estimatedSize) : '',
      )
      setIsDynamic(editingSegment.isDynamic)
    } else {
      setCode('')
      setName('')
      setDescription('')
      setCityCodes([])
      setVehicleTypeIds([])
      setLimitEligibleRides(false)
      setMaxEligibleRidesStr('')
      setPreservedUserIds([])
      setEstimatedSize('')
      setIsDynamic(true)
    }
  }, [isOpen, editingSegment])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!name.trim()) {
      setError('Segment name is required.')
      return
    }
    const normalizedCode = code.trim().toUpperCase()
    if (normalizedCode && !SEGMENT_CODE_PATTERN.test(normalizedCode)) {
      setError('Segment code must be 3–50 characters using A–Z, 0–9, _, or -.')
      return
    }
    let parsedRideCap: number | null = null
    if (limitEligibleRides) {
      const n = maxEligibleRidesStr.trim() === '' ? NaN : Number(maxEligibleRidesStr)
      if (!Number.isInteger(n) || n < 1 || n > 1000) {
        setError('Number of eligible rides must be a whole positive integer between 1 and 1000.')
        return
      }
      parsedRideCap = n
    }
    const hasRules =
      cityCodes.length > 0 ||
      vehicleTypeIds.length > 0 ||
      parsedRideCap != null ||
      preservedUserIds.length > 0
    const payload: SegmentInput = {
      ...(normalizedCode ? { code: normalizedCode } : {}),
      name: name.trim(),
      description: description.trim() || null,
      estimatedSize: estimatedSize.trim() === '' ? null : Number(estimatedSize),
      isDynamic,
      rules: hasRules
        ? {
            ...(cityCodes.length ? { cityCodes } : {}),
            ...(vehicleTypeIds.length ? { vehicleTypeIds } : {}),
            ...(parsedRideCap != null
              ? {
                  maxEligibleRides: parsedRideCap,
                  ...(parsedRideCap === 1 ? { firstRideOnly: true } : {}),
                }
              : {}),
            ...(preservedUserIds.length ? { userIds: preservedUserIds } : {}),
          }
        : null,
    }
    try {
      await onSave(payload, editingSegment?.id ?? null)
    } catch (err) {
      setError(extractError(err, 'Failed to save audience segment.'))
    }
  }

  return (
    <FormModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass="max-w-2xl"
      icon={<Users className="w-5 h-5" />}
      title={
        editingSegment ? `Edit Segment · ${editingSegment.code}` : 'Create Audience Segment'
      }
      subtitle="Define eligibility criteria by city, vehicle category, and eligible ride limits."
      submitLabel={isPending ? 'Saving…' : editingSegment ? 'Save Segment' : 'Create Segment'}
      isSubmitting={isPending}
      submitDisabled={!name.trim()}
      onSubmit={(e) => void handleSubmit(e)}
    >
      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 font-semibold flex items-center gap-2 text-xs">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="sm:col-span-2 space-y-1">
          <label className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 block">
            Segment Name <span className="text-rose-500">*</span>
          </label>
          <input
            required
            placeholder="e.g. Metro Commuters — Sedan"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={MODAL_INPUT_CLASS}
          />
        </div>
        <div className="space-y-1">
          <label className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 block">
            Segment Code
          </label>
          <input
            placeholder="AUTO"
            maxLength={50}
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))}
            className={`${MODAL_INPUT_CLASS} font-mono uppercase`}
          />
        </div>
        <div className="space-y-1">
          <label className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 block">
            Estimated Reach
          </label>
          <input
            type="number"
            min={0}
            placeholder="Optional count"
            value={estimatedSize}
            onChange={(e) => setEstimatedSize(e.target.value)}
            onWheel={(e) => e.currentTarget.blur()}
            className={`${MODAL_INPUT_CLASS} font-mono`}
          />
        </div>
      </div>

      {preservedUserIds.length > 0 && (
        <div className="p-2.5 rounded-xl border border-blue-200/80 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/30 text-[11px] font-semibold text-[#1F2B6D] dark:text-blue-300">
          Targeting {preservedUserIds.length} explicit rider ID{preservedUserIds.length === 1 ? '' : 's'} preserved on save.
        </div>
      )}

      <div className="space-y-1">
        <label className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 block">
          Description
        </label>
        <textarea
          rows={2}
          placeholder="Optional segment criteria notes..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className={MODAL_TEXTAREA_CLASS}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <MultiCheckPicker
          label="Eligible Cities"
          options={cityOptions}
          value={cityCodes}
          onChange={setCityCodes}
          placeholder="Search cities…"
          emptyHint="None selected = all cities"
        />
        <MultiCheckPicker
          label="Eligible Vehicle Types"
          options={vehicleOptions}
          value={vehicleTypeIds}
          onChange={setVehicleTypeIds}
          placeholder="Search vehicle types…"
          emptyHint="None selected = all vehicle types"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="p-3 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 space-y-2">
          <label className="flex items-start gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={limitEligibleRides}
              onChange={(e) => {
                const checked = e.target.checked
                setLimitEligibleRides(checked)
                if (!checked) setMaxEligibleRidesStr('')
              }}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#1F2B6D] focus:ring-[#1F2B6D] cursor-pointer"
            />
            <div>
              <span className="text-xs font-bold text-[#1F2B6D] dark:text-slate-100 block leading-tight">
                Limit by Number of Eligible Rides
              </span>
              <span className="text-[11px] text-slate-400 mt-0.5 block leading-tight">
                Restrict segment to rider&apos;s first N eligible rides
              </span>
            </div>
          </label>
          {limitEligibleRides && (
            <div className="pl-6 flex items-center gap-2">
              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                Rides:
              </span>
              <input
                type="number"
                min={1}
                max={1000}
                step={1}
                required
                placeholder="e.g. 3"
                value={maxEligibleRidesStr}
                onChange={(e) => setMaxEligibleRidesStr(e.target.value)}
                onWheel={(e) => e.currentTarget.blur()}
                className="w-24 h-8 px-2.5 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-xs font-mono font-semibold text-slate-800 dark:text-slate-100"
              />
            </div>
          )}
        </div>
        <ExecutiveSwitchRow
          label="Dynamic Membership"
          description="Evaluate audience criteria dynamically"
          checked={isDynamic}
          onChange={setIsDynamic}
        />
      </div>
    </FormModal>
  )
}

export const SegmentDetailsModal: React.FC<{
  segment: AudienceSegment | null
  vehicleLabelMap?: Record<string, string>
  canWrite: boolean
  onClose: () => void
  onEdit: (segment: AudienceSegment) => void
}> = ({ segment, vehicleLabelMap, canWrite, onClose, onEdit }) => {
  if (!segment) return null

  const vehicleNames = (segment.rules?.vehicleTypeIds ?? [])
    .map((vid) => vehicleLabelMap?.[vid] || vid)
    .join(', ')

  return (
    <DetailsModal
      isOpen={Boolean(segment)}
      onClose={onClose}
      badge={<Users className="w-4 h-4" />}
      title={`${segment.name} · ${segment.code}`}
      subtitle={segment.description || 'Reusable audience targeting rule.'}
      statusBadges={[
        {
          label: segment.isDynamic ? 'Dynamic Rules' : 'Static Segment',
          tone: segment.isDynamic ? 'blue' : 'slate',
        },
        ...(() => {
          const cap = segment.rules?.maxEligibleRides ?? (segment.rules?.firstRideOnly ? 1 : null)
          return cap != null
            ? [
                {
                  label: cap === 1 ? 'First 1 Ride' : `First ${cap} Rides`,
                  tone: 'amber' as const,
                },
              ]
            : []
        })(),
      ]}
      footerActions={
        canWrite ? (
          <button
            type="button"
            onClick={() => {
              onClose()
              onEdit(segment)
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] bg-[#1F2B6D] hover:bg-[#182258] text-white text-xs font-semibold shadow-sm transition cursor-pointer"
          >
            <Edit2 className="w-3.5 h-3.5" />
            <span>Edit Segment</span>
          </button>
        ) : undefined
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <ExecutiveDetailsKpiCard
          highlighted
          icon={<Users className="w-3.5 h-3.5" />}
          label="Estimated Reach"
          value={segment.estimatedSize != null ? segment.estimatedSize.toLocaleString('en-IN') : 'Not set'}
          sublabel={segment.estimatedSize != null ? 'Manual reach estimate' : 'Evaluated at booking'}
        />
        <ExecutiveDetailsKpiCard
          icon={<Hash className="w-3.5 h-3.5" />}
          label="City Filters"
          value={segment.rules?.cityCodes?.length ?? 0}
          sublabel={
            segment.rules?.cityCodes?.length ? segment.rules.cityCodes.join(', ') : 'All cities'
          }
        />
        <ExecutiveDetailsKpiCard
          icon={<Tag className="w-3.5 h-3.5" />}
          label="Vehicle Filters"
          value={segment.rules?.vehicleTypeIds?.length ?? 0}
          sublabel={vehicleNames || 'All vehicle types'}
        />
      </div>

      <SpecList>
        <SpecRow
          label="Segment Code"
          value={segment.code}
          valueClassName="font-mono text-[#1F2B6D] dark:text-blue-400"
        />
        <SpecRow label="Targeting Summary" value={formatSegmentRulesSummary(segment.rules)} />
        <SpecRow
          label="Last Updated"
          value={new Date(segment.updatedAt).toLocaleString('en-IN')}
          valueClassName="font-mono"
        />
      </SpecList>
    </DetailsModal>
  )
}

// ─── COUPON BATCHES ──────────────────────────────────────────────────────────

interface BatchFormModalProps {
  isOpen: boolean
  promotions: Promotion[]
  campaigns: Campaign[]
  isPending: boolean
  onClose: () => void
  onCreate: (payload: CouponBatchInput) => Promise<void>
}

export const BatchFormModal: React.FC<BatchFormModalProps> = ({
  isOpen,
  promotions,
  campaigns,
  isPending,
  onClose,
  onCreate,
}) => {
  const [promotionId, setPromotionId] = useState('')
  const [campaignId, setCampaignId] = useState('')
  const [name, setName] = useState('')
  const [creationMode, setCreationMode] = useState<'auto' | 'manual' | 'hybrid'>('auto')
  const [manualCodesText, setManualCodesText] = useState('')
  const [prefix, setPrefix] = useState('')
  const [totalCountStr, setTotalCountStr] = useState('')
  const [perUserLimitStr, setPerUserLimitStr] = useState('')
  const [expiresDate, setExpiresDate] = useState('')
  const [isActive, setIsActive] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!isOpen) return
    setPromotionId('')
    setCampaignId('')
    setName('')
    setCreationMode('auto')
    setManualCodesText('')
    setPrefix('')
    setTotalCountStr('')
    setPerUserLimitStr('')
    setExpiresDate('')
    setIsActive(true)
    setError(null)
  }, [isOpen])

  const parsedManualCodes = React.useMemo(
    () =>
      manualCodesText
        .split(/[\n,\s]+/)
        .map((c) => c.trim().toUpperCase())
        .filter(Boolean),
    [manualCodesText],
  )

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!promotionId) {
      setError('Select a linked promotion rule.')
      return
    }
    if (creationMode !== 'auto') {
      if (parsedManualCodes.length === 0) {
        setError('Enter at least one manual coupon code.')
        return
      }
      const badCode = parsedManualCodes.find((c) => !COUPON_CODE_PATTERN.test(c))
      if (badCode) {
        setError(
          `Invalid coupon code "${badCode}". Use 3–50 chars (A–Z, 0–9, _, -).`,
        )
        return
      }
      if (new Set(parsedManualCodes).size !== parsedManualCodes.length) {
        setError('Duplicate coupon codes exist in your manual entry list.')
        return
      }
    }
    let effectiveTotal: number
    if (creationMode === 'manual') {
      effectiveTotal = parsedManualCodes.length
    } else {
      const parsedTotal = totalCountStr.trim() === '' ? NaN : Number(totalCountStr)
      if (!Number.isInteger(parsedTotal) || parsedTotal < Math.max(1, parsedManualCodes.length)) {
        setError(
          `Total batch capacity must be a whole number (at least ${Math.max(1, parsedManualCodes.length)}).`,
        )
        return
      }
      effectiveTotal = parsedTotal
    }

    const parsedPerUser = perUserLimitStr.trim() === '' ? 1 : Number(perUserLimitStr)
    if (!Number.isInteger(parsedPerUser) || parsedPerUser < 1 || parsedPerUser > 100) {
      setError('Per-user redemption limit must be a whole integer between 1 and 100.')
      return
    }

    try {
      await onCreate({
        promotionId,
        campaignId: campaignId || null,
        name: name.trim() || null,
        prefix: creationMode === 'manual' ? null : prefix.trim() || null,
        totalCount: effectiveTotal,
        perUserLimit: parsedPerUser,
        expiresAt: combineDateAndTime(expiresDate, '23:59'),
        isActive,
        generateNow: creationMode !== 'manual',
        ...(creationMode !== 'auto' ? { manualCodes: parsedManualCodes } : {}),
      })
    } catch (err) {
      setError(extractError(err, 'Failed to create coupon batch.'))
    }
  }

  return (
    <FormModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass="max-w-2xl"
      icon={<Ticket className="w-5 h-5" />}
      title="Create Coupon Batch"
      subtitle="Enter manual coupon codes, bulk-generate prefix vouchers, or combine both."
      submitLabel={
        isPending
          ? 'Saving…'
          : creationMode === 'manual'
            ? 'Create Batch with Manual Codes'
            : 'Create & Generate Codes'
      }
      isSubmitting={isPending}
      submitDisabled={!promotionId}
      onSubmit={(e) => void handleSubmit(e)}
    >
      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 font-semibold flex items-center gap-2 text-xs">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 block">
            Linked Promotion <span className="text-rose-500">*</span>
          </label>
          <div className="relative">
            <select
              required
              value={promotionId}
              onChange={(e) => setPromotionId(e.target.value)}
              className={`${MODAL_INPUT_CLASS} pr-8 appearance-none cursor-pointer`}
            >
              <option value="">Select promotion…</option>
              {promotions.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} — {p.title || 'Untitled'}
                </option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 block">
            Parent Campaign <span className="text-slate-400 font-normal">(optional)</span>
          </label>
          <div className="relative">
            <select
              value={campaignId}
              onChange={(e) => setCampaignId(e.target.value)}
              className={`${MODAL_INPUT_CLASS} pr-8 appearance-none cursor-pointer`}
            >
              <option value="">Standalone (no campaign)</option>
              {campaigns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} — {c.name}
                </option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 block">
          Coupon Code Creation Mode
        </label>
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              { id: 'auto', label: 'Auto-Generate' },
              { id: 'manual', label: 'Manual Entry' },
              { id: 'hybrid', label: 'Manual + Auto-Fill' },
            ] as const
          ).map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => setCreationMode(mode.id)}
              className={`h-9 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                creationMode === mode.id
                  ? 'border-[#1F2B6D] bg-[#1F2B6D] text-white'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>
      </div>

      {creationMode !== 'auto' && (
        <div className="space-y-1">
          <label className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 block">
            Manual Coupon Codes ({parsedManualCodes.length} entered)
          </label>
          <textarea
            rows={3}
            placeholder="Enter codes separated by commas or new lines (e.g. FEST100, VIP250)"
            value={manualCodesText}
            onChange={(e) => setManualCodesText(e.target.value.toUpperCase())}
            className={`${MODAL_TEXTAREA_CLASS} font-mono uppercase`}
          />
          <p className="text-[11px] text-slate-400">
            3–50 characters each: A–Z, 0–9, underscore, or hyphen. Checked for duplicates before saving.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="space-y-1">
          <label className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 block">
            Batch Label
          </label>
          <input
            placeholder="e.g. College Fest Run"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={MODAL_INPUT_CLASS}
          />
        </div>
        {creationMode !== 'manual' && (
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 block">
              Code Prefix <span className="text-slate-400 font-normal">(optional)</span>
            </label>
            <input
              placeholder="e.g. CPN"
              value={prefix}
              onChange={(e) => setPrefix(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))}
              className={`${MODAL_INPUT_CLASS} font-mono`}
            />
          </div>
        )}
        {creationMode !== 'manual' && (
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 block">
              Total Batch Capacity <span className="text-rose-500">*</span>
            </label>
            <input
              type="number"
              required
              min={Math.max(1, parsedManualCodes.length)}
              placeholder="e.g. 25"
              value={totalCountStr}
              onChange={(e) => setTotalCountStr(e.target.value)}
              onWheel={(e) => e.currentTarget.blur()}
              className={`${MODAL_INPUT_CLASS} font-mono`}
            />
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 block">
            Per-User Redemption Limit
          </label>
          <input
            type="number"
            min={1}
            max={100}
            placeholder="1"
            value={perUserLimitStr}
            onChange={(e) => setPerUserLimitStr(e.target.value)}
            onWheel={(e) => e.currentTarget.blur()}
            className={`${MODAL_INPUT_CLASS} font-mono`}
          />
        </div>
        <div className="space-y-1">
          <label className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 block">
            Batch Expiry Date <span className="text-slate-400 font-normal">(optional)</span>
          </label>
          <DatePicker
            value={expiresDate}
            onChange={setExpiresDate}
            placeholder="No expiry date"
            iconPosition="left"
          />
        </div>
      </div>

      <ExecutiveSwitchRow
        label="Activate Immediately"
        description="Enable generated codes for redemption upon creation"
        checked={isActive}
        onChange={setIsActive}
      />
    </FormModal>
  )
}

export const BatchCouponsModal: React.FC<{
  batch: CouponBatch | null
  coupons: Coupon[]
  isLoadingCoupons?: boolean
  isErrorCoupons?: boolean
  onRetryCoupons?: () => void
  campaignCode?: string | null
  canAddCoupon?: boolean
  canEditCoupon?: boolean
  isMutatingCoupon?: boolean
  isGeneratingCoupons?: boolean
  searchQuery?: string
  onSearchChange?: (q: string) => void
  statusFilter?: string
  onStatusFilterChange?: (st: string) => void
  page?: number
  totalPages?: number
  totalCount?: number
  pageSize?: number
  onPageChange?: (page: number) => void
  onGenerateCoupons?: (count?: number) => Promise<void>
  onAddManualCoupon?: (payload: ManualCouponInput) => Promise<void>
  onUpdateCoupon?: (id: string, updates: CouponUpdateInput) => Promise<void>
  onClose: () => void
}> = ({
  batch,
  coupons,
  isLoadingCoupons = false,
  isErrorCoupons = false,
  onRetryCoupons,
  campaignCode,
  canAddCoupon = false,
  canEditCoupon = false,
  isMutatingCoupon = false,
  isGeneratingCoupons = false,
  searchQuery = '',
  onSearchChange,
  statusFilter = 'ALL',
  onStatusFilterChange,
  page = 1,
  totalPages = 1,
  totalCount,
  pageSize = 25,
  onPageChange,
  onGenerateCoupons,
  onAddManualCoupon,
  onUpdateCoupon,
  onClose,
}) => {
  const [newCode, setNewCode] = useState('')
  const [editingCouponId, setEditingCouponId] = useState<string | null>(null)
  const [editCode, setEditCode] = useState('')
  const [editStatus, setEditStatus] = useState<(typeof COUPON_STATUS_OPTIONS)[number]>('ACTIVE')
  const [editExpiresDate, setEditExpiresDate] = useState('')
  const [couponErr, setCouponErr] = useState<string | null>(null)

  useEffect(() => {
    setNewCode('')
    setEditingCouponId(null)
    setEditExpiresDate('')
    setCouponErr(null)
  }, [batch?.id])

  if (!batch) return null

  const handleAddCoupon = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!onAddManualCoupon) return
    setCouponErr(null)
    const normalized = newCode.trim().toUpperCase()
    if (!COUPON_CODE_PATTERN.test(normalized)) {
      setCouponErr('Coupon code must be 3–50 chars using A–Z, 0–9, _, or -.')
      return
    }
    try {
      await onAddManualCoupon({ batchId: batch.id, code: normalized })
      setNewCode('')
    } catch (err) {
      setCouponErr(extractError(err, 'Failed to add manual coupon.'))
    }
  }

  const handleGenerateRemaining = async () => {
    if (!onGenerateCoupons) return
    setCouponErr(null)
    try {
      await onGenerateCoupons()
    } catch (err) {
      setCouponErr(extractError(err, 'Failed to generate voucher codes.'))
    }
  }

  const handleSaveEdit = async (coupon: Coupon) => {
    if (!onUpdateCoupon) return
    setCouponErr(null)
    const normalized = editCode.trim().toUpperCase()
    if (!COUPON_CODE_PATTERN.test(normalized)) {
      setCouponErr('Coupon code must be 3–50 chars using A–Z, 0–9, _, or -.')
      return
    }
    try {
      await onUpdateCoupon(coupon.id, {
        code: normalized,
        status: editStatus,
        expiresAt: editExpiresDate ? combineDateAndTime(editExpiresDate, '23:59') : null,
      })
      setEditingCouponId(null)
    } catch (err) {
      setCouponErr(extractError(err, 'Failed to update coupon.'))
    }
  }

  const couponCols: DataTableColumn<Coupon>[] = [
    {
      key: 'code',
      label: 'Voucher Code',
      align: 'left',
      render: (val: string, row) =>
        editingCouponId === row.id ? (
          <input
            value={editCode}
            onChange={(e) => setEditCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))}
            className="h-8 px-2.5 border border-[#1F2B6D] rounded-lg bg-white dark:bg-slate-800 font-mono text-xs font-bold text-[#1F2B6D] dark:text-white uppercase w-40"
          />
        ) : (
          <span className="font-mono font-bold text-xs text-[#1F2B6D] dark:text-blue-400">
            {val}
          </span>
        ),
    },
    {
      key: 'status',
      label: 'Status',
      align: 'center',
      render: (val: string, row) =>
        editingCouponId === row.id ? (
          <select
            value={editStatus}
            onChange={(e) => setEditStatus(e.target.value as (typeof COUPON_STATUS_OPTIONS)[number])}
            className="h-8 px-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100"
          >
            {COUPON_STATUS_OPTIONS.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        ) : (
          <CouponStatusPill status={val} />
        ),
    },
    {
      key: 'expiresAt',
      label: 'Expires',
      align: 'center',
      render: (val: string | null, row) =>
        editingCouponId === row.id ? (
          <input
            type="date"
            value={editExpiresDate}
            onChange={(e) => setEditExpiresDate(e.target.value)}
            className="h-8 px-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 dark:[color-scheme:dark] text-[11px] font-mono text-slate-800 dark:text-slate-100"
          />
        ) : (
          <span className="font-mono text-[11px] text-slate-500">
            {val ? new Date(val).toLocaleDateString('en-IN') : 'Batch default'}
          </span>
        ),
    },
    {
      key: 'redeemedAt',
      label: 'Redeemed',
      align: 'center',
      render: (val: string | null) => (
        <span className="font-mono text-[11px] text-slate-500">
          {val ? new Date(val).toLocaleDateString('en-IN') : '—'}
        </span>
      ),
    },
    ...(canEditCoupon && onUpdateCoupon
      ? [
          {
            key: 'id',
            label: 'Actions',
            align: 'right' as const,
            render: (_: unknown, row: Coupon) => {
              if (row.status === 'REDEEMED') {
                return <span className="text-[11px] text-slate-400">Redeemed (locked)</span>
              }
              if (editingCouponId === row.id) {
                return (
                  <div className="flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      disabled={isMutatingCoupon}
                      onClick={() => void handleSaveEdit(row)}
                      className="px-2 py-1 rounded-md bg-[#1F2B6D] text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingCouponId(null)}
                      className="px-2 py-1 rounded-md border border-slate-300 dark:border-slate-700 text-[11px] font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                )
              }
              return (
                <button
                  type="button"
                  onClick={() => {
                    setEditingCouponId(row.id)
                    setEditCode(row.code)
                    setEditExpiresDate(splitIsoToDateTime(row.expiresAt).date)
                    setEditStatus(
                      COUPON_STATUS_OPTIONS.includes(
                        row.status as (typeof COUPON_STATUS_OPTIONS)[number],
                      )
                        ? (row.status as (typeof COUPON_STATUS_OPTIONS)[number])
                        : 'ACTIVE',
                    )
                    setCouponErr(null)
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-[#1F2B6D] dark:text-blue-400 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Edit2 className="w-3 h-3" />
                  Edit
                </button>
              )
            },
          },
        ]
      : []),
  ]

  const canAddMore = canAddCoupon && batch.generatedCount < batch.totalCount
  const remainingQuota = Math.max(0, batch.totalCount - batch.generatedCount)
  const batchExpired = batch.expiresAt ? new Date(batch.expiresAt).getTime() < Date.now() : false

  return (
    <DetailsModal
      isOpen={Boolean(batch)}
      onClose={onClose}
      maxWidthClass="max-w-3xl"
      badge={<CreditCard className="w-4 h-4" />}
      title={`Coupon Batch · ${batch.name || batch.prefix || batch.id.slice(0, 8)}`}
      subtitle={`Linked Promotion ${batch.promotionCode}${campaignCode ? ` · Campaign ${campaignCode}` : ''}`}
      statusBadges={[
        {
          label: batch.isActive ? 'Active' : 'Inactive',
          tone: batch.isActive ? 'emerald' : 'rose',
        },
        ...(batch.prefix ? [{ label: `${batch.prefix}-*`, tone: 'blue' as const }] : []),
      ]}
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <ExecutiveDetailsKpiCard
          highlighted
          icon={<Ticket className="w-3.5 h-3.5" />}
          label="Codes Generated"
          value={`${batch.generatedCount}/${batch.totalCount}`}
          sublabel="Batch capacity"
        />
        <ExecutiveDetailsKpiCard
          icon={<Users className="w-3.5 h-3.5" />}
          label="Per-User Limit"
          value={batch.perUserLimit}
          sublabel="Max claims per rider"
        />
        <ExecutiveDetailsKpiCard
          mono={false}
          icon={<Calendar className="w-3.5 h-3.5" />}
          label="Batch Expiry"
          value={batch.expiresAt ? new Date(batch.expiresAt).toLocaleDateString('en-IN') : 'No Expiry'}
          sublabel={`Created ${new Date(batch.createdAt).toLocaleDateString('en-IN')}`}
        />
      </div>

      {couponErr && (
        <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 font-semibold flex items-center gap-2 text-xs">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{couponErr}</span>
        </div>
      )}

      {canAddMore && (onAddManualCoupon || onGenerateCoupons) && (
        <form
          onSubmit={(e) => void handleAddCoupon(e)}
          className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40"
        >
          {onAddManualCoupon && (
            <>
              <input
                placeholder="Add manual coupon code (e.g. PARTNER50)"
                value={newCode}
                maxLength={50}
                onChange={(e) =>
                  setNewCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))
                }
                className={`${MODAL_INPUT_CLASS} h-9 font-mono uppercase flex-1`}
              />
              <button
                type="submit"
                disabled={!newCode.trim() || isMutatingCoupon}
                className="h-9 px-4 rounded-xl bg-[#1F2B6D] hover:bg-[#182258] text-white text-xs font-semibold cursor-pointer disabled:opacity-50 shrink-0"
              >
                {isMutatingCoupon ? 'Adding…' : 'Add Manual Code'}
              </button>
            </>
          )}
          {onGenerateCoupons && batch.isActive && !batchExpired && (
            <button
              type="button"
              disabled={isGeneratingCoupons || isMutatingCoupon}
              onClick={() => void handleGenerateRemaining()}
              className="h-9 px-3.5 rounded-xl border border-[#1F2B6D]/30 dark:border-blue-500/40 bg-white dark:bg-slate-800 text-[#1F2B6D] dark:text-blue-300 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer disabled:opacity-50 shrink-0"
            >
              {isGeneratingCoupons ? 'Generating…' : `Auto-Fill (${remainingQuota})`}
            </button>
          )}
        </form>
      )}

      <div className="space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#1F2B6D] dark:text-slate-300">
            Generated Coupon Codes ({totalCount ?? coupons.length})
          </p>
          {(onSearchChange || onStatusFilterChange) && (
            <div className="flex items-center gap-2">
              {onSearchChange && (
                <input
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="Filter code…"
                  className="h-8 px-2.5 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-xs font-mono text-slate-800 dark:text-slate-100 w-36"
                />
              )}
              {onStatusFilterChange && (
                <select
                  value={statusFilter}
                  onChange={(e) => onStatusFilterChange(e.target.value)}
                  className="h-8 px-2 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="ASSIGNED">ASSIGNED</option>
                  <option value="REDEEMED">REDEEMED</option>
                  <option value="EXPIRED">EXPIRED</option>
                  <option value="VOID">VOID</option>
                </select>
              )}
            </div>
          )}
        </div>

        <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <DataTable
            columns={couponCols}
            data={coupons}
            compact={true}
            isLoading={isLoadingCoupons}
            isError={isErrorCoupons}
            onRetry={onRetryCoupons}
            hideToolbar={true}
            selectable={false}
            className="border-0 shadow-none rounded-none bg-transparent"
            resultLabel="coupon codes"
            pageSizeOptions={[25, 50]}
          />
        </div>
        {onPageChange && totalPages > 1 && (
          <Pagination
            currentPage={page}
            totalPages={totalPages}
            pageSize={pageSize}
            totalCount={totalCount}
            onPageChange={onPageChange}
          />
        )}
      </div>
    </DetailsModal>
  )
}

// ─── PROMO BANNERS ───────────────────────────────────────────────────────────

export function BannerImagePreview({
  fileId,
  size = 'thumb',
}: {
  fileId: string
  size?: 'thumb' | 'large'
}) {
  const { url, loading, error } = useFileReadUrl(fileId)
  const [imgFailed, setImgFailed] = useState(false)

  useEffect(() => {
    setImgFailed(false)
  }, [url])

  if (loading) return <span className="text-xs text-slate-400">Loading…</span>
  if (error || imgFailed || !url) {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-500 dark:text-rose-400">
        <AlertCircle className="h-3.5 w-3.5 shrink-0" />
        <span>{size === 'thumb' ? 'Unavailable' : 'Banner artwork unavailable'}</span>
      </span>
    )
  }
  if (size === 'large') {
    return (
      <img
        src={url}
        alt="Promo banner creative"
        onError={() => setImgFailed(true)}
        className="w-full max-h-56 object-cover rounded-xl border border-slate-200 dark:border-slate-800"
      />
    )
  }
  return (
    <img
      src={url}
      alt="Banner preview"
      onError={() => setImgFailed(true)}
      className="h-8 w-14 rounded-lg object-cover border border-slate-200 dark:border-slate-700"
    />
  )
}

interface BannerFormModalProps {
  isOpen: boolean
  editingBanner: PromoBanner | null
  campaigns: Campaign[]
  isPending: boolean
  onClose: () => void
  onSave: (payload: BannerInput, editingId: string | null) => Promise<void>
}

export const BannerFormModal: React.FC<BannerFormModalProps> = ({
  isOpen,
  editingBanner,
  campaigns,
  isPending,
  onClose,
  onSave,
}) => {
  const [title, setTitle] = useState('')
  const [imageFileId, setImageFileId] = useState('')
  const [placement, setPlacement] = useState('HOME')
  const [campaignId, setCampaignId] = useState('')
  const [actionUrl, setActionUrl] = useState('')
  const [priority, setPriority] = useState(0)
  const [startDate, setStartDate] = useState('')
  const [startTime, setStartTime] = useState('00:00')
  const [endDate, setEndDate] = useState('')
  const [endTime, setEndTime] = useState('23:59')
  const [isActive, setIsActive] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!isOpen) return
    setError(null)
    if (editingBanner) {
      const s = splitIsoToDateTime(editingBanner.startsAt, '00:00')
      const e = splitIsoToDateTime(editingBanner.endsAt, '23:59')
      setTitle(editingBanner.title ?? '')
      setImageFileId(editingBanner.imageFileId)
      setPlacement(editingBanner.placement || 'HOME')
      setCampaignId(editingBanner.campaignId ?? '')
      setActionUrl(editingBanner.actionUrl ?? '')
      setPriority(editingBanner.priority)
      setStartDate(s.date)
      setStartTime(s.time)
      setEndDate(e.date)
      setEndTime(e.time)
      setIsActive(editingBanner.isActive)
    } else {
      setTitle('')
      setImageFileId('')
      setPlacement('HOME')
      setCampaignId('')
      setActionUrl('')
      setPriority(0)
      setStartDate('')
      setStartTime('00:00')
      setEndDate('')
      setEndTime('23:59')
      setIsActive(true)
    }
  }, [isOpen, editingBanner])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!imageFileId) {
      setError('Upload a banner image before saving.')
      return
    }
    const startsIso = combineDateAndTime(startDate, startTime)
    const endsIso = combineDateAndTime(endDate, endTime)
    if (startsIso && endsIso && new Date(endsIso).getTime() <= new Date(startsIso).getTime()) {
      setError('Banner end date/time must be after start date/time.')
      return
    }
    try {
      await onSave(
        {
          title: title.trim() || null,
          imageFileId,
          placement,
          campaignId: campaignId || null,
          actionUrl: actionUrl.trim() || null,
          priority: Number(priority) || 0,
          startsAt: startsIso,
          endsAt: endsIso,
          isActive,
        },
        editingBanner?.id ?? null,
      )
    } catch (err) {
      setError(extractError(err, 'Failed to save promo banner.'))
    }
  }

  return (
    <FormModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass="max-w-2xl"
      icon={<ImageIcon className="w-5 h-5" />}
      title={editingBanner ? 'Edit Promo Banner' : 'Create Promo Banner'}
      subtitle="Upload creative artwork and configure in-app placement, priority, and schedule."
      submitLabel={isPending ? 'Saving…' : editingBanner ? 'Save Banner' : 'Create Banner'}
      isSubmitting={isPending}
      submitDisabled={!imageFileId}
      onSubmit={(e) => void handleSubmit(e)}
    >
      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 font-semibold flex items-center gap-2 text-xs">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 block">
            Banner Title
          </label>
          <input
            placeholder="e.g. Zero Surge Weekend"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className={MODAL_INPUT_CLASS}
          />
        </div>
        <div className="space-y-1">
          <label className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 block">
            Action Deep Link / URL
          </label>
          <input
            placeholder="e.g. /offers/welcome"
            value={actionUrl}
            onChange={(e) => setActionUrl(e.target.value)}
            className={MODAL_INPUT_CLASS}
          />
        </div>
      </div>

      <FileUploadField
        label="Banner Creative Artwork"
        value={imageFileId}
        onChange={setImageFileId}
        purpose="PROMO_BANNER"
        required
        helperText="Upload JPG, PNG, or WEBP (max 5 MB, up to 4096×4096 px)"
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="space-y-1">
          <label className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 block">
            App Placement
          </label>
          <div className="relative">
            <select
              value={placement}
              onChange={(e) => setPlacement(e.target.value)}
              className={`${MODAL_INPUT_CLASS} pr-8 appearance-none cursor-pointer`}
            >
              {BANNER_PLACEMENTS.map((p) => (
                <option key={p} value={p}>
                  {PLACEMENT_LABELS[p]}
                </option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 block">
            Linked Campaign
          </label>
          <div className="relative">
            <select
              value={campaignId}
              onChange={(e) => setCampaignId(e.target.value)}
              className={`${MODAL_INPUT_CLASS} pr-8 appearance-none cursor-pointer`}
            >
              <option value="">No campaign</option>
              {campaigns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} — {c.name}
                </option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 block">
            Sort Priority
          </label>
          <input
            type="number"
            min={0}
            max={1000}
            value={priority}
            onChange={(e) => setPriority(Number(e.target.value))}
            onWheel={(e) => e.currentTarget.blur()}
            className={`${MODAL_INPUT_CLASS} font-mono`}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 block">
            Starts At
          </label>
          <div className="grid grid-cols-[1fr_110px] gap-2">
            <DatePicker
              value={startDate}
              onChange={setStartDate}
              placeholder="Start date (optional)"
              iconPosition="left"
            />
            <input
              type="time"
              value={startTime}
              disabled={!startDate}
              onChange={(e) => setStartTime(e.target.value)}
              className={`${MODAL_INPUT_CLASS} dark:[color-scheme:dark] font-mono disabled:opacity-50`}
            />
          </div>
        </div>
        <div className="space-y-1">
          <label className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 block">
            Ends At
          </label>
          <div className="grid grid-cols-[1fr_110px] gap-2">
            <DatePicker
              value={endDate}
              onChange={setEndDate}
              placeholder="End date (optional)"
              iconPosition="left"
            />
            <input
              type="time"
              value={endTime}
              disabled={!endDate}
              onChange={(e) => setEndTime(e.target.value)}
              className={`${MODAL_INPUT_CLASS} dark:[color-scheme:dark] font-mono disabled:opacity-50`}
            />
          </div>
        </div>
      </div>

      <ExecutiveSwitchRow
        label="Banner Active"
        description="Display this banner immediately in the selected app placement slot"
        checked={isActive}
        onChange={setIsActive}
      />
    </FormModal>
  )
}

export const BannerDetailsModal: React.FC<{
  banner: PromoBanner | null
  campaignCode?: string | null
  canWrite: boolean
  onClose: () => void
  onEdit: (banner: PromoBanner) => void
}> = ({ banner, campaignCode, canWrite, onClose, onEdit }) => {
  if (!banner) return null

  return (
    <DetailsModal
      isOpen={Boolean(banner)}
      onClose={onClose}
      maxWidthClass="max-w-2xl"
      badge={<ImageIcon className="w-4 h-4" />}
      title={banner.title || 'Promo Creative Banner'}
      subtitle={`Placement slot ${banner.placement}${campaignCode ? ` · Campaign ${campaignCode}` : ''}`}
      statusBadges={[
        {
          label: banner.isActive ? 'Active' : 'Inactive',
          tone: banner.isActive ? 'emerald' : 'rose',
        },
        { label: banner.placement, tone: 'blue' },
      ]}
      footerActions={
        canWrite ? (
          <button
            type="button"
            onClick={() => {
              onClose()
              onEdit(banner)
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] bg-[#1F2B6D] hover:bg-[#182258] text-white text-xs font-semibold shadow-sm transition cursor-pointer"
          >
            <Edit2 className="w-3.5 h-3.5" />
            <span>Edit Banner</span>
          </button>
        ) : undefined
      }
    >
      <BannerImagePreview fileId={banner.imageFileId} size="large" />

      <SpecList>
        <SpecRow
          icon={<PlacementIcon />}
          label="Placement Slot"
          value={<PlacementPill placement={banner.placement} />}
        />
        <SpecRow label="Priority Order" value={banner.priority} valueClassName="font-mono" />
        <SpecRow
          icon={<Link2 className="w-4 h-4" />}
          label="Action URL"
          value={banner.actionUrl || 'None'}
          valueClassName="font-mono"
        />
        <SpecRow
          icon={<Calendar className="w-4 h-4" />}
          label="Active Window"
          value={`${banner.startsAt ? new Date(banner.startsAt).toLocaleDateString('en-IN') : 'Immediate'} → ${banner.endsAt ? new Date(banner.endsAt).toLocaleDateString('en-IN') : 'Ongoing'}`}
          valueClassName="font-mono"
        />
        <SpecRow
          label="Linked Campaign"
          value={campaignCode ? <StatusPill label={campaignCode} tone="blue" showDot={false} /> : 'None'}
        />
      </SpecList>
    </DetailsModal>
  )
}

const PlacementIcon = () => <Tag className="w-4 h-4" />
