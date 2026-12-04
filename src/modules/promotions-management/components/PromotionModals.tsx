import React, { useEffect, useState } from 'react'
import {
  AlertCircle,
  Bell,
  Calendar,
  Car,
  ChevronDown,
  Edit2,
  IndianRupee,
  MapPin,
  Percent,
  Plus,
  Tag,
  Target,
  Trash2,
  Users,
} from 'lucide-react'
import {
  DetailsModal,
  ExecutiveDetailsKpiCard,
  FormModal,
  SpecList,
  SpecRow,
  StatusPill,
  EXECUTIVE_OUTLINE_BTN_CLASS,
  formatStatusLabel,
  type DetailsBadge,
} from '@/shared/components/executive'
import DatePicker from '@/shared/components/ui/DatePicker'
import type { AudienceSegment, Campaign, CampaignInput, Promotion } from '../types'

const MODAL_INPUT_CLASS =
  'w-full h-10 px-3 border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1F2B6D]/20 focus:border-[#1F2B6D] shadow-2xs transition'

const CAMPAIGN_STATUSES = [
  'DRAFT',
  'SCHEDULED',
  'RUNNING',
  'PAUSED',
  'COMPLETED',
  'CANCELLED',
] as const

export function extractPromoApiError(err: unknown, fallback: string): string {
  const res = (
    err as { response?: { data?: { error?: { message?: string }; message?: string } } }
  )?.response?.data
  return res?.error?.message ?? res?.message ?? (err as Error)?.message ?? fallback
}

export function splitIsoToDateTime(iso: string | null | undefined, defaultTime = '00:00') {
  if (!iso) return { date: '', time: defaultTime }
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return { date: '', time: defaultTime }
  const pad = (n: number) => String(n).padStart(2, '0')
  return {
    date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    time: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
  }
}

export function combineDateAndTime(date: string, time: string): string | null {
  if (!date.trim()) return null
  const safeTime = time.trim() || '00:00'
  const parsed = new Date(`${date}T${safeTime}`)
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString()
}

interface PromotionDetailsModalProps {
  promotion: Promotion | null
  cityLabel?: string | null
  vehicleLabel?: string | null
  canWrite: boolean
  canEdit?: boolean
  onClose: () => void
  onEdit: (id: string) => void
  onToggleActive?: (promotion: Promotion) => void
}

