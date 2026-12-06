import React, { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { InfoCard, InfoCardGrid } from '@/shared/components/InfoCard'
import { Pagination } from '@/shared/components/Pagination'
import { Button } from '@/shared/components/ui/Button'
import {
  ExecutiveFilterBar,
  ExecutivePageHeader,
  ExecutiveSearchInput,
  PillTabs,
  SectionCard,
  EXECUTIVE_PAGE_WRAPPER_CLASS,
  formatExecutiveTimestamp,
  type ExecutiveTabItem,
} from '@/shared/components/executive'
import { CheckCircle2, Clock, Eye, ShieldAlert, XCircle } from 'lucide-react'
import { useRiderDeletionRequests } from '../hooks'
import type { DeletionRequestStatus, RiderDeletionRequestItem } from '../types'

type DeletionTab = 'all' | DeletionRequestStatus

export const DeletionRequestsPage: React.FC = () => {
  const navigate = useNavigate()
  const [page, setPage] = useState(1)
  const [activeTab, setActiveTabState] = useState<DeletionTab>('all')
  const [search, setSearchState] = useState('')
  const [lastUpdated, setLastUpdated] = useState(() => formatExecutiveTimestamp())

  const setActiveTab = (tab: DeletionTab) => {
    setActiveTabState(tab)
    setPage(1)
  }

  const setSearch = (value: string) => {
    setSearchState(value)
    setPage(1)
  }

  const { data, isLoading, isFetching, isError, refetch } = useRiderDeletionRequests({
    page,
    limit: 25,
    status: activeTab,
    ...(search.trim() ? { search: search.trim() } : {}),
  })

  useEffect(() => {
    if (data) {
      setLastUpdated(formatExecutiveTimestamp())
    }
  }, [data])

  const isUnavailable = isError && !data
  const rows = useMemo(() => data?.data ?? [], [data?.data])
  const counts = data?.counts ?? { all: 0, pending: 0, erased: 0, cancelled: 0 }

  const tabs: ExecutiveTabItem[] = useMemo(
    () => [
      { id: 'all', label: 'All Requests', count: isUnavailable ? undefined : counts.all, icon: ShieldAlert },
      { id: 'PENDING', label: 'Pending Erasure', count: isUnavailable ? undefined : counts.pending, icon: Clock },
      { id: 'ERASED', label: 'Erased', count: isUnavailable ? undefined : counts.erased, icon: CheckCircle2 },
      { id: 'CANCELLED', label: 'Cancelled', count: isUnavailable ? undefined : counts.cancelled, icon: XCircle },
    ],
    [isUnavailable, counts.all, counts.pending, counts.erased, counts.cancelled],
  )

  const columns: DataTableColumn<RiderDeletionRequestItem>[] = [
    {
      key: 'fullName',
      label: 'Customer',
      align: 'left',
      render: (val: string, row) => (
        <div className="flex flex-col text-left min-w-0">
          <span className="font-bold text-xs text-slate-800 dark:text-white truncate">{val}</span>
          <span className="text-[10px] text-slate-400 truncate">
            {row.email || 'No email registered'}
          </span>
        </div>
      ),
    },
    {
      key: 'riderId',
      label: 'Customer ID',
      align: 'center',
      render: (val: string) => (
        <span className="font-mono text-xs font-bold text-[#1F2B6D] dark:text-[#8B93D9]">{val}</span>
      ),
    },
    {
      key: 'mobileNumber',
      label: 'Mobile No',
      align: 'center',
      render: (val: string) => (
        <span className="font-mono text-xs font-semibold text-slate-600 dark:text-slate-300">
          {val}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Deletion Status',
      align: 'center',
      render: (val: DeletionRequestStatus) => {
        if (val === 'PENDING') {
          return (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
              Pending
            </span>
          )
        }
        if (val === 'ERASED') {
          return (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
              Erased
            </span>
          )
        }
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#E8FAF0] text-[#10B981] dark:bg-emerald-950/20 dark:text-emerald-400">
            Cancelled
          </span>
        )
      },
    },
    {
      key: 'requestedAt',
      label: 'Requested Date',
      align: 'center',
      render: (val: string) => (
        <span className="text-xs text-slate-600 dark:text-slate-400">
          {new Date(val).toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          })}
        </span>
      ),
    },
    {
      key: 'scheduledFor',
      label: 'Scheduled Erasure',
      align: 'center',
      render: (val: string) => (
        <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
          {new Date(val).toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          })}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'center',
      render: (_, row) => (
        <div className="flex items-center justify-center" onClick={(e) => e.stopPropagation()}>
          <Button
            type="button"
            variant="outline"
            size="sm"
            icon={<Eye className="w-3.5 h-3.5" />}
            onClick={() => navigate(`/riders/${row.userId}`)}
          >
            Manage
          </Button>
        </div>
      ),
    },
  ]

  return (
    <PageWrapper className={EXECUTIVE_PAGE_WRAPPER_CLASS}>
      <ExecutivePageHeader
        title="Account Deletion Requests"
        description="Read-only compliance queue tracking customer-submitted self-deletion requests, grace-period schedules, and completed erasures."
        lastUpdated={lastUpdated}
        onRefresh={() => {
          void refetch()
          setLastUpdated(formatExecutiveTimestamp())
        }}
        isRefreshing={isFetching}
      />

      <InfoCardGrid cols={3} className="gap-3.5">
        <InfoCard
          label="Pending Erasure"
          value={isUnavailable ? '—' : counts.pending}
          icon={Clock}
          variant="blue"
          loading={isLoading}
          subtitle={isUnavailable ? 'Unavailable' : 'Awaiting scheduled grace-period deadline'}
        />
        <InfoCard
          label="Erased Accounts"
          value={isUnavailable ? '—' : counts.erased}
          icon={CheckCircle2}
          variant="blue"
          loading={isLoading}
          subtitle={isUnavailable ? 'Unavailable' : 'Completed permanent account erasures'}
        />
        <InfoCard
          label="Cancelled Requests"
          value={isUnavailable ? '—' : counts.cancelled}
          icon={XCircle}
          variant="blue"
          loading={isLoading}
          subtitle={isUnavailable ? 'Unavailable' : 'Reactivated or cancelled during grace period'}
        />
      </InfoCardGrid>

      <PillTabs
        tabs={tabs}
        activeTab={activeTab}
        onChange={(id) => setActiveTab(id as DeletionTab)}
      />

      <ExecutiveFilterBar
        hasActiveFilters={Boolean(search.trim())}
        onReset={() => setSearch('')}
      >
        <ExecutiveSearchInput
          label="Search"
          value={search}
          onChange={setSearch}
          placeholder="Search customer name, email, or mobile..."
          className="lg:col-span-6"
        />
      </ExecutiveFilterBar>

      <SectionCard
        title={`Deletion Requests Queue (${data?.meta.totalCount ?? rows.length})`}
        subtitle="Click any customer row to inspect their profile, trip history, and safety timeline"
        icon={<ShieldAlert className="w-4 h-4" />}
      >
        <DataTable
          data={rows}
          columns={columns}
          hideToolbar
          hidePagination
          compact
          isLoading={isLoading}
          isError={isError}
          onRetry={() => void refetch()}
          onRowClick={(row) => navigate(`/riders/${row.userId}`)}
          resultLabel="deletion requests"
          emptyState={{
            title: 'No deletion requests found',
            description: search.trim()
              ? 'No customer deletion requests match your search query.'
              : 'Customer self-deletion requests will appear here when submitted.',
          }}
        />
        <Pagination
          currentPage={data?.meta.currentPage ?? page}
          totalPages={data?.meta.totalPages ?? 1}
          pageSize={data?.meta.pageSize ?? 25}
          totalCount={data?.meta.totalCount ?? rows.length}
          onPageChange={setPage}
        />
      </SectionCard>
    </PageWrapper>
  )
}

export default DeletionRequestsPage
