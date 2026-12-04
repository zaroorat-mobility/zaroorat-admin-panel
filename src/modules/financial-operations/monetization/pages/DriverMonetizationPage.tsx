import React, { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAuthStore } from '@/store/auth.store'
import { hasPermission } from '@/infrastructure/permissions'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { InfoCard, InfoCardGrid } from '@/shared/components/InfoCard'
import { SuccessModal } from '@/shared/components/SuccessModal'
import { useToast } from '@/shared/context/toast'
import {
  FinanceDetailsModal,
  FinanceFilterBar,
  FinanceFormModal,
  FinancePageHeader,
  FinanceSearchInput,
  FinanceSectionCard,
  FinanceServerPagination,
  FinanceStatusPill,
  FinanceUnderlineTabs,
  FINANCE_OUTLINE_BTN_CLASS,
  FINANCE_PAGE_WRAPPER_CLASS,
  formatFinanceTimestamp,
  type FinancePillTone,
  type FinanceTabItem,
} from '../../components'
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  CheckCircle2,
  CreditCard,
  RefreshCw,
  Wallet,
  XCircle,
} from 'lucide-react'
import {
  useCommissionWallets,
  useCommissionWalletTxns,
  useDriverSubscriptions,
  useRecoverSettlementFailure,
  useSettlementFailures,
  useSubscriptionPlans,
  useWaiveSettlementFailure,
} from '../hooks'
import type {
  CommissionWalletItem,
  DriverSubscriptionItem,
  SettlementFailureItem,
} from '../types'

type MonetizationTab = 'wallets' | 'recoveries' | 'subscriptions'

