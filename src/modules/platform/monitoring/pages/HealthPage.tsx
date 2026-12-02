import React, { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Bell,
  CheckCircle2,
  CreditCard,
  Database,
  HardDrive,
  Layers,
  Mail,
  MapPin,
  MessageSquare,
  RefreshCw,
  Server,
  XCircle,
  Zap,
} from 'lucide-react'
import { InfoCard, InfoCardGrid } from '@/shared/components/InfoCard'
import {
  SectionCard,
  StatusPill,
  EXECUTIVE_OUTLINE_BTN_CLASS,
} from '@/shared/components/executive'
import { cn } from '@/shared/utils'
import { formatPlatformTimestamp, HealthStatusPill } from '../../components'
import { usePlatformPageActions } from '../../layout/platform-page-context'
import { useMonitoringHealth } from '../hooks'

const getComponentIcon = (name: string): React.ElementType => {
  const key = name.toLowerCase()
  if (key.includes('postgres') || key.includes('db') || key.includes('database') || key.includes('prisma')) {
    return Database
  }
  if (key.includes('redis') || key.includes('cache')) return Zap
  if (key.includes('queue') || key.includes('bull') || key.includes('worker')) return Layers
  if (key.includes('map') || key.includes('geo')) return MapPin
  if (key.includes('pay') || key.includes('razor') || key.includes('stripe')) return CreditCard
  if (key.includes('sms') || key.includes('whatsapp') || key.includes('msg')) return MessageSquare
  if (key.includes('push') || key.includes('fcm') || key.includes('notif')) return Bell
  if (key.includes('mail') || key.includes('smtp')) return Mail
  if (key.includes('outbox') || key.includes('storage') || key.includes('disk')) return HardDrive
  return Server
}

const getLatencyTier = (
  latencyMs: number,
): { label: string; barClass: string; textClass: string; pct: number } => {
  if (latencyMs < 50) {
    return {
      label: 'Fast',
      barClass: 'bg-emerald-500',
      textClass: 'text-emerald-700 dark:text-emerald-400',
      pct: Math.max(12, Math.min(100, Math.round((latencyMs / 50) * 35))),
    }
  }
  if (latencyMs < 250) {
    return {
      label: 'Normal',
      barClass: 'bg-blue-500',
      textClass: 'text-blue-700 dark:text-blue-400',
      pct: Math.max(35, Math.min(78, Math.round((latencyMs / 250) * 78))),
    }
  }
  return {
    label: 'Slow',
    barClass: 'bg-amber-500',
    textClass: 'text-amber-700 dark:text-amber-400',
    pct: Math.max(78, Math.min(100, Math.round((latencyMs / 500) * 100))),
  }
}

