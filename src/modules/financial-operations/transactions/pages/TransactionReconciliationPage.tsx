import React, { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useReconciliation } from '../hooks'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { InfoCard, InfoCardGrid } from '@/shared/components/InfoCard'
import { SuccessModal } from '@/shared/components/SuccessModal'
import { useToast } from '@/shared/context/toast'
import {
  FinanceFilterBar,
  FinanceFilterSelect,
  FinancePageHeader,
  FinanceSearchInput,
  FinanceSectionCard,
  FinanceStatusPill,
  FinanceUnderlineTabs,
  formatStatusLabel,
  FINANCE_OUTLINE_BTN_CLASS,
  FINANCE_PAGE_WRAPPER_CLASS,
  formatFinanceTimestamp,
  type FinancePillTone,
  type FinanceTabItem,
} from '../../components'
import {
  PaymentLookupModal,
  ResolveReviewCaseModal,
  REVIEW_KIND_LABELS,
  REVIEW_STATUS_LABELS,
  usePaymentReviewCases,
  usePricingReconciliation,
  useReconciliationRuns,
  useSweepReservations,
  type PaymentReviewCase,
  type ReconciliationRunRecord,
} from '../../review-cases'
import { ExportService } from '../../services'
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  DollarSign,
  Download,
  RefreshCw,
  Scale,
  Search,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react'
import type { Transaction, VarianceStatus } from '../types'

type ReconcileTab = 'checks' | 'review-cases' | 'system-health'

const VARIANCE_TONE: Record<VarianceStatus, FinancePillTone> = {
  matched: 'emerald',
  variance_found: 'rose',
  under_review: 'amber',
  resolved: 'indigo',
}

const JOB_LABELS: Record<string, string> = {
  wallet_reconciliation: 'Wallet Balance Audit',
  payment_intent_reconciliation: 'Pending Payment Sync',
  payment_provider_sweep: 'Gateway Order Sweep',
  refund_reconciliation: 'Refund Status Sync',
}

const RECO_TABS: readonly ReconcileTab[] = ['checks', 'review-cases', 'system-health']

const parseReconcileTab = (raw: string | null): ReconcileTab =>
  raw && (RECO_TABS as readonly string[]).includes(raw) ? (raw as ReconcileTab) : 'checks'

