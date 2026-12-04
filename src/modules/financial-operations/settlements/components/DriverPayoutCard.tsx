import React from 'react'
import {
  User,
  TrendingUp,
  TrendingDown,
  DollarSign,
  ArrowRight,
  Landmark,
  CheckCircle2,
  XCircle,
} from 'lucide-react'
import type { DriverSettlement } from '../types'
import {
  FinanceSectionCard,
  FinanceSpecList,
  FinanceSpecRow,
  FinanceStatusPill,
  formatStatusLabel,
} from '@/modules/financial-operations/components'

interface Props {
  driver: DriverSettlement
  onViewLedger?: (driverId: string) => void
  onInitiatePayout?: (driver: DriverSettlement) => void
  onConfirmPayout?: (driver: DriverSettlement) => void
  onFailPayout?: (driver: DriverSettlement) => void
}

export const DriverPayoutCard: React.FC<Props> = ({
  driver,
  onViewLedger,
  onInitiatePayout,
  onConfirmPayout,
  onFailPayout,
}) => {
  const rows = [
    { label: 'Gross Earnings', amount: driver.grossEarnings, positive: true },
    {
      label: `Platform Commission (${driver.commissionPercent}%)`,
      amount: -driver.commissionAmount,
      positive: false,
    },
    { label: 'Refund Adjustments', amount: -driver.refundAdjustments, positive: false },
    { label: 'Penalties', amount: -driver.penalties, positive: false },
    { label: 'Bonuses', amount: driver.bonuses, positive: true },
    { label: 'Incentives', amount: driver.incentives, positive: true },
  ]

  const payout = driver.payout
  const canInitiate =
    driver.status !== 'paid' &&
    driver.netPayable > 0 &&
    Boolean(driver.settlementId) &&
    Boolean(driver.bankAccount?.payoutEnabled) &&
    payout?.status !== 'INITIATED' &&
    payout?.status !== 'COMPLETED'

  return (
    <FinanceSectionCard
      title={driver.driverName}
      subtitle={`${driver.totalTrips} trips · ID: ${driver.driverId}`}
      icon={<User className="w-4 h-4" />}
      headerRight={
        <FinanceStatusPill
          label={
            payout?.status === 'INITIATED'
              ? 'Waiting Bank UTR'
              : formatStatusLabel(driver.status)
          }
          tone={
            driver.status === 'paid'
              ? 'emerald'
              : payout?.status === 'INITIATED'
                ? 'blue'
                : 'amber'
          }
        />
      }
      bodyClassName="p-4 sm:p-5"
      footer={
        <div className="w-full space-y-2">
          {payout?.status === 'INITIATED' && (onConfirmPayout || onFailPayout) && (
            <div className="flex items-center gap-2">
              {onConfirmPayout && (
                <button
                  type="button"
                  onClick={() => onConfirmPayout(driver)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white py-1.5 text-xs font-bold cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Confirm UTR</span>
                </button>
              )}
              {onFailPayout && (
                <button
                  type="button"
                  onClick={() => onFailPayout(driver)}
                  className="px-3 inline-flex items-center justify-center gap-1 rounded-lg border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 py-1.5 text-xs font-bold cursor-pointer"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  <span>Fail</span>
                </button>
              )}
            </div>
          )}

          {canInitiate && onInitiatePayout && (
            <button
              type="button"
              onClick={() => onInitiatePayout(driver)}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#1F2B6D] hover:bg-[#19235A] text-white py-1.5 text-xs font-bold cursor-pointer"
            >
              <Landmark className="w-3.5 h-3.5" />
              <span>Pay Driver ₹{driver.netPayable.toFixed(2)}</span>
            </button>
          )}

          {payout?.status === 'COMPLETED' && payout.externalReference && (
            <p className="text-[11px] font-mono text-center text-emerald-700 dark:text-emerald-400">
              Paid Ref: {payout.externalReference}
            </p>
          )}

          {onViewLedger && (
            <button
              type="button"
              onClick={() => onViewLedger(driver.driverId)}
              className="w-full inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-[#1F2B6D] dark:text-blue-400 hover:underline cursor-pointer"
            >
              <span>View Full Ledger</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      }
      className="hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
    >
      <FinanceSpecList>
        {rows.map((row) => (
          <FinanceSpecRow
            key={row.label}
            icon={
              row.positive ? (
                <TrendingUp className="w-3.5 h-3.5 text-emerald-500" />
              ) : (
                <TrendingDown className="w-3.5 h-3.5 text-rose-500" />
              )
            }
            label={row.label}
            value={`${row.positive ? '+' : '-'}₹${Math.abs(row.amount).toFixed(2)}`}
            valueClassName={
              row.positive
                ? 'font-mono text-emerald-600 dark:text-emerald-400'
                : 'font-mono text-rose-600 dark:text-rose-400'
            }
          />
        ))}
        <FinanceSpecRow
          highlight
          icon={<DollarSign className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />}
          label="Net Payable"
          value={`₹${driver.netPayable.toFixed(2)}`}
          valueClassName="font-mono text-[#1F2B6D] dark:text-blue-400 text-sm"
        />
      </FinanceSpecList>

      {driver.bankAccount ? (
        <div className="mt-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 px-3 py-2 text-[11px] flex items-center justify-between gap-2">
          <span className="text-slate-600 dark:text-slate-300 truncate">
            {driver.bankAccount.bankName} · ••••{driver.bankAccount.last4 ?? 'XXXX'}
          </span>
          <span
            className={`font-bold shrink-0 ${
              driver.bankAccount.payoutEnabled ? 'text-emerald-600' : 'text-amber-600'
            }`}
          >
            {driver.bankAccount.payoutEnabled ? 'Verified ✓' : driver.bankAccount.verificationStatus}
          </span>
        </div>
      ) : (
        <div className="mt-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 px-3 py-2 text-[11px] text-amber-800 dark:text-amber-300">
          No verified bank account on file for payout.
        </div>
      )}
    </FinanceSectionCard>
  )
}

export default DriverPayoutCard
