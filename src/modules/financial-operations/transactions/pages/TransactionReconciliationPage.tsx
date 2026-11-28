import React, { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useReconciliation } from '../hooks'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { InfoCard, InfoCardGrid } from '@/shared/components/InfoCard'
import {
  FinanceFilterBar,
  FinanceFilterSelect,
  FinancePageHeader,
  FinanceSearchInput,
  FinanceSectionCard,
  FinanceStatusPill,
  formatStatusLabel,
  FINANCE_OUTLINE_BTN_CLASS,
  FINANCE_PAGE_WRAPPER_CLASS,
  formatFinanceTimestamp,
  type FinancePillTone,
} from '../../components'
import { ExportService } from '../../services'
import {
  AlertTriangle,
  CheckCircle2,
  DollarSign,
  Download,
  Percent,
  Scale,
  ShieldAlert,
} from 'lucide-react'
import type { Transaction, VarianceStatus } from '../types'

const VARIANCE_TONE: Record<VarianceStatus, FinancePillTone> = {
  matched: 'emerald',
  variance_found: 'rose',
  under_review: 'amber',
  resolved: 'indigo',
}

export const TransactionReconciliationPage: React.FC = () => {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [gatewayFilter, setGatewayFilter] = useState('all')
  const [varianceOnly, setVarianceOnly] = useState(searchParams.get('variance') === 'true')
  const [search, setSearch] = useState('')
  const [lastUpdated, setLastUpdated] = useState(() => formatFinanceTimestamp())

  const { data, isLoading, isFetching, isError, refetch } = useReconciliation({
    gateway: gatewayFilter,
    varianceOnly,
    search,
  })

  const records = data?.data || []
  const summary = data?.summary || {
    totalRecords: 0,
    matchedRecords: 0,
    varianceRecords: 0,
    varianceAmount: 0,
  }

  const handleRefresh = async () => {
    await refetch()
    setLastUpdated(formatFinanceTimestamp())
  }

  const handleExport = () => {
    const dataToExport = records.map((r) => ({
      'Transaction ID': r.transactionId,
      'Ride ID': r.rideId || 'N/A',
      'Expected Ride Fare': r.rideFare,
      'PG Amount Charged': r.amountCharged,
      'PG Amount Captured': r.amountCaptured,
      'Refund Amount': r.refundAmount,
      'Settlement Payout Impact': r.settlementImpact,
      'Variance Mismatch': r.variance,
      'Reconciliation Status': r.varianceStatus,
      'Reconciled By': r.reconciledBy || 'N/A',
      'Last Reconciled At': r.lastReconciledAt || 'N/A',
    }))
    ExportService.exportToCSV('variance_reconciliation_report', dataToExport)
  }

  const hasFilters = Boolean(search.trim() || gatewayFilter !== 'all' || varianceOnly)
  const handleReset = () => {
    setGatewayFilter('all')
    setVarianceOnly(false)
    setSearch('')
  }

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
      key: 'rideFare',
      label: 'Ride Fare',
      sortable: true,
      align: 'right',
      render: (val: number) => (
        <span className="font-mono text-xs text-slate-600 dark:text-slate-300">
          ₹{val.toFixed(2)}
        </span>
      ),
    },
    {
      key: 'commissionCollected',
      label: 'Commission (7%)',
      align: 'right',
      render: (_, row) => (
        <span className="font-mono text-xs font-bold text-[#1F2B6D] dark:text-blue-400">
          ₹{((row.rideFare || 0) * 0.07).toFixed(2)}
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
      label: 'Settlement Payout',
      sortable: true,
      align: 'right',
      render: (val: number) => (
        <span className="font-mono text-xs text-emerald-600 dark:text-emerald-400 font-bold">
          ₹{val.toFixed(2)}
        </span>
      ),
    },
    {
      key: 'variance',
      label: 'Variance',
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
    {
      key: 'reconciledBy',
      label: 'Audited By',
      align: 'center',
      render: (val: string | undefined, row) =>
        val ? (
          <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
            <span className="block">{val}</span>
            {row.lastReconciledAt && (
              <span className="block text-[10px] text-slate-400 font-mono">
                {new Date(row.lastReconciledAt).toLocaleDateString('en-IN')}
              </span>
            )}
          </div>
        ) : (
          <span className="text-slate-400 font-mono">—</span>
        ),
    },
  ]

  const commissionCollected = records.reduce((acc, r) => acc + (r.rideFare || 0) * 0.07, 0)

  return (
    <PageWrapper className={FINANCE_PAGE_WRAPPER_CLASS}>
      <FinancePageHeader
        title="Variance Reconciliation Analyzer"
        description="Verify upfront ride estimates against final payment captures, active refunds, and payout balances."
        backTo="/financial-operations/transactions"
        backTitle="Back to Transaction Ledger"
        lastUpdated={lastUpdated}
        onRefresh={handleRefresh}
        isRefreshing={isFetching}
        actions={
          <button
            type="button"
            onClick={handleExport}
            className={FINANCE_OUTLINE_BTN_CLASS}
          >
            <Download className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
            <span>Export Report</span>
          </button>
        }
      />

      <InfoCardGrid cols={5} className="gap-3.5 w-full min-w-0">
        <InfoCard
          label="Total Fares Analyzed"
          value={summary.totalRecords}
          icon={DollarSign}
          variant="blue"
          loading={isLoading}
          subtitle="Ride fares audited"
        />
        <InfoCard
          label="Matched Fares"
          value={summary.matchedRecords}
          icon={CheckCircle2}
          variant="green"
          loading={isLoading}
          subtitle="Exact fare match"
        />
        <InfoCard
          label="Commission Collected (7%)"
          value={`₹${commissionCollected.toFixed(2)}`}
          icon={Percent}
          variant="blue"
          loading={isLoading}
          subtitle="Platform commission"
        />
        <InfoCard
          label="Variance Alerts"
          value={summary.varianceRecords}
          icon={AlertTriangle}
          variant="amber"
          loading={isLoading}
          subtitle="Requires investigation"
        />
        <InfoCard
          label="Discrepancy Volume"
          value={`₹${summary.varianceAmount.toLocaleString('en-IN')}`}
          icon={ShieldAlert}
          variant="red"
          loading={isLoading}
          subtitle="Total mismatch amount"
        />
      </InfoCardGrid>

      <FinanceFilterBar hasActiveFilters={hasFilters} onReset={handleReset}>
        <FinanceFilterSelect
          label="Payment Gateway"
          value={gatewayFilter}
          onChange={setGatewayFilter}
          options={[
            { value: 'all', label: 'All Gateways' },
            { value: 'razorpay', label: 'Razorpay' },
            { value: 'stripe', label: 'Stripe' },
          ]}
          className="lg:col-span-3"
        />
        <FinanceSearchInput
          label="Search Ledger"
          value={search}
          onChange={setSearch}
          placeholder="Search Txn ID or Ride ID..."
          className="lg:col-span-6"
        />
        <div className="lg:col-span-3 flex items-center h-9">
          <label className="inline-flex items-center gap-2 px-3 h-9 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={varianceOnly}
              onChange={(e) => setVarianceOnly(e.target.checked)}
              className="w-4 h-4 accent-[#1F2B6D] rounded cursor-pointer"
            />
            <span>Variance Mismatches Only</span>
          </label>
        </div>
      </FinanceFilterBar>

      <FinanceSectionCard
        title={`RECONCILIATION LEDGER (${records.length})`}
        subtitle="Click any record to inspect full gateway capture and variance breakdown."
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
    </PageWrapper>
  )
}

export default TransactionReconciliationPage
