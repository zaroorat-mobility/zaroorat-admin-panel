import React, { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle, ArrowRight, Clock, Eye, Layers, RefreshCw } from 'lucide-react'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { InfoCard, InfoCardGrid } from '@/shared/components/InfoCard'
import {
  SectionCard,
  StatusPill,
  EXECUTIVE_OUTLINE_BTN_CLASS,
} from '@/shared/components/executive'
import { cn } from '@/shared/utils'
import {
  formatPlatformTimestamp,
  InlineSegmentFilter,
  type InlineSegmentOption,
} from '../../components'
import { usePlatformPageActions } from '../../layout/platform-page-context'
import { useJobQueues, useJobSchedulers } from '../hooks'
import type { QueueSummary, SchedulerEntry } from '../types'

type QueueFilterMode = 'all' | 'failing' | 'busy'

export const QueuesOverviewPage: React.FC = () => {
  const navigate = useNavigate()
  const [filterMode, setFilterMode] = useState<QueueFilterMode>('all')
  const { data: queues = [], isLoading, isError, refetch, isFetching } = useJobQueues()
  const { data: schedulers = [] } = useJobSchedulers()

  usePlatformPageActions(
    useMemo(
      () => (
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
      ),
      [isFetching, refetch],
    ),
  )

  const totalWaiting = useMemo(() => queues.reduce((sum, q) => sum + q.waiting, 0), [queues])
  const totalActive = useMemo(() => queues.reduce((sum, q) => sum + q.active, 0), [queues])
  const totalDelayed = useMemo(() => queues.reduce((sum, q) => sum + q.delayed, 0), [queues])
  const totalCompleted = useMemo(() => queues.reduce((sum, q) => sum + q.completed, 0), [queues])
  const totalWaitingActive = totalWaiting + totalActive + totalDelayed
  const totalFailed = useMemo(() => queues.reduce((sum, q) => sum + q.failed, 0), [queues])

  const failingQueues = useMemo(() => queues.filter((q) => q.failed > 0), [queues])
  const busyQueues = useMemo(
    () => queues.filter((q) => q.waiting + q.active + q.delayed > 0),
    [queues],
  )

  const visibleQueues = useMemo(() => {
    if (filterMode === 'failing') return failingQueues
    if (filterMode === 'busy') return busyQueues
    return queues
  }, [busyQueues, failingQueues, filterMode, queues])

  const pipelineVolume = totalCompleted + totalActive + totalWaiting + totalDelayed + totalFailed
  const completedPct = pipelineVolume > 0 ? (totalCompleted / pipelineVolume) * 100 : 100
  const inFlightPct = pipelineVolume > 0 ? (totalWaitingActive / pipelineVolume) * 100 : 0
  const failedPct = pipelineVolume > 0 ? (totalFailed / pipelineVolume) * 100 : 0

  const firstFailingQueue = failingQueues[0]

  const queueColumns: DataTableColumn<QueueSummary>[] = useMemo(
    () => [
      {
        key: 'name',
        label: 'Queue',
        sortable: true,
        align: 'left',
        render: (val: string) => (
          <button
            type="button"
            onClick={() => navigate(`/platform/jobs/queues/${val}`)}
            className="font-mono font-bold text-xs text-[#1F2B6D] dark:text-blue-400 hover:underline cursor-pointer text-left"
          >
            {val}
          </button>
        ),
      },
      {
        key: 'name',
        label: 'Health',
        align: 'center',
        render: (_: string, row) => {
          if (row.failed > 0) return <StatusPill label="Failures" tone="rose" />
          if (row.active > 0) return <StatusPill label="Processing" tone="blue" pulse />
          if (row.waiting + row.delayed > 0) return <StatusPill label="Queued" tone="amber" />
          return <StatusPill label="Idle" tone="emerald" />
        },
      },
      {
        key: 'waiting',
        label: 'Waiting',
        sortable: true,
        align: 'center',
        render: (val: number) => <span className="font-mono font-semibold text-xs">{val}</span>,
      },
      {
        key: 'active',
        label: 'Active',
        sortable: true,
        align: 'center',
        render: (val: number) => <span className="font-mono font-semibold text-xs">{val}</span>,
      },
      {
        key: 'delayed',
        label: 'Delayed',
        sortable: true,
        align: 'center',
        render: (val: number) => <span className="font-mono font-semibold text-xs">{val}</span>,
      },
      {
        key: 'failed',
        label: 'Failed',
        sortable: true,
        align: 'center',
        render: (val: number, row) => (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              if (val > 0) navigate(`/platform/jobs/queues/${row.name}?status=failed`)
            }}
            className={val > 0 ? 'cursor-pointer' : 'cursor-default'}
          >
            <StatusPill label={String(val)} tone={val > 0 ? 'rose' : 'emerald'} showDot={false} />
          </button>
        ),
      },
      {
        key: 'completed',
        label: 'Completed',
        sortable: true,
        align: 'center',
        render: (val: number) => (
          <span className="font-mono text-xs text-slate-600 dark:text-slate-300">
            {val.toLocaleString('en-IN')}
          </span>
        ),
      },
      {
        key: 'name',
        label: 'Inspect',
        align: 'right',
        render: (val: string) => (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              navigate(`/platform/jobs/queues/${val}`)
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[#1F2B6D] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition shadow-2xs cursor-pointer"
          >
            <Eye className="w-3 h-3" />
            <span>Open Queue</span>
          </button>
        ),
      },
    ],
    [navigate],
  )

  const schedulerColumns: DataTableColumn<SchedulerEntry>[] = useMemo(
    () => [
      {
        key: 'queue',
        label: 'Queue',
        align: 'left',
        render: (v: string) => (
          <span className="font-mono font-bold text-xs text-[#1F2B6D] dark:text-blue-400">
            {v}
          </span>
        ),
      },
      {
        key: 'jobName',
        label: 'Job Name',
        align: 'left',
        render: (v: string) => (
          <span className="font-bold text-xs text-slate-800 dark:text-white">{v}</span>
        ),
      },
      {
        key: 'pattern',
        label: 'Cron Pattern',
        align: 'center',
        render: (v: string) => <StatusPill label={v} tone="slate" showDot={false} />,
      },
      {
        key: 'timezone',
        label: 'Timezone',
        align: 'center',
        render: (v: string) => <span className="font-mono text-xs">{v}</span>,
      },
      {
        key: 'nextRunAt',
        label: 'Next Run',
        align: 'right',
        render: (v: string | null) => (
          <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
            {formatPlatformTimestamp(v)}
          </span>
        ),
      },
    ],
    [],
  )

  const filterOptions: InlineSegmentOption<QueueFilterMode>[] = [
    { id: 'all', label: 'All Queues', count: queues.length },
    { id: 'busy', label: 'In-Flight', count: busyQueues.length, dotTone: 'amber' },
    { id: 'failing', label: 'With Failures', count: failingQueues.length, dotTone: 'rose' },
  ]

  return (
    <div className="space-y-4">
      <InfoCardGrid cols={4} className="gap-3.5 w-full min-w-0">
        <InfoCard
          label="Active Queues"
          value={queues.length}
          icon={Layers}
          variant="blue"
          loading={isLoading}
          subtitle="Registered BullMQ pipelines"
        />
        <InfoCard
          label="In-Flight Backlog"
          value={totalWaitingActive}
          icon={RefreshCw}
          variant={totalWaitingActive > 0 ? 'amber' : 'blue'}
          loading={isLoading}
          subtitle={`${totalWaiting} waiting · ${totalActive} active · ${totalDelayed} delayed`}
        />
        <InfoCard
          label="Failed Jobs"
          value={totalFailed}
          icon={AlertTriangle}
          variant={totalFailed > 0 ? 'red' : 'green'}
          loading={isLoading}
          subtitle={totalFailed > 0 ? 'Click count to inspect failures' : 'All queues healthy'}
        />
        <InfoCard
          label="Scheduled Jobs"
          value={schedulers.length}
          icon={Clock}
          variant="indigo"
          loading={isLoading}
          subtitle="Recurring cron schedulers"
        />
      </InfoCardGrid>

      {queues.length > 0 && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 px-5 py-4 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex-1 min-w-0 space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-[#1F2B6D] dark:text-white">
                  Pipeline Throughput Ratio
                </span>
                <StatusPill
                  label={
                    totalFailed > 0
                      ? `${failingQueues.length} Queue${failingQueues.length === 1 ? '' : 's'} Failing`
                      : 'All Pipelines Clear'
                  }
                  tone={totalFailed > 0 ? 'rose' : 'emerald'}
                  showDot={false}
                />
              </div>
              <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                {totalCompleted.toLocaleString('en-IN')} completed · {totalWaitingActive} queued ·{' '}
                {totalFailed} failed
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
              {completedPct > 0 && (
                <div
                  className="bg-emerald-500 h-full transition-all"
                  style={{ width: `${completedPct}%` }}
                />
              )}
              {inFlightPct > 0 && (
                <div
                  className="bg-amber-500 h-full transition-all"
                  style={{ width: `${inFlightPct}%` }}
                />
              )}
              {failedPct > 0 && (
                <div
                  className="bg-rose-500 h-full transition-all"
                  style={{ width: `${failedPct}%` }}
                />
              )}
            </div>
          </div>

          {firstFailingQueue && (
            <button
              type="button"
              onClick={() => navigate(`/platform/jobs/queues/${firstFailingQueue.name}?status=failed`)}
              className="px-3.5 py-2 rounded-[10px] border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 text-xs font-bold text-rose-700 dark:text-rose-300 inline-flex items-center gap-1.5 hover:bg-rose-100 transition cursor-pointer shrink-0"
            >
              <span>Inspect {firstFailingQueue.name} Failures</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      <SectionCard
        title={`BullMQ Queues (${visibleQueues.length})`}
        subtitle="Select any queue to inspect waiting, active, delayed, or failed jobs"
        icon={<Layers className="w-4 h-4" />}
        hideDividers
        className="rounded-2xl"
        headerRight={
          <InlineSegmentFilter
            options={filterOptions}
            value={filterMode}
            onChange={(mode) => setFilterMode(mode)}
          />
        }
        bodyClassName="p-0"
      >
        <DataTable
          columns={queueColumns}
          data={visibleQueues}
          isLoading={isLoading}
          isError={isError}
          onRetry={() => void refetch()}
          onRowClick={(row) => navigate(`/platform/jobs/queues/${row.name}`)}
          compact
          searchPlaceholder="Search queues..."
          resultLabel="queues"
          emptyState={{
            title:
              filterMode === 'all'
                ? 'No worker queues registered'
                : `No ${filterMode} queues`,
            description:
              filterMode === 'all'
                ? 'BullMQ pipeline summaries will appear here.'
                : 'Switch the queue filter back to All Queues to view every pipeline.',
          }}
        />
      </SectionCard>

      <SectionCard
        title={`Recurring Schedulers (${schedulers.length})`}
        subtitle="Cron triggers and automated periodic background workers"
        icon={<Clock className="w-4 h-4" />}
        hideDividers
        className="rounded-2xl"
        headerRight={
          <StatusPill label={`${schedulers.length} Schedules`} tone="indigo" showDot={false} />
        }
        bodyClassName="p-0"
      >
        <DataTable
          columns={schedulerColumns}
          data={schedulers}
          isLoading={isLoading}
          hideToolbar
          compact
          resultLabel="schedulers"
          emptyState={{
            title: 'No schedulers registered',
            description: 'Periodic cron workers will display next run schedules here.',
          }}
        />
      </SectionCard>
    </div>
  )
}

export default QueuesOverviewPage
