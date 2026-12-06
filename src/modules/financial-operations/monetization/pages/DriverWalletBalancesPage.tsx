import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Eye, Lock, Phone, User, Users, Wallet } from 'lucide-react'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { InfoCard, InfoCardGrid } from '@/shared/components/InfoCard'
import {
  FinanceFilterBar,
  FinancePageHeader,
  FinancePillTabs,
  FinanceSearchInput,
  FinanceSectionCard,
  FinanceServerPagination,
  FinanceStatusPill,
  FINANCE_OUTLINE_BTN_CLASS,
  FINANCE_PAGE_WRAPPER_CLASS,
  formatFinanceTimestamp,
  formatStatusLabel,
  type FinanceTabItem,
} from '../../components'
import { useDriverWalletBalances } from '../../transactions/hooks'
import { SHOW_LEGACY_PAYOUT_SURFACES } from '../../navigation'
import type { DriverWalletBalanceRecord } from '../../services/financeAnalytics.service'

export const DriverWalletBalancesPage: React.FC = () => {
  const navigate = useNavigate()
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'locked' | 'zero'>('all')
  const [page, setPage] = useState(1)
  const [limit] = useState(20)
  const [search, setSearch] = useState('')
  const [lastUpdated, setLastUpdated] = useState(() => formatFinanceTimestamp())

  const { data, isLoading, isFetching, isError, refetch } = useDriverWalletBalances({
    page,
    limit,
    status: statusFilter,
    ...(search.trim() ? { search: search.trim() } : {}),
  })

  const wallets = data?.data ?? []
  const summary = data?.summary

  const handleRefresh = async () => {
    await refetch()
    setLastUpdated(formatFinanceTimestamp())
  }

  const tabs: FinanceTabItem[] = [
    { id: 'all', label: 'All Wallets', count: summary?.totalWallets ?? 0 },
    { id: 'active', label: 'With Available Balance', count: summary?.activeWalletsWithBalance ?? 0 },
    { id: 'locked', label: 'With Active Holds' },
    { id: 'zero', label: 'Zero Available' },
  ]

  const columns: DataTableColumn<DriverWalletBalanceRecord>[] = [
    {
      key: 'driverName',
      label: 'Driver Name & ID',
      align: 'left',
      render: (_val, row) => (
        <div className="space-y-0.5 text-left">
          <div className="font-bold text-xs text-[#1F2B6D] dark:text-white flex items-center gap-1.5">
            <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>{row.driverName}</span>
          </div>
          <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 flex items-center gap-2">
            <span>{row.driverCode}</span>
            <span className="inline-flex items-center gap-1">
              <Phone className="w-3 h-3" />
              {row.phoneNumber}
            </span>
          </div>
        </div>
      ),
    },
    {
      key: 'walletStatus',
      label: 'Wallet Status',
      align: 'center',
      render: (val: DriverWalletBalanceRecord['walletStatus'], row) => {
        const tone =
          val === 'LOCKED_HOLD' ? 'amber' : val === 'ACTIVE' ? 'emerald' : 'slate'
        const label =
          val === 'LOCKED_HOLD'
            ? `Hold Active (${row.pendingWithdrawals + row.initiatedPayouts})`
            : val === 'ACTIVE'
              ? 'Available'
              : 'Zero Balance'
        return (
          <div className="space-y-0.5">
            <FinanceStatusPill label={label} tone={tone} />
            <div className="text-[10px] text-slate-400">
              Driver: {formatStatusLabel(row.driverStatus)}
            </div>
          </div>
        )
      },
    },
    {
      key: 'balance',
      label: 'Ledger Balance',
      align: 'right',
      render: (val: number) => (
        <span className="font-mono text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
          ₹{val.toFixed(2)}
        </span>
      ),
    },
    {
      key: 'lockedBalance',
      label: 'Locked / Hold',
      align: 'right',
      render: (val: number) => (
        <span
          className={`font-mono text-xs whitespace-nowrap ${
            val > 0 ? 'font-bold text-amber-600 dark:text-amber-400' : 'text-slate-400'
          }`}
        >
          ₹{val.toFixed(2)}
        </span>
      ),
    },
    {
      key: 'availableBalance',
      label: 'Available Balance',
      align: 'right',
      render: (val: number) => (
        <span
          className={`font-mono text-xs font-extrabold whitespace-nowrap ${
            val > 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-500'
          }`}
        >
          ₹{val.toFixed(2)}
        </span>
      ),
    },
    {
      key: 'lastTransactionAt',
      label: 'Last Activity',
      align: 'center',
      render: (val: string | null) => (
        <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
          {val
            ? new Date(val).toLocaleDateString('en-IN', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              })
            : 'No activity'}
        </span>
      ),
    },
    {
      key: 'driverId',
      label: 'Actions',
      align: 'center',
      render: (_val, row) => (
        <button
          type="button"
          onClick={() =>
            navigate(
              SHOW_LEGACY_PAYOUT_SURFACES
                ? `/financial-operations/settlements/drivers/${row.driverId}`
                : `/financial-operations/driver-statement/${row.driverId}`,
            )
          }
          className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[#1F2B6D] dark:text-blue-400 hover:bg-slate-50 dark:hover:bg-slate-700 inline-flex items-center gap-1 cursor-pointer"
        >
          <Eye className="w-3 h-3" />
          <span>Ledger</span>
        </button>
      ),
    },
  ]

  const hasFilters = Boolean(search.trim() || statusFilter !== 'all')
  const handleReset = () => {
    setSearch('')
    setStatusFilter('all')
    setPage(1)
  }

  return (
    <PageWrapper className={FINANCE_PAGE_WRAPPER_CLASS}>
      <FinancePageHeader
        title="Driver Wallet Balances"
        description="Authoritative earnings wallet balances net of locked payout and withdrawal holds (balance - locked_balance)."
        backTo="/financial-operations/dashboard"
        backTitle="Back to Financial Overview"
        lastUpdated={lastUpdated}
        onRefresh={handleRefresh}
        isRefreshing={isFetching}
        actions={
          <button
            type="button"
            onClick={() => navigate('/financial-operations/monetization')}
            className={FINANCE_OUTLINE_BTN_CLASS}
          >
            <Wallet className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
            <span>Prepaid Commission Wallets</span>
          </button>
        }
      />

      <InfoCardGrid cols={4} className="gap-4">
        <InfoCard
          label="Total Available Balance"
          value={`₹${(summary?.totalAvailableBalance ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          icon={Wallet}
          variant="blue"
          loading={isLoading}
          subtitle="Sum of withdrawable driver balances"
        />
        <InfoCard
          label="Total Ledger Balance"
          value={`₹${(summary?.totalBalance ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          icon={Wallet}
          variant="blue"
          loading={isLoading}
          subtitle="Gross wallet balance before holds"
        />
        <InfoCard
          label="Total Held / Locked"
          value={`₹${(summary?.totalLockedBalance ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          icon={Lock}
          variant="amber"
          loading={isLoading}
          subtitle="Pending withdrawals & initiated payouts"
        />
        <InfoCard
          label="Driver Wallets"
          value={(summary?.totalWallets ?? 0).toLocaleString('en-IN')}
          icon={Users}
          variant="blue"
          loading={isLoading}
          subtitle={`${summary?.activeWalletsWithBalance ?? 0} with positive balance`}
        />
      </InfoCardGrid>

      <FinancePillTabs
        tabs={tabs}
        activeTab={statusFilter}
        onChange={(id) => {
          setStatusFilter(id as typeof statusFilter)
          setPage(1)
        }}
      />

      <FinanceFilterBar hasActiveFilters={hasFilters} onReset={handleReset}>
        <FinanceSearchInput
          label="Search Driver Wallets"
          value={search}
          onChange={(v) => {
            setSearch(v)
            setPage(1)
          }}
          placeholder="Search Driver Name, Driver Code (DRV-...), UUID, or Phone..."
          className="lg:col-span-12"
        />
      </FinanceFilterBar>

      <FinanceSectionCard
        title={`INDIVIDUAL DRIVER WALLETS (${data?.meta?.totalCount ?? wallets.length})`}
        subtitle="Click Ledger on any driver row to inspect full wallet & payout history."
        icon={<Wallet className="w-[18px] h-[18px]" strokeWidth={2} />}
      >
        <DataTable
          columns={columns}
          data={wallets}
          compact={true}
          isLoading={isLoading}
          isError={isError}
          onRetry={() => void refetch()}
          selectable={false}
          hideToolbar={true}
          hidePagination={true}
          className="border-0 shadow-none rounded-none bg-transparent"
          resultLabel="driver wallets"
        />
        {data?.meta && (
          <FinanceServerPagination
            currentPage={data.meta.currentPage}
            totalPages={data.meta.totalPages}
            totalCount={data.meta.totalCount}
            pageSize={data.meta.pageSize}
            label="driver wallets"
            onPageChange={setPage}
          />
        )}
      </FinanceSectionCard>
    </PageWrapper>
  )
}

export default DriverWalletBalancesPage
