import React from 'react'
import { User, TrendingUp, TrendingDown, DollarSign, ArrowRight } from 'lucide-react'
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
}

export const DriverPayoutCard: React.FC<Props> = ({ driver, onViewLedger }) => {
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

  return (
    <FinanceSectionCard
      title={driver.driverName}
      subtitle={`${driver.totalTrips} trips · ID: ${driver.driverId}`}
      icon={<User className="w-4 h-4" />}
      headerRight={
        <FinanceStatusPill
          label={formatStatusLabel(driver.status)}
          tone={driver.status === 'paid' ? 'emerald' : 'amber'}
        />
      }
      bodyClassName="p-4 sm:p-5"
      footer={
        onViewLedger ? (
          <button
            type="button"
            onClick={() => onViewLedger(driver.driverId)}
            className="w-full inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-[#1F2B6D] dark:text-blue-400 hover:underline cursor-pointer"
          >
            <span>View Full Ledger</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        ) : undefined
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
    </FinanceSectionCard>
  )
}

export default DriverPayoutCard
