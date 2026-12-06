import React, { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { InfoCard, InfoCardGrid } from '@/shared/components/InfoCard'
import { useAuthStore } from '@/store/auth.store'
import { hasPermission } from '@/infrastructure/permissions'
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
  FINANCE_PRIMARY_BTN_CLASS,
  formatFinanceTimestamp,
  type FinancePillTone,
  type FinanceTabItem,
} from '../../components'
import { CheckCircle2, Clock, Landmark, Plus, XCircle, BookOpen } from 'lucide-react'
import { usePayouts } from '../hooks'
import { PAYOUT_STATUS_LABELS, type PayoutRecord, type PayoutStatus } from '../types'
import { InitiatePayoutModal } from '../components/InitiatePayoutModal'
import { ConfirmPayoutModal } from '../components/ConfirmPayoutModal'
import { FailPayoutModal } from '../components/FailPayoutModal'

const STATUS_TONE: Record<PayoutStatus, FinancePillTone> = {
  INITIATED: 'amber',
  COMPLETED: 'emerald',
  FAILED: 'rose',
}

export const PayoutsListPage: React.FC = () => {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const initialStatus = searchParams.get('status') || 'all'

  const user = useAuthStore((s) => s.user)
  const canExecutePayouts =
    hasPermission(user, 'finance:execute') || hasPermission(user, 'payouts:execute')

  const [statusFilter, setStatusFilter] = useState(initialStatus)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [limit] = useState(20)
  const [lastUpdated, setLastUpdated] = useState(() => formatFinanceTimestamp())

  const [isInitiateOpen, setIsInitiateOpen] = useState(false)
  const [confirmTarget, setConfirmTarget] = useState<{
    id: string
    driverName: string
    amount: number
    bankLabel?: string
  } | null>(null)
  const [failTarget, setFailTarget] = useState<{
    id: string
    driverName: string
    amount: number
  } | null>(null)

  const { data: res, isLoading, isFetching, isError, refetch } = usePayouts({
    status: statusFilter,
    search: search.trim() || undefined,
    limit,
    page,
  })
  const rows = res?.data ?? []

  const handleRefresh = async () => {
    await refetch()
    setLastUpdated(formatFinanceTimestamp())
  }

  const counts = useMemo(() => {
    const initiated = rows.filter((r) => r.status === 'INITIATED')
    const completed = rows.filter((r) => r.status === 'COMPLETED')
    const failed = rows.filter((r) => r.status === 'FAILED')
    return {
      total: rows.length,
      initiatedCount: initiated.length,
      initiatedAmount: initiated.reduce((s, r) => s + r.amount, 0),
      completedCount: completed.length,
      completedAmount: completed.reduce((s, r) => s + r.amount, 0),
      failedCount: failed.length,
    }
  }, [rows])

  const tabs: FinanceTabItem[] = [
    { id: 'all', label: 'All Payouts', count: counts.total },
    { id: 'INITIATED', label: 'Waiting Bank Transfer', count: counts.initiatedCount },
    { id: 'COMPLETED', label: 'Transferred & Paid', count: counts.completedCount },
    { id: 'FAILED', label: 'Failed', count: counts.failedCount },
  ]

  const columns: DataTableColumn<PayoutRecord>[] = [
    {
      key: 'driverName',
      label: 'Driver',
      sortable: true,
      align: 'left',
      render: (_, row) => (
        <div className="min-w-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              navigate(`/financial-operations/settlements/drivers/${row.driverId}`)
            }}
            className="font-bold text-xs text-[#1F2B6D] dark:text-blue-400 hover:underline cursor-pointer block truncate"
          >
            {row.driverName}
          </button>
          <span className="text-[11px] font-mono text-slate-400">
            {row.driverCode} · {row.driverPhone}
          </span>
        </div>
      ),
    },
    {
      key: 'bankAccount',
      label: 'Destination Bank',
      align: 'left',
      render: (_, row) =>
        row.bankAccount ? (
          <div className="text-xs">
            <span className="font-semibold text-slate-800 dark:text-slate-200 block">
              {row.bankAccount.bankName ?? 'Bank Account'} · ••••{row.bankAccount.last4 ?? 'XXXX'}
            </span>
            <span className="text-[11px] font-mono text-slate-400">
              IFSC {row.bankAccount.ifscCode || '—'} ·{' '}
              {row.bankAccount.payoutEnabled ? 'Verified ✓' : row.bankAccount.status}
            </span>
          </div>
        ) : (
          <span className="text-xs text-slate-400">—</span>
        ),
    },
    {
      key: 'settlement',
      label: 'Settlement Window',
      align: 'left',
      render: (_, row) =>
        row.settlement ? (
          <span className="font-mono text-[11px] text-slate-600 dark:text-slate-300 whitespace-nowrap">
            {row.settlement.periodStart} → {row.settlement.periodEnd}
          </span>
        ) : (
          <span className="text-xs text-slate-400">—</span>
        ),
    },
    {
      key: 'amount',
      label: 'Amount',
      sortable: true,
      align: 'right',
      render: (val: number) => (
        <span className="font-mono font-bold text-xs text-[#1F2B6D] dark:text-white whitespace-nowrap">
          ₹{val.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
        </span>
      ),
    },
    {
      key: 'externalReference',
      label: 'Bank Ref / UTR',
      align: 'left',
      render: (val: string | null, row) =>
        val ? (
          <span className="font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            {val}
          </span>
        ) : row.failureReason ? (
          <span className="text-[11px] text-rose-600 dark:text-rose-400 line-clamp-1 max-w-[180px]">
            {row.failureReason}
          </span>
        ) : (
          <span className="text-[11px] text-amber-600 dark:text-amber-400">Awaiting UTR entry</span>
        ),
    },
    {
      key: 'status',
      label: 'Status',
      sortable: true,
      align: 'center',
      render: (val: PayoutStatus) => (
        <FinanceStatusPill label={PAYOUT_STATUS_LABELS[val] ?? val} tone={STATUS_TONE[val]} />
      ),
    },
    {
      key: 'initiatedAt',
      label: 'Created',
      sortable: true,
      align: 'left',
      render: (val: string) => (
        <span className="font-mono text-[11px] text-slate-500 whitespace-nowrap">
          {new Date(val).toLocaleString('en-IN', {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          })}
        </span>
      ),
    },
    {
      key: 'id',
      label: 'Actions',
      align: 'right',
      render: (_, row) => {
        const bankLabel = row.bankAccount
          ? `${row.bankAccount.bankName ?? 'Bank'} ••••${row.bankAccount.last4 ?? 'XXXX'} (${row.bankAccount.ifscCode ?? ''})`
          : undefined
        if (row.status === 'INITIATED' && canExecutePayouts) {
          return (
            <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() =>
                  setConfirmTarget({
                    id: row.id,
                    driverName: row.driverName,
                    amount: row.amount,
                    ...(bankLabel ? { bankLabel } : {}),
                  })
                }
                className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <CheckCircle2 className="w-3 h-3" />
                <span>Confirm UTR</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  setFailTarget({ id: row.id, driverName: row.driverName, amount: row.amount })
                }
                className="px-2.5 py-1 rounded-lg border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <XCircle className="w-3 h-3" />
                <span>Fail</span>
              </button>
            </div>
          )
        }
        return (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              navigate(`/financial-operations/settlements/drivers/${row.driverId}`)
            }}
            className="text-xs font-semibold text-[#1F2B6D] dark:text-blue-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            <BookOpen className="w-3 h-3" />
            <span>Ledger</span>
          </button>
        )
      },
    },
  ]

  return (
    <PageWrapper className={FINANCE_PAGE_WRAPPER_CLASS}>
      <FinancePageHeader
        title="Driver Bank Payouts"
        description="Simple 2-step payout workflow: reserve a driver payout, transfer via NEFT/IMPS in your bank portal, then enter the bank UTR reference to mark it paid."
        lastUpdated={lastUpdated}
        onRefresh={handleRefresh}
        isRefreshing={isFetching}
        actions={
          <>
            <button
              type="button"
              onClick={() => navigate('/financial-operations/settlements')}
              className={FINANCE_OUTLINE_BTN_CLASS}
            >
              <Landmark className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
              <span>View Settlements</span>
            </button>
            {canExecutePayouts && (
              <button
                type="button"
                onClick={() => setIsInitiateOpen(true)}
                className={FINANCE_PRIMARY_BTN_CLASS}
              >
                <Plus className="w-4 h-4" />
                <span>Record New Payout</span>
              </button>
            )}
          </>
        }
      />

      <InfoCardGrid cols={4} className="gap-3.5 w-full min-w-0">
        <InfoCard
          label="Waiting Bank Transfer"
          value={`₹${counts.initiatedAmount.toLocaleString('en-IN')}`}
          icon={Clock}
          variant="blue"
          loading={isLoading}
          subtitle={`${counts.initiatedCount} payout(s) awaiting UTR`}
        />
        <InfoCard
          label="Transferred & Confirmed"
          value={`₹${counts.completedAmount.toLocaleString('en-IN')}`}
          icon={CheckCircle2}
          variant="blue"
          loading={isLoading}
          subtitle={`${counts.completedCount} completed bank transfers`}
        />
        <InfoCard
          label="Failed Transfers"
          value={counts.failedCount}
          icon={XCircle}
          variant="blue"
          loading={isLoading}
          subtitle="Released back to driver balance"
        />
        <InfoCard
          label="Total Payout Records"
          value={counts.total}
          icon={Landmark}
          variant="blue"
          loading={isLoading}
          subtitle="Manual NEFT / IMPS bank queue"
        />
      </InfoCardGrid>

      <FinancePillTabs
        tabs={tabs}
        activeTab={statusFilter}
        onChange={(next) => {
          setStatusFilter(next)
          setPage(1)
        }}
      />

      <FinanceSectionCard
        title={`DRIVER PAYOUTS (${res?.meta?.totalCount ?? rows.length})`}
        subtitle="Use Confirm UTR after completing the bank transfer, or go to Settlements to pay directly from a driver batch."
        icon={<Landmark className="w-[18px] h-[18px]" strokeWidth={2} />}
      >
        <div className="p-4 border-b border-slate-100 dark:border-slate-800">
          <FinanceFilterBar
            hasActiveFilters={Boolean(search.trim())}
            onReset={() => {
              setSearch('')
              setPage(1)
            }}
          >
            <FinanceSearchInput
              value={search}
              onChange={(val) => {
                setSearch(val)
                setPage(1)
              }}
              placeholder="Search by driver name, code, phone, or UTR reference..."
              className="lg:col-span-12"
            />
          </FinanceFilterBar>
        </div>

        <DataTable
          columns={columns}
          data={rows}
          compact={true}
          isLoading={isLoading}
          isError={isError}
          onRetry={() => void refetch()}
          selectable={false}
          hideToolbar={true}
          hidePagination={true}
          className="border-0 shadow-none rounded-none bg-transparent"
          resultLabel="payouts"
          emptyState={{
            title: 'No payouts matching filter',
            description: 'Open any Settlement Batch to initiate driver payouts, or adjust your filter.',
          }}
        />
        {res?.meta && (
          <FinanceServerPagination
            currentPage={res.meta.currentPage}
            totalPages={res.meta.totalPages}
            totalCount={res.meta.totalCount}
            pageSize={res.meta.pageSize}
            label="payouts"
            onPageChange={setPage}
          />
        )}
      </FinanceSectionCard>

      <InitiatePayoutModal isOpen={isInitiateOpen} onClose={() => setIsInitiateOpen(false)} />
      <ConfirmPayoutModal payout={confirmTarget} onClose={() => setConfirmTarget(null)} />
      <FailPayoutModal payout={failTarget} onClose={() => setFailTarget(null)} />
    </PageWrapper>
  )
}

export default PayoutsListPage
