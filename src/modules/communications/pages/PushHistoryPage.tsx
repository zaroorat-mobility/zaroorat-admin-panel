import React, { useMemo, useState } from 'react'
import { AlertCircle, CheckCircle2, Clock, RefreshCw, Send, Users } from 'lucide-react'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { ConfirmationModal } from '@/shared/components/ConfirmationModal'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { InfoCard, InfoCardGrid } from '@/shared/components/InfoCard'
import { SuccessModal } from '@/shared/components/SuccessModal'
import {
  ExecutiveFilterBar,
  ExecutivePageHeader,
  ExecutiveSearchInput,
  PillTabs,
  SectionCard,
  EXECUTIVE_PAGE_WRAPPER_CLASS,
  EXECUTIVE_PRIMARY_BTN_CLASS,
  formatExecutiveTimestamp,
  formatStatusLabel,
  type ExecutiveTabItem,
} from '@/shared/components/executive'
import { useAuthStore } from '@/store/auth.store'
import { hasPermission } from '@/infrastructure/permissions'
import {
  BroadcastStatusPill,
  PushBroadcastDetailsModal,
  PushComposeModal,
  formatPushTargeting,
} from '../components'
import { usePushHistory, useRetryPush } from '../hooks'
import type { BroadcastStatus, PushBroadcast } from '../types'

const STATUSES: BroadcastStatus[] = [
  'SENT',
  'SCHEDULED',
  'SENDING',
  'FAILED',
  'DRAFT',
  'CANCELLED',
]

