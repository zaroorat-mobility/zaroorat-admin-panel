import React, { useMemo, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { useDriverLedger, useDriverSummary, useSearchDrivers } from '../hooks'
import { SHOW_LEGACY_PAYOUT_SURFACES } from '../../navigation'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { InfoCard, InfoCardGrid } from '@/shared/components/InfoCard'
import {
  FinancePageHeader,
  FinancePillTabs,
  FinanceSearchInput,
  FinanceSectionCard,
  FinanceStatusPill,
  formatStatusLabel,
  FINANCE_OUTLINE_BTN_CLASS,
  FINANCE_PAGE_WRAPPER_CLASS,
  formatFinanceTimestamp,
  type FinancePillTone,
  type FinanceTabItem,
} from '../../components'
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Lock,
  Search,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import type { LedgerEntryType, DriverLedgerEntry } from '../types'

const LEDGER_TONE: Record<LedgerEntryType, FinancePillTone> = {
  RIDE_EARNING: 'emerald',
  BONUS: 'emerald',
  INCENTIVE: 'emerald',
  PLATFORM_COMMISSION: 'rose',
  GST_RECOVERY: 'amber',
  REFUND_DEDUCTION: 'amber',
  PENALTY: 'rose',
  SETTLEMENT_PAYOUT: 'indigo',
  ADJUSTMENT: 'blue',
  ADMIN_DEBIT: 'rose',
}

export const DriverLedgerPage: React.FC = () => {
  const { driverId } = useParams<{ driverId: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const isPrepaidRoute =
    location.pathname.includes('/driver-statement') || !SHOW_LEGACY_PAYOUT_SURFACES
  const backToPath = isPrepaidRoute
    ? '/financial-operations/monetization?tab=wallets'
    : '/financial-operations/settlements'
  const backToTitle = isPrepaidRoute ? 'Back to Commission Wallets' : 'Back to Settlements'
  const backBtnLabel = isPrepaidRoute ? 'Commission Wallets' : 'View Settlements'
  const driverBasePath = isPrepaidRoute
    ? '/financial-operations/driver-statement'
    : '/financial-operations/settlements/drivers'

  const [driverSearch, setDriverSearch] = useState('')
  const [walletTab, setWalletTab] = useState<'all' | 'commission' | 'earnings'>('all')
  const [lastUpdated, setLastUpdated] = useState(() => formatFinanceTimestamp())

  const { data: entries = [], isLoading, isFetching, isError, refetch } = useDriverLedger(driverId ?? '')
  const { data: summary, refetch: refetchSummary } = useDriverSummary(driverId ?? '')
  const { data: searchResults = [], isFetching: isSearchingDrivers } = useSearchDrivers(driverSearch.trim())

  const filteredEntries = useMemo(() => {
    if (walletTab === 'commission') {
      return entries.filter((e) => e.walletKind === 'commission')
    }
    if (walletTab === 'earnings') {
      return entries.filter((e) => e.walletKind !== 'commission')
    }
    return entries
  }, [entries, walletTab])

  if (!driverId) {
    return (
      <PageWrapper className={FINANCE_PAGE_WRAPPER_CLASS}>
        <FinancePageHeader
          title={isPrepaidRoute ? 'Driver Statement' : 'Driver Ledger'}
          description="Search for a driver partner to inspect their prepaid commission wallet, active ride holds, subscription pass, and commission deductions."
          backTo={backToPath}
          backTitle={backToTitle}
          actions={
            <button
              type="button"
              onClick={() => navigate(backToPath)}
              className={FINANCE_OUTLINE_BTN_CLASS}
            >
              <ArrowLeft className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
              <span>{backBtnLabel}</span>
            </button>
          }
        />

        <FinanceSectionCard
          title="Select a Driver Partner"
          subtitle="Enter a driver name, code, or phone number to open their chronological financial statement."
          icon={<Search className="w-[18px] h-[18px]" />}
          bodyClassName="p-4 sm:p-5 space-y-4"
        >
          <FinanceSearchInput
            label="Search Drivers"
            value={driverSearch}
            onChange={setDriverSearch}
            placeholder="Search by driver name, code, or ID..."
          />

          {!driverSearch.trim() ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Start typing to find a driver, or open a driver row from{' '}
              <span className="font-semibold">Prepaid Commission Wallets</span>.
            </p>
          ) : isSearchingDrivers ? (
            <p className="text-xs text-slate-400">Searching drivers…</p>
          ) : searchResults.length === 0 ? (
            <p className="text-xs text-slate-400">No drivers matched &ldquo;{driverSearch.trim()}&rdquo;.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800">
              {searchResults.map((d) => (
                <button
                  key={d.driverId}
                  type="button"
                  onClick={() => navigate(`${driverBasePath}/${d.driverId}`)}
                  className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition cursor-pointer"
                >
                  <div>
                    <span className="block text-xs font-bold text-[#1F2B6D] dark:text-white">
                      {d.driverName}
                    </span>
                    <span className="block text-[11px] font-mono text-slate-400">{d.driverId}</span>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1F2B6D] dark:text-blue-400">
                    <span>Open Statement</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </button>
              ))}
            </div>
          )}
        </FinanceSectionCard>
      </PageWrapper>
    )
  }

  const handleRefresh = async () => {
    await Promise.all([refetch(), refetchSummary()])
    setLastUpdated(formatFinanceTimestamp())
  }

  const latestCommissionEntry =
    entries.find((e) => e.walletKind === 'commission') ?? entries[0]
  const currentBalance =
    summary?.commissionWallet.availableBalance ?? latestCommissionEntry?.balance ?? null
  const totalEarnings = entries.filter((e) => e.amount > 0).reduce((s, e) => s + e.amount, 0)
  const totalDeductions = entries
    .filter((e) => e.amount < 0)
    .reduce((s, e) => s + Math.abs(e.amount), 0)
  const driverName = summary?.driverName ?? entries[0]?.driverName ?? driverId
  const commissionCount = entries.filter((e) => e.walletKind === 'commission').length
  const earningsCount = entries.filter((e) => e.walletKind !== 'commission').length

  const walletTabs: FinanceTabItem[] = [
    { id: 'all', label: 'All Entries', count: entries.length },
    { id: 'commission', label: 'Commission Wallet', count: commissionCount },
    ...(earningsCount > 0 || SHOW_LEGACY_PAYOUT_SURFACES
      ? [{ id: 'earnings', label: 'Legacy Earnings', count: earningsCount }]
      : []),
  ]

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
      render: (val: LedgerEntryType, row) => {
        const isPositive = row.amount >= 0
        return (
          <FinanceStatusPill
            label={formatStatusLabel(val)}
            tone={isPositive && val === 'ADJUSTMENT' ? 'emerald' : LEDGER_TONE[val] ?? 'slate'}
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
      key: 'walletKind',
      label: 'Wallet',
      align: 'center',
      render: (val: 'earnings' | 'commission' | undefined) => (
        <FinanceStatusPill
          label={val === 'commission' ? 'Commission' : 'Legacy Earnings'}
          tone={val === 'commission' ? 'purple' : 'blue'}
          showDot={false}
        />
      ),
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
        title={`${isPrepaidRoute ? 'Driver Statement' : 'Driver Ledger'} — ${driverName}`}
        description={`Prepaid commission wallet, active ride holds, subscription pass, and fee ledger for driver ${summary?.driverCode ?? driverId}.`}
        backTo={backToPath}
        backTitle={backToTitle}
        lastUpdated={lastUpdated}
        onRefresh={handleRefresh}
        isRefreshing={isFetching}
        actions={
          <button
            type="button"
            onClick={() => navigate(backToPath)}
            className={FINANCE_OUTLINE_BTN_CLASS}
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
            <span>{backBtnLabel}</span>
          </button>
        }
      />

      <InfoCardGrid cols={4} className="gap-3.5 w-full min-w-0">
        <InfoCard
          label="Comm. Wallet Available"
          value={
            currentBalance !== null
              ? `₹${currentBalance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`
              : '—'
          }
          icon={Wallet}
          variant="blue"
          loading={isLoading}
          subtitle={
            summary
              ? `Wallet ₹${summary.commissionWallet.balance.toFixed(2)} · Hold ₹${summary.commissionWallet.reservedBalance.toFixed(2)}`
              : 'Available prepaid balance'
          }
        />
        <InfoCard
          label="Active Ride Holds"
          value={
            summary
              ? `₹${summary.commissionWallet.reservedBalance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`
              : '—'
          }
          icon={Lock}
          variant="blue"
          loading={isLoading}
          subtitle={
            summary
              ? `${summary.activeReservations.length} active trip reservation(s)`
              : 'Accept-time holds'
          }
        />
        <InfoCard
          label="Open Fee Recoveries"
          value={
            summary
              ? `₹${summary.openFailuresAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`
              : '—'
          }
          icon={AlertTriangle}
          variant="blue"
          loading={isLoading}
          subtitle={
            summary
              ? `${summary.openFailuresCount} pending fee collection(s)`
              : 'Pending fee recoveries'
          }
        />
        <InfoCard
          label="Total Recharged / Credited"
          value={`₹${totalEarnings.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`}
          icon={TrendingUp}
          variant="blue"
          loading={isLoading}
          subtitle={`Debited ₹${totalDeductions.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`}
        />
      </InfoCardGrid>

      {summary && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-4">
            <div>
              <span className="text-slate-400">Driver Code: </span>
              <span className="font-mono font-bold text-slate-800 dark:text-slate-100">
                {summary.driverCode}
              </span>
            </div>
            <div>
              <span className="text-slate-400">Payment Model: </span>
              <span className="font-semibold text-[#1F2B6D] dark:text-blue-400">
                {summary.paymentModel}
              </span>
              {summary.pendingPaymentModel ? (
                <span className="text-slate-400"> → {summary.pendingPaymentModel} pending</span>
              ) : null}
            </div>
            <div>
              <span className="text-slate-400">Active Subscription: </span>
              {summary.activeSubscription ? (
                <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                  {summary.activeSubscription.planName} (₹{summary.activeSubscription.price})
                  {summary.activeSubscription.expiryDate
                    ? ` · exp ${new Date(summary.activeSubscription.expiryDate).toLocaleDateString('en-IN')}`
                    : ''}
                </span>
              ) : (
                <span className="text-slate-500">None</span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              navigate(
                `/financial-operations/monetization?tab=wallets&search=${encodeURIComponent(summary.driverCode)}`,
              )
            }
            className="text-xs font-semibold text-[#1F2B6D] dark:text-blue-400 hover:underline cursor-pointer"
          >
            Manage Wallet & Holds →
          </button>
        </div>
      )}

      <FinancePillTabs
        tabs={walletTabs}
        activeTab={walletTab}
        onChange={(id) => setWalletTab(id as 'all' | 'commission' | 'earnings')}
      />

      <FinanceSectionCard
        title={`LEDGER TRANSACTIONS (${filteredEntries.length})`}
        subtitle="Chronological prepaid commission recharges, trip deductions, GST recoveries, and admin adjustments."
        icon={<BookOpen className="w-[18px] h-[18px]" strokeWidth={2} />}
      >
        <DataTable
          columns={columns}
          data={filteredEntries}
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
