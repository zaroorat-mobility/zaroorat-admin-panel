import React, { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAuthStore } from '@/store/auth.store'
import { hasPermission } from '@/infrastructure/permissions'
import { SHOW_LEGACY_PAYOUT_SURFACES } from '../../navigation'
import { useFinanceAuditLogs } from '../../transactions/hooks'
import { useDeadLetters, useRequeueDeadLetter, type DeadLetterOutboxItem } from '../../review-cases'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { useToast } from '@/shared/context/toast'
import {
  FinanceFilterBar,
  FinanceFilterSelect,
  FinancePageHeader,
  FinanceSearchInput,
  FinanceSectionCard,
  FinanceServerPagination,
  FinanceStatusPill,
  FinanceUnderlineTabs,
  formatStatusLabel,
  FINANCE_OUTLINE_BTN_CLASS,
  FINANCE_PAGE_WRAPPER_CLASS,
  formatFinanceTimestamp,
  type FinancePillTone,
  type FinanceTabItem,
} from '../../components'
import { AlertTriangle, ArrowLeft, ArrowUpRight, History, RefreshCw } from 'lucide-react'
import type { FinanceAuditLog } from '../../transactions/types'

type AuditTab = 'history' | 'dead-letters'

const SEVERITY_TONE: Record<FinanceAuditLog['severity'], FinancePillTone> = {
  critical: 'rose',
  warning: 'amber',
  info: 'blue',
}

const parseAuditTab = (raw: string | null): AuditTab =>
  raw === 'dead-letters' ? 'dead-letters' : 'history'