export const TransactionReconciliationPage: React.FC = () => {
  const navigate = useNavigate()
  const { error } = useToast()
  const [successNotice, setSuccessNotice] = useState<{ title: string; message: string } | null>(null)
  const [searchParams, setSearchParams] = useSearchParams()
  const activeTab = parseReconcileTab(searchParams.get('tab'))

  const handleTabChange = (next: ReconcileTab) => {
    const nextParams = new URLSearchParams(searchParams)
    nextParams.set('tab', next)
    setSearchParams(nextParams, { replace: true })
  }

  const [gatewayFilter, setGatewayFilter] = useState('all')
  const [purposeFilter, setPurposeFilter] = useState('all')
  const [varianceOnly, setVarianceOnly] = useState(searchParams.get('variance') === 'true')
  const [search, setSearch] = useState('')
  const [reviewStatusFilter, setReviewStatusFilter] = useState('OPEN')
  const [selectedReviewCase, setSelectedReviewCase] = useState<PaymentReviewCase | null>(null)
  const [isLookupOpen, setIsLookupOpen] = useState(false)
  const [lastUpdated, setLastUpdated] = useState(() => formatFinanceTimestamp())

  const { data, isLoading, isFetching, isError, refetch } = useReconciliation({
    gateway: gatewayFilter,
    ...(purposeFilter !== 'all' ? { purpose: purposeFilter } : {}),
    varianceOnly,
    search,
  })
  const reviewCasesQuery = usePaymentReviewCases({
    status: reviewStatusFilter,
    page: 1,
    limit: 50,
  })
  const runsQuery = useReconciliationRuns({ page: 1, limit: 30 })
  const pricingHealthQuery = usePricingReconciliation(activeTab === 'system-health')
  const sweepMutation = useSweepReservations()

  const records = data?.data || []
  const summary = data?.summary || {
    totalRecords: 0,
    serverTotalCount: 0,
    matchedRecords: 0,
    varianceRecords: 0,
    varianceAmount: 0,
  }
  const reviewCases = reviewCasesQuery.data?.data ?? []
  const runs = runsQuery.data?.data ?? []

  const anyFetching =
    isFetching ||
    reviewCasesQuery.isFetching ||
    runsQuery.isFetching ||
    pricingHealthQuery.isFetching

  const handleRefresh = async () => {
    await Promise.allSettled([
      refetch(),
      reviewCasesQuery.refetch(),
      runsQuery.refetch(),
      ...(activeTab === 'system-health' ? [pricingHealthQuery.refetch()] : []),
    ])
    setLastUpdated(formatFinanceTimestamp())
  }

  const handleExport = () => {
    const dataToExport = records.map((r) => ({
      'Transaction ID': r.transactionId,
      'Ride ID': r.rideId || 'N/A',
      Purpose: r.purpose || r.type,
      'Expected Amount': r.rideId ? r.rideFare : r.amountCharged,
      'PG Amount Charged': r.amountCharged,
      'PG Amount Captured': r.amountCaptured,
      'Refund Amount': r.refundAmount,
      'Net Captured': Math.max(0, r.amountCaptured - r.refundAmount),
      'Variance Mismatch': r.variance,
      'Reconciliation Status': r.varianceStatus,
      'Reconciled By': r.reconciledBy || 'N/A',
      'Last Reconciled At': r.lastReconciledAt || 'N/A',
    }))
    ExportService.exportToCSV('variance_reconciliation_report', dataToExport)
  }

  const handleSweep = () => {
    sweepMutation.mutate(undefined, {
      onSuccess: (res) => {
        setSuccessNotice({
          title: 'Expired Holds Cleaned',
          message: `Released ${res.releasedCancelledCount} expired wallet reservation(s) cleanly.`,
        })
      },
      onError: (err) => {
        error('Sweep failed', err instanceof Error ? err.message : 'Unable to clean reservations')
      },
    })
  }

  const hasFilters = Boolean(
    search.trim() || gatewayFilter !== 'all' || purposeFilter !== 'all' || varianceOnly,
  )
  const handleReset = () => {
    setGatewayFilter('all')
    setPurposeFilter('all')
    setVarianceOnly(false)
    setSearch('')
  }

  const tabs: FinanceTabItem[] = [
    { id: 'checks', label: 'Transaction Checks', count: summary.varianceRecords, icon: Scale },
    {
      id: 'review-cases',
      label: 'Stuck / Mismatched Payments',
      count: reviewCases.filter((c) => c.status === 'OPEN').length,
      icon: AlertTriangle,
    },
    { id: 'system-health', label: 'Auto-Checks & Ledger Health', icon: ShieldCheck },
  ]

  const columns: DataTableColumn<Transaction>[] = [
    {
      key: 'transactionId',
      label: 'Transaction ID',
      sortable: true,
      align: 'left',
      render: (val: string, row) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            navigate(`/financial-operations/transactions/${row.id}`)
          }}
          className="font-mono font-bold text-[#1F2B6D] dark:text-blue-400 hover:underline text-xs cursor-pointer"
        >
          {val}
        </button>
      ),
    },
    {
      key: 'purpose',
      label: 'Purpose / Holder',
      align: 'left',
      render: (val: string | undefined, row) => (
        <div className="flex flex-col">
          <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
            {(val || row.type).replace(/_/g, ' ')}
          </span>
          {row.accountHolderName ? (
            <span className="text-[10px] text-slate-400">{row.accountHolderName}</span>
          ) : null}
        </div>
      ),
    },
    {
      key: 'rideFare',
      label: 'Expected',
      sortable: true,
      align: 'right',
      render: (val: number, row) => (
        <span className="font-mono text-xs text-slate-600 dark:text-slate-300">
          ₹{(row.rideId ? val : row.amountCharged).toFixed(2)}
        </span>
      ),
    },
    {
      key: 'amountCharged',
      label: 'Charged',
      sortable: true,
      align: 'right',
      render: (val: number) => (
        <span className="font-mono text-xs text-slate-600 dark:text-slate-300">
          ₹{val.toFixed(2)}
        </span>
      ),
    },
    {
      key: 'amountCaptured',
      label: 'Captured',
      sortable: true,
      align: 'right',
      render: (val: number) => (
        <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">
          ₹{val.toFixed(2)}
        </span>
      ),
    },
    {
      key: 'refundAmount',
      label: 'Refunded',
      sortable: true,
      align: 'right',
      render: (val: number) => (
        <span className="font-mono text-xs text-rose-600 dark:text-rose-400 font-semibold">
          -₹{val.toFixed(2)}
        </span>
      ),
    },
    {
      key: 'settlementImpact',
      label: 'Net Captured',
      sortable: true,
      align: 'right',
      render: (val: number, row) => (
        <span className="font-mono text-xs text-emerald-600 dark:text-emerald-400 font-bold">
          ₹{(row.rideId ? val : Math.max(0, row.amountCaptured - row.refundAmount)).toFixed(2)}
        </span>
      ),
    },
    {
      key: 'variance',
      label: 'Mismatch',
      sortable: true,
      align: 'right',
      render: (val: number) => (
        <span
          className={`font-mono text-xs font-bold ${
            val !== 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-400'
          }`}
        >
          ₹{val.toFixed(2)}
        </span>
      ),
    },
    {
      key: 'varianceStatus',
      label: 'Status',
      align: 'center',
      render: (val: VarianceStatus) => (
        <FinanceStatusPill
          label={formatStatusLabel(val)}
          tone={VARIANCE_TONE[val] ?? 'slate'}
        />
      ),
    },
  ]

  const reviewColumns: DataTableColumn<PaymentReviewCase>[] = [
    {
      key: 'kind',
      label: 'Issue',
      align: 'left',
      render: (val: string, row) => {
        const info = REVIEW_KIND_LABELS[val]
        return (
          <div>
            <span className="font-bold text-xs text-[#1F2B6D] dark:text-white block">
              {info?.title ?? val}
            </span>
            <span className="text-[11px] font-mono text-slate-400">
              {row.gateway} · {row.providerPaymentId}
            </span>
          </div>
        )
      },
    },
    {
      key: 'expectedAmount',
      label: 'Expected',
      align: 'right',
      render: (val: string | number | null) => (
        <span className="font-mono text-xs text-slate-600 dark:text-slate-300">
          {val != null ? `₹${Number(val).toFixed(2)}` : 'No order'}
        </span>
      ),
    },
    {
      key: 'observedAmount',
      label: 'Paid at Gateway',
      align: 'right',
      render: (val: string | number, row) => (
        <span className="font-mono font-bold text-xs text-[#1F2B6D] dark:text-white">
          ₹{Number(val).toFixed(2)} ({row.observedCurrency})
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      align: 'center',
      render: (val: string) => {
        const tone: FinancePillTone =
          val === 'OPEN'
            ? 'amber'
            : val === 'RESOLVED_CREDIT'
              ? 'emerald'
              : val === 'RESOLVED_REFUND'
                ? 'blue'
                : 'slate'
        return <FinanceStatusPill label={REVIEW_STATUS_LABELS[val] ?? val} tone={tone} />
      },
    },
    {
      key: 'createdAt',
      label: 'Flagged',
      align: 'left',
      render: (val: string) => (
        <span className="font-mono text-[11px] text-slate-500">
          {new Date(val).toLocaleString('en-IN')}
        </span>
      ),
    },
    {
      key: 'id',
      label: 'Action',
      align: 'right',
      render: (_, row) =>
        row.status === 'OPEN' ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              setSelectedReviewCase(row)
            }}
            className="px-3 py-1 rounded-lg bg-[#1F2B6D] hover:bg-[#19235A] text-white text-[11px] font-bold cursor-pointer"
          >
            Resolve
          </button>
        ) : (
          <span className="text-[11px] text-slate-500 line-clamp-1 max-w-[160px]">
            {row.resolutionNote || 'Resolved'}
          </span>
        ),
    },
  ]

  const runColumns: DataTableColumn<ReconciliationRunRecord>[] = [
    {
      key: 'job',
      label: 'Automated Check',
      align: 'left',
      render: (val: string) => (
        <span className="font-bold text-xs text-[#1F2B6D] dark:text-white">
          {JOB_LABELS[val] ?? val.replace(/_/g, ' ')}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      align: 'center',
      render: (val: string) => (
        <FinanceStatusPill
          label={val}
          tone={val === 'SUCCEEDED' ? 'emerald' : val === 'FAILED' ? 'rose' : 'amber'}
        />
      ),
    },
    {
      key: 'counts',
      label: 'Summary',
      align: 'left',
      render: (val: Record<string, unknown> | null) =>
        val ? (
          <span className="font-mono text-[11px] text-slate-600 dark:text-slate-300">
            {Object.entries(val)
              .map(([k, v]) => `${k}: ${String(v)}`)
              .join(' · ')}
          </span>
        ) : (
          <span className="text-slate-400 text-xs">—</span>
        ),
    },
    {
      key: 'startedAt',
      label: 'Started',
      align: 'left',
      render: (val: string) => (
        <span className="font-mono text-[11px] text-slate-500">
          {new Date(val).toLocaleString('en-IN')}
        </span>
      ),
    },
  ]

  const totalCaptured = records.reduce((s, r) => s + r.amountCaptured, 0)

  return (
    <PageWrapper className={FINANCE_PAGE_WRAPPER_CLASS}>
      <FinancePageHeader
        title="Payment Checks & Stuck Payments"
        description="Find mismatched amounts, resolve payments held at the gateway, and monitor automated balance checks."
        backTo="/financial-operations/dashboard"
        backTitle="Back to Financial Overview"
        lastUpdated={lastUpdated}
        onRefresh={handleRefresh}
        isRefreshing={anyFetching}
        actions={
          <>
            <button
              type="button"
              onClick={() => setIsLookupOpen(true)}
              className={FINANCE_OUTLINE_BTN_CLASS}
            >
              <Search className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
              <span>Find a Payment</span>
            </button>
            {activeTab === 'checks' && (
              <button
                type="button"
                onClick={handleExport}
                className={FINANCE_OUTLINE_BTN_CLASS}
              >
                <Download className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
                <span>Export Report</span>
              </button>
            )}
          </>
        }
      />

      <FinanceUnderlineTabs
        tabs={tabs}
        activeTab={activeTab}
        onChange={(next) => handleTabChange(next as ReconcileTab)}
      />

      {activeTab === 'checks' && (
        <>
          <InfoCardGrid cols={4} className="gap-3.5 w-full min-w-0">
            <InfoCard
              label="Payments Checked"
              value={summary.totalRecords}
              icon={DollarSign}
              variant="blue"
              loading={isLoading}
              subtitle={
                summary.serverTotalCount > summary.totalRecords
                  ? `Showing latest ${summary.totalRecords} of ${summary.serverTotalCount} server records`
                  : 'Across wallets, plans & rides'
              }
            />
            <InfoCard
              label="Exact Matches"
              value={summary.matchedRecords}
              icon={CheckCircle2}
              variant="blue"
              loading={isLoading}
              subtitle={`₹${totalCaptured.toLocaleString('en-IN')} captured cleanly`}
            />
            <InfoCard
              label="Mismatch Alerts"
              value={summary.varianceRecords}
              icon={AlertTriangle}
              variant="blue"
              loading={isLoading}
              subtitle="Needs operator verification"
            />
            <InfoCard
              label="Mismatch Volume"
              value={`₹${summary.varianceAmount.toLocaleString('en-IN')}`}
              icon={ShieldAlert}
              variant="blue"
              loading={isLoading}
              subtitle="Total difference to review"
            />
          </InfoCardGrid>

          <FinanceFilterBar hasActiveFilters={hasFilters} onReset={handleReset}>
            <FinanceFilterSelect
              label="Purpose"
              value={purposeFilter}
              onChange={setPurposeFilter}
              options={[
                { value: 'all', label: 'All Purposes' },
                { value: 'DRIVER_COMMISSION_RECHARGE', label: 'Commission Recharge' },
                { value: 'DRIVER_SUBSCRIPTION_PAYMENT', label: 'Subscription Payment' },
                { value: 'CUSTOMER_WALLET_TOPUP', label: 'Historical Wallet Top-Up' },
              ]}
              className="lg:col-span-3"
            />
            <FinanceFilterSelect
              label="Gateway"
              value={gatewayFilter}
              onChange={setGatewayFilter}
              options={[
                { value: 'all', label: 'All Gateways' },
                { value: 'razorpay', label: 'Razorpay' },
                { value: 'stripe', label: 'Stripe' },
                { value: 'mock', label: 'Mock' },
              ]}
              className="lg:col-span-2"
            />
            <FinanceSearchInput
              label="Search Payments"
              value={search}
              onChange={setSearch}
              placeholder="Search Txn ID, Gateway Ref, or Holder..."
              className="lg:col-span-4"
            />
            <div className="lg:col-span-3 flex items-center h-9">
              <label className="inline-flex items-center gap-2 px-3 h-9 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={varianceOnly}
                  onChange={(e) => setVarianceOnly(e.target.checked)}
                  className="w-4 h-4 accent-[#1F2B6D] rounded cursor-pointer"
                />
                <span>Show Mismatches Only</span>
              </label>
            </div>
          </FinanceFilterBar>

          <FinanceSectionCard
            title={`TRANSACTION CHECKS (${records.length})`}
            subtitle="Click any row to open full payment details and mark reconciliation status."
            icon={<Scale className="w-[18px] h-[18px]" strokeWidth={2} />}
          >
            <DataTable
              columns={columns}
              data={records}
              compact={true}
              isLoading={isLoading}
              isError={isError}
              onRetry={() => void refetch()}
              selectable={false}
              hideToolbar={true}
              className="border-0 shadow-none rounded-none bg-transparent"
              onRowClick={(row) => navigate(`/financial-operations/transactions/${row.id}`)}
              resultLabel="reconciliation records"
              pageSizeOptions={[5, 10, 25, 50]}
            />
          </FinanceSectionCard>
        </>
      )}

      {activeTab === 'review-cases' && (
        <FinanceSectionCard
          title={`STUCK / MISMATCHED PAYMENTS (${reviewCases.length})`}
          subtitle="Payments captured at Razorpay/Stripe that were automatically held in safety suspense for your review."
          icon={<AlertTriangle className="w-[18px] h-[18px]" strokeWidth={2} />}
          headerRight={
            <div className="flex items-center gap-1.5">
              {(['OPEN', 'all', 'RESOLVED_CREDIT', 'RESOLVED_REFUND', 'RESOLVED_NO_ACTION'] as const).map(
                (st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setReviewStatusFilter(st)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                      reviewStatusFilter === st
                        ? 'bg-[#1F2B6D] text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {st === 'all' ? 'All' : REVIEW_STATUS_LABELS[st] ?? st}
                  </button>
                ),
              )}
            </div>
          }
        >
          <DataTable
            columns={reviewColumns}
            data={reviewCases}
            compact={true}
            isLoading={reviewCasesQuery.isLoading}
            isError={reviewCasesQuery.isError}
            onRetry={() => void reviewCasesQuery.refetch()}
            selectable={false}
            hideToolbar={true}
            className="border-0 shadow-none rounded-none bg-transparent"
            resultLabel="review cases"
            emptyState={{
              title: 'All caught up!',
              description: 'No stuck or mismatched payments need manual review right now.',
            }}
          />
        </FinanceSectionCard>
      )}

      {activeTab === 'system-health' && (
        <div className="space-y-4">
          <FinanceSectionCard
            title="WALLET & PRICING HEALTH CHECKS"
            subtitle="Live verification across driver commission wallets, ledger sums, and active trip holds."
            icon={<ShieldCheck className="w-[18px] h-[18px]" strokeWidth={2} />}
            headerRight={
              <button
                type="button"
                onClick={handleSweep}
                disabled={sweepMutation.isPending}
                className={FINANCE_OUTLINE_BTN_CLASS}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${sweepMutation.isPending ? 'animate-spin' : ''}`} />
                <span>Clean Expired Holds</span>
              </button>
            }
            bodyClassName="p-4"
          >
            {pricingHealthQuery.isLoading ? (
              <div className="py-6 text-center text-xs text-slate-400">Running ledger health checks…</div>
            ) : pricingHealthQuery.data ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {pricingHealthQuery.data.invariants.map((inv) => (
                  <div
                    key={inv.id}
                    className={`rounded-xl border p-3.5 space-y-1.5 ${
                      inv.passed
                        ? 'border-emerald-200 bg-emerald-50/40 dark:border-emerald-900/50 dark:bg-emerald-950/20'
                        : 'border-rose-200 bg-rose-50/40 dark:border-rose-900/50 dark:bg-rose-950/20'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#1F2B6D] dark:text-white">
                        {inv.name}
                      </span>
                      <FinanceStatusPill
                        label={inv.passed ? 'Passed' : 'Mismatch'}
                        tone={inv.passed ? 'emerald' : 'rose'}
                      />
                    </div>
                    <p className="text-[11px] font-mono text-slate-500">
                      Drift: ₹{inv.driftAmount.toFixed(2)} · Issues: {inv.violationCount}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-6 text-center text-xs text-slate-400">
                Health check data unavailable.
              </div>
            )}
          </FinanceSectionCard>

          <FinanceSectionCard
            title={`AUTOMATED CHECK HISTORY (${runs.length})`}
            subtitle="Recent scheduled background jobs verifying wallets, pending payments, and refunds."
            icon={<Activity className="w-[18px] h-[18px]" strokeWidth={2} />}
          >
            <DataTable
              columns={runColumns}
              data={runs}
              compact={true}
              isLoading={runsQuery.isLoading}
              isError={runsQuery.isError}
              onRetry={() => void runsQuery.refetch()}
              selectable={false}
              hideToolbar={true}
              className="border-0 shadow-none rounded-none bg-transparent"
              resultLabel="reconciliation runs"
            />
          </FinanceSectionCard>
        </div>
      )}

      <ResolveReviewCaseModal
        reviewCase={selectedReviewCase}
        onClose={() => setSelectedReviewCase(null)}
      />
      <PaymentLookupModal
        isOpen={isLookupOpen}
        onClose={() => setIsLookupOpen(false)}
        onOpenReviewCase={() => {
          handleTabChange('review-cases')
          setReviewStatusFilter('OPEN')
        }}
      />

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

export default TransactionReconciliationPage