export const PushHistoryPage: React.FC = () => {
  const canWrite = hasPermission(useAuthStore((s) => s.user), 'communications:write')
  const [statusFilter, setStatusFilter] = useState<BroadcastStatus | 'all'>('all')
  const [search, setSearch] = useState('')
  const [lastUpdated, setLastUpdated] = useState(() => formatExecutiveTimestamp())

  const [isComposeOpen, setIsComposeOpen] = useState(false)
  const [detailBroadcast, setDetailBroadcast] = useState<PushBroadcast | null>(null)
  const [retryTarget, setRetryTarget] = useState<PushBroadcast | null>(null)
  const [successNotice, setSuccessNotice] = useState<{ title: string; message: string } | null>(
    null,
  )

  const { data, isLoading, isFetching, isError, refetch } = usePushHistory({
    limit: 50,
    status: statusFilter === 'all' ? undefined : statusFilter,
  })
  const retry = useRetryPush()

  const apiRows = data?.data ?? []

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return apiRows
    return apiRows.filter(
      (r) =>
        r.title.toLowerCase().includes(q) ||
        r.body.toLowerCase().includes(q) ||
        formatPushTargeting(r).toLowerCase().includes(q),
    )
  }, [apiRows, search])

  const sentCount = apiRows.filter((r) => r.status === 'SENT').length
  const scheduledCount = apiRows.filter((r) => r.status === 'SCHEDULED').length
  const failedCount = apiRows.filter((r) => r.status === 'FAILED').length
  const totalDelivered = apiRows.reduce((s, r) => s + r.sentCount, 0)

  const handleRefresh = async () => {
    await refetch()
    setLastUpdated(formatExecutiveTimestamp())
  }

  const handleConfirmRetry = () => {
    if (!retryTarget) return
    const target = retryTarget
    retry.mutate(target.id, {
      onSuccess: () => {
        setRetryTarget(null)
        setSuccessNotice({
          title: 'Broadcast Retry Queued',
          message: `Campaign "${target.title}" has been re-queued for push delivery.`,
        })
        void handleRefresh()
      },
    })
  }

  const tabs: ExecutiveTabItem[] = [
    { id: 'all', label: 'All Broadcasts' },
    ...STATUSES.map((s) => ({ id: s, label: formatStatusLabel(s) })),
  ]

  const columns: DataTableColumn<PushBroadcast>[] = [
    {
      key: 'title',
      label: 'Notification',
      sortable: true,
      align: 'left',
      render: (val: string, row) => (
        <div className="max-w-xs text-left">
          <p className="font-bold text-xs text-[#1F2B6D] dark:text-white truncate">{val}</p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">{row.body}</p>
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      align: 'center',
      render: (val: BroadcastStatus) => <BroadcastStatusPill status={val} />,
    },
    {
      key: 'targeting',
      label: 'Audience',
      align: 'left',
      render: (_: unknown, row) => (
        <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
          {formatPushTargeting(row)}
        </span>
      ),
    },
    {
      key: 'sentCount',
      label: 'Delivery',
      align: 'center',
      render: (_: unknown, row) => (
        <span className="text-xs font-mono font-semibold text-slate-800 dark:text-slate-200">
          {row.sentCount}/{row.totalRecipients}
          {row.failedCount > 0 && (
            <span className="text-rose-600 dark:text-rose-400 ml-1">({row.failedCount} failed)</span>
          )}
        </span>
      ),
    },
    {
      key: 'scheduledAt',
      label: 'Schedule / Sent',
      align: 'center',
      render: (_: unknown, row) => (
        <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
          {row.scheduledAt && <div>Sched: {new Date(row.scheduledAt).toLocaleString('en-IN')}</div>}
          {row.sentAt && <div>Sent: {new Date(row.sentAt).toLocaleString('en-IN')}</div>}
          {!row.scheduledAt && !row.sentAt ? '—' : null}
        </div>
      ),
    },
    {
      key: 'createdAt',
      label: 'Created',
      sortable: true,
      align: 'center',
      render: (val: string) => (
        <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">
          {new Date(val).toLocaleString('en-IN')}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'center',
      render: (_: unknown, row: PushBroadcast) => (
        <div
          className="flex items-center justify-center gap-1.5"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => setDetailBroadcast(row)}
            className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[#1F2B6D] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition shadow-2xs cursor-pointer"
          >
            View
          </button>
          {canWrite && row.status === 'FAILED' && (
            <button
              type="button"
              disabled={retry.isPending}
              onClick={() => setRetryTarget(row)}
              className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-amber-600 hover:bg-amber-700 text-white transition shadow-2xs inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className="h-3 w-3" />
              <span>Retry</span>
            </button>
          )}
        </div>
      ),
    },
  ]

  const hasFilters = Boolean(search.trim() || statusFilter !== 'all')

  return (
    <PageWrapper className={EXECUTIVE_PAGE_WRAPPER_CLASS}>
      <ExecutivePageHeader
        title="Push Broadcast History"
        description="Review sent and scheduled push campaigns with audience scope and delivery conversion metrics."
        lastUpdated={lastUpdated}
        onRefresh={() => void handleRefresh()}
        isRefreshing={isFetching}
        actions={
          canWrite ? (
            <button
              type="button"
              onClick={() => setIsComposeOpen(true)}
              className={EXECUTIVE_PRIMARY_BTN_CLASS}
            >
              <Send className="w-4 h-4" />
              <span>Compose Push</span>
            </button>
          ) : undefined
        }
      />

      <InfoCardGrid cols={5} className="gap-3.5 w-full min-w-0">
        <InfoCard
          label="Total Campaigns"
          value={apiRows.length}
          icon={Send}
          variant="blue"
          loading={isLoading}
          subtitle="Broadcast records"
        />
        <InfoCard
          label="Sent"
          value={sentCount}
          icon={CheckCircle2}
          variant="green"
          loading={isLoading}
          subtitle="Dispatched successfully"
        />
        <InfoCard
          label="Scheduled"
          value={scheduledCount}
          icon={Clock}
          variant="amber"
          loading={isLoading}
          subtitle="Queued for dispatch"
        />
        <InfoCard
          label="Failed"
          value={failedCount}
          icon={AlertCircle}
          variant="red"
          loading={isLoading}
          subtitle="Eligible for retry"
        />
        <InfoCard
          label="Messages Delivered"
          value={totalDelivered.toLocaleString('en-IN')}
          icon={Users}
          variant="blue"
          loading={isLoading}
          subtitle="Cumulative reach"
        />
      </InfoCardGrid>

      <PillTabs
        tabs={tabs}
        activeTab={statusFilter}
        onChange={(id) => setStatusFilter(id as BroadcastStatus | 'all')}
      />

      <ExecutiveFilterBar
        hasActiveFilters={hasFilters}
        onReset={() => {
          setSearch('')
          setStatusFilter('all')
        }}
      >
        <ExecutiveSearchInput
          label="Search Campaigns"
          value={search}
          onChange={setSearch}
          placeholder="Search notification title, body, or targeting audience..."
          className="lg:col-span-12"
        />
      </ExecutiveFilterBar>

      <SectionCard
        title={`PUSH BROADCASTS (${filteredRows.length})`}
        subtitle="Click any campaign row to view detailed audience metrics and dispatch timestamps."
        icon={<Send className="w-[18px] h-[18px]" strokeWidth={2} />}
      >
        <DataTable
          columns={columns}
          data={filteredRows}
          compact={true}
          isLoading={isLoading}
          isError={isError}
          onRetry={() => void refetch()}
          selectable={false}
          hideToolbar={true}
          className="border-0 shadow-none rounded-none bg-transparent"
          onRowClick={(row) => setDetailBroadcast(row)}
          resultLabel="broadcasts"
          pageSizeOptions={[5, 10, 25, 50]}
        />
      </SectionCard>

      <PushComposeModal
        isOpen={isComposeOpen}
        onClose={() => setIsComposeOpen(false)}
        onCompleted={(mode, title) => {
          setSuccessNotice({
            title: mode === 'scheduled' ? 'Push Notification Scheduled' : 'Push Notification Sent',
            message: `Campaign "${title}" has been ${
              mode === 'scheduled' ? 'scheduled for dispatch' : 'queued for delivery'
            }.`,
          })
          void handleRefresh()
        }}
      />

      <PushBroadcastDetailsModal
        broadcast={detailBroadcast}
        canWrite={canWrite}
        isRetrying={retry.isPending}
        onClose={() => setDetailBroadcast(null)}
        onRetry={(b) => setRetryTarget(b)}
      />

      <ConfirmationModal
        isOpen={Boolean(retryTarget)}
        onCancel={() => setRetryTarget(null)}
        onConfirm={handleConfirmRetry}
        loading={retry.isPending}
        title="Retry Failed Broadcast"
        itemName={retryTarget?.title}
        description="Re-queue this failed push notification campaign for immediate retry delivery?"
        confirmText="Confirm Retry"
        variant="warning"
      />

      <SuccessModal
        isOpen={Boolean(successNotice)}
        onClose={() => setSuccessNotice(null)}
        title={successNotice?.title}
        message={successNotice?.message}
        primaryButtonText="Done"
        onPrimaryAction={() => setSuccessNotice(null)}
      />
    </PageWrapper>
  )
}

export default PushHistoryPage