export const FinanceAuditLogsPage: React.FC = () => {
  const navigate = useNavigate()
  const { success, error } = useToast()
  const user = useAuthStore((s) => s.user)
  const canViewDeadLetters = hasPermission(user, 'operations:read')
  const canRequeueDeadLetters = hasPermission(user, 'operations:write')
  const [searchParams, setSearchParams] = useSearchParams()
  const activeTab = parseAuditTab(searchParams.get('tab'))

  const handleTabChange = (next: AuditTab) => {
    const nextParams = new URLSearchParams(searchParams)
    nextParams.set('tab', next)
    setSearchParams(nextParams, { replace: true })
  }

  const [moduleFilter, setModuleFilter] = useState('all')
  const [severityFilter, setSeverityFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [historyPage, setHistoryPage] = useState(1)
  const [dlPage, setDlPage] = useState(1)
  const [limit] = useState(20)
  const [lastUpdated, setLastUpdated] = useState(() => formatFinanceTimestamp())

  const { data: res, isLoading, isFetching, isError, refetch } = useFinanceAuditLogs({
    page: historyPage,
    limit,
    module: moduleFilter,
    severity: severityFilter,
    search,
  })
  const deadLettersQuery = useDeadLetters({ page: dlPage, limit }, canViewDeadLetters)
  const requeueMutation = useRequeueDeadLetter()

  const logs = res?.data || []
  const deadLetters = canViewDeadLetters ? (deadLettersQuery.data?.data ?? []) : []

  const handleRefresh = async () => {
    await Promise.allSettled([
      refetch(),
      ...(canViewDeadLetters ? [deadLettersQuery.refetch()] : []),
    ])
    setLastUpdated(formatFinanceTimestamp())
  }

  const handleRequeue = (item: DeadLetterOutboxItem) => {
    if (!canRequeueDeadLetters) return
    requeueMutation.mutate(item.id, {
      onSuccess: () => {
        success('Event queued', `Retrying ${item.eventType} cleanly in background.`)
      },
      onError: (err) => {
        error('Retry failed', err instanceof Error ? err.message : 'Unable to requeue event')
      },
    })
  }

  const handleEntityClick = (module: FinanceAuditLog['module'], type: string, id: string) => {
    if (module === 'payouts') {
      navigate(SHOW_LEGACY_PAYOUT_SURFACES ? '/financial-operations/payouts' : '/financial-operations/monetization')
    } else if (module === 'review_cases') {
      navigate('/financial-operations/reconciliation?tab=review-cases')
    } else if (module === 'outbox') {
      handleTabChange('dead-letters')
    } else if (type === 'driver_commission_wallet' || type === 'commission_wallet') {
      navigate(`/financial-operations/driver-statement/${id}`)
    } else if (
      type === 'driver_wallet_reservation' ||
      type === 'wallet_recharge_option' ||
      type === 'subscription_plan' ||
      type === 'commission_collection_failure'
    ) {
      navigate('/financial-operations/monetization')
    } else if (type === 'ride') {
      navigate(`/operations/ride-monitor/${id}`)
    } else if (type === 'refund') {
      navigate('/financial-operations/refunds')
    } else if (type === 'dispute') {
      navigate('/financial-operations/disputes')
    } else if (type === 'settlement') {
      navigate(SHOW_LEGACY_PAYOUT_SURFACES ? '/financial-operations/settlements' : '/financial-operations/driver-statement')
    } else if (type === 'adjustment') {
      navigate('/financial-operations/transactions')
    }
  }

  const hasFilters = Boolean(search.trim() || moduleFilter !== 'all' || severityFilter !== 'all')
  const handleReset = () => {
    setModuleFilter('all')
    setSeverityFilter('all')
    setSearch('')
    setHistoryPage(1)
  }

  const tabs: FinanceTabItem[] = [
    { id: 'history', label: 'Change History', count: res?.meta?.totalCount ?? logs.length, icon: History },
    ...(canViewDeadLetters
      ? [
          {
            id: 'dead-letters',
            label: 'Failed Sync Events (Retry)',
            count: deadLettersQuery.data?.meta?.totalCount ?? deadLetters.length,
            icon: AlertTriangle,
          },
        ]
      : []),
  ]

  const columns: DataTableColumn<FinanceAuditLog>[] = [
    {
      key: 'createdAt',
      label: 'Date & Time',
      sortable: true,
      align: 'left',
      render: (val: string) => (
        <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
          {new Date(val).toLocaleString('en-IN', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
            hour12: true,
          })}
        </span>
      ),
    },
    {
      key: 'correlationId',
      label: 'Correlation ID',
      align: 'left',
      render: (val: string) => (
        <span className="font-mono font-bold text-[#1F2B6D] dark:text-blue-400 text-xs">
          {val}
        </span>
      ),
    },
    {
      key: 'user',
      label: 'Operator',
      sortable: true,
      align: 'left',
      render: (val: string, row) => (
        <div className="text-xs">
          <span className="font-bold text-slate-900 dark:text-white block">{val}</span>
          <span className="text-[11px] text-slate-400 block font-mono">IP: {row.ipAddress}</span>
        </div>
      ),
    },
    {
      key: 'action',
      label: 'Action',
      sortable: true,
      align: 'left',
      render: (val: string) => (
        <span className="font-semibold text-xs text-slate-800 dark:text-slate-200 whitespace-nowrap">
          {val.replace(/_/g, ' ')}
        </span>
      ),
    },
    {
      key: 'module',
      label: 'Module',
      align: 'center',
      render: (val: string) => (
        <FinanceStatusPill label={formatStatusLabel(val)} tone="indigo" showDot={false} />
      ),
    },
    {
      key: 'entityId',
      label: 'Linked Entity',
      align: 'left',
      render: (val: string, row) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            handleEntityClick(row.module, row.entityType, val)
          }}
          className="text-[#1F2B6D] dark:text-blue-400 hover:underline font-mono font-bold text-xs inline-flex items-center gap-0.5 cursor-pointer"
        >
          <span>{val}</span>
          <ArrowUpRight className="h-3 w-3" />
        </button>
      ),
    },
    {
      key: 'oldValue',
      label: 'Diff State',
      align: 'left',
      render: (_, row) => {
        if (!row.oldValue && !row.newValue) {
          return <span className="text-slate-400 font-mono">—</span>
        }
        return (
          <div className="text-[11px] font-mono px-2 py-1 bg-slate-50 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 space-y-0.5">
            {row.oldValue && <span className="text-rose-600 dark:text-rose-400 block">-{row.oldValue}</span>}
            {row.newValue && (
              <span className="text-emerald-600 dark:text-emerald-400 block">+{row.newValue}</span>
            )}
          </div>
        )
      },
    },
    {
      key: 'severity',
      label: 'Severity',
      align: 'center',
      render: (val: FinanceAuditLog['severity']) => (
        <FinanceStatusPill
          label={formatStatusLabel(val)}
          tone={SEVERITY_TONE[val] ?? 'slate'}
        />
      ),
    },
    {
      key: 'notes',
      label: 'Audit Notes',
      align: 'left',
      render: (val?: string) => (
        <span className="text-slate-600 dark:text-slate-400 text-xs leading-relaxed max-w-xs block">
          {val || '—'}
        </span>
      ),
    },
  ]

  const deadLetterColumns: DataTableColumn<DeadLetterOutboxItem>[] = [
    {
      key: 'eventType',
      label: 'Event Name',
      align: 'left',
      render: (val: string, row) => (
        <div>
          <span className="font-bold text-xs text-[#1F2B6D] dark:text-white block">{val}</span>
          <span className="text-[11px] font-mono text-slate-400">{row.id}</span>
        </div>
      ),
    },
    {
      key: 'lastError',
      label: 'Failure Reason',
      align: 'left',
      render: (val: string | null) => (
        <span className="text-xs text-rose-600 dark:text-rose-400 max-w-md block line-clamp-2">
          {val || 'Max retry attempts reached'}
        </span>
      ),
    },
    {
      key: 'retries',
      label: 'Attempts',
      align: 'center',
      render: (val: number) => <span className="font-mono text-xs font-bold">{val}</span>,
    },
    {
      key: 'createdAt',
      label: 'Created',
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
      render: (_, row) => (
        <button
          type="button"
          disabled={requeueMutation.isPending || !canRequeueDeadLetters}
          title={canRequeueDeadLetters ? undefined : 'Requires operations:write permission'}
          onClick={() => handleRequeue(row)}
          className="px-3 py-1 rounded-lg bg-[#1F2B6D] hover:bg-[#19235A] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className="w-3 h-3" />
          <span>Retry Now</span>
        </button>
      ),
    },
  ]

  return (
    <PageWrapper className={FINANCE_PAGE_WRAPPER_CLASS}>
      <FinancePageHeader
        title="Audit Trail & Event Retries"
        description="Track every finance decision with operator attribution, and safely retry failed background payment sync events."
        backTo="/financial-operations"
        backTitle="Back to Financial Overview"
        lastUpdated={lastUpdated}
        onRefresh={handleRefresh}
        isRefreshing={isFetching || deadLettersQuery.isFetching}
        actions={
          <button
            type="button"
            onClick={() => navigate('/financial-operations')}
            className={FINANCE_OUTLINE_BTN_CLASS}
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
            <span>Overview</span>
          </button>
        }
      />

      <FinanceUnderlineTabs
        tabs={tabs}
        activeTab={activeTab}
        onChange={(next) => handleTabChange(next as AuditTab)}
      />

      {activeTab === 'history' && (
        <>
          <FinanceFilterBar hasActiveFilters={hasFilters} onReset={handleReset}>
            <FinanceFilterSelect
              label="Finance Module"
              value={moduleFilter}
              onChange={(val) => {
                setModuleFilter(val)
                setHistoryPage(1)
              }}
              options={[
                { value: 'all', label: 'All Modules' },
                { value: 'transactions', label: 'Transactions' },
                { value: 'payouts', label: 'Driver Payouts' },
                { value: 'settlements', label: 'Settlements' },
                { value: 'refunds', label: 'Refunds' },
                { value: 'disputes', label: 'Disputes' },
                { value: 'review_cases', label: 'Stuck Payments Review' },
                { value: 'outbox', label: 'Outbox Retries' },
                { value: 'dashboard', label: 'Other' },
              ]}
              className="lg:col-span-3"
            />
            <FinanceFilterSelect
              label="Severity"
              value={severityFilter}
              onChange={(val) => {
                setSeverityFilter(val)
                setHistoryPage(1)
              }}
              options={[
                { value: 'all', label: 'All Severities' },
                { value: 'info', label: 'Info' },
                { value: 'warning', label: 'Warning' },
                { value: 'critical', label: 'Critical' },
              ]}
              className="lg:col-span-3"
            />
            <FinanceSearchInput
              label="Search Logs"
              value={search}
              onChange={(val) => {
                setSearch(val)
                setHistoryPage(1)
              }}
              placeholder="Search action, operator, correlation ID..."
              className="lg:col-span-6"
            />
          </FinanceFilterBar>

          <FinanceSectionCard
            title={`AUDIT TRAIL EVENTS (${res?.meta?.totalCount ?? logs.length})`}
            subtitle="Every payout, settlement mutation, dispute resolution, and refund decision with administrative attribution."
            icon={<History className="w-[18px] h-[18px]" strokeWidth={2} />}
          >
            <DataTable
              columns={columns}
              data={logs}
              compact={true}
              isLoading={isLoading}
              isError={isError}
              onRetry={() => void refetch()}
              selectable={false}
              hideToolbar={true}
              hidePagination={true}
              className="border-0 shadow-none rounded-none bg-transparent"
              resultLabel="audit logs"
              pageSizeOptions={[5, 10, 25, 50]}
            />
            <FinanceServerPagination
              currentPage={res?.meta?.currentPage ?? historyPage}
              pageSize={res?.meta?.pageSize ?? limit}
              totalCount={res?.meta?.totalCount ?? logs.length}
              totalPages={res?.meta?.totalPages ?? 1}
              onPageChange={setHistoryPage}
              label="audit logs"
            />
          </FinanceSectionCard>
        </>
      )}

      {activeTab === 'dead-letters' &&
        (canViewDeadLetters ? (
          <FinanceSectionCard
            title={`FAILED SYNC EVENTS (${deadLettersQuery.data?.meta?.totalCount ?? deadLetters.length})`}
            subtitle="Background events (like subscription activation after payment) that stopped retrying. Click Retry Now to re-process safely."
            icon={<AlertTriangle className="w-[18px] h-[18px]" strokeWidth={2} />}
          >
            <DataTable
              columns={deadLetterColumns}
              data={deadLetters}
              compact={true}
              isLoading={deadLettersQuery.isLoading}
              isError={deadLettersQuery.isError}
              onRetry={() => void deadLettersQuery.refetch()}
              selectable={false}
              hideToolbar={true}
              hidePagination={true}
              className="border-0 shadow-none rounded-none bg-transparent"
              resultLabel="failed sync events"
              emptyState={{
                title: 'All healthy!',
                description: 'No failed sync events are waiting for retry.',
              }}
            />
            <FinanceServerPagination
              currentPage={deadLettersQuery.data?.meta?.page ?? dlPage}
              pageSize={deadLettersQuery.data?.meta?.limit ?? limit}
              totalCount={deadLettersQuery.data?.meta?.totalCount ?? deadLetters.length}
              totalPages={deadLettersQuery.data?.meta?.totalPages ?? 1}
              onPageChange={setDlPage}
              label="failed sync events"
            />
          </FinanceSectionCard>
        ) : (
          <FinanceSectionCard
            title="Permission Required"
            subtitle="Viewing and retrying failed background outbox events requires the operations:read permission."
            icon={<AlertTriangle className="w-[18px] h-[18px]" strokeWidth={2} />}
            bodyClassName="p-6 text-xs text-slate-600 dark:text-slate-300"
          >
            Contact a Super Admin if you need access to Failed Sync Event Retries, or switch back to{' '}
            <button
              type="button"
              onClick={() => handleTabChange('history')}
              className="font-bold text-[#1F2B6D] dark:text-blue-400 hover:underline cursor-pointer"
            >
              Change History
            </button>
            .
          </FinanceSectionCard>
        ))}
    </PageWrapper>
  )
}

export default FinanceAuditLogsPage
