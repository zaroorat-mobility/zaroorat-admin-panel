import React from 'react'
import { FileText, ArrowRight, DollarSign, Activity } from 'lucide-react'
import type { Transaction } from '../types'
import { Drawer } from '@/shared/components/ui/Drawer'
import {
  FinanceSpecList,
  FinanceSpecRow,
  FINANCE_OUTLINE_BTN_CLASS,
  FINANCE_PRIMARY_BTN_CLASS,
  formatStatusLabel,
} from '@/modules/financial-operations/components'
import { TransactionStatusBadge } from './TransactionStatusBadge'
import { PaymentMethodBadge } from './PaymentMethodBadge'

interface Props {
  isOpen: boolean
  onClose: () => void
  txn: Transaction | null
  onViewDetails: (id: string) => void
}

export const TransactionSummaryDrawer: React.FC<Props> = ({
  isOpen,
  onClose,
  txn,
  onViewDetails,
}) => {
  if (!txn) return null

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title={`Transaction: ${txn.transactionId}`}
      size="sm"
      footer={
        <div className="flex items-center justify-end gap-2.5 w-full">
          <button type="button" onClick={onClose} className={FINANCE_OUTLINE_BTN_CLASS}>
            Dismiss
          </button>
          <button
            type="button"
            onClick={() => onViewDetails(txn.id)}
            className={FINANCE_PRIMARY_BTN_CLASS}
          >
            <span>Investigate Ledger</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      }
    >
      <div className="space-y-5 text-xs text-left">
        {/* Status Strip */}
        <div className="flex justify-between items-center bg-slate-50 dark:bg-slate-800/50 px-4 py-3 rounded-xl border border-slate-200/80 dark:border-slate-800">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Status
          </span>
          <TransactionStatusBadge status={txn.status} />
        </div>

        {/* Core Meta Details */}
        <div className="space-y-2.5">
          <h4 className="text-[11px] font-bold uppercase tracking-wider text-[#1F2B6D] dark:text-slate-300 flex items-center gap-1.5 px-1">
            <FileText className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
            <span>Core Meta Details</span>
          </h4>
          <FinanceSpecList>
            <FinanceSpecRow
              label="Transaction Type"
              value={formatStatusLabel(txn.type)}
            />
            <FinanceSpecRow
              label="Source Origin"
              value={formatStatusLabel(txn.source)}
            />
            <FinanceSpecRow
              label="Linked Document ID"
              value={txn.entityId}
              valueClassName="font-mono"
            />
            <FinanceSpecRow
              label="Gateway Reference"
              value={txn.gatewayReference || 'None'}
              valueClassName="font-mono"
            />
            <FinanceSpecRow
              label="Payment Method"
              value={<PaymentMethodBadge method={txn.paymentMethod} />}
            />
            {txn.accountHolderName && (
              <FinanceSpecRow label="Account Holder" value={txn.accountHolderName} />
            )}
            <FinanceSpecRow
              label="Driver ID"
              value={txn.driverCode || txn.driverId || 'None'}
              valueClassName="font-mono"
            />
            {txn.rideId && (
              <FinanceSpecRow
                label="Rider ID"
                value={txn.riderId || 'None'}
                valueClassName="font-mono"
              />
            )}
          </FinanceSpecList>
        </div>

        {/* Financial Reconciliation Summary */}
        <div className="space-y-2.5">
          <h4 className="text-[11px] font-bold uppercase tracking-wider text-[#1F2B6D] dark:text-slate-300 flex items-center gap-1.5 px-1">
            <DollarSign className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Reconciliation</span>
          </h4>
          <FinanceSpecList>
            <FinanceSpecRow
              label={txn.rideId ? 'Ride Fare' : 'Order Amount'}
              value={`₹${(txn.rideId ? txn.rideFare : txn.amountCharged).toFixed(2)}`}
              valueClassName="font-mono"
            />
            <FinanceSpecRow
              label="Amount Captured"
              value={`₹${txn.amountCaptured.toFixed(2)}`}
              valueClassName="font-mono"
            />
            <FinanceSpecRow
              label="Refund Impact"
              value={`-₹${txn.refundAmount.toFixed(2)}`}
              valueClassName="font-mono text-rose-600 dark:text-rose-400"
            />
            {txn.rideId && (
              <FinanceSpecRow
                label="Settlement Impact"
                value={`₹${txn.settlementImpact.toFixed(2)}`}
                valueClassName="font-mono"
              />
            )}
            <FinanceSpecRow
              highlight={txn.variance !== 0}
              label="Variance Charge Difference"
              value={`₹${txn.variance.toFixed(2)}`}
              valueClassName={
                txn.variance !== 0
                  ? 'font-mono text-rose-600 dark:text-rose-400'
                  : 'font-mono text-slate-600 dark:text-slate-300'
              }
            />
          </FinanceSpecList>
        </div>

        {/* Gateway Stats */}
        {txn.gatewayResponseTimeMs !== undefined && (
          <div className="space-y-2.5">
            <h4 className="text-[11px] font-bold uppercase tracking-wider text-[#1F2B6D] dark:text-slate-300 flex items-center gap-1.5 px-1">
              <Activity className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
              <span>Gateway Stats</span>
            </h4>
            <FinanceSpecList>
              <FinanceSpecRow
                label="Gateway Response Time"
                value={`${(txn.gatewayResponseTimeMs / 1000).toFixed(2)}s`}
                valueClassName="font-mono"
              />
              <FinanceSpecRow
                label="Retry Attempts"
                value={`${txn.retryAttempts} attempts`}
                valueClassName="font-mono"
              />
            </FinanceSpecList>
          </div>
        )}
      </div>
    </Drawer>
  )
}

export default TransactionSummaryDrawer
