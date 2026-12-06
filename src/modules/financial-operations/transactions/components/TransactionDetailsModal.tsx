import React from 'react'
import {
  Activity,
  Calendar,
  CreditCard,
  DollarSign,
  Eye,
  FileText,
  Globe,
  Landmark,
  RefreshCw,
  Scale,
  ShieldAlert,
  Tag,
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
import type { Transaction, TransactionStatus } from '../types'

interface TransactionDetailsModalProps {
  txn: Transaction | null
  onClose: () => void
  onViewDetails: (id: string) => void
  onCreateRefund?: (txn: Transaction) => void
  onCreateDispute?: (txn: Transaction) => void
}

const getStatusTone = (status: TransactionStatus): FinanceDetailsBadge['tone'] => {
  if (status === 'captured') return 'emerald'
  if (status === 'failed' || status === 'reversed') return 'rose'
  if (status === 'partially_refunded' || status === 'fully_refunded') return 'amber'
  if (status === 'processing' || status === 'initiated') return 'blue'
  return 'slate'
}

/**
 * Executive details popup modal matching PricingDetailsModal / SettlementFailureDetailsModal.
 */
export const TransactionDetailsModal: React.FC<TransactionDetailsModalProps> = ({
  txn,
  onClose,
  onViewDetails,
  onCreateRefund,
  onCreateDispute,
}) => {
  if (!txn) return null

  return (
    <FinanceDetailsModal
      isOpen={Boolean(txn)}
      onClose={onClose}
      badge={<CreditCard className="w-4 h-4" />}
      title={`Transaction · ${txn.transactionId}`}
      subtitle={`${formatStatusLabel(txn.type)} (${txn.direction.toUpperCase()}) via ${txn.paymentMethod.toUpperCase()}.`}
      statusBadges={[
        { label: formatStatusLabel(txn.status), tone: getStatusTone(txn.status) },
        ...(txn.variance !== 0
          ? [{ label: `Variance ₹${txn.variance.toFixed(2)}`, tone: 'rose' as const }]
          : []),
      ]}
      footerActions={
        <>
          <button
            type="button"
            onClick={() => {
              onClose()
              onViewDetails(txn.id)
            }}
            className={FINANCE_OUTLINE_BTN_CLASS}
          >
            <Eye className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
            <span>Investigate Full Ledger</span>
          </button>
          {txn.status === 'captured' &&
            !txn.linkedRefundId &&
            (Boolean(txn.rideId) ||
              [
                'DRIVER_COMMISSION_RECHARGE',
                'DRIVER_SUBSCRIPTION_PAYMENT',
                'DRIVER_WALLET_RECHARGE',
              ].includes(txn.purpose || txn.type)) &&
            onCreateRefund && (
              <button
                type="button"
                onClick={() => {
                  onClose()
                  onCreateRefund(txn)
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-[#1F2B6D] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{txn.rideId ? 'Create Refund' : 'Create Gateway Refund'}</span>
              </button>
            )}
          {txn.status === 'captured' && txn.rideId && onCreateDispute && (
            <button
              type="button"
              onClick={() => {
                onClose()
                onCreateDispute(txn)
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] border border-amber-300 dark:border-amber-800 bg-white dark:bg-slate-800 text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/30 transition cursor-pointer"
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>Log Dispute</span>
            </button>
          )}
        </>
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <FinanceDetailsKpiCard
          highlighted
          icon={<DollarSign className="w-3.5 h-3.5" />}
          label="Amount Captured"
          value={`₹${txn.amountCaptured.toFixed(2)}`}
          sublabel={
            txn.rideId
              ? `Ride Fare ₹${txn.rideFare.toFixed(2)}`
              : `Order ₹${txn.amountCharged.toFixed(2)}`
          }
        />
        <FinanceDetailsKpiCard
          icon={<RefreshCw className="w-3.5 h-3.5" />}
          label="Refund Impact"
          value={`-₹${txn.refundAmount.toFixed(2)}`}
          sublabel={
            txn.rideId
              ? `Settlement ₹${txn.settlementImpact.toFixed(2)}`
              : formatStatusLabel(txn.purpose || txn.type)
          }
        />
        <FinanceDetailsKpiCard
          icon={<Scale className="w-3.5 h-3.5" />}
          label="Variance Delta"
          value={`₹${txn.variance.toFixed(2)}`}
          sublabel={formatStatusLabel(txn.varianceStatus)}
        />
      </div>

      <FinanceSpecList>
        <FinanceSpecRow
          icon={<Tag className="w-4 h-4" />}
          label="Transaction Reference"
          value={txn.transactionId}
          valueClassName="font-mono"
        />
        <FinanceSpecRow
          icon={<Globe className="w-4 h-4" />}
          label="Payment Gateway"
          value={txn.paymentGateway ? formatStatusLabel(txn.paymentGateway) : 'None'}
        />
        <FinanceSpecRow
          icon={<FileText className="w-4 h-4" />}
          label="Gateway Reference"
          value={txn.gatewayReference || 'None'}
          valueClassName="font-mono"
        />
        <FinanceSpecRow
          icon={<Landmark className="w-4 h-4" />}
          label="Linked Entity"
          value={`${formatStatusLabel(txn.entityType)} · ${txn.entityId}`}
          valueClassName="font-mono"
        />
        <FinanceSpecRow
          icon={<Activity className="w-4 h-4" />}
          label="Source Origin"
          value={txn.purpose ? `${formatStatusLabel(txn.source)} · ${txn.purpose}` : formatStatusLabel(txn.source)}
        />
        {txn.accountHolderName && (
          <FinanceSpecRow
            icon={<Tag className="w-4 h-4" />}
            label="Account Holder"
            value={txn.accountHolderName}
          />
        )}
        <FinanceSpecRow
          icon={<Calendar className="w-4 h-4" />}
          label="Created At"
          value={new Date(txn.createdAt).toLocaleString('en-IN')}
          valueClassName="font-mono"
        />
        {txn.gatewayResponseTimeMs !== undefined && (
          <FinanceSpecRow
            icon={<Activity className="w-4 h-4" />}
            label="Gateway Latency / Retries"
            value={`${(txn.gatewayResponseTimeMs / 1000).toFixed(2)}s · ${txn.retryAttempts ?? 0} attempts`}
            valueClassName="font-mono"
          />
        )}
      </FinanceSpecList>
    </FinanceDetailsModal>
  )
}

export default TransactionDetailsModal
