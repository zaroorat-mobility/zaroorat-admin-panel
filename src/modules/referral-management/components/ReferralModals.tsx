import React, { useEffect, useRef, useState } from 'react'
import {
  Award,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Edit2,
  Gift,
  Hash,
  History,
  Phone,
  Plus,
  ShieldCheck,
  Sparkles,
  Tag,
  ToggleLeft,
  ToggleRight,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react'
import { ConfirmationModal } from '@/shared/components/ConfirmationModal'
import { Button } from '@/shared/components/ui/Button'
import { Modal } from '@/shared/components/ui/Modal'
import {
  DetailsModal,
  ExecutiveDetailsKpiCard,
  ExecutiveTimeline,
  SpecList,
  SpecRow,
  EXECUTIVE_INPUT_CLASS,
  EXECUTIVE_OUTLINE_BTN_CLASS,
  EXECUTIVE_PRIMARY_BTN_CLASS,
  type DetailsBadge,
  type ExecutiveTimelineItem,
} from '@/shared/components/executive'
import type { ReferralSegmentConfig } from '../constants'
import { useAddMilestone } from '../hooks'
import type {
  ReferralCodeRow,
  ReferralHistoryRow,
  ReferralMilestone,
  ReferralProgram,
} from '../types'
import {
  extractReferralError,
  formatEligibilityLabel,
  formatReferralDate,
  formatReferralDateTime,
} from '../utils'
import { ReferralActivePill, RewardCreditStatusPill } from './ReferralStatusPill'

const HISTORY_BADGE_TONE: Record<string, DetailsBadge['tone']> = {
  PENDING: 'amber',
  SIGNED_UP: 'blue',
  QUALIFIED: 'blue',
  REWARDED: 'emerald',
  EXPIRED: 'slate',
  CANCELLED: 'rose',
}

export const ProgramDetailsModal: React.FC<{
  program: ReferralProgram | null
  segment: ReferralSegmentConfig
  canWrite: boolean
  onClose: () => void
  onEdit: (program: ReferralProgram) => void
  onToggleActive?: (program: ReferralProgram) => void
  onAddMilestone?: (program: ReferralProgram) => void
  onToggleMilestone?: (milestone: ReferralMilestone) => void
  milestoneBusyId?: string | null
}> = ({
  program,
  segment,
  canWrite,
  onClose,
  onEdit,
  onToggleActive,
  onAddMilestone,
  onToggleMilestone,
  milestoneBusyId,
}) => {
  if (!program) return null

  const badges: DetailsBadge[] = [
    {
      label: program.isActive ? 'Active' : 'Inactive',
      tone: program.isActive ? 'emerald' : 'rose',
    },
    {
      label: segment.monetary ? 'Driver Recruitment' : 'Rider Referrals',
      tone: segment.monetary ? 'blue' : 'slate',
    },
    ...(segment.monetary
      ? [{ label: `${program.rewardWallet || 'DRIVER'} Wallet`, tone: 'amber' as const }]
      : [{ label: 'Non-Monetary', tone: 'slate' as const }]),
  ]

  return (
    <DetailsModal
      isOpen={Boolean(program)}
      onClose={onClose}
      badge={<Gift className="w-4 h-4" />}
      title={program.name || program.code}
      subtitle={`Program Code: ${program.code}`}
      statusBadges={badges}
      maxWidthClass="max-w-2xl"
      footerActions={
        canWrite ? (
          <>
            {onToggleActive && (
              <button
                type="button"
                onClick={() => {
                  onClose()
                  onToggleActive(program)
                }}
                className={EXECUTIVE_OUTLINE_BTN_CLASS}
              >
                {program.isActive ? (
                  <>
                    <ToggleLeft className="w-3.5 h-3.5" />
                    <span>Deactivate</span>
                  </>
                ) : (
                  <>
                    <ToggleRight className="w-3.5 h-3.5" />
                    <span>Activate</span>
                  </>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onClose()
                onEdit(program)
              }}
              className={EXECUTIVE_PRIMARY_BTN_CLASS}
            >
              <Edit2 className="w-3.5 h-3.5" />
              <span>Edit Configuration</span>
            </button>
          </>
        ) : undefined
      }
    >
      {/* Top 3 KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        {segment.monetary ? (
          <>
            <ExecutiveDetailsKpiCard
              highlighted
              icon={<Wallet className="w-3.5 h-3.5" />}
              label="Referrer Reward"
              value={`₹${program.referrerReward}`}
              sublabel="Credited on qualification"
            />
            <ExecutiveDetailsKpiCard
              icon={<Users className="w-3.5 h-3.5" />}
              label={segment.newUserLabel}
              value={`₹${program.refereeReward}`}
              sublabel="Credited to new driver"
            />
            <ExecutiveDetailsKpiCard
              icon={<Tag className="w-3.5 h-3.5" />}
              label="Referrals Tracked"
              value={program.referralsCount}
              sublabel={`${program.codesCount} invite codes issued`}
            />
          </>
        ) : (
          <>
            <ExecutiveDetailsKpiCard
              highlighted
              icon={<Tag className="w-3.5 h-3.5" />}
              label="Codes Issued"
              value={program.codesCount}
              sublabel="Active & historical invites"
            />
            <ExecutiveDetailsKpiCard
              icon={<Users className="w-3.5 h-3.5" />}
              label="Tracked Referrals"
              value={program.referralsCount}
              sublabel="Non-monetary ride tracking"
            />
            <ExecutiveDetailsKpiCard
              icon={<Sparkles className="w-3.5 h-3.5" />}
              label="Max Invites / User"
              value={program.maxReferralsPerUser != null ? program.maxReferralsPerUser : '∞'}
              sublabel="Per rider cap"
            />
          </>
        )}
      </div>

      {/* Specification Details */}
      <SpecList>
        <SpecRow
          icon={<ShieldCheck className="w-3.5 h-3.5" />}
          label="Qualifying Event"
          value={formatEligibilityLabel(program)}
        />
        <SpecRow
          icon={<Calendar className="w-3.5 h-3.5" />}
          label="Active Window"
          value={`${formatReferralDateTime(program.validFrom)} → ${formatReferralDateTime(program.validTo)}`}
          valueClassName="font-mono text-[11px]"
        />
        <SpecRow
          icon={<Users className="w-3.5 h-3.5" />}
          label="Max Invites per User"
          value={
            program.maxReferralsPerUser != null
              ? `${program.maxReferralsPerUser} invites`
              : 'Unlimited'
          }
        />
        {segment.monetary && (
          <SpecRow
            icon={<Clock className="w-3.5 h-3.5" />}
            label="Reward Expiry"
            value={
              program.rewardExpiryDays != null
                ? `${program.rewardExpiryDays} days`
                : 'No expiry limit'
            }
          />
        )}
        <SpecRow
          icon={<Calendar className="w-3.5 h-3.5" />}
          label="Created On"
          value={formatReferralDateTime(program.createdAt)}
          valueClassName="font-mono text-[11px]"
        />
      </SpecList>

      {/* Bonus Milestones Section (Driver monetary programs only) */}
      {segment.monetary && (
        <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 p-4 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-[#1F2B6D]/[0.07] dark:bg-slate-800 text-[#1F2B6D] dark:text-blue-400 flex items-center justify-center shrink-0">
                <Award className="w-3.5 h-3.5" />
              </div>
              <div>
                <h4 className="text-xs font-bold text-[#1F2B6D] dark:text-white">
                  Bonus Milestones ({program.milestones?.length ?? 0})
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Extra tiered payouts unlocked at referral volume targets.
                </p>
              </div>
            </div>
            {canWrite && onAddMilestone && (
              <button
                type="button"
                onClick={() => onAddMilestone(program)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#1F2B6D] hover:bg-[#182258] text-white text-[11px] font-semibold shadow-2xs transition cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>Add Milestone</span>
              </button>
            )}
          </div>

          {!program.milestones?.length ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
              No bonus milestones configured for this program yet.
            </p>
          ) : (
            <div className="space-y-2">
              {program.milestones.map((m) => (
                <div
                  key={m.id}
                  className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800 px-3.5 py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-[#1F2B6D] dark:text-white">
                        {m.name}
                      </span>
                      <ReferralActivePill isActive={m.isActive} />
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                      {m.requiredReferrals} qualified referrals →{' '}
                      <span className="font-bold text-slate-800 dark:text-slate-200">
                        ₹{m.bonusAmount} bonus
                      </span>
                    </p>
                  </div>
                  {canWrite && onToggleMilestone && (
                    <button
                      type="button"
                      disabled={milestoneBusyId === m.id}
                      onClick={() => onToggleMilestone(m)}
                      className={EXECUTIVE_OUTLINE_BTN_CLASS}
                    >
                      {milestoneBusyId === m.id
                        ? 'Updating...'
                        : m.isActive
                          ? 'Deactivate'
                          : 'Activate'}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </DetailsModal>
  )
}

export const MilestoneFormModal: React.FC<{
  program: ReferralProgram | null
  onClose: () => void
  onSuccess: (milestoneName: string) => void
}> = ({ program, onClose, onSuccess }) => {
  const isOpen = Boolean(program)
  const wasOpenRef = useRef(false)
  const [name, setName] = useState('')
  const [requiredReferrals, setRequiredReferrals] = useState(5)
  const [bonusAmount, setBonusAmount] = useState(100)
  const [error, setError] = useState<string | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)

  const addMilestone = useAddMilestone()

  useEffect(() => {
    const justOpened = isOpen && !wasOpenRef.current
    wasOpenRef.current = isOpen
    if (!justOpened) return
    setName('')
    setRequiredReferrals(5)
    setBonusAmount(100)
    setError(null)
    setConfirmOpen(false)
  }, [isOpen])

  const handleValidate = () => {
    if (!program) return
    setError(null)
    if (!name.trim()) {
      setError('Milestone name is required.')
      return
    }
    if (requiredReferrals < 1) {
      setError('Required referrals must be at least 1.')
      return
    }
    if (bonusAmount < 0) {
      setError('Bonus amount cannot be negative.')
      return
    }
    setConfirmOpen(true)
  }

  const handleConfirm = async () => {
    if (!program) return
    setConfirmOpen(false)
    setError(null)
    try {
      const createdName = name.trim()
      await addMilestone.mutateAsync({
        programId: program.id,
        data: {
          name: createdName,
          requiredReferrals: Number(requiredReferrals),
          bonusAmount: Number(bonusAmount),
          isActive: true,
        },
      })
      onSuccess(createdName)
    } catch (err) {
      setError(extractReferralError(err))
    }
  }

  const handleClose = () => {
    if (!addMilestone.isPending) onClose()
  }

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={handleClose}
        size="md"
        icon={<Award className="w-5 h-5" />}
        title="Add Bonus Milestone"
        subtitle={
          program
            ? `Reward tier for ${program.name || program.code}`
            : 'Configure milestone target and bonus'
        }
        footer={
          <div className="flex items-center justify-end gap-2.5 w-full">
            <Button
              variant="outline"
              size="md"
              onClick={handleClose}
              disabled={addMilestone.isPending}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              size="md"
              loading={addMilestone.isPending}
              disabled={addMilestone.isPending || !name.trim()}
              onClick={handleValidate}
              icon={<Plus className="w-4 h-4" />}
            >
              Add Milestone
            </Button>
          </div>
        }
      >
        <div className="space-y-4 text-left">
          {error && (
            <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
              Milestone Name <span className="text-rose-500">*</span>
            </label>
            <input
              required
              placeholder="e.g. 5 Qualified Drivers Bonus"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={EXECUTIVE_INPUT_CLASS}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                Required Referrals <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                min={1}
                required
                value={requiredReferrals}
                onChange={(e) => setRequiredReferrals(Number(e.target.value))}
                onWheel={(e) => e.currentTarget.blur()}
                className={`${EXECUTIVE_INPUT_CLASS} font-mono`}
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                Bonus Payout (₹) <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-500 font-mono">
                  ₹
                </span>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  required
                  value={bonusAmount}
                  onChange={(e) => setBonusAmount(Number(e.target.value))}
                  onWheel={(e) => e.currentTarget.blur()}
                  className={`${EXECUTIVE_INPUT_CLASS} pl-7 font-mono`}
                />
              </div>
            </div>
          </div>
        </div>
      </Modal>

      <ConfirmationModal
        isOpen={confirmOpen}
        title="Add Bonus Milestone?"
        description={`Drivers who reach ${requiredReferrals} qualified referrals under this program will unlock a ₹${bonusAmount} bonus payout.`}
        itemName={name.trim() || undefined}
        confirmText="Add Milestone"
        cancelText="Go Back"
        variant="info"
        loading={addMilestone.isPending}
        onConfirm={() => void handleConfirm()}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  )
}

export const ReferralCodeDetailsModal: React.FC<{
  codeRow: ReferralCodeRow | null
  segment: ReferralSegmentConfig
  canWrite: boolean
  canEdit?: boolean
  onClose: () => void
  onEdit?: (row: ReferralCodeRow) => void
  onToggleActive?: (row: ReferralCodeRow) => void
}> = ({ codeRow, segment, canWrite, canEdit = false, onClose, onEdit, onToggleActive }) => {
  const [copied, setCopied] = useState(false)

  if (!codeRow) return null

  const usagePct =
    codeRow.maxUses != null && codeRow.maxUses > 0
      ? Math.min(100, Math.round((codeRow.usesCount / codeRow.maxUses) * 100))
      : null

  const handleCopy = () => {
    void navigator.clipboard?.writeText(codeRow.code)
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  return (
    <DetailsModal
      isOpen={Boolean(codeRow)}
      onClose={onClose}
      badge={<Tag className="w-4 h-4" />}
      title={codeRow.code}
      subtitle={`Program ${codeRow.programCode} · ${segment.codesTitle}`}
      statusBadges={[
        {
          label: codeRow.isActive ? 'Active' : 'Inactive',
          tone: codeRow.isActive ? 'emerald' : 'rose',
        },
        {
          label: segment.segment === 'driver' ? 'Driver Code' : 'Rider Code',
          tone: 'blue',
        },
      ]}
      maxWidthClass="max-w-xl"
      footerActions={
        <>
          <button type="button" onClick={handleCopy} className={EXECUTIVE_OUTLINE_BTN_CLASS}>
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy Code</span>
              </>
            )}
          </button>
          {canEdit && onEdit && (
            <button
              type="button"
              onClick={() => {
                onClose()
                onEdit(codeRow)
              }}
              className={EXECUTIVE_OUTLINE_BTN_CLASS}
            >
              <Edit2 className="w-3.5 h-3.5" />
              <span>Edit Code</span>
            </button>
          )}
          {canWrite && onToggleActive && (
            <button
              type="button"
              onClick={() => {
                onClose()
                onToggleActive(codeRow)
              }}
              className={EXECUTIVE_PRIMARY_BTN_CLASS}
            >
              {codeRow.isActive ? (
                <>
                  <ToggleLeft className="w-3.5 h-3.5" />
                  <span>Deactivate Code</span>
                </>
              ) : (
                <>
                  <ToggleRight className="w-3.5 h-3.5" />
                  <span>Activate Code</span>
                </>
              )}
            </button>
          )}
        </>
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <ExecutiveDetailsKpiCard
          highlighted
          icon={<Hash className="w-3.5 h-3.5" />}
          label="Uses Count"
          value={codeRow.usesCount}
          sublabel="Total referrals claimed"
        />
        <ExecutiveDetailsKpiCard
          icon={<Sparkles className="w-3.5 h-3.5" />}
          label="Usage Cap"
          value={codeRow.maxUses != null ? codeRow.maxUses : '∞'}
          sublabel={usagePct != null ? `${usagePct}% utilized` : 'Unlimited redemptions'}
        />
        <ExecutiveDetailsKpiCard
          mono={false}
          icon={<Calendar className="w-3.5 h-3.5" />}
          label="Issued Date"
          value={formatReferralDate(codeRow.createdAt)}
          sublabel={`Program ${codeRow.programCode}`}
        />
      </div>

      {usagePct != null && (
        <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="text-slate-600 dark:text-slate-300">Code Redemption Utilization</span>
            <span className="font-mono font-bold text-[#1F2B6D] dark:text-blue-400">
              {codeRow.usesCount} / {codeRow.maxUses} ({usagePct}%)
            </span>
          </div>
          <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#1F2B6D] transition-all"
              style={{ width: `${usagePct}%` }}
            />
          </div>
        </div>
      )}

      <SpecList>
        <SpecRow
          icon={<Phone className="w-3.5 h-3.5" />}
          label={segment.segment === 'driver' ? 'Driver Phone' : 'Rider Phone'}
          value={codeRow.userPhone || '—'}
          valueClassName="font-mono"
        />
        <SpecRow
          icon={<Users className="w-3.5 h-3.5" />}
          label="Email Address"
          value={codeRow.userEmail || '—'}
        />
        <SpecRow
          icon={<Hash className="w-3.5 h-3.5" />}
          label="User ID"
          value={codeRow.userId}
          valueClassName="font-mono text-[11px]"
        />
        <SpecRow
          icon={<Gift className="w-3.5 h-3.5" />}
          label="Linked Program"
          value={codeRow.programCode}
          valueClassName="font-mono text-[#1F2B6D] dark:text-blue-400"
        />
      </SpecList>
    </DetailsModal>
  )
}

export const ReferralHistoryDetailsModal: React.FC<{
  referral: ReferralHistoryRow | null
  segment: ReferralSegmentConfig
  onClose: () => void
}> = ({ referral, segment, onClose }) => {
  if (!referral) return null

  const normalizedStatus = (referral.status || '').toUpperCase()
  const totalRewarded = (referral.rewards ?? []).reduce((sum, r) => sum + (Number(r.amount) || 0), 0)
  const refereeTitle = segment.segment === 'driver' ? 'New Driver' : 'New Rider'

  const timelineItems: ExecutiveTimelineItem[] = [
    {
      title: 'Referral Recorded',
      timestamp: formatReferralDateTime(referral.createdAt),
      actor: referral.referrerPhone || referral.referrerEmail || referral.referrerId.slice(0, 8),
      description: `Code ${referral.referralCode || 'Direct'} under program ${referral.programCode}.`,
      icon: <Tag className="w-3.5 h-3.5" />,
      nodeBgClass: 'bg-[#1F2B6D]/[0.07] text-[#1F2B6D] dark:bg-slate-800 dark:text-blue-400',
    },
    ...(referral.signedUpAt
      ? [
          {
            title: `${refereeTitle} Signed Up`,
            timestamp: formatReferralDateTime(referral.signedUpAt),
            actor: referral.refereePhone || referral.refereeEmail || undefined,
            description: 'Account linked to referral invite.',
            icon: <UserCheck className="w-3.5 h-3.5" />,
            nodeBgClass: 'bg-[#1F2B6D]/[0.07] text-[#1F2B6D] dark:bg-slate-800 dark:text-blue-400',
          },
        ]
      : []),
    ...(referral.qualifiedAt
      ? [
          {
            title: 'Qualification Criteria Met',
            timestamp: formatReferralDateTime(referral.qualifiedAt),
            description: `Completed ${referral.qualifyingRides} qualifying ${referral.qualifyingRides === 1 ? 'trip' : 'trips'}.`,
            icon: <CheckCircle2 className="w-3.5 h-3.5" />,
            nodeBgClass: 'bg-[#1F2B6D]/[0.07] text-[#1F2B6D] dark:bg-slate-800 dark:text-blue-400',
          },
        ]
      : []),
    ...(referral.rewardedAt
      ? [
          {
            title: 'Rewards Credited',
            timestamp: formatReferralDateTime(referral.rewardedAt),
            description: segment.monetary
              ? `₹${totalRewarded.toFixed(2)} processed across ${referral.rewards.length} wallet entries.`
              : 'Referral marked complete.',
            icon: <Wallet className="w-3.5 h-3.5" />,
            nodeBgClass: 'bg-[#1F2B6D] text-white',
          },
        ]
      : []),
  ]

  return (
    <DetailsModal
      isOpen={Boolean(referral)}
      onClose={onClose}
      badge={<History className="w-4 h-4" />}
      title={`Referral · ${referral.referralCode || referral.programCode}`}
      subtitle={`Program ${referral.programCode} · ${formatReferralDateTime(referral.createdAt)}`}
      statusBadges={[
        {
          label: normalizedStatus.replace(/_/g, ' '),
          tone: HISTORY_BADGE_TONE[normalizedStatus] ?? 'slate',
        },
        {
          label: segment.monetary ? 'Driver Recruitment' : 'Rider Referral',
          tone: 'blue',
        },
      ]}
      maxWidthClass="max-w-2xl"
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <ExecutiveDetailsKpiCard
          highlighted
          icon={<CheckCircle2 className="w-3.5 h-3.5" />}
          label="Qualifying Rides"
          value={referral.qualifyingRides}
          sublabel="Completed by invitee"
        />
        <ExecutiveDetailsKpiCard
          icon={<Wallet className="w-3.5 h-3.5" />}
          label={segment.monetary ? 'Total Rewards' : 'Tracking Mode'}
          mono={segment.monetary}
          value={segment.monetary ? `₹${totalRewarded.toFixed(2)}` : 'Non-Monetary'}
          sublabel={
            segment.monetary
              ? `${referral.rewards.length} ledger entr${referral.rewards.length === 1 ? 'y' : 'ies'}`
              : 'Customer wallet retired'
          }
        />
        <ExecutiveDetailsKpiCard
          mono={false}
          icon={<Clock className="w-3.5 h-3.5" />}
          label="Window Expires"
          value={referral.expiresAt ? formatReferralDate(referral.expiresAt) : 'No Expiry'}
          sublabel={referral.expiresAt ? 'Referral deadline' : 'Unlimited validity'}
        />
      </div>

      <SpecList>
        <SpecRow
          icon={<Users className="w-3.5 h-3.5" />}
          label="Referrer"
          value={`${referral.referrerPhone || '—'}${referral.referrerEmail ? ` · ${referral.referrerEmail}` : ''}`}
        />
        <SpecRow
          icon={<UserCheck className="w-3.5 h-3.5" />}
          label={refereeTitle}
          value={
            referral.refereePhone || referral.refereeEmail
              ? `${referral.refereePhone || '—'}${referral.refereeEmail ? ` · ${referral.refereeEmail}` : ''}`
              : referral.refereeId
                ? referral.refereeId
                : 'Awaiting registration'
          }
        />
        <SpecRow
          icon={<Tag className="w-3.5 h-3.5" />}
          label="Program & Invite Code"
          value={`${referral.programCode} · ${referral.referralCode || 'Direct link'}`}
          valueClassName="font-mono text-[#1F2B6D] dark:text-blue-400"
        />
      </SpecList>

      {/* Lifecycle Timeline */}
      <div className="space-y-2.5">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Referral Lifecycle
        </h4>
        <ExecutiveTimeline items={timelineItems} />
      </div>

      {/* Rewards Ledger */}
      {referral.rewards.length > 0 && (
        <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 overflow-hidden">
          <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <span className="text-xs font-bold text-[#1F2B6D] dark:text-white">
              Reward Payouts ({referral.rewards.length})
            </span>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {referral.rewards.map((rew) => (
              <div
                key={rew.id}
                className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs bg-white dark:bg-slate-900"
              >
                <div className="min-w-0">
                  <p className="font-bold text-slate-800 dark:text-slate-200 capitalize">
                    {rew.beneficiary.toLowerCase()} · {rew.rewardType}
                  </p>
                  <p className="text-[11px] font-mono text-slate-400">
                    {rew.creditedAt
                      ? `Credited ${formatReferralDateTime(rew.creditedAt)}`
                      : `Created ${formatReferralDateTime(rew.createdAt)}`}
                  </p>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <span className="font-mono font-bold text-[#1F2B6D] dark:text-white">
                    ₹{rew.amount}
                  </span>
                  <RewardCreditStatusPill status={rew.status} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </DetailsModal>
  )
}