export const DriverMonetizationPage: React.FC = () => {
  const navigate = useNavigate()
  const { error } = useToast()
  const user = useAuthStore((s) => s.user)
  const canExecuteFinance = hasPermission(user, 'finance:execute')
  const [searchParams] = useSearchParams()
  const [successNotice, setSuccessNotice] = useState<{ title: string; message: string } | null>(null)
  const initialTab = (searchParams.get('tab') as MonetizationTab) || 'wallets'

  const [activeTab, setActiveTab] = useState<MonetizationTab>(initialTab)
  const [walletSearch, setWalletSearch] = useState('')
  const [subStatus, setSubStatus] = useState('all')
  const [failureStatus, setFailureStatus] = useState('OPEN')
  const [walletPage, setWalletPage] = useState(1)
  const [failurePage, setFailurePage] = useState(1)
  const [subPage, setSubPage] = useState(1)
  const [limit] = useState(20)
  const [lastUpdated, setLastUpdated] = useState(() => formatFinanceTimestamp())

  const [historyDriver, setHistoryDriver] = useState<{
    driverId: string
    driverName: string
  } | null>(null)
  const [waiveTarget, setWaiveTarget] = useState<SettlementFailureItem | null>(null)
  const [waiveReason, setWaiveReason] = useState('')

  const walletsQuery = useCommissionWallets({
    search: walletSearch.trim() || undefined,
    limit,
    page: walletPage,
  })
  const failuresQuery = useSettlementFailures({
    status: failureStatus,
    limit,
    page: failurePage,
  })
  const plansQuery = useSubscriptionPlans()
  const subsQuery = useDriverSubscriptions({
    status: subStatus,
    limit,
    page: subPage,
  })
  const txnsQuery = useCommissionWalletTxns(historyDriver?.driverId ?? '')
  const recoverMutation = useRecoverSettlementFailure()
  const waiveMutation = useWaiveSettlementFailure()

  const wallets = walletsQuery.data?.data ?? []
  const failures = failuresQuery.data?.data ?? []
  const plans = plansQuery.data ?? []
  const subs = subsQuery.data?.data ?? []

  const isFetching =
    walletsQuery.isFetching ||
    failuresQuery.isFetching ||
    plansQuery.isFetching ||
    subsQuery.isFetching

  const handleRefresh = async () => {
    await Promise.allSettled([
      walletsQuery.refetch(),
      failuresQuery.refetch(),
      plansQuery.refetch(),
      subsQuery.refetch(),
    ])
    setLastUpdated(formatFinanceTimestamp())
  }

  const handleRecover = (failure: SettlementFailureItem) => {
    recoverMutation.mutate(failure.id, {
      onSuccess: () => {
        setSuccessNotice({
          title: 'Pending Fee Recovered',
          message: `Successfully deducted ₹${failure.amount.toFixed(2)} from driver's commission wallet.`,
        })
      },
      onError: (err) => {
        error(
          'Recovery failed',
          err instanceof Error ? err.message : 'Driver wallet may not have enough balance yet.',
        )
      },
    })
  }

  const handleWaiveSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!waiveTarget || !waiveReason.trim()) return
    waiveMutation.mutate(
      { id: waiveTarget.id, reason: waiveReason.trim() },
      {
        onSuccess: () => {
          const amt = waiveTarget.amount
          setWaiveTarget(null)
          setWaiveReason('')
          setSuccessNotice({
            title: 'Pending Fee Waived',
            message: `Pending due of ₹${amt.toFixed(2)} has been written off.`,
          })
        },
        onError: (err) => {
          error('Waive failed', err instanceof Error ? err.message : 'Unable to waive entry')
        },
      },
    )
  }

  const tabs: FinanceTabItem[] = [
    {
      id: 'wallets',
      label: 'Prepaid Commission Wallets',
      count: walletsQuery.data?.meta?.totalCount ?? wallets.length,
      icon: Wallet,
    },
    {
      id: 'recoveries',
      label: 'Pending Fee Recoveries',
      count:
        failureStatus === 'OPEN'
          ? (failuresQuery.data?.meta?.totalCount ?? failures.length)
          : failures.filter((f) => f.status === 'OPEN').length,
      icon: AlertTriangle,
    },
    {
      id: 'subscriptions',
      label: 'Subscriptions & Plans',
      count: subsQuery.data?.meta?.totalCount ?? subs.length,
      icon: CreditCard,
    },
  ]

  const walletColumns: DataTableColumn<CommissionWalletItem>[] = [
    {
      key: 'driverName',
      label: 'Driver',
      sortable: true,
      align: 'left',
      render: (_, row) => (
        <div>
          <span className="font-bold text-xs text-[#1F2B6D] dark:text-white block">
            {row.driverName}
          </span>
          <span className="text-[11px] font-mono text-slate-400">{row.driverCode}</span>
        </div>
      ),
    },
    {
      key: 'paymentModel',
      label: 'Plan Type',
      align: 'center',
      render: (val: string | null) => (
        <FinanceStatusPill
          label={val ?? 'NOT SET'}
          tone={val === 'COMMISSION' ? 'blue' : val === 'SUBSCRIPTION' ? 'purple' : 'slate'}
          showDot={false}
        />
      ),
    },
    {
      key: 'balance',
      label: 'Available Balance',
      sortable: true,
      align: 'right',
      render: (val: number, row) => {
        const available = row.availableBalance ?? val
        const reserved = row.reservedBalance ?? 0
        return (
          <div className="text-right">
            <span
              className={`font-mono font-bold text-xs ${
                row.canCoverCommission ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              ₹{available.toFixed(2)}
            </span>
            {reserved > 0 && (
              <div className="text-[10px] font-mono text-amber-600 dark:text-amber-400">
                Hold: ₹{reserved.toFixed(2)}
              </div>
            )}
          </div>
        )
      },
    },
    {
      key: 'totals',
      label: 'Total Recharged',
      align: 'right',
      render: (_, row) => (
        <span className="font-mono text-xs text-slate-600 dark:text-slate-300">
          ₹{row.totals.recharged.toFixed(2)}
        </span>
      ),
    },
    {
      key: 'driverId',
      label: 'Commission Used',
      align: 'right',
      render: (_, row) => (
        <span className="font-mono text-xs text-slate-600 dark:text-slate-300">
          -₹{row.totals.commissionDeducted.toFixed(2)}
        </span>
      ),
    },
    {
      key: 'canCoverCommission',
      label: 'Ride Status',
      align: 'center',
      render: (val: boolean) => (
        <FinanceStatusPill
          label={val ? 'Can Take Commission Rides' : 'Zero Balance (Blocked)'}
          tone={val ? 'emerald' : 'rose'}
        />
      ),
    },
    {
      key: 'lastTransactionAt',
      label: 'Actions',
      align: 'right',
      render: (_, row) => (
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => setHistoryDriver({ driverId: row.driverId, driverName: row.driverName })}
            className="text-xs font-semibold text-[#1F2B6D] dark:text-blue-400 hover:underline cursor-pointer"
          >
            Recharge History
          </button>
          <button
            type="button"
            onClick={() => navigate(`/financial-operations/settlements/drivers/${row.driverId}`)}
            className="text-xs font-semibold text-slate-500 hover:underline inline-flex items-center gap-0.5 cursor-pointer"
          >
            <BookOpen className="w-3 h-3" />
            <span>Ledger</span>
          </button>
        </div>
      ),
    },
  ]

  const failureColumns: DataTableColumn<SettlementFailureItem>[] = [
    {
      key: 'kind',
      label: 'Fee Type',
      align: 'left',
      render: (val: string, row) => (
        <div>
          <span className="font-bold text-xs text-[#1F2B6D] dark:text-white block">
            {val === 'GST_RECOVERY' ? 'GST Recovery Due' : 'Ride Commission Due'}
          </span>
          <span className="text-[11px] font-mono text-slate-400">
            Driver: {row.driverId.slice(0, 8)}... · Ride: {row.rideId.slice(0, 8)}...
          </span>
        </div>
      ),
    },
    {
      key: 'amount',
      label: 'Amount Owed',
      sortable: true,
      align: 'right',
      render: (val: number) => (
        <span className="font-mono font-bold text-xs text-rose-600 dark:text-rose-400">
          ₹{val.toFixed(2)}
        </span>
      ),
    },
    {
      key: 'balanceAtAttempt',
      label: 'Balance Then',
      align: 'right',
      render: (val: number) => (
        <span className="font-mono text-xs text-slate-500">₹{val.toFixed(2)}</span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      align: 'center',
      render: (val: string) => {
        const tone: FinancePillTone =
          val === 'RECOVERED' ? 'emerald' : val === 'WAIVED' ? 'blue' : 'amber'
        const label =
          val === 'OPEN' ? 'Pending Recovery' : val === 'RECOVERED' ? 'Collected' : 'Waived'
        return <FinanceStatusPill label={label} tone={tone} />
      },
    },
    {
      key: 'id',
      label: 'Actions',
      align: 'right',
      render: (_, row) =>
        row.status === 'OPEN' ? (
          canExecuteFinance ? (
            <div className="flex items-center justify-end gap-1.5">
              <button
                type="button"
                disabled={recoverMutation.isPending}
                onClick={() => handleRecover(row)}
                className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Collect Now</span>
              </button>
              <button
                type="button"
                onClick={() => setWaiveTarget(row)}
                className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <XCircle className="w-3 h-3" />
                <span>Waive</span>
              </button>
            </div>
          ) : (
            <span className="text-[11px] text-slate-400">Read-only</span>
          )
        ) : (
          <span className="text-[11px] text-slate-400">
            {row.waiverReason || (row.resolvedAt ? new Date(row.resolvedAt).toLocaleDateString('en-IN') : 'Closed')}
          </span>
        ),
    },
  ]

  const subColumns: DataTableColumn<DriverSubscriptionItem>[] = [
    {
      key: 'driverName',
      label: 'Driver',
      align: 'left',
      render: (_, row) => (
        <div>
          <span className="font-bold text-xs text-[#1F2B6D] dark:text-white block">
            {row.driverName}
          </span>
          <span className="text-[11px] font-mono text-slate-400">{row.driverCode}</span>
        </div>
      ),
    },
    {
      key: 'planName',
      label: 'Subscription Plan',
      align: 'left',
      render: (val: string, row) => (
        <div className="text-xs">
          <span className="font-semibold text-slate-800 dark:text-slate-200 block">{val}</span>
          <span className="text-[11px] text-slate-400">{row.billingPeriod}</span>
        </div>
      ),
    },
    {
      key: 'paidAmount',
      label: 'Amount Paid',
      align: 'right',
      render: (val: number | null, row) => (
        <span className="font-mono font-bold text-xs text-[#1F2B6D] dark:text-white">
          ₹{(val ?? row.currentPlanPrice).toFixed(2)}
        </span>
      ),
    },
    {
      key: 'expiryDate',
      label: 'Expires On',
      align: 'left',
      render: (val: string | null) =>
        val ? (
          <span className="font-mono text-xs text-slate-600 dark:text-slate-300 inline-flex items-center gap-1">
            <Calendar className="w-3 h-3 text-slate-400" />
            {new Date(val).toLocaleDateString('en-IN')}
          </span>
        ) : (
          <span className="text-xs text-slate-400">—</span>
        ),
    },
    {
      key: 'status',
      label: 'Status',
      align: 'center',
      render: (val: string) => (
        <FinanceStatusPill
          label={val}
          tone={val === 'ACTIVE' ? 'emerald' : val === 'EXPIRED' ? 'slate' : 'amber'}
        />
      ),
    },
  ]

  return (
    <PageWrapper className={FINANCE_PAGE_WRAPPER_CLASS}>
      <FinancePageHeader
        title="Driver Wallets & Plans"
        description="Track driver prepaid commission balances, recover missed ride deductions, and view active subscription passes."
        lastUpdated={lastUpdated}
        onRefresh={handleRefresh}
        isRefreshing={isFetching}
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => navigate('/financial-operations/driver-wallets')}
              className={FINANCE_OUTLINE_BTN_CLASS}
            >
              <Wallet className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
              <span>Driver Earnings Wallets</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/financial-operations/payouts')}
              className={FINANCE_OUTLINE_BTN_CLASS}
            >
              <Wallet className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
              <span>Go to Payouts</span>
            </button>
          </div>
        }
      />

      <InfoCardGrid cols={3} className="gap-3.5 w-full min-w-0">
        <InfoCard
          label="Commission Wallets Tracked"
          value={walletsQuery.data?.meta?.totalCount ?? wallets.length}
          icon={Wallet}
          variant="blue"
          subtitle="Prepaid recharge accounts"
        />
        <InfoCard
          label="Pending Fee Recoveries"
          value={
            failureStatus === 'OPEN'
              ? (failuresQuery.data?.meta?.totalCount ?? failures.length)
              : failures.filter((f) => f.status === 'OPEN').length
          }
          icon={AlertTriangle}
          variant="blue"
          subtitle="Uncollected commission or GST dues"
        />
        <InfoCard
          label="Active Subscription Plans"
          value={plans.filter((p) => p.status === 'ACTIVE').length}
          icon={CheckCircle2}
          variant="blue"
          subtitle={`${plans.reduce((s, p) => s + p.activeSubscribers, 0)} subscribed drivers`}
        />
      </InfoCardGrid>

      <FinanceUnderlineTabs
        tabs={tabs}
        activeTab={activeTab}
        onChange={(next) => setActiveTab(next as MonetizationTab)}
      />

      {activeTab === 'wallets' && (
        <FinanceSectionCard
          title={`PREPAID COMMISSION WALLETS (${walletsQuery.data?.meta?.totalCount ?? wallets.length})`}
          subtitle="Drivers top up this wallet before accepting commission rides. Click Recharge History for every deduction and top-up."
          icon={<Wallet className="w-[18px] h-[18px]" />}
        >
          <div className="p-4 border-b border-slate-100 dark:border-slate-800">
            <FinanceFilterBar
              hasActiveFilters={Boolean(walletSearch.trim())}
              onReset={() => {
                setWalletSearch('')
                setWalletPage(1)
              }}
            >
              <FinanceSearchInput
                value={walletSearch}
                onChange={(val) => {
                  setWalletSearch(val)
                  setWalletPage(1)
                }}
                placeholder="Search by driver name, code, or phone..."
                className="lg:col-span-12"
              />
            </FinanceFilterBar>
          </div>
          <DataTable
            columns={walletColumns}
            data={wallets}
            compact={true}
            isLoading={walletsQuery.isLoading}
            isError={walletsQuery.isError}
            onRetry={() => void walletsQuery.refetch()}
            selectable={false}
            hideToolbar={true}
            hidePagination={true}
            className="border-0 shadow-none rounded-none bg-transparent"
            resultLabel="wallets"
            emptyState={{
              title: 'No commission wallets yet',
              description: 'Driver prepaid commission wallets will appear once drivers select Commission mode or recharge.',
            }}
          />
          <FinanceServerPagination
            currentPage={walletsQuery.data?.meta?.currentPage ?? walletPage}
            pageSize={walletsQuery.data?.meta?.pageSize ?? limit}
            totalCount={walletsQuery.data?.meta?.totalCount ?? wallets.length}
            totalPages={walletsQuery.data?.meta?.totalPages ?? 1}
            onPageChange={setWalletPage}
            label="wallets"
          />
        </FinanceSectionCard>
      )}

      {activeTab === 'recoveries' && (
        <FinanceSectionCard
          title={`PENDING FEE RECOVERIES (${failuresQuery.data?.meta?.totalCount ?? failures.length})`}
          subtitle="If a ride finished with insufficient commission wallet balance, you can collect it once the driver recharges or waive it."
          icon={<AlertTriangle className="w-[18px] h-[18px]" />}
          headerRight={
            <div className="flex items-center gap-1.5">
              {(['OPEN', 'RECOVERED', 'WAIVED', 'all'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => {
                    setFailureStatus(s)
                    setFailurePage(1)
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                    failureStatus === s
                      ? 'bg-[#1F2B6D] text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {s === 'all' ? 'All' : s}
                </button>
              ))}
            </div>
          }
        >
          <DataTable
            columns={failureColumns}
            data={failures}
            compact={true}
            isLoading={failuresQuery.isLoading}
            isError={failuresQuery.isError}
            onRetry={() => void failuresQuery.refetch()}
            selectable={false}
            hideToolbar={true}
            hidePagination={true}
            className="border-0 shadow-none rounded-none bg-transparent"
            resultLabel="recoveries"
            emptyState={{
              title: 'All caught up!',
              description: 'No pending commission recovery failures right now.',
            }}
          />
          <FinanceServerPagination
            currentPage={failuresQuery.data?.meta?.currentPage ?? failurePage}
            pageSize={failuresQuery.data?.meta?.pageSize ?? limit}
            totalCount={failuresQuery.data?.meta?.totalCount ?? failures.length}
            totalPages={failuresQuery.data?.meta?.totalPages ?? 1}
            onPageChange={setFailurePage}
            label="recoveries"
          />
        </FinanceSectionCard>
      )}

      {activeTab === 'subscriptions' && (
        <div className="space-y-4">
          {plans.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              {plans.map((p) => (
                <div
                  key={p.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-xs font-bold text-[#1F2B6D] dark:text-white">{p.name}</p>
                    <p className="text-[11px] text-slate-400">
                      ₹{p.price.toFixed(0)} · {p.billingPeriod}
                    </p>
                  </div>
                  <FinanceStatusPill label={`${p.activeSubscribers} active`} tone="emerald" />
                </div>
              ))}
            </div>
          )}

          <FinanceSectionCard
            title={`DRIVER SUBSCRIPTIONS (${subsQuery.data?.meta?.totalCount ?? subs.length})`}
            subtitle="Purchased subscription passes and expiry status."
            icon={<CreditCard className="w-[18px] h-[18px]" />}
            headerRight={
              <div className="flex items-center gap-1.5">
                {(['all', 'ACTIVE', 'EXPIRED'] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => {
                      setSubStatus(s)
                      setSubPage(1)
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                      subStatus === s
                        ? 'bg-[#1F2B6D] text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {s === 'all' ? 'All' : s}
                  </button>
                ))}
              </div>
            }
          >
            <DataTable
              columns={subColumns}
              data={subs}
              compact={true}
              isLoading={subsQuery.isLoading}
              isError={subsQuery.isError}
              onRetry={() => void subsQuery.refetch()}
              selectable={false}
              hideToolbar={true}
              hidePagination={true}
              className="border-0 shadow-none rounded-none bg-transparent"
              resultLabel="subscriptions"
              emptyState={{
                title: 'No driver subscriptions yet',
                description: 'Driver subscription passes appear here after checkout succeeds.',
              }}
            />
            <FinanceServerPagination
              currentPage={subsQuery.data?.meta?.currentPage ?? subPage}
              pageSize={subsQuery.data?.meta?.pageSize ?? limit}
              totalCount={subsQuery.data?.meta?.totalCount ?? subs.length}
              totalPages={subsQuery.data?.meta?.totalPages ?? 1}
              onPageChange={setSubPage}
              label="subscriptions"
            />
          </FinanceSectionCard>
        </div>
      )}

      <FinanceDetailsModal
        isOpen={Boolean(historyDriver)}
        onClose={() => setHistoryDriver(null)}
        badge={<Wallet className="w-5 h-5" />}
        title={`Commission Wallet History — ${historyDriver?.driverName ?? ''}`}
        subtitle="Recharges, ride deductions, refunds, and admin credits."
        maxWidthClass="max-w-2xl"
      >
        {txnsQuery.isLoading ? (
          <div className="py-8 text-center text-xs text-slate-400">Loading wallet history…</div>
        ) : (txnsQuery.data ?? []).length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400">No wallet transactions yet.</div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {(txnsQuery.data ?? []).map((t) => {
              const isCredit = ['MANUAL_RECHARGE', 'ADMIN_CREDIT', 'REFUND_REVERSAL'].includes(
                t.txnType,
              )
              return (
                <div key={t.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <p className="font-semibold text-slate-800 dark:text-slate-200">
                      {t.description || t.txnType.replace(/_/g, ' ')}
                    </p>
                    <p className="text-[11px] font-mono text-slate-400">
                      {new Date(t.createdAt).toLocaleString('en-IN')}
                    </p>
                  </div>
                  <div className="text-right">
                    <span
                      className={`font-mono font-bold block ${
                        isCredit ? 'text-emerald-600' : 'text-rose-600'
                      }`}
                    >
                      {isCredit ? '+' : '-'}₹{Math.abs(t.amount).toFixed(2)}
                    </span>
                    <span className="text-[11px] font-mono text-slate-400">
                      Bal: ₹{t.balanceAfter.toFixed(2)}
                    </span>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </FinanceDetailsModal>

      <FinanceFormModal
        isOpen={Boolean(waiveTarget)}
        onClose={() => setWaiveTarget(null)}
        icon={<XCircle className="w-5 h-5" />}
        title="Waive Pending Fee Due"
        subtitle={`Write off ₹${(waiveTarget?.amount ?? 0).toFixed(2)} so the driver isn't charged later.`}
        onSubmit={handleWaiveSubmit}
        isSubmitting={waiveMutation.isPending}
        submitLabel="Waive Due"
        submitTone="rose"
        submitDisabled={!waiveReason.trim()}
      >
        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
            Reason for Waiving (required)
          </label>
          <textarea
            rows={2}
            value={waiveReason}
            onChange={(e) => setWaiveReason(e.target.value)}
            placeholder="e.g. Goodwill waiver for cancelled/disputed ride"
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
          />
        </div>
      </FinanceFormModal>

      <SuccessModal
        isOpen={Boolean(successNotice)}
        onClose={() => setSuccessNotice(null)}
        title={successNotice?.title}
        message={successNotice?.message}
        primaryButtonText="Done"
      />
    </PageWrapper>
  )
}

export default DriverMonetizationPage
