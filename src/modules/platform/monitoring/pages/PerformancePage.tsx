import React, { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Activity,
  ArrowRight,
  Clock,
  Cpu,
  Database,
  Gauge,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { InfoCard, InfoCardGrid } from '@/shared/components/InfoCard'
import {
  SectionCard,
  StatusPill,
  EXECUTIVE_OUTLINE_BTN_CLASS,
} from '@/shared/components/executive'
import { cn } from '@/shared/utils'
import { formatPlatformTimestamp } from '../../components'
import { usePlatformPageActions } from '../../layout/platform-page-context'
import { useMonitoringPerformance } from '../hooks'
import type { QueueBacklog } from '../types'

const formatBytes = (bytes: number | null): string => {
  if (bytes === null) return '—'
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

const formatUptime = (seconds: number | null): string => {
  if (seconds === null) return '—'
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  return `${h}h ${m}m`
}

export const PerformancePage: React.FC = () => {
  const navigate = useNavigate()
  const { data, isLoading, isError, refetch, isFetching } = useMonitoringPerformance()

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

  const errorRatePct = data ? data.errorRate * 100 : 0
  const successCount = data
    ? Math.max(0, data.requestTotal - data.clientErrorCount - data.serverErrorCount)
    : 0
  const reqTotal = data?.requestTotal || 0
  const successPct = reqTotal > 0 ? (successCount / reqTotal) * 100 : 100
  const clientErrPct = reqTotal > 0 ? ((data?.clientErrorCount ?? 0) / reqTotal) * 100 : 0
  const serverErrPct = reqTotal > 0 ? ((data?.serverErrorCount ?? 0) / reqTotal) * 100 : 0

  const totalFailedInQueues = useMemo(
    () => (data?.queueBacklog ?? []).reduce((sum, q) => sum + (q.failed || 0), 0),
    [data?.queueBacklog],
  )

  const queueColumns: DataTableColumn<QueueBacklog>[] = useMemo(
    () => [
      {
        key: 'queue',
        label: 'Queue Name',
        sortable: true,
        align: 'left',
        render: (val: string) => (
          <button
            type="button"
            onClick={() => navigate(`/platform/jobs/queues/${val}`)}
            className="inline-flex items-center gap-1.5 font-mono font-bold text-xs text-[#1F2B6D] dark:text-blue-400 hover:underline cursor-pointer"
          >
            <span>{val}</span>
            <ArrowRight className="w-3 h-3 opacity-60" />
          </button>
        ),
      },
      {
        key: 'waiting',
        label: 'Waiting',
        sortable: true,
        align: 'center',
        render: (val: number) => (
          <StatusPill label={String(val)} tone={val > 0 ? 'amber' : 'slate'} showDot={false} />
        ),
      },
      {
        key: 'active',
        label: 'Active',
        sortable: true,
        align: 'center',
        render: (val: number) => (
          <StatusPill label={String(val)} tone={val > 0 ? 'blue' : 'slate'} showDot={false} />
        ),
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
        render: (val: number) => (
          <StatusPill label={String(val)} tone={val > 0 ? 'rose' : 'emerald'} showDot={false} />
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
    ],
    [navigate],
  )

  return (
    <div className="space-y-4">
      <InfoCardGrid cols={4} className="gap-3.5 w-full min-w-0">
        <InfoCard
          label="Total HTTP Requests"
          value={data ? data.requestTotal.toLocaleString('en-IN') : '—'}
          icon={Gauge}
          variant="blue"
          loading={isLoading}
          subtitle={
            data ? `4xx: ${data.clientErrorCount} · 5xx: ${data.serverErrorCount}` : 'API traffic counter'
          }
        />
        <InfoCard
          label="HTTP Error Rate"
          value={data ? `${errorRatePct.toFixed(2)}%` : '—'}
          icon={ShieldAlert}
          variant={errorRatePct >= 5 ? 'red' : errorRatePct > 0 ? 'amber' : 'green'}
          loading={isLoading}
          subtitle={
            data ? `${data.serverErrorCount} server errors recorded` : 'Monitoring error rate'
          }
        />
        <InfoCard
          label="Outbox Queue"
          value={data?.outboxPending ?? '—'}
          icon={Database}
          variant={
            (data?.outboxFailed ?? 0) > 0
              ? 'red'
              : (data?.outboxPending ?? 0) > 0
                ? 'amber'
                : 'green'
          }
          loading={isLoading}
          subtitle={data ? `${data.outboxFailed ?? 0} failed events` : 'Event outbox backlog'}
        />
        <InfoCard
          label="Process Uptime"
          value={formatUptime(data?.processUptimeSeconds ?? null)}
          icon={Clock}
          variant="indigo"
          loading={isLoading}
          subtitle={`Heap used: ${formatBytes(data?.heapUsedBytes ?? null)}`}
        />
      </InfoCardGrid>

      {data && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <div className="lg:col-span-7 flex">
            <SectionCard
              title="HTTP Response Breakdown"
              subtitle="Live request ratio split across successful responses and error classes"
              icon={<Activity className="w-4 h-4" />}
              hideDividers
              className="rounded-2xl"
              headerRight={
                <StatusPill
                  label={
                    errorRatePct >= 5 ? 'Elevated 5xx/4xx' : errorRatePct > 0 ? 'Minor Errors' : 'Clean Traffic'
                  }
                  tone={errorRatePct >= 5 ? 'rose' : errorRatePct > 0 ? 'amber' : 'emerald'}
                />
              }
              bodyClassName="p-5 pt-3 space-y-4"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  <span>Response Ratio</span>
                  <span className="font-mono">
                    {data.requestTotal.toLocaleString('en-IN')} total requests
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
                  {successPct > 0 && (
                    <div
                      className="bg-emerald-500 h-full transition-all"
                      style={{ width: `${successPct}%` }}
                    />
                  )}
                  {clientErrPct > 0 && (
                    <div
                      className="bg-amber-500 h-full transition-all"
                      style={{ width: `${clientErrPct}%` }}
                    />
                  )}
                  {serverErrPct > 0 && (
                    <div
                      className="bg-rose-500 h-full transition-all"
                      style={{ width: `${serverErrPct}%` }}
                    />
                  )}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    <span>2xx / 3xx OK</span>
                  </div>
                  <p className="text-lg font-extrabold font-mono text-[#1F2B6D] dark:text-white mt-1.5">
                    {successCount.toLocaleString('en-IN')}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                    <span className="w-2 h-2 rounded-full bg-amber-500" />
                    <span>4xx Client</span>
                  </div>
                  <p className="text-lg font-extrabold font-mono text-amber-700 dark:text-amber-400 mt-1.5">
                    {data.clientErrorCount.toLocaleString('en-IN')}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                    <span className="w-2 h-2 rounded-full bg-rose-500" />
                    <span>5xx Server</span>
                  </div>
                  <p className="text-lg font-extrabold font-mono text-rose-600 dark:text-rose-400 mt-1.5">
                    {data.serverErrorCount.toLocaleString('en-IN')}
                  </p>
                </div>
              </div>
            </SectionCard>
          </div>

          <div className="lg:col-span-5 flex">
            <SectionCard
              title="Runtime & Outbox Telemetry"
              subtitle="Node process footprint and transactional event outbox status"
              icon={<Cpu className="w-4 h-4" />}
              hideDividers
              className="rounded-2xl"
              headerRight={
                <button
                  type="button"
                  onClick={() => navigate('/platform/jobs')}
                  className="text-xs font-bold text-[#1F2B6D] dark:text-blue-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>Job Queues</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              }
              bodyClassName="p-5 pt-3 space-y-3"
            >
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3">
                  <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                    Heap Memory
                  </p>
                  <p className="text-lg font-extrabold font-mono text-[#1F2B6D] dark:text-white mt-1">
                    {formatBytes(data.heapUsedBytes)}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Uptime {formatUptime(data.processUptimeSeconds)}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3">
                  <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                    Outbox Failed
                  </p>
                  <p
                    className={cn(
                      'text-lg font-extrabold font-mono mt-1',
                      (data.outboxFailed ?? 0) > 0
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-emerald-600 dark:text-emerald-400',
                    )}
                  >
                    {data.outboxFailed ?? '—'}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Pending: {data.outboxPending ?? '—'}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2.5 flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-600 dark:text-slate-300">
                  Worker Failures Across {(data.queueBacklog ?? []).length} Queues
                </span>
                <StatusPill
                  label={totalFailedInQueues > 0 ? `${totalFailedInQueues} Failed` : 'All Clear'}
                  tone={totalFailedInQueues > 0 ? 'rose' : 'emerald'}
                  showDot={false}
                />
              </div>
            </SectionCard>
          </div>
        </div>
      )}

      <SectionCard
        title="Worker Queue Backlog"
        subtitle={
          data?.collectedAt
            ? `Collected ${formatPlatformTimestamp(data.collectedAt)} · Click any queue to inspect jobs`
            : 'Real-time BullMQ queue counts and failure states'
        }
        icon={<Database className="w-4 h-4" />}
        hideDividers
        className="rounded-2xl"
        headerRight={
          <StatusPill
            label={`${(data?.queueBacklog ?? []).length} Queues`}
            tone="blue"
            showDot={false}
          />
        }
        bodyClassName="p-0"
      >
        <DataTable
          columns={queueColumns}
          data={data?.queueBacklog ?? []}
          isLoading={isLoading}
          isError={isError}
          onRetry={() => void refetch()}
          compact
          searchPlaceholder="Filter queues..."
          resultLabel="queues"
          emptyState={{
            title: 'No queues reported',
            description: 'Worker queue telemetry will appear here once queues report backlog state.',
          }}
        />
      </SectionCard>
    </div>
  )
}

export default PerformancePage
