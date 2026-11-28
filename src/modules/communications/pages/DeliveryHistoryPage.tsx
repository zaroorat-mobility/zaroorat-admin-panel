import React, { useMemo, useState } from 'react'
import { Activity, AlertCircle, CheckCircle2, Clock } from 'lucide-react'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { InfoCard, InfoCardGrid } from '@/shared/components/InfoCard'
import {
  ExecutiveFilterBar,
  ExecutiveFilterSelect,
  ExecutivePageHeader,
  ExecutiveSearchInput,
  PillTabs,
  SectionCard,
  EXECUTIVE_PAGE_WRAPPER_CLASS,
  formatExecutiveTimestamp,
  formatStatusLabel,
  type ExecutiveTabItem,
} from '@/shared/components/executive'
import { ChannelPill, DeliveryDetailsModal, DeliveryStatusPill } from '../components'
import { useDeliveryHistory } from '../hooks'
import type { DeliveryHistoryItem, DeliveryStatus, NotificationChannel } from '../types'

const CHANNELS: NotificationChannel[] = ['PUSH', 'SMS', 'EMAIL', 'IN_APP', 'WHATSAPP']
const STATUSES: DeliveryStatus[] = ['PENDING', 'QUEUED', 'SENT', 'DELIVERED', 'FAILED', 'READ']

