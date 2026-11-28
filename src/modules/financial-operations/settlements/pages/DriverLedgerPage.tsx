import React, { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useDriverLedger } from '../hooks'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { InfoCard, InfoCardGrid } from '@/shared/components/InfoCard'
import {
  FinancePageHeader,
  FinanceSectionCard,
  FinanceStatusPill,
  formatStatusLabel,
  FINANCE_OUTLINE_BTN_CLASS,
  FINANCE_PAGE_WRAPPER_CLASS,
  formatFinanceTimestamp,
  type FinancePillTone,
} from '../../components'
import { ArrowLeft, BookOpen, TrendingDown, TrendingUp, Wallet } from 'lucide-react'
import type { LedgerEntryType, DriverLedgerEntry } from '../types'

const LEDGER_TONE: Record<LedgerEntryType, FinancePillTone> = {
  RIDE_EARNING: 'emerald',
  BONUS: 'emerald',
  INCENTIVE: 'emerald',
  PLATFORM_COMMISSION: 'rose',
  REFUND_DEDUCTION: 'amber',
  PENALTY: 'rose',
  SETTLEMENT_PAYOUT: 'indigo',
  ADJUSTMENT: 'blue',
}

export const DriverLedgerPage: React.FC = () => {
  const { driverId } = useParams<{ driverId: string }>()
  const navigate = useNavigate()
  const [lastUpdated, setLastUpdated] = useState(() => formatFinanceTimestamp())

  const { data: entries = [], isLoading, isFetching, isError, refetch } = useDriverLedger(driverId!)

  const handleRefresh = async () => {
    await refetch()
    setLastUpdated(formatFinanceTimestamp())
  }

  const currentBalance = entries[0]?.balance ?? 0
  const totalEarnings = entries.filter((e) => e.amount > 0).reduce((s, e) => s + e.amount, 0)
  const totalDeductions = entries
    .filter((e) => e.amount < 0)
    .reduce((s, e) => s + Math.abs(e.amount), 0)
  const driverName = entries[0]?.driverName ?? driverId

  const columns: DataTableColumn<DriverLedgerEntry>[] = [
    {
      key: 'entryDate',
      label: 'Date',
      sortable: true,
      align: 'left',
      render: (val: string) => (
        <span className="font-mono text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
          {new Date(val).toLocaleDateString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          })}
        </span>
      ),
    },
    {
      key: 'type',
      label: 'Entry Type',
      sortable: true,
      align: 'left',
      render: (val: LedgerEntryType) => {
        const isPositive = ['RIDE_EARNING', 'BONUS', 'INCENTIVE', 'ADJUSTMENT'].includes(val)
        return (
          <FinanceStatusPill
            label={formatStatusLabel(val)}
            tone={LEDGER_TONE[val] ?? 'slate'}
            icon={
              isPositive ? (
                <TrendingUp className="h-3 w-3" />
              ) : (
                <TrendingDown className="h-3 w-3" />
              )
            }
          />
        )
      },
    },
    {
      key: 'description',
      label: 'Description',
      align: 'left',
      render: (val: string) => (
        <span className="text-slate-700 dark:text-slate-300 text-xs font-medium">{val}</span>
      ),
    },
    {
      key: 'amount',
      label: 'Amount',
      sortable: true,
      align: 'right',
      render: (val: number) => (
        <span
          className={`font-mono text-xs font-bold whitespace-nowrap ${
            val >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
          }`}
        >
          {val >= 0 ? '+' : '-'}₹{Math.abs(val).toFixed(2)}
        </span>
      ),
    },
    {
      key: 'balance',
      label: 'Running Balance',
      sortable: true,
      align: 'right',
      render: (val: number) => (
        <span className="font-mono text-xs font-bold text-[#1F2B6D] dark:text-white whitespace-nowrap">
          ₹{val.toFixed(2)}
        </span>
      ),
    },
  ]

  return (
    <PageWrapper className={FINANCE_PAGE_WRAPPER_CLASS}>
      <FinancePageHeader
        title={`Driver Ledger — ${driverName}`}
        description={`Full earnings ledger, commissions, deductions, and settlement payouts for driver ${driverId}.`}
        backTo="/financial-operations/settlements"
        backTitle="Back to Settlements"
        lastUpdated={lastUpdated}
        onRefresh={handleRefresh}
        isRefreshing={isFetching}
        actions={
          <button
            type="button"
            onClick={() => navigate('/financial-operations/settlements')}
            className={FINANCE_OUTLINE_BTN_CLASS}
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
            <span>Back to Settlements</span>
          </button>
        }
      />

      <InfoCardGrid cols={3} className="gap-3.5 w-full min-w-0">
        <InfoCard
          label="Wallet Balance"
          value={`₹${currentBalance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`}
          icon={Wallet}
          variant="blue"
          loading={isLoading}
          subtitle="Current ledger balance"
        />
        <InfoCard
          label="Total Credits"
          value={`₹${totalEarnings.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`}
          icon={TrendingUp}
          variant="green"
          loading={isLoading}
          subtitle="Ride earnings & incentives"
        />
        <InfoCard
          label="Total Deductions"
          value={`₹${totalDeductions.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`}
          icon={TrendingDown}
          variant="red"
          loading={isLoading}
          subtitle="Commissions, refunds & payouts"
        />
      </InfoCardGrid>

      <FinanceSectionCard
        title={`LEDGER TRANSACTIONS (${entries.length})`}
        subtitle="Chronological driver wallet credits, commission debits, and payouts."
        icon={<BookOpen className="w-[18px] h-[18px]" strokeWidth={2} />}
      >
        <DataTable
          columns={columns}
          data={entries}
          compact={true}
          isLoading={isLoading}
          isError={isError}
          onRetry={() => void refetch()}
          selectable={false}
          hideToolbar={true}
          className="border-0 shadow-none rounded-none bg-transparent"
          resultLabel="ledger entries"
          pageSizeOptions={[5, 10, 25, 50]}
        />
      </FinanceSectionCard>
    </PageWrapper>
  )
}

export default DriverLedgerPage
