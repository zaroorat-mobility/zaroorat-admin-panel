import React, { useMemo, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Layers,
  RefreshCw,
} from 'lucide-react'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { InfoCard, InfoCardGrid } from '@/shared/components/InfoCard'
import {
  PillTabs,
  SectionCard,
  StatusPill,
  EXECUTIVE_OUTLINE_BTN_CLASS,
  type ExecutiveTabItem,
} from '@/shared/components/executive'
import { cn } from '@/shared/utils'
import { formatPlatformTimestamp, JobStatusPill } from '../../components'
import { usePlatformPageActions } from '../../layout/platform-page-context'
import { JobDetailDrawer } from '../components/JobDetailDrawer'
import { useJobQueues, useQueueJobs } from '../hooks'
import type { JobStatus, JobSummary } from '../types'

const STATUS_TABS: Array<{ id: JobStatus; label: string; icon: React.ElementType }> = [
  { id: 'waiting', label: 'Waiting', icon: Clock },
  { id: 'active', label: 'Active', icon: RefreshCw },
  { id: 'delayed', label: 'Delayed', icon: AlertTriangle },
  { id: 'failed', label: 'Failed', icon: AlertTriangle },
  { id: 'completed', label: 'Completed', icon: CheckCircle2 },
]

export const QueueJobsPage: React.FC = () => {
  const { queueName } = useParams<{ queueName: string }>()
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const queue = queueName ?? ''
  const status = (searchParams.get('status') as JobStatus) || 'waiting'
  const [page, setPage] = useState(0)
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null)
  const limit = 20

  const { data: queues = [] } = useJobQueues()
  const queueSummary = useMemo(() => queues.find((q) => q.name === queue), [queues, queue])

  const { data, isLoading, isError, refetch, isFetching } = useQueueJobs(queue, {
    status,
    page,
    limit,
  })
  const jobs = useMemo(() => data?.data ?? [], [data?.data])

  usePlatformPageActions(
    useMemo(
      () => (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('/platform/jobs')}
            className={EXECUTIVE_OUTLINE_BTN_CLASS}
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
            <span>Back to Queues</span>
          </button>
          <button
            type="button"
            onClick={() => void refetch()}
            disabled={isFetching}
            className={EXECUTIVE_OUTLINE_BTN_CLASS}
          >
            <RefreshCw
              className={cn(
                'w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400',
                isFetching && 'animate-spin',
              )}
            />
            <span>Refresh</span>
          </button>
        </div>
      ),
      [isFetching, navigate, refetch],
    ),
  )

  const withFailuresCount = useMemo(() => jobs.filter((j) => Boolean(j.failedReason)).length, [jobs])
  const avgAttempts = useMemo(() => {
    if (!jobs.length) return '0.0'
    return (jobs.reduce((sum, j) => sum + j.attemptsMade, 0) / jobs.length).toFixed(1)
  }, [jobs])

  const columns: DataTableColumn<JobSummary>[] = useMemo(
    () => [
      {
        key: 'id',
        label: 'Job ID',
        align: 'left',
        render: (val: string) => (
          <span className="font-mono text-xs font-bold text-[#1F2B6D] dark:text-blue-400">
            {val}
          </span>
        ),
      },
      {
        key: 'name',
        label: 'Job Handler',
        align: 'left',
        render: (val: string) => (
          <span className="font-bold text-xs text-slate-800 dark:text-white">{val}</span>
        ),
      },
      {
        key: 'status',
        label: 'Status',
        align: 'center',
        render: (val: string) => <JobStatusPill status={val} />,
      },
      {
        key: 'attemptsMade',
        label: 'Attempts',
        align: 'center',
        render: (val: number) => (
          <StatusPill
            label={String(val)}
            tone={val > 1 ? 'amber' : 'slate'}
            showDot={false}
          />
        ),
      },
      {
        key: 'timestamp',
        label: 'Created',
        align: 'left',
        render: (val: string | null) => (
          <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
            {formatPlatformTimestamp(val)}
          </span>
        ),
      },
      {
        key: 'failedReason',
        label: 'Error',
        align: 'left',
        render: (val: string | null) => (
          <span
            title={val ?? undefined}
            className={cn(
              'text-xs line-clamp-1 max-w-[260px] block',
              val ? 'text-rose-600 dark:text-rose-400 font-medium' : 'text-slate-400',
            )}
          >
            {val || '—'}
          </span>
        ),
      },
      {
        key: 'id',
        label: 'Inspect',
        align: 'right',
        render: (_: string, row) => (
          <div className="flex items-center justify-end" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setSelectedJobId(row.id)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[#1F2B6D] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition shadow-2xs cursor-pointer"
            >
              <Eye className="w-3 h-3" />
              <span>View</span>
            </button>
          </div>
        ),
      },
    ],
    [],
  )

  const tabs: ExecutiveTabItem[] = useMemo(
    () =>
      STATUS_TABS.map((t) => ({
        id: t.id,
        label: t.label,
        icon: t.icon,
        count: queueSummary ? queueSummary[t.id] : undefined,
      })),
    [queueSummary],
  )

  return (
    <div className="space-y-4">
      <InfoCardGrid cols={4} className="gap-3.5 w-full min-w-0">
        <InfoCard
          label="Selected Queue"
          value={queue}
          icon={Layers}
          variant="blue"
          loading={isLoading}
          subtitle={`State filter: ${status}`}
        />
        <InfoCard
          label="Loaded Jobs"
          value={jobs.length}
          icon={Clock}
          variant={status === 'failed' && jobs.length > 0 ? 'red' : 'indigo'}
          loading={isLoading}
          subtitle={`Page ${page + 1} (${limit}/page)`}
        />
        <InfoCard
          label="Avg Attempts"
          value={avgAttempts}
          icon={RefreshCw}
          variant="blue"
          loading={isLoading}
          subtitle="Worker retry count"
        />
        <InfoCard
          label="Failed Reasons"
          value={withFailuresCount}
          icon={AlertTriangle}
          variant={withFailuresCount > 0 ? 'red' : 'green'}
          loading={isLoading}
          subtitle={withFailuresCount > 0 ? 'Jobs with error trace' : 'No trace errors on page'}
        />
      </InfoCardGrid>

      <PillTabs
        tabs={tabs}
        activeTab={status}
        onChange={(next) => {
          setSearchParams({ status: next })
          setPage(0)
        }}
      />

      <SectionCard
        title={`Queue Jobs · ${queue}`}
        subtitle="Click any job row to inspect its payload, execution timestamps, or retry/remove"
        icon={<Layers className="w-4 h-4" />}
        hideDividers
        className="rounded-2xl"
        headerRight={
          <JobStatusPill status={status} />
        }
        bodyClassName="p-0"
        footer={
          page > 0 || jobs.length >= limit ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 w-full">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Page <strong className="text-[#1F2B6D] dark:text-white">{page + 1}</strong> ·
                Showing {jobs.length} jobs
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page === 0 || isFetching}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  className={EXECUTIVE_OUTLINE_BTN_CLASS}
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Previous</span>
                </button>
                <button
                  type="button"
                  disabled={jobs.length < limit || isFetching}
                  onClick={() => setPage((p) => p + 1)}
                  className={EXECUTIVE_OUTLINE_BTN_CLASS}
                >
                  <span>Next</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ) : undefined
        }
      >
        <DataTable
          columns={columns}
          data={jobs}
          isLoading={isLoading}
          isError={isError}
          onRetry={() => void refetch()}
          onRowClick={(row) => setSelectedJobId(row.id)}
          hidePagination
          compact
          searchPlaceholder="Search jobs on this page..."
          resultLabel="jobs"
          emptyState={{
            title: `No ${status} jobs`,
            description: `Queue "${queue}" currently has zero jobs in the "${status}" state.`,
          }}
        />
      </SectionCard>

      <JobDetailDrawer
        queue={queue}
        jobId={selectedJobId}
        onClose={() => setSelectedJobId(null)}
      />
    </div>
  )
}

export default QueueJobsPage