export const HealthPage: React.FC = () => {
  const navigate = useNavigate()
  const { data, isLoading, isError, refetch, isFetching } = useMonitoringHealth()

  usePlatformPageActions(
    useMemo(
      () => (
        <div className="flex items-center gap-2">
          {data ? <HealthStatusPill status={data.overall} /> : null}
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
      [data, isFetching, refetch],
    ),
  )

  const components = data?.components ?? []
  const healthyCount = components.filter((c) => c.status === 'healthy').length
  const degradedCount = components.filter((c) => c.status === 'degraded').length
  const unhealthyCount = components.filter((c) => c.status === 'unhealthy').length
  const totalCount = components.length

  const overallVariant =
    data?.overall === 'healthy'
      ? 'green'
      : data?.overall === 'degraded'
        ? 'amber'
        : data?.overall === 'unhealthy'
          ? 'red'
          : 'blue'

  const healthyPct = totalCount > 0 ? (healthyCount / totalCount) * 100 : 0
  const degradedPct = totalCount > 0 ? (degradedCount / totalCount) * 100 : 0
  const unhealthyPct = totalCount > 0 ? (unhealthyCount / totalCount) * 100 : 0

  return (
    <div className="space-y-4">
      <InfoCardGrid cols={4} className="gap-3.5 w-full min-w-0">
        <InfoCard
          label="Overall Health"
          value={data ? data.overall.toUpperCase() : '—'}
          icon={Activity}
          variant={overallVariant}
          loading={isLoading}
          subtitle={data ? `Checked ${formatPlatformTimestamp(data.checkedAt)}` : 'Polling readiness'}
        />
        <InfoCard
          label="Healthy Services"
          value={healthyCount}
          icon={CheckCircle2}
          variant="green"
          loading={isLoading}
          subtitle={`Out of ${totalCount} monitored checks`}
        />
        <InfoCard
          label="Degraded Services"
          value={degradedCount}
          icon={AlertTriangle}
          variant={degradedCount > 0 ? 'amber' : 'blue'}
          loading={isLoading}
          subtitle={degradedCount > 0 ? 'Elevated latency detected' : 'Latency within threshold'}
        />
        <InfoCard
          label="Unhealthy Services"
          value={unhealthyCount}
          icon={XCircle}
          variant={unhealthyCount > 0 ? 'red' : 'green'}
          loading={isLoading}
          subtitle={unhealthyCount > 0 ? 'Immediate investigation needed' : 'No hard failures'}
        />
      </InfoCardGrid>

      {data && totalCount > 0 && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 px-5 py-4 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex-1 min-w-0 space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-[#1F2B6D] dark:text-white">
                  Readiness Ratio
                </span>
                <StatusPill
                  label={`${healthyCount}/${totalCount} Passing`}
                  tone={
                    unhealthyCount > 0 ? 'rose' : degradedCount > 0 ? 'amber' : 'emerald'
                  }
                  showDot={false}
                />
              </div>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                Probe: {formatPlatformTimestamp(data.checkedAt)}
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
              {healthyPct > 0 && (
                <div
                  className="bg-emerald-500 h-full transition-all"
                  style={{ width: `${healthyPct}%` }}
                />
              )}
              {degradedPct > 0 && (
                <div
                  className="bg-amber-500 h-full transition-all"
                  style={{ width: `${degradedPct}%` }}
                />
              )}
              {unhealthyPct > 0 && (
                <div
                  className="bg-rose-500 h-full transition-all"
                  style={{ width: `${unhealthyPct}%` }}
                />
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <button
              type="button"
              onClick={() => navigate('/platform/monitoring/performance')}
              className={EXECUTIVE_OUTLINE_BTN_CLASS}
            >
              <span>Performance</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => navigate('/platform/monitoring/alerts')}
              className={EXECUTIVE_OUTLINE_BTN_CLASS}
            >
              <span>Alerts</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      <SectionCard
        title="Service Readiness Matrix"
        subtitle={
          data
            ? `Last probe executed ${formatPlatformTimestamp(data.checkedAt)}`
            : 'Real-time readiness status across API, database, Redis, queues, and third-party adapters'
        }
        icon={<Server className="w-4 h-4" />}
        hideDividers
        className="rounded-2xl"
        headerRight={
          data ? (
            <div className="flex items-center gap-2">
              <StatusPill label={`${totalCount} Probes`} tone="blue" showDot={false} />
              <HealthStatusPill status={data.overall} />
            </div>
          ) : undefined
        }
        bodyClassName="p-5 pt-4"
      >
        {isError ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/20 dark:border-rose-900/50 p-4 text-xs font-semibold text-rose-700 dark:text-rose-300 flex items-center justify-between">
            <span>Failed to load readiness checks from monitoring endpoint.</span>
            <button
              type="button"
              onClick={() => void refetch()}
              className={EXECUTIVE_OUTLINE_BTN_CLASS}
            >
              Retry
            </button>
          </div>
        ) : isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-28 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 animate-pulse"
              />
            ))}
          </div>
        ) : components.length === 0 ? (
          <p className="text-xs text-slate-500 py-6 text-center">No health components reported.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {components.map((component) => {
              const Icon = getComponentIcon(component.name)
              const latencyTier =
                component.latencyMs !== undefined ? getLatencyTier(component.latencyMs) : null
              const isUnhealthy = component.status === 'unhealthy'
              const isDegraded = component.status === 'degraded'

              return (
                <div
                  key={component.name}
                  className={cn(
                    'rounded-2xl border p-4 flex flex-col justify-between gap-3 text-left transition-all hover:shadow-sm',
                    isUnhealthy
                      ? 'border-rose-200/90 dark:border-rose-900/50 bg-rose-50/30 dark:bg-rose-950/10'
                      : isDegraded
                        ? 'border-amber-200/90 dark:border-amber-900/50 bg-amber-50/30 dark:bg-amber-950/10'
                        : 'border-slate-200/90 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30',
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={cn(
                          'w-9 h-9 rounded-xl flex items-center justify-center shrink-0 shadow-2xs',
                          isUnhealthy
                            ? 'bg-rose-600 text-white'
                            : isDegraded
                              ? 'bg-amber-500 text-white'
                              : 'bg-[#1F2B6D] text-white',
                        )}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-bold text-[#1F2B6D] dark:text-white capitalize truncate">
                          {component.name}
                        </p>
                        <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                          {component.latencyMs !== undefined
                            ? `${component.latencyMs}ms · ${latencyTier?.label}`
                            : 'Readiness probe'}
                        </p>
                      </div>
                    </div>
                    <HealthStatusPill status={component.status} />
                  </div>

                  {latencyTier && (
                    <div className="space-y-1">
                      <div className="h-1.5 w-full rounded-full bg-slate-200/80 dark:bg-slate-700/60 overflow-hidden">
                        <div
                          className={cn('h-full rounded-full transition-all', latencyTier.barClass)}
                          style={{ width: `${latencyTier.pct}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {component.message && (
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed pt-2 border-t border-slate-200/70 dark:border-slate-700/60">
                      {component.message}
                    </p>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </SectionCard>
    </div>
  )
}

export default HealthPage