export const DeliveryHistoryPage: React.FC = () => {
  const [channelFilter, setChannelFilter] = useState<NotificationChannel | 'all'>('all')
  const [statusFilter, setStatusFilter] = useState<DeliveryStatus | 'all'>('all')
  const [search, setSearch] = useState('')
  const [lastUpdated, setLastUpdated] = useState(() => formatExecutiveTimestamp())
  const [detailDelivery, setDetailDelivery] = useState<DeliveryHistoryItem | null>(null)

  const { data, isLoading, isFetching, isError, refetch } = useDeliveryHistory({
    limit: 50,
    channel: channelFilter === 'all' ? undefined : channelFilter,
    status: statusFilter === 'all' ? undefined : statusFilter,
  })

  const apiRows = data?.data ?? []

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return apiRows
    return apiRows.filter(
      (r) =>
        (r.recipient ?? '').toLowerCase().includes(q) ||
        (r.failureReason ?? '').toLowerCase().includes(q) ||
        r.id.toLowerCase().includes(q),
    )
  }, [apiRows, search])

  const deliveredCount = apiRows.filter(
    (r) => r.status === 'DELIVERED' || r.status === 'READ',
  ).length
  const pendingCount = apiRows.filter(
    (r) => r.status === 'PENDING' || r.status === 'QUEUED' || r.status === 'SENT',
  ).length
  const failedCount = apiRows.filter((r) => r.status === 'FAILED').length

  const handleRefresh = async () => {
    await refetch()
    setLastUpdated(formatExecutiveTimestamp())
  }

  const tabs: ExecutiveTabItem[] = [
    { id: 'all', label: 'All Channels' },
    ...CHANNELS.map((ch) => ({ id: ch, label: ch.replace('_', ' ') })),
  ]

  const columns: DataTableColumn<DeliveryHistoryItem>[] = [
    {
      key: 'channel',
      label: 'Channel',
      align: 'center',
      render: (val: NotificationChannel) => <ChannelPill channel={val} />,
    },
    {
      key: 'recipient',
      label: 'Recipient',
      align: 'left',
      render: (val: string | null) => (
        <span className="font-mono text-xs font-semibold text-[#1F2B6D] dark:text-slate-200">
          {val ?? '—'}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      align: 'center',
      render: (val: DeliveryStatus) => <DeliveryStatusPill status={val} />,
    },
    {
      key: 'failureReason',
      label: 'Failure Reason',
      align: 'left',
      render: (val: string | null) =>
        val ? (
          <span className="text-xs text-rose-600 dark:text-rose-400 line-clamp-2">{val}</span>
        ) : (
          <span className="text-slate-400">—</span>
        ),
    },
    {
      key: 'sentAt',
      label: 'Delivery Timeline',
      align: 'left',
      render: (_: unknown, row) => (
        <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 space-y-0.5">
          {row.sentAt && <div>Sent: {new Date(row.sentAt).toLocaleString('en-IN')}</div>}
          {row.deliveredAt && (
            <div>Delivered: {new Date(row.deliveredAt).toLocaleString('en-IN')}</div>
          )}
          {row.openedAt && <div>Opened: {new Date(row.openedAt).toLocaleString('en-IN')}</div>}
          {!row.sentAt && !row.deliveredAt && !row.openedAt && '—'}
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
      render: (_: unknown, row) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            setDetailDelivery(row)
          }}
          className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[#1F2B6D] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition shadow-2xs cursor-pointer"
        >
          View
        </button>
      ),
    },
  ]

  const hasFilters = Boolean(search.trim() || channelFilter !== 'all' || statusFilter !== 'all')

  return (
    <PageWrapper className={EXECUTIVE_PAGE_WRAPPER_CLASS}>
      <ExecutivePageHeader
        title="Delivery History"
        description="Audit log of individual notification deliveries, read receipts, and failure diagnostics across channels."
        lastUpdated={lastUpdated}
        onRefresh={() => void handleRefresh()}
        isRefreshing={isFetching}
      />

      <InfoCardGrid cols={4} className="gap-3.5 w-full min-w-0">
        <InfoCard
          label="Total Logged"
          value={apiRows.length}
          icon={Activity}
          variant="blue"
          loading={isLoading}
          subtitle="Notification events"
        />
        <InfoCard
          label="Delivered & Read"
          value={deliveredCount}
          icon={CheckCircle2}
          variant="green"
          loading={isLoading}
          subtitle="Confirmed deliveries"
        />
        <InfoCard
          label="In Flight / Pending"
          value={pendingCount}
          icon={Clock}
          variant="amber"
          loading={isLoading}
          subtitle="Queued or sent"
        />
        <InfoCard
          label="Failed Dispatches"
          value={failedCount}
          icon={AlertCircle}
          variant="red"
          loading={isLoading}
          subtitle="Delivery errors recorded"
        />
      </InfoCardGrid>

      <PillTabs
        tabs={tabs}
        activeTab={channelFilter}
        onChange={(id) => setChannelFilter(id as NotificationChannel | 'all')}
      />

      <ExecutiveFilterBar
        hasActiveFilters={hasFilters}
        onReset={() => {
          setSearch('')
          setChannelFilter('all')
          setStatusFilter('all')
        }}
      >
        <ExecutiveFilterSelect
          label="Delivery Status"
          value={statusFilter}
          onChange={(v) => setStatusFilter(v as DeliveryStatus | 'all')}
          options={[
            { value: 'all', label: 'All Statuses' },
            ...STATUSES.map((s) => ({ value: s, label: formatStatusLabel(s) })),
          ]}
          className="lg:col-span-4"
        />
        <ExecutiveSearchInput
          label="Search Deliveries"
          value={search}
          onChange={setSearch}
          placeholder="Search recipient, failure reason, or ID..."
          className="lg:col-span-8"
        />
      </ExecutiveFilterBar>

      <SectionCard
        title={`DELIVERY AUDIT TRAIL (${filteredRows.length})`}
        subtitle="Click any delivery row to inspect complete timestamps and error payloads."
        icon={<Activity className="w-[18px] h-[18px]" strokeWidth={2} />}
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
          onRowClick={(row) => setDetailDelivery(row)}
          resultLabel="deliveries"
          pageSizeOptions={[5, 10, 25, 50]}
        />
      </SectionCard>

      <DeliveryDetailsModal
        item={detailDelivery}
        onClose={() => setDetailDelivery(null)}
      />
    </PageWrapper>
  )
}

export default DeliveryHistoryPage
