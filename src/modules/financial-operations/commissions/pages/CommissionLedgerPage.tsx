import React, { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Car, Download, FileText, Percent, User } from 'lucide-react'
import { SHOW_LEGACY_PAYOUT_SURFACES } from '../../navigation'
import { ExportService } from '../../services'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { InfoCard, InfoCardGrid } from '@/shared/components/InfoCard'
import {
  FinanceFilterBar,
  FinancePageHeader,
  FinanceSearchInput,
  FinanceSectionCard,
  FinanceServerPagination,
  FinanceStatusPill,
  FINANCE_OUTLINE_BTN_CLASS,
  FINANCE_PAGE_WRAPPER_CLASS,
  formatFinanceTimestamp,
} from '../../components'
import { useFinanceCommissions } from '../../transactions/hooks'
import type { CommissionLedgerRecord } from '../../services/financeAnalytics.service'

export const CommissionLedgerPage: React.FC = () => {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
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

  const { data, isLoading, isFetching, isError, refetch } = useFinanceCommissions({
    page,
    limit,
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

  const columns: DataTableColumn<CommissionLedgerRecord>[] = [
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
          {row.rideId ? (
            <button
              type="button"
              onClick={() => navigate(`/operations/ride-monitor/${row.rideId}`)}
              className="font-mono text-xs font-bold text-[#1F2B6D] dark:text-blue-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <Car className="w-3.5 h-3.5 shrink-0" />
              <span>{row.rideCode || row.rideId.slice(0, 8)}</span>
            </button>
          ) : (
            <span className="font-mono text-xs text-slate-700 dark:text-slate-300">
              {row.referenceType} {row.referenceId ? `· ${row.referenceId.slice(0, 8)}` : ''}
            </span>
          )}
          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[260px]">
            {row.description}
          </div>
        </div>
      ),
    },
    {
      key: 'driverName',
      label: 'Driver',
      align: 'left',
      render: (_val, row) =>
        row.driverId ? (
          <button
            type="button"
            onClick={() =>
              navigate(
                SHOW_LEGACY_PAYOUT_SURFACES
                  ? `/financial-operations/settlements/drivers/${row.driverId}`
                  : `/financial-operations/driver-statement/${row.driverId}`,
              )
            }
            className="text-xs font-semibold text-slate-800 dark:text-slate-100 hover:text-[#1F2B6D] dark:hover:text-blue-400 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>{row.driverName || row.driverCode}</span>
          </button>
        ) : (
          <span className="text-xs text-slate-400">—</span>
        ),
    },
    {
      key: 'grossFare',
      label: 'Gross Fare',
      align: 'right',
      render: (val: number | null) => (
        <span className="font-mono text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
          {val != null ? `₹${val.toFixed(2)}` : '—'}
        </span>
      ),
    },
    {
      key: 'direction',
      label: 'Entry',
      align: 'center',
      render: (val: 'CREDIT' | 'DEBIT') => (
        <FinanceStatusPill
          label={val === 'CREDIT' ? 'Earned Credit' : 'Reversal Debit'}
          tone={val === 'CREDIT' ? 'emerald' : 'rose'}
        />
      ),
    },
    {
      key: 'commissionAmount',
      label: 'Commission',
      align: 'right',
      render: (val: number) => (
        <span
          className={`font-mono text-xs font-bold whitespace-nowrap ${
            val >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
          }`}
        >
          {val >= 0 ? `₹${val.toFixed(2)}` : `-₹${Math.abs(val).toFixed(2)}`}
        </span>
      ),
    },
  ]

  const hasFilters = Boolean(search.trim() || fromDate || toDate)
  const handleReset = () => {
    setSearch('')
    setFromDate('')
    setToDate('')
    setPage(1)
    setSearchParams({})
  }

  const handleExport = () => {
    ExportService.exportToCSV(
      'commission_ledger_report',
      records.map((r) => ({
        'Recorded At': r.createdAt,
        'Ride Code': r.rideCode || r.referenceId || 'N/A',
        'Reference Type': r.referenceType,
        Driver: r.driverName || r.driverCode || 'N/A',
        'Gross Fare (INR)': r.grossFare ?? '',
        Direction: r.direction,
        'Commission (INR)': r.commissionAmount,
        Description: r.description,
      })),
    )
  }

  return (
    <PageWrapper className={FINANCE_PAGE_WRAPPER_CLASS}>
      <FinancePageHeader
        title="Platform Commission Ledger"
        description="Authoritative PLATFORM_COMMISSION double-entry ledger records backing the Financial Operations dashboard total."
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
          label="Total Commission Earned"
          value={`₹${(summary?.totalCommissionEarned ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          icon={Percent}
          variant="blue"
          loading={isLoading}
          subtitle={
            fromDate || toDate
              ? `Filtered window (${fromDate || 'start'} → ${toDate || 'now'})`
              : 'All recorded commission ledger entries'
          }
        />
        <InfoCard
          label="Commission Ledger Entries"
          value={(summary?.entryCount ?? 0).toLocaleString('en-IN')}
          icon={FileText}
          variant="blue"
          loading={isLoading}
          subtitle="Credits net of any reversals"
        />
        <InfoCard
          label="Displayed Page Rows"
          value={records.length}
          icon={Car}
          variant="blue"
          loading={isLoading}
          subtitle={`Page ${page} of ${data?.meta?.totalPages ?? 1}`}
        />
      </InfoCardGrid>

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
          label="Search Commission Entries"
          value={search}
          onChange={(v) => {
            setSearch(v)
            setPage(1)
          }}
          placeholder="Search description, reference type, or UUID..."
          className="lg:col-span-6"
        />
      </FinanceFilterBar>

      <FinanceSectionCard
        title={`COMMISSION LEDGER ENTRIES (${data?.meta?.totalCount ?? records.length})`}
        subtitle="Real-time entries from payment_ledger_entries (account: PLATFORM_COMMISSION)."
        icon={<Percent className="w-[18px] h-[18px]" strokeWidth={2} />}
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
          hidePagination={true}
          className="border-0 shadow-none rounded-none bg-transparent"
          resultLabel="commission entries"
        />
        {data?.meta && (
          <FinanceServerPagination
            currentPage={data.meta.currentPage}
            totalPages={data.meta.totalPages}
            totalCount={data.meta.totalCount}
            pageSize={data.meta.pageSize}
            label="commission entries"
            onPageChange={setPage}
          />
        )}
      </FinanceSectionCard>
    </PageWrapper>
  )
}

export default CommissionLedgerPage
