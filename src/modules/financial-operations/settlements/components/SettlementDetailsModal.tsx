import React from 'react'
import {
  Calendar,
  CheckCircle2,
  DollarSign,
  Eye,
  Landmark,
  Play,
  SlidersHorizontal,
  TrendingDown,
  TrendingUp,
  User,
  Users,
} from 'lucide-react'
import {
  FinanceDetailsKpiCard,
  FinanceDetailsModal,
  FinanceSpecList,
  FinanceSpecRow,
  FINANCE_OUTLINE_BTN_CLASS,
  FINANCE_PRIMARY_BTN_CLASS,
  formatStatusLabel,
  type FinanceDetailsBadge,
} from '../../components'
import type { SettlementBatch, SettlementStatus } from '../types'

interface SettlementDetailsModalProps {
  batch: SettlementBatch | null
  onClose: () => void
  onViewDetails: (id: string) => void
  onRequestStatusChange?: (batch: SettlementBatch, nextStatus: 'pending' | 'processing' | 'completed') => void
}

const getStatusTone = (status: SettlementStatus): FinanceDetailsBadge['tone'] => {
  if (status === 'completed') return 'emerald'
  if (status === 'failed') return 'rose'
  if (status === 'pending' || status === 'processing') return 'amber'
  return 'slate'
}

/**
 * Executive details popup modal matching PricingDetailsModal / SettlementFailureDetailsModal.
 */
export const SettlementDetailsModal: React.FC<SettlementDetailsModalProps> = ({
  batch,
  onClose,
  onViewDetails,
  onRequestStatusChange,
}) => {
  if (!batch) return null

  return (
    <FinanceDetailsModal
      isOpen={Boolean(batch)}
      onClose={onClose}
      badge={<Landmark className="w-4 h-4" />}
      title={`Settlement · ${batch.batchNumber}`}
      subtitle={`Driver payout cycle from ${batch.periodStart} to ${batch.periodEnd}.`}
      statusBadges={[{ label: formatStatusLabel(batch.status), tone: getStatusTone(batch.status) }]}
      footerActions={
        <>
          <button
            type="button"
            onClick={() => {
              onClose()
              onViewDetails(batch.id)
            }}
            className={FINANCE_OUTLINE_BTN_CLASS}
          >
            <Eye className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
            <span>Open Full Batch</span>
          </button>
          {batch.status === 'draft' && onRequestStatusChange && (
            <button
              type="button"
              onClick={() => {
                onClose()
                onRequestStatusChange(batch, 'pending')
              }}
              className={FINANCE_PRIMARY_BTN_CLASS}
            >
              <Play className="w-3.5 h-3.5" />
              <span>Submit for Approval</span>
            </button>
          )}
          {batch.status === 'pending' && onRequestStatusChange && (
            <button
              type="button"
              onClick={() => {
                onClose()
                onRequestStatusChange(batch, 'processing')
              }}
              className={FINANCE_PRIMARY_BTN_CLASS}
            >
              <Play className="w-3.5 h-3.5" />
              <span>Start Processing</span>
            </button>
          )}
          {batch.status === 'processing' && onRequestStatusChange && (
            <button
              type="button"
              onClick={() => {
                onClose()
                onRequestStatusChange(batch, 'completed')
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm transition cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Mark Completed</span>
            </button>
          )}
        </>
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <FinanceDetailsKpiCard
          highlighted
          icon={<Landmark className="w-3.5 h-3.5" />}
          label="Net Driver Payable"
          value={`₹${batch.totalNetPayable.toLocaleString('en-IN')}`}
          sublabel="Total disbursement"
        />
        <FinanceDetailsKpiCard
          icon={<DollarSign className="w-3.5 h-3.5" />}
          label="Gross Earnings"
          value={`₹${batch.totalGrossAmount.toLocaleString('en-IN')}`}
          sublabel={`Commission -₹${batch.totalCommission.toLocaleString('en-IN')}`}
        />
        <FinanceDetailsKpiCard
          icon={<Users className="w-3.5 h-3.5" />}
          label="Drivers Included"
          value={batch.totalDrivers}
          sublabel={`Adjustments: ${batch.adjustments?.length ?? 0}`}
        />
      </div>

      <FinanceSpecList>
        <FinanceSpecRow
          icon={<Calendar className="w-4 h-4" />}
          label="Settlement Period"
          value={`${batch.periodStart} → ${batch.periodEnd}`}
          valueClassName="font-mono"
        />
        <FinanceSpecRow
          icon={<TrendingDown className="w-4 h-4" />}
          label="Platform Commission Deducted"
          value={`-₹${batch.totalCommission.toLocaleString('en-IN')}`}
          valueClassName="font-mono text-rose-600 dark:text-rose-400"
        />
        <FinanceSpecRow
          icon={<SlidersHorizontal className="w-4 h-4" />}
          label="Refund Adjustments"
          value={`-₹${batch.totalRefundAdjustments.toLocaleString('en-IN')}`}
          valueClassName="font-mono text-amber-600 dark:text-amber-400"
        />
        <FinanceSpecRow
          icon={<TrendingUp className="w-4 h-4" />}
          label="Bonuses & Incentives"
          value={`+₹${batch.totalBonuses.toLocaleString('en-IN')}`}
          valueClassName="font-mono text-emerald-600 dark:text-emerald-400"
        />
        <FinanceSpecRow
          icon={<User className="w-4 h-4" />}
          label="Generated By"
          value={batch.generatedBy}
        />
        <FinanceSpecRow
          icon={<Calendar className="w-4 h-4" />}
          label="Created At"
          value={new Date(batch.createdAt).toLocaleString('en-IN')}
          valueClassName="font-mono"
        />
      </FinanceSpecList>
    </FinanceDetailsModal>
  )
}

export default SettlementDetailsModal