export const PromotionDetailsModal: React.FC<PromotionDetailsModalProps> = ({
  promotion,
  cityLabel,
  vehicleLabel,
  canWrite,
  canEdit = canWrite,
  onClose,
  onEdit,
  onToggleActive,
}) => {
  if (!promotion) return null

  const rideCap = promotion.maxEligibleRides ?? (promotion.firstRideOnly ? 1 : null)
  const rideCapLabel =
    rideCap != null ? (rideCap === 1 ? 'First 1 Ride' : `First ${rideCap} Rides`) : null

  const discountLabel =
    promotion.discountType === 'PERCENT'
      ? `${promotion.discountValue}% Off`
      : `₹${promotion.discountValue.toFixed(2)} Off`

  const badges: DetailsBadge[] = [
    {
      label: promotion.isActive ? 'Active' : 'Inactive',
      tone: promotion.isActive ? 'emerald' : 'rose',
    },
    {
      label: promotion.discountType === 'PERCENT' ? 'Percentage' : 'Fixed Amount',
      tone: 'blue',
    },
    ...(rideCapLabel ? [{ label: rideCapLabel, tone: 'amber' as const }] : []),
  ]

  return (
    <DetailsModal
      isOpen={Boolean(promotion)}
      onClose={onClose}
      badge={<Tag className="w-4 h-4" />}
      title={`Promotion · ${promotion.code}`}
      subtitle={promotion.title || promotion.description || 'Shared promotion & discount rule.'}
      statusBadges={badges}
      footerActions={
        canWrite || canEdit ? (
          <>
            {canWrite && onToggleActive && (
              <button
                type="button"
                onClick={() => {
                  onClose()
                  onToggleActive(promotion)
                }}
                className={EXECUTIVE_OUTLINE_BTN_CLASS}
              >
                <span>{promotion.isActive ? 'Deactivate' : 'Activate'}</span>
              </button>
            )}
            {canEdit && (
              <button
                type="button"
                onClick={() => {
                  onClose()
                  onEdit(promotion.id)
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] bg-[#1F2B6D] hover:bg-[#182258] text-white text-xs font-semibold shadow-sm transition cursor-pointer"
              >
                <Edit2 className="w-3.5 h-3.5" />
                <span>Edit Promotion</span>
              </button>
            )}
          </>
        ) : undefined
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <ExecutiveDetailsKpiCard
          highlighted
          icon={<Percent className="w-3.5 h-3.5" />}
          label="Discount Benefit"
          value={discountLabel}
          sublabel={
            promotion.maxDiscount != null ? `Cap: ₹${promotion.maxDiscount}` : 'No upper cap'
          }
        />
        <ExecutiveDetailsKpiCard
          icon={<Users className="w-3.5 h-3.5" />}
          label="Redemptions"
          value={
            promotion.usageLimitTotal != null
              ? `${promotion.usedCount}/${promotion.usageLimitTotal}`
              : `${promotion.usedCount}`
          }
          sublabel={
            promotion.usageLimitPerUser != null
              ? `${promotion.usageLimitPerUser} per rider limit`
              : 'Unlimited per rider'
          }
        />
        <ExecutiveDetailsKpiCard
          icon={<IndianRupee className="w-3.5 h-3.5" />}
          label="Minimum Ride Fare"
          value={`₹${promotion.minFare.toFixed(0)}`}
          sublabel={
            rideCap != null
              ? `Applies to first ${rideCap} eligible ride${rideCap === 1 ? '' : 's'}`
              : 'All eligible rides'
          }
        />
      </div>

      <SpecList>
        <SpecRow
          icon={<Tag className="w-4 h-4" />}
          label="Coupon Code"
          value={promotion.code}
          valueClassName="font-mono text-[#1F2B6D] dark:text-blue-400 font-bold"
        />
        {promotion.description && (
          <SpecRow label="Description" value={promotion.description} />
        )}
        <SpecRow
          icon={<MapPin className="w-4 h-4" />}
          label="Eligible City"
          value={cityLabel || promotion.applicableCity || 'All cities'}
        />
        <SpecRow
          icon={<Car className="w-4 h-4" />}
          label="Vehicle Category"
          value={
            promotion.applicableVehicleTypeId
              ? vehicleLabel || promotion.applicableVehicleTypeId
              : 'All vehicles'
          }
        />
        <SpecRow
          icon={<Calendar className="w-4 h-4" />}
          label="Validity Window"
          value={`${new Date(promotion.validFrom).toLocaleString('en-IN')} → ${new Date(promotion.validTo).toLocaleString('en-IN')}`}
          valueClassName="font-mono"
        />
      </SpecList>
    </DetailsModal>
  )
}

type TargetDraft = { key: string; segmentId: string; promotionId: string }

const CAMPAIGN_CODE_PATTERN = /^[A-Z0-9_-]{3,50}$/

interface CampaignFormModalProps {
  isOpen: boolean
  editingCampaign: Campaign | null
  segments: AudienceSegment[]
  promotions: Promotion[]
  canEditTargets?: boolean
  isPending: boolean
  onClose: () => void
  onSave: (
    payload: CampaignInput,
    targets: Array<{ segmentId: string; promotionId?: string | null }>,
    editingId: string | null,
  ) => Promise<void>
}

export const CampaignFormModal: React.FC<CampaignFormModalProps> = ({
  isOpen,
  editingCampaign,
  segments,
  promotions,
  canEditTargets = true,
  isPending,
  onClose,
  onSave,
}) => {
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [objective, setObjective] = useState('ACQUISITION')
  const [status, setStatus] = useState('DRAFT')
  const [budgetStr, setBudgetStr] = useState('')
  const [startDate, setStartDate] = useState('')
  const [startTime, setStartTime] = useState('00:00')
  const [endDate, setEndDate] = useState('')
  const [endTime, setEndTime] = useState('23:59')
  const [targets, setTargets] = useState<TargetDraft[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!isOpen) return
    setError(null)
    if (editingCampaign) {
      const s = splitIsoToDateTime(editingCampaign.startsAt, '00:00')
      const e = splitIsoToDateTime(editingCampaign.endsAt, '23:59')
      setCode(editingCampaign.code)
      setName(editingCampaign.name)
      setObjective(editingCampaign.objective || 'ACQUISITION')
      setStatus(editingCampaign.status || 'DRAFT')
      setBudgetStr(editingCampaign.budget != null ? String(editingCampaign.budget) : '')
      setStartDate(s.date)
      setStartTime(s.time)
      setEndDate(e.date)
      setEndTime(e.time)
      setTargets(
        (editingCampaign.targets ?? []).map((t, i) => ({
          key: t.id || `tgt-${i}`,
          segmentId: t.segmentId,
          promotionId: t.promotionId ?? '',
        })),
      )
    } else {
      setCode('')
      setName('')
      setObjective('ACQUISITION')
      setStatus('DRAFT')
      setBudgetStr('')
      setStartDate('')
      setStartTime('00:00')
      setEndDate('')
      setEndTime('23:59')
      setTargets([])
    }
  }, [isOpen, editingCampaign])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!name.trim()) {
      setError('Campaign name is required.')
      return
    }
    const normalizedCode = code.trim().toUpperCase()
    if (normalizedCode && !CAMPAIGN_CODE_PATTERN.test(normalizedCode)) {
      setError('Campaign code must be 3–50 chars using A–Z, 0–9, underscores, or hyphens.')
      return
    }
    if (budgetStr.trim() !== '') {
      const budgetVal = Number(budgetStr)
      if (!Number.isFinite(budgetVal) || budgetVal < 0) {
        setError('Budget cap must be zero or positive.')
        return
      }
    }
    const startsAtIso = combineDateAndTime(startDate, startTime)
    const endsAtIso = combineDateAndTime(endDate, endTime)
    if (startsAtIso && endsAtIso && new Date(endsAtIso).getTime() <= new Date(startsAtIso).getTime()) {
      setError('Ends At must be after Starts At.')
      return
    }
    try {
      const payload: CampaignInput = {
        ...(normalizedCode ? { code: normalizedCode } : {}),
        name: name.trim(),
        objective,
        status,
        budget: budgetStr.trim() === '' ? null : Number(budgetStr),
        startsAt: startsAtIso,
        endsAt: endsAtIso,
      }
      const cleanedTargets = targets
        .filter((t) => t.segmentId)
        .map((t) => ({
          segmentId: t.segmentId,
          promotionId: t.promotionId || null,
        }))
      await onSave(payload, cleanedTargets, editingCampaign?.id ?? null)
    } catch (err) {
      setError(extractPromoApiError(err, 'Failed to save campaign.'))
    }
  }

  return (
    <FormModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass="max-w-2xl"
      icon={<Bell className="w-5 h-5" />}
      title={
        editingCampaign ? `Edit Campaign · ${editingCampaign.code}` : 'Create Growth Campaign'
      }
      subtitle="Define campaign objective, budget cap, schedule window, and audience segment mappings."
      submitLabel={isPending ? 'Saving…' : editingCampaign ? 'Save Campaign' : 'Create Campaign'}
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
            Campaign Name <span className="text-rose-500">*</span>
          </label>
          <input
            required
            placeholder="e.g. Summer Festival Welcome Offer"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={MODAL_INPUT_CLASS}
          />
        </div>
        <div className="space-y-1">
          <label className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 block">
            Campaign Code <span className="text-slate-400 font-normal">(optional)</span>
          </label>
          <input
            placeholder="AUTO"
            value={code}
            maxLength={50}
            onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))}
            className={`${MODAL_INPUT_CLASS} font-mono uppercase`}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="space-y-1">
          <label className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 block">
            Objective
          </label>
          <div className="relative">
            <select
              value={objective}
              onChange={(e) => setObjective(e.target.value)}
              className={`${MODAL_INPUT_CLASS} pr-8 appearance-none cursor-pointer`}
            >
              <option value="ACQUISITION">Acquisition</option>
              <option value="RETENTION">Retention</option>
              <option value="REACTIVATION">Reactivation</option>
              <option value="AWARENESS">Awareness</option>
            </select>
            <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 block">
            {editingCampaign ? 'Campaign Status' : 'Initial Status'}
          </label>
          {(() => {
            const isTerminalCampaign =
              editingCampaign != null &&
              ['COMPLETED', 'CANCELLED'].includes(editingCampaign.status)
            return (
              <>
                <div className="relative">
                  <select
                    value={status}
                    disabled={isTerminalCampaign}
                    onChange={(e) => setStatus(e.target.value)}
                    className={`${MODAL_INPUT_CLASS} pr-8 appearance-none cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed`}
                  >
                    {CAMPAIGN_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {formatStatusLabel(s)}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
                {isTerminalCampaign && (
                  <p className="text-[10px] text-slate-400">
                    Terminal campaigns cannot change status.
                  </p>
                )}
              </>
            )
          })()}
        </div>

        <div className="space-y-1">
          <label className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 block">
            Budget Cap (₹)
          </label>
          <input
            type="number"
            min={0}
            step="0.01"
            placeholder="Optional cap"
            value={budgetStr}
            onChange={(e) => setBudgetStr(e.target.value)}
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
              placeholder="Start date"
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
              placeholder="End date"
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

      {canEditTargets && (
        <div className="border border-slate-200/90 dark:border-slate-800 rounded-xl p-3.5 bg-slate-50/50 dark:bg-slate-950/40 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-[#1F2B6D] dark:text-white">
                Campaign Targets (Segment ↔ Promotion)
              </p>
              <p className="text-[11px] text-slate-400">
                Pair audience segments with promo discount codes triggered by this campaign.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setTargets((prev) => [
                  ...prev,
                  { key: `new-${Date.now()}-${prev.length}`, segmentId: '', promotionId: '' },
                ])
              }
              className={`${EXECUTIVE_OUTLINE_BTN_CLASS} shrink-0`}
            >
              <Plus className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
              <span>Add Target</span>
            </button>
          </div>

          {targets.length === 0 ? (
            <p className="text-xs text-slate-400 py-2">
              No audience targets linked yet. Click Add Target to assign a segment.
            </p>
          ) : (
            <div className="space-y-2">
              {targets.map((t, idx) => (
                <div
                  key={t.key}
                  className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2 items-center"
                >
                  <select
                    className={MODAL_INPUT_CLASS}
                    value={t.segmentId}
                    onChange={(e) => {
                      const next = [...targets]
                      next[idx] = { ...next[idx], segmentId: e.target.value }
                      setTargets(next)
                    }}
                  >
                    <option value="">Select segment…</option>
                    {segments.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.code} — {s.name}
                      </option>
                    ))}
                  </select>
                  <select
                    className={MODAL_INPUT_CLASS}
                    value={t.promotionId}
                    onChange={(e) => {
                      const next = [...targets]
                      next[idx] = { ...next[idx], promotionId: e.target.value }
                      setTargets(next)
                    }}
                  >
                    <option value="">Any / no linked promo</option>
                    {promotions.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.code} — {p.title || 'Untitled'}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setTargets(targets.filter((item) => item.key !== t.key))}
                    className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition cursor-pointer"
                    title="Remove target"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </FormModal>
  )
}

interface CampaignDetailsModalProps {
  campaign: Campaign | null
  canWrite: boolean
  onClose: () => void
  onEdit: (campaign: Campaign) => void
}

export const CampaignDetailsModal: React.FC<CampaignDetailsModalProps> = ({
  campaign,
  canWrite,
  onClose,
  onEdit,
}) => {
  if (!campaign) return null

  const tone: DetailsBadge['tone'] =
    campaign.status === 'RUNNING'
      ? 'emerald'
      : campaign.status === 'CANCELLED'
        ? 'rose'
        : campaign.status === 'PAUSED'
          ? 'amber'
          : 'blue'

  return (
    <DetailsModal
      isOpen={Boolean(campaign)}
      onClose={onClose}
      badge={<Bell className="w-4 h-4" />}
      title={`${campaign.name} · ${campaign.code}`}
      subtitle={`Objective: ${formatStatusLabel(campaign.objective)}`}
      statusBadges={[{ label: formatStatusLabel(campaign.status), tone }]}
      footerActions={
        canWrite ? (
          <button
            type="button"
            onClick={() => {
              onClose()
              onEdit(campaign)
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] bg-[#1F2B6D] hover:bg-[#182258] text-white text-xs font-semibold shadow-sm transition cursor-pointer"
          >
            <Edit2 className="w-3.5 h-3.5" />
            <span>Edit Campaign</span>
          </button>
        ) : undefined
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <ExecutiveDetailsKpiCard
          highlighted
          icon={<IndianRupee className="w-3.5 h-3.5" />}
          label="Budget Cap"
          value={campaign.budget != null ? `₹${campaign.budget.toLocaleString('en-IN')}` : 'Uncapped'}
          sublabel={`Spent: ₹${campaign.spent.toLocaleString('en-IN')}`}
        />
        <ExecutiveDetailsKpiCard
          icon={<Target className="w-3.5 h-3.5" />}
          label="Linked Targets"
          value={campaign.targets?.length ?? 0}
          sublabel="Segment mappings"
        />
        <ExecutiveDetailsKpiCard
          mono={false}
          icon={<Calendar className="w-3.5 h-3.5" />}
          label="Schedule Window"
          value={campaign.startsAt ? 'Scheduled' : 'Continuous'}
          sublabel={
            campaign.endsAt
              ? `Ends ${new Date(campaign.endsAt).toLocaleDateString('en-IN')}`
              : 'No end date'
          }
        />
      </div>

      <SpecList>
        <SpecRow
          label="Campaign Code"
          value={campaign.code}
          valueClassName="font-mono text-[#1F2B6D] dark:text-blue-400"
        />
        <SpecRow
          label="Schedule Range"
          value={`${campaign.startsAt ? new Date(campaign.startsAt).toLocaleString('en-IN') : 'Immediate'} → ${campaign.endsAt ? new Date(campaign.endsAt).toLocaleString('en-IN') : 'Ongoing'}`}
          valueClassName="font-mono"
        />
      </SpecList>

      {(campaign.targets?.length ?? 0) > 0 && (
        <div className="space-y-2">
          <h4 className="text-[11px] font-bold uppercase tracking-wider text-[#1F2B6D] dark:text-slate-300">
            Segment → Promotion Pairs ({campaign.targets.length})
          </h4>
          <div className="space-y-2">
            {campaign.targets.map((t) => (
              <div
                key={t.id}
                className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30 flex items-center justify-between gap-2 text-xs"
              >
                <div>
                  <span className="font-bold text-[#1F2B6D] dark:text-white">{t.segmentName}</span>
                  <span className="ml-2 font-mono text-[11px] text-slate-500">
                    ({t.segmentCode})
                  </span>
                </div>
                <StatusPill
                  label={t.promotionCode ? `Promo ${t.promotionCode}` : 'Any Promo'}
                  tone="blue"
                  showDot={false}
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </DetailsModal>
  )
}
