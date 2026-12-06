import React, { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Car, Download, FileText, Receipt, Scale } from 'lucide-react'
import { ExportService } from '../../services'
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
  type FinanceTabItem,
} from '../../components'
import { useFinanceGst } from '../../transactions/hooks'
import type { GstLedgerRecord } from '../../services/financeAnalytics.service'

export const GstLedgerPage: React.FC = () => {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [sourceFilter, setSourceFilter] = useState<'all' | 'ledger' | 'unposted'>('all')
  const [page, setPage] = useState(1)
  const [limit] = useState(20)
  const [search, setSearch] = useState('')
  const [fromDate, setFromDate] = useState(() => searchParams.get('from') || '')
  const [toDate, setToDate] = useState(() => searchParams.get('to') || '')
  const [lastUpdated, setLastUpdated] = useState(() => formatFinanceTimestamp())

  const fromIso = useMemo(() => {
    if (!fromDate) return undefined
    const d = new Date(`${fromDate}T00:00:00.000`)
    return Number.isNaN(d.getTime()) ? undefined : d.toISOString()
  }, [fromDate])
  const toIso = useMemo(() => {
    if (!toDate) return undefined
    const d = new Date(`${toDate}T23:59:59.999`)
    return Number.isNaN(d.getTime()) ? undefined : d.toISOString()
  }, [toDate])

  const { data, isLoading, isFetching, isError, refetch } = useFinanceGst({
    page,
    limit,
    source: sourceFilter,
    ...(search.trim() ? { search: search.trim() } : {}),
    ...(fromIso ? { from: fromIso } : {}),
    ...(toIso ? { to: toIso } : {}),
  })

  const records = data?.data ?? []
  const summary = data?.summary

  const handleRefresh = async () => {
    await refetch()
    setLastUpdated(formatFinanceTimestamp())
  }

  const tabs: FinanceTabItem[] = [
    {
      id: 'all',
      label: 'All GST Records',
      count: (summary?.ledgerCount ?? 0) + (summary?.unpostedCount ?? 0),
    },
    { id: 'ledger', label: 'Posted Tax Ledger', count: summary?.ledgerCount ?? 0 },
    { id: 'unposted', label: 'Unposted Ride GST', count: summary?.unpostedCount ?? 0 },
  ]

  const columns: DataTableColumn<GstLedgerRecord>[] = [
    {
      key: 'createdAt',
      label: 'Recorded At',
      align: 'left',
      render: (val: string) => (
        <span className="font-mono text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
          {new Date(val).toLocaleString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          })}
        </span>
      ),
    },
    {
      key: 'rideCode',
      label: 'Ride / Reference',
      align: 'left',
      render: (_val, row) => (
        <div className="space-y-0.5 text-left">
          {row.referenceType === 'RIDE' && row.referenceId ? (
            <button
              type="button"
              onClick={() => navigate(`/operations/ride-monitor/${row.referenceId}`)}
              className="font-mono text-xs font-bold text-[#1F2B6D] dark:text-blue-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <Car className="w-3.5 h-3.5 shrink-0" />
              <span>{row.rideCode || row.referenceId.slice(0, 8)}</span>
            </button>
          ) : (
            <span className="font-mono text-xs text-slate-700 dark:text-slate-300">
              {row.referenceType} {row.referenceId ? `· ${row.referenceId.slice(0, 8)}` : ''}
            </span>
          )}
          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[280px]">
            {row.description}
          </div>
        </div>
      ),
    },
    {
      key: 'source',
      label: 'Accounting Source',
      align: 'center',
      render: (val: 'ledger' | 'unposted_ride_fare') => (
        <FinanceStatusPill
          label={val === 'ledger' ? 'TAX_PAYABLE Ledger' : 'Ride Fare (Unposted)'}
          tone={val === 'ledger' ? 'blue' : 'amber'}
        />
      ),
    },
    {
      key: 'grossFare',
      label: 'Gross Ride Fare',
      align: 'right',
      render: (val: number | null) => (
        <span className="font-mono text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
          {val != null ? `₹${val.toFixed(2)}` : '—'}
        </span>
      ),
    },
    {
      key: 'gstAmount',
      label: 'GST Amount',
      align: 'right',
      render: (val: number) => (
        <span
          className={`font-mono text-xs font-bold whitespace-nowrap ${
            val >= 0 ? 'text-[#1F2B6D] dark:text-blue-300' : 'text-rose-600 dark:text-rose-400'
          }`}
        >
          ₹{val.toFixed(2)}
        </span>
      ),
    },
  ]

  const hasFilters = Boolean(search.trim() || fromDate || toDate || sourceFilter !== 'all')
  const handleReset = () => {
    setSearch('')
    setFromDate('')
    setToDate('')
    setSourceFilter('all')
    setPage(1)
    setSearchParams({})
  }

  const handleExport = () => {
    ExportService.exportToCSV(
      'gst_tax_ledger_report',
      records.map((r) => ({
        'Recorded At': r.createdAt,
        'Ride / Ref': r.rideCode || r.referenceId || 'N/A',
        'Accounting Source': r.source,
        'Gross Fare (INR)': r.grossFare ?? '',
        'GST Amount (INR)': r.gstAmount,
        Description: r.description,
      })),
    )
  }

  return (
    <PageWrapper className={FINANCE_PAGE_WRAPPER_CLASS}>
      <FinancePageHeader
        title="GST & Tax Liability Breakdown"
        description="Deduplicated GST totals combining TAX_PAYABLE ledger entries and unposted completed ride tax records."
        backTo="/financial-operations/dashboard"
        backTitle="Back to Financial Overview"
        lastUpdated={lastUpdated}
        onRefresh={handleRefresh}
        isRefreshing={isFetching}
        actions={
          <button
            type="button"
            onClick={handleExport}
            disabled={records.length === 0}
            className={FINANCE_OUTLINE_BTN_CLASS}
          >
            <Download className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
            <span>Export CSV</span>
          </button>
        }
      />

      <InfoCardGrid cols={3} className="gap-4">
        <InfoCard
          label="Total GST"
          value={`₹${(summary?.totalGst ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          icon={Receipt}
          variant="blue"
          loading={isLoading}
          subtitle="Deduplicated ledger + unposted ride tax"
        />
        <InfoCard
          label="Posted TAX_PAYABLE Ledger"
          value={`₹${(summary?.ledgerGst ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          icon={Scale}
          variant="blue"
          loading={isLoading}
          subtitle={`${summary?.ledgerCount ?? 0} ledger postings`}
        />
        <InfoCard
          label="Unposted Ride Fare GST"
          value={`₹${(summary?.unpostedRideGst ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          icon={FileText}
          variant="blue"
          loading={isLoading}
          subtitle={`${summary?.unpostedCount ?? 0} completed rides`}
        />
      </InfoCardGrid>

      <FinancePillTabs
        tabs={tabs}
        activeTab={sourceFilter}
        onChange={(id) => {
          setSourceFilter(id as typeof sourceFilter)
          setPage(1)
        }}
      />

      <FinanceFilterBar hasActiveFilters={hasFilters} onReset={handleReset}>
        <div className="lg:col-span-3 flex flex-col gap-1">
          <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            From Date
          </label>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => {
              setFromDate(e.target.value)
              setPage(1)
            }}
            className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs text-slate-800 dark:text-slate-100"
          />
        </div>
        <div className="lg:col-span-3 flex flex-col gap-1">
          <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            To Date
          </label>
          <input
            type="date"
            value={toDate}
            onChange={(e) => {
              setToDate(e.target.value)
              setPage(1)
            }}
            className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs text-slate-800 dark:text-slate-100"
          />
        </div>
        <FinanceSearchInput
          label="Search GST Records"
          value={search}
          onChange={(v) => {
            setSearch(v)
            setPage(1)
          }}
          placeholder="Search ride code, description, or reference ID..."
          className="lg:col-span-6"
        />
      </FinanceFilterBar>

      <FinanceSectionCard
        title={`GST RECORDS (${data?.meta?.totalCount ?? records.length})`}
        subtitle="Rides already posted to TAX_PAYABLE are excluded from unposted ride fares to guarantee zero double counting."
        icon={<Receipt className="w-[18px] h-[18px]" strokeWidth={2} />}
      >
        {isError && (
          <div className="mx-4 mt-4 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 px-4 py-3 flex items-center justify-between gap-3">
            <p className="text-xs font-semibold text-rose-700 dark:text-rose-300">
              Unable to load GST & Tax Ledger records from the server.
            </p>
            <button
              type="button"
              onClick={() => void refetch()}
              className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}
        <DataTable
          columns={columns}
          data={records}
          compact={true}
          isLoading={isLoading}
          isError={isError}
          onRetry={() => void refetch()}
          selectable={false}
          hideToolbar={true}
          hidePagination={true}
          className="border-0 shadow-none rounded-none bg-transparent"
          resultLabel="GST records"
        />
        {data?.meta && (
          <FinanceServerPagination
            currentPage={data.meta.currentPage}
            totalPages={data.meta.totalPages}
            totalCount={data.meta.totalCount}
            pageSize={data.meta.pageSize}
            label="GST records"
            onPageChange={setPage}
          />
        )}
      </FinanceSectionCard>
    </PageWrapper>
  )
}

export default GstLedgerPage
