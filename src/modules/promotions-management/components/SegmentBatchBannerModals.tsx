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
import { combineDateAndTime, splitIsoToDateTime } from './PromotionModals'
import type {
  AudienceSegment,
  BannerInput,
  Campaign,
  Coupon,
  CouponBatch,
  CouponBatchInput,
  PromoBanner,
  Promotion,
  SegmentInput,
} from '../types'

const MODAL_INPUT_CLASS =
  'w-full h-10 px-3 border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1F2B6D]/20 focus:border-[#1F2B6D] shadow-2xs transition'

const MODAL_TEXTAREA_CLASS =
  'w-full p-3 border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100 placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1F2B6D]/20 focus:border-[#1F2B6D] shadow-2xs transition'

const PLACEMENTS = ['HOME', 'RIDE', 'WALLET', 'SPLASH', 'OFFERS'] as const

function extractError(err: unknown, fallback: string): string {
  return (
    (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error
      ?.message ??
    (err as Error)?.message ??
    fallback
  )
}

export function formatSegmentRulesSummary(rules: AudienceSegment['rules']): string {
  if (!rules) return 'All users (no restriction)'
  const parts: string[] = []
  if (rules.cityCodes?.length) parts.push(`Cities: ${rules.cityCodes.join(', ')}`)
  if (rules.vehicleTypeIds?.length) parts.push(`${rules.vehicleTypeIds.length} vehicle types`)
  if (rules.firstRideOnly) parts.push('First ride only')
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
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [cityCodes, setCityCodes] = useState<string[]>([])
  const [vehicleTypeIds, setVehicleTypeIds] = useState<string[]>([])
  const [firstRideOnly, setFirstRideOnly] = useState(false)
  const [estimatedSize, setEstimatedSize] = useState('')
  const [isDynamic, setIsDynamic] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!isOpen) return
    setError(null)
    if (editingSegment) {
      setName(editingSegment.name)
      setDescription(editingSegment.description ?? '')
      setCityCodes(editingSegment.rules?.cityCodes ?? [])
      setVehicleTypeIds(editingSegment.rules?.vehicleTypeIds ?? [])
      setFirstRideOnly(Boolean(editingSegment.rules?.firstRideOnly))
      setEstimatedSize(
        editingSegment.estimatedSize != null ? String(editingSegment.estimatedSize) : '',
      )
      setIsDynamic(editingSegment.isDynamic)
    } else {
      setName('')
      setDescription('')
      setCityCodes([])
      setVehicleTypeIds([])
      setFirstRideOnly(false)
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
    const hasRules = cityCodes.length > 0 || vehicleTypeIds.length > 0 || firstRideOnly
    const payload: SegmentInput = {
      name: name.trim(),
      description: description.trim() || null,
      estimatedSize: estimatedSize.trim() === '' ? null : Number(estimatedSize),
      isDynamic,
      rules: hasRules
        ? {
            ...(cityCodes.length ? { cityCodes } : {}),
            ...(vehicleTypeIds.length ? { vehicleTypeIds } : {}),
            ...(firstRideOnly ? { firstRideOnly: true } : {}),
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
      subtitle="Define eligibility criteria by city, vehicle category, and first-ride rules."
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

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
            Estimated Reach
          </label>
          <input
            type="number"
            min={0}
            placeholder="Optional count"
            value={estimatedSize}
            onChange={(e) => setEstimatedSize(e.target.value)}
            className={`${MODAL_INPUT_CLASS} font-mono`}
          />
        </div>
      </div>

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
        <ExecutiveSwitchRow
          label="First Ride Only"
          description="Restrict eligibility to first-time riders"
          checked={firstRideOnly}
          onChange={setFirstRideOnly}
        />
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
  canWrite: boolean
  onClose: () => void
  onEdit: (segment: AudienceSegment) => void
}> = ({ segment, canWrite, onClose, onEdit }) => {
  if (!segment) return null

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
        ...(segment.rules?.firstRideOnly
          ? [{ label: 'First Ride Only', tone: 'amber' as const }]
          : []),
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
          value={segment.estimatedSize != null ? segment.estimatedSize.toLocaleString('en-IN') : 'Dynamic'}
          sublabel={segment.isDynamic ? 'Auto-evaluated cohort' : 'Fixed snapshot'}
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
          sublabel={
            segment.rules?.vehicleTypeIds?.length ? 'Restricted classes' : 'All vehicle types'
          }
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
  const [prefix, setPrefix] = useState('CPN')
  const [totalCount, setTotalCount] = useState(25)
  const [perUserLimit, setPerUserLimit] = useState(1)
  const [expiresDate, setExpiresDate] = useState('')
  const [isActive, setIsActive] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!isOpen) return
    setPromotionId('')
    setCampaignId('')
    setName('')
    setPrefix('CPN')
    setTotalCount(25)
    setPerUserLimit(1)
    setExpiresDate('')
    setIsActive(true)
    setError(null)
  }, [isOpen])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!promotionId) {
      setError('Select a linked promotion rule.')
      return
    }
    try {
      await onCreate({
        promotionId,
        campaignId: campaignId || null,
        name: name.trim() || null,
        prefix: prefix.trim() || null,
        totalCount,
        perUserLimit,
        expiresAt: combineDateAndTime(expiresDate, '23:59'),
        isActive,
        generateNow: true,
      })
    } catch (err) {
      setError(extractError(err, 'Failed to generate coupon batch.'))
    }
  }

  return (
    <FormModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass="max-w-2xl"
      icon={<Ticket className="w-5 h-5" />}
      title="Generate Coupon Batch"
      subtitle="Bulk-generate unique voucher codes tied to a promotion and optional campaign."
      submitLabel={isPending ? 'Generating…' : 'Create & Generate Codes'}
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
        <div className="space-y-1">
          <label className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 block">
            Code Prefix
          </label>
          <input
            placeholder="CPN"
            value={prefix}
            onChange={(e) => setPrefix(e.target.value.toUpperCase())}
            className={`${MODAL_INPUT_CLASS} font-mono`}
          />
        </div>
        <div className="space-y-1">
          <label className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 block">
            Codes to Generate
          </label>
          <input
            type="number"
            min={1}
            value={totalCount}
            onChange={(e) => setTotalCount(Number(e.target.value))}
            className={`${MODAL_INPUT_CLASS} font-mono`}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 block">
            Per-User Redemption Limit
          </label>
          <input
            type="number"
            min={1}
            value={perUserLimit}
            onChange={(e) => setPerUserLimit(Number(e.target.value))}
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
  campaignCode?: string | null
  onClose: () => void
}> = ({ batch, coupons, isLoadingCoupons = false, campaignCode, onClose }) => {
  if (!batch) return null

  const couponCols: DataTableColumn<Coupon>[] = [
    {
      key: 'code',
      label: 'Voucher Code',
      align: 'left',
      render: (val: string) => (
        <span className="font-mono font-bold text-xs text-[#1F2B6D] dark:text-blue-400">
          {val}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      align: 'center',
      render: (val: string) => <CouponStatusPill status={val} />,
    },
    {
      key: 'expiresAt',
      label: 'Expires',
      align: 'center',
      render: (val: string | null) => (
        <span className="font-mono text-[11px] text-slate-500">
          {val ? new Date(val).toLocaleDateString('en-IN') : '—'}
        </span>
      ),
    },
  ]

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

      <div className="space-y-2">
        <p className="text-[11px] font-bold uppercase tracking-wider text-[#1F2B6D] dark:text-slate-300">
          Generated Coupon Codes ({coupons.length})
        </p>
        <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <DataTable
            columns={couponCols}
            data={coupons}
            compact={true}
            isLoading={isLoadingCoupons}
            hideToolbar={true}
            selectable={false}
            className="border-0 shadow-none rounded-none bg-transparent"
            resultLabel="coupon codes"
            pageSizeOptions={[5, 10, 25]}
          />
        </div>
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
  const { url, loading } = useFileReadUrl(fileId)
  if (loading) return <span className="text-xs text-slate-400">Loading…</span>
  if (!url) {
    return (
      <span className="text-xs font-mono text-slate-400">
        {size === 'thumb' ? `${fileId.slice(0, 8)}…` : `File ID: ${fileId}`}
      </span>
    )
  }
  if (size === 'large') {
    return (
      <img
        src={url}
        alt="Promo banner creative"
        className="w-full max-h-56 object-cover rounded-xl border border-slate-200 dark:border-slate-800"
      />
    )
  }
  return <img src={url} alt="" className="h-8 w-14 rounded-lg object-cover border border-slate-200" />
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
  const [endDate, setEndDate] = useState('')
  const [isActive, setIsActive] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!isOpen) return
    setError(null)
    if (editingBanner) {
      setTitle(editingBanner.title ?? '')
      setImageFileId(editingBanner.imageFileId)
      setPlacement(editingBanner.placement || 'HOME')
      setCampaignId(editingBanner.campaignId ?? '')
      setActionUrl(editingBanner.actionUrl ?? '')
      setPriority(editingBanner.priority)
      setStartDate(splitIsoToDateTime(editingBanner.startsAt).date)
      setEndDate(splitIsoToDateTime(editingBanner.endsAt).date)
      setIsActive(editingBanner.isActive)
    } else {
      setTitle('')
      setImageFileId('')
      setPlacement('HOME')
      setCampaignId('')
      setActionUrl('')
      setPriority(0)
      setStartDate('')
      setEndDate('')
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
    try {
      await onSave(
        {
          title: title.trim() || null,
          imageFileId,
          placement,
          campaignId: campaignId || null,
          actionUrl: actionUrl.trim() || null,
          priority: Number(priority) || 0,
          startsAt: combineDateAndTime(startDate, '00:00'),
          endsAt: combineDateAndTime(endDate, '23:59'),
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
        helperText="Upload JPG, PNG, or WEBP (max 5 MB)"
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
              {PLACEMENTS.map((p) => (
                <option key={p} value={p}>
                  {p}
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
            className={`${MODAL_INPUT_CLASS} font-mono`}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 block">
            Starts Date
          </label>
          <DatePicker
            value={startDate}
            onChange={setStartDate}
            placeholder="Start date (optional)"
            iconPosition="left"
          />
        </div>
        <div className="space-y-1">
          <label className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 block">
            Ends Date
          </label>
          <DatePicker
            value={endDate}
            onChange={setEndDate}
            placeholder="End date (optional)"
            iconPosition="left"
          />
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
