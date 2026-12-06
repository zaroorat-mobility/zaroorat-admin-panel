import React from 'react'
import {
  Activity,
  Calendar,
  Car,
  CheckCircle,
  DollarSign,
  Eye,
  FileText,
  Scale,
  ShieldAlert,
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
import type { DisputeStatus, PaymentDispute } from '../types'

interface DisputeDetailsModalProps {
  dispute: PaymentDispute | null
  onClose: () => void
  onInvestigate: (id: string) => void
  onViewRide?: (rideId: string) => void
  onResolve?: (dispute: PaymentDispute) => void
}

const getStatusTone = (status: DisputeStatus): FinanceDetailsBadge['tone'] => {
  if (status === 'resolved') return 'emerald'
  if (status === 'open') return 'rose'
  if (status === 'investigating' || status === 'pending_approval') return 'amber'
  if (status === 'assigned') return 'blue'
  return 'slate'
}

/**
 * Executive details popup modal matching PricingDetailsModal / SettlementFailureDetailsModal.
 */
export const DisputeDetailsModal: React.FC<DisputeDetailsModalProps> = ({
  dispute,
  onClose,
  onInvestigate,
  onViewRide,
  onResolve,
}) => {
  if (!dispute) return null

  const canResolve = ['assigned', 'investigating', 'pending_approval'].includes(dispute.status)

  return (
    <FinanceDetailsModal
      isOpen={Boolean(dispute)}
      onClose={onClose}
      badge={<ShieldAlert className="w-4 h-4" />}
      title={`Dispute · ${dispute.id}`}
      subtitle={`${formatStatusLabel(dispute.type)} claim for ride #${dispute.rideId}.`}
      statusBadges={[{ label: formatStatusLabel(dispute.status), tone: getStatusTone(dispute.status) }]}
      footerActions={
        <>
          <button
            type="button"
            onClick={() => {
              onClose()
              onInvestigate(dispute.id)
            }}
            className={FINANCE_OUTLINE_BTN_CLASS}
          >
            <Eye className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
            <span>Open Full Investigation</span>
          </button>
          {canResolve && onResolve && (
            <button
              type="button"
              onClick={() => {
                onClose()
                onResolve(dispute)
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm transition cursor-pointer"
            >
              <CheckCircle className="w-3.5 h-3.5" />
              <span>Resolve Dispute</span>
            </button>
          )}
        </>
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <FinanceDetailsKpiCard
          highlighted
          icon={<DollarSign className="w-3.5 h-3.5" />}
          label="Disputed Amount"
          value={`₹${dispute.amount.toFixed(2)}`}
          sublabel={formatStatusLabel(dispute.type)}
        />
        <FinanceDetailsKpiCard
          icon={<Scale className="w-3.5 h-3.5" />}
          label="Requested Refund"
          value={`₹${(dispute.requestedAmount ?? dispute.amount).toFixed(2)}`}
          sublabel="Claimed adjustment value"
        />
        <FinanceDetailsKpiCard
          mono={false}
          icon={<User className="w-3.5 h-3.5" />}
          label="Assigned Operator"
          value={dispute.assignedTo || 'Unassigned'}
          sublabel={`Timeline events: ${dispute.timeline?.length ?? 0}`}
        />
      </div>

      <FinanceSpecList>
        <FinanceSpecRow
          icon={<Car className="w-4 h-4" />}
          label="Linked Ride"
          value={
            onViewRide ? (
              <button
                type="button"
                onClick={() => {
                  onClose()
                  onViewRide(dispute.rideId)
                }}
                className="font-mono text-[#1F2B6D] dark:text-blue-400 hover:underline cursor-pointer"
              >
                #{dispute.rideId}
              </button>
            ) : (
              <span className="font-mono">#{dispute.rideId}</span>
            )
          }
        />
        <FinanceSpecRow
          icon={<User className="w-4 h-4" />}
          label="Rider / Passenger"
          value={`${dispute.riderName} (${dispute.riderId})`}
        />
        <FinanceSpecRow
          icon={<User className="w-4 h-4" />}
          label="Driver / Partner"
          value={`${dispute.driverName} (${dispute.driverId})`}
        />
        <FinanceSpecRow
          icon={<Calendar className="w-4 h-4" />}
          label="Logged At"
          value={new Date(dispute.createdAt).toLocaleString('en-IN')}
          valueClassName="font-mono"
        />
        {dispute.resolutionType && (
          <FinanceSpecRow
            highlight
            icon={<Activity className="w-4 h-4" />}
            label="Resolution Outcome"
            value={
              dispute.adjustmentAmount
                ? `${dispute.resolutionType} (₹${dispute.adjustmentAmount.toFixed(2)})`
                : dispute.resolutionType
            }
          />
        )}
        <FinanceSpecRow
          icon={<FileText className="w-4 h-4" />}
          label="Incident Reason"
          value={
            <span className="font-medium text-slate-600 dark:text-slate-300">
              {dispute.reason}
            </span>
          }
        />
      </FinanceSpecList>
    </FinanceDetailsModal>
  )
}

export default DisputeDetailsModal
