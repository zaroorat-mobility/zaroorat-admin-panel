import React from 'react'
import {
  Calendar,
  Car,
  CheckCircle2,
  CreditCard,
  DollarSign,
  Eye,
  FileText,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Tag,
  User,
} from 'lucide-react'
import {
  FinanceDetailsKpiCard,
  FinanceDetailsModal,
  FinanceSpecList,
  FinanceSpecRow,
  FINANCE_OUTLINE_BTN_CLASS,
  formatStatusLabel,
  type FinanceDetailsBadge,
} from '../../components'
import { useAuthStore } from '@/store/auth.store'
import { hasPermission } from '@/infrastructure/permissions'
import type { RefundRequest, RefundStatus } from '../types'

interface RefundDetailsModalProps {
  request: RefundRequest | null
  onClose: () => void
  onViewDetails: (id: string) => void
  onReview?: (request: RefundRequest) => void
  onProcess?: (request: RefundRequest) => void
  onViewRide?: (rideId: string) => void
}

const getStatusTone = (status: RefundStatus): FinanceDetailsBadge['tone'] => {
  if (status === 'completed' || status === 'approved') return 'emerald'
  if (status === 'rejected') return 'rose'
  if (status === 'requested' || status === 'under_review') return 'amber'
  if (status === 'processing') return 'blue'
  return 'slate'
}

/**
 * Executive details popup modal matching PricingDetailsModal / SettlementFailureDetailsModal.
 */
export const RefundDetailsModal: React.FC<RefundDetailsModalProps> = ({
  request,
  onClose,
  onViewDetails,
  onReview,
  onProcess,
  onViewRide,
}) => {
  const user = useAuthStore((s) => s.user)
  if (!request) return null

  const canProcessRefunds =
    hasPermission(user, 'finance:execute') || hasPermission(user, 'refunds:process_any')
  const canReview = canProcessRefunds && ['requested', 'under_review'].includes(request.status)
  const canProcess = canProcessRefunds && ['approved', 'processing', 'failed'].includes(request.status)

  return (
    <FinanceDetailsModal
      isOpen={Boolean(request)}
      onClose={onClose}
      badge={<RefreshCw className="w-4 h-4" />}
      title={`Refund · ${request.refundId}`}
      subtitle={`${formatStatusLabel(request.refundType)} request from ${formatStatusLabel(
        request.refundSource,
      )} source.`}
      statusBadges={[
        { label: formatStatusLabel(request.status), tone: getStatusTone(request.status) },
        {
          label: `${request.approvalLevel} tier`,
          tone: request.approvalLevel === 'finance' ? 'rose' : 'blue',
        },
      ]}
      footerActions={
        <>
          <button
            type="button"
            onClick={() => {
              onClose()
              onViewDetails(request.id)
            }}
            className={FINANCE_OUTLINE_BTN_CLASS}
          >
            <Eye className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
            <span>Open Full Details</span>
          </button>
          {canReview && onReview && (
            <button
              type="button"
              onClick={() => {
                onClose()
                onReview(request)
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold shadow-sm transition cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Review Request</span>
            </button>
          )}
          {canProcess && onProcess && (
            <button
              type="button"
              onClick={() => {
                onClose()
                onProcess(request)
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm transition cursor-pointer"
            >
              <CreditCard className="w-3.5 h-3.5" />
              <span>Process Gateway Refund</span>
            </button>
          )}
        </>
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <FinanceDetailsKpiCard
          highlighted
          icon={<DollarSign className="w-3.5 h-3.5" />}
          label="Requested Amount"
          value={`₹${request.requestedAmount.toFixed(2)}`}
          sublabel={formatStatusLabel(request.refundType)}
        />
        <FinanceDetailsKpiCard
          icon={<CheckCircle2 className="w-3.5 h-3.5" />}
          label="Approved Amount"
          value={
            request.approvedAmount !== undefined
              ? `₹${request.approvedAmount.toFixed(2)}`
              : 'Pending'
          }
          sublabel={
            request.reviewedBy ? `Reviewed by ${request.reviewedBy}` : 'Awaiting approval decision'
          }
        />
        <FinanceDetailsKpiCard
          mono={false}
          icon={<ShieldAlert className="w-3.5 h-3.5" />}
          label="Approval Tier"
          value={`${request.approvalLevel.toUpperCase()} Tier`}
          sublabel={request.approvalLevel === 'finance' ? 'Amount > ₹500 threshold' : 'Support clearance'}
        />
      </div>

      <FinanceSpecList>
        <FinanceSpecRow
          icon={<Tag className="w-4 h-4" />}
          label="Refund Reference"
          value={request.refundId}
          valueClassName="font-mono"
        />
        <FinanceSpecRow
          icon={<User className="w-4 h-4" />}
          label={request.rideId ? 'Rider / Passenger' : 'Driver / Account Holder'}
          value={
            request.driverCode
              ? `${request.accountHolderName || request.riderName} (${request.driverCode})`
              : `${request.accountHolderName || request.riderName}${request.payerUserId ? ` (${request.payerUserId})` : ''}`
          }
        />
        {request.gatewayTxnId && (
          <FinanceSpecRow
            icon={<Tag className="w-4 h-4" />}
            label="Gateway Payment Ref"
            value={request.gatewayTxnId}
            valueClassName="font-mono"
          />
        )}
        {request.rideId && (
          <FinanceSpecRow
            icon={<Car className="w-4 h-4" />}
            label="Linked Ride"
            value={
              onViewRide ? (
                <button
                  type="button"
                  onClick={() => {
                    onClose()
                    onViewRide(request.rideId!)
                  }}
                  className="font-mono text-[#1F2B6D] dark:text-blue-400 hover:underline cursor-pointer"
                >
                  #{request.rideId}
                </button>
              ) : (
                <span className="font-mono">#{request.rideId}</span>
              )
            }
          />
        )}
        {request.disputeId && (
          <FinanceSpecRow
            icon={<ShieldAlert className="w-4 h-4" />}
            label="Linked Dispute"
            value={`#${request.disputeId}`}
            valueClassName="font-mono"
          />
        )}
        <FinanceSpecRow
          icon={<Calendar className="w-4 h-4" />}
          label="Requested At"
          value={new Date(request.requestedAt).toLocaleString('en-IN')}
          valueClassName="font-mono"
        />
        <FinanceSpecRow
          icon={<FileText className="w-4 h-4" />}
          label="Justification Reason"
          value={
            <span className="font-medium text-slate-600 dark:text-slate-300">
              {request.reason}
            </span>
          }
        />
      </FinanceSpecList>
    </FinanceDetailsModal>
  )
}

export default RefundDetailsModal
