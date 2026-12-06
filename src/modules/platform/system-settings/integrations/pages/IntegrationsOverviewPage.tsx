import React, { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Bell,
  CheckCircle2,
  CreditCard,
  Mail,
  MapPin,
  MessageSquare,
  Plug,
  RefreshCw,
} from 'lucide-react'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { Button } from '@/shared/components/ui/Button'
import { InfoCard, InfoCardGrid } from '@/shared/components/InfoCard'
import {
  EXECUTIVE_OUTLINE_BTN_CLASS,
  SectionCard,
  StatusPill,
} from '@/shared/components/executive'
import {
  ConfiguredBadge,
  HealthStatusBadge,
  SettingsError,
  SettingsLoading,
} from '@/modules/platform/system-settings/components'
import { useIntegrationsStatus } from '@/modules/platform/system-settings/hooks'
import { usePlatformPageActions } from '@/modules/platform/layout/platform-page-context'
import type { IntegrationHealthSnapshot } from '@/modules/platform/system-settings/types'
import { cn } from '@/shared/utils'

const INTEGRATION_ROUTES: Record<string, string> = {
  payment: '/platform/settings/integrations/payment',
  sms: '/platform/settings/integrations/sms',
  push: '/platform/settings/integrations/push',
  email: '/platform/settings/integrations/email',
  map: '/platform/settings/map',
  maps: '/platform/settings/map',
}

const INTEGRATION_ICONS: Record<string, React.ElementType> = {
  payment: CreditCard,
  sms: MessageSquare,
  push: Bell,
  email: Mail,
  map: MapPin,
  maps: MapPin,
}

export const IntegrationsOverviewPage: React.FC = () => {
  const navigate = useNavigate()
  const { data, isLoading, isError, refetch, isFetching } = useIntegrationsStatus()

  const rows: IntegrationHealthSnapshot[] = useMemo(
    () => data?.integrations ?? [],
    [data?.integrations],
  )
  const healthyCount = useMemo(
    () => rows.filter((i) => i.status === 'HEALTHY').length,
    [rows],
  )
  const configuredCount = useMemo(() => rows.filter((i) => i.configured).length, [rows])
  const totalFailures = useMemo(
    () => rows.reduce((sum, i) => sum + (i.recentFailureCount || 0), 0),
    [rows],
  )

  const headerActions = useMemo(() => {
    if (!data) return null
    return (
      <div className="flex items-center gap-2">
        <HealthStatusBadge status={data.overall} />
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
    )
  }, [data, isFetching, refetch])
  usePlatformPageActions(headerActions)

  const columns: DataTableColumn<IntegrationHealthSnapshot>[] = useMemo(
    () => [
      {
        key: 'integration',
        label: 'Integration',
        align: 'left',
        render: (val: string) => {
          const Icon = INTEGRATION_ICONS[val.toLowerCase()] ?? Plug
          return (
            <div className="flex items-center gap-2.5">
              <span className="w-7 h-7 rounded-lg bg-[#1F2B6D]/[0.07] dark:bg-slate-800 text-[#1F2B6D] dark:text-blue-400 flex items-center justify-center shrink-0">
                <Icon className="w-3.5 h-3.5" />
              </span>
              <span className="font-bold text-xs text-[#1F2B6D] dark:text-white capitalize">
                {val}
              </span>
            </div>
          )
        },
      },
      {
        key: 'provider',
        label: 'Active Provider',
        align: 'left',
        render: (val: string) => (
          <StatusPill label={val || 'none'} tone="indigo" showDot={false} className="font-mono" />
        ),
      },
      {
        key: 'status',
        label: 'Health Status',
        align: 'center',
        render: (val: IntegrationHealthSnapshot['status']) => <HealthStatusBadge status={val} />,
      },
      {
        key: 'configured',
        label: 'Configuration',
        align: 'center',
        render: (val: boolean) => <ConfiguredBadge configured={val} />,
      },
      {
        key: 'p95ResponseTimeMs',
        label: 'P95 Latency',
        align: 'center',
        render: (val: number | null, row: IntegrationHealthSnapshot) => (
          <div className="inline-flex items-center gap-1.5">
            <span className="font-mono text-xs font-semibold text-[#1F2B6D] dark:text-slate-200">
              {val != null ? `${val} ms` : '—'}
            </span>
            {row.recentFailureCount > 0 && (
              <StatusPill label={`${row.recentFailureCount} err`} tone="rose" showDot={false} />
            )}
          </div>
        ),
      },
      {
        key: 'message',
        label: 'Diagnostic',
        align: 'left',
        render: (val: string) => (
          <span className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 max-w-xs">
            {val || 'No diagnostic message'}
          </span>
        ),
      },
      {
        key: 'actions',
        label: 'Actions',
        align: 'right',
        render: (_val: unknown, row: IntegrationHealthSnapshot) => (
          <div
            className="inline-flex items-center justify-end"
            onClick={(e) => e.stopPropagation()}
          >
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                const path = INTEGRATION_ROUTES[row.integration.toLowerCase()]
                if (path) navigate(path)
              }}
              icon={<ArrowRight className="w-3.5 h-3.5" />}
            >
              Configure
            </Button>
          </div>
        ),
      },
    ],
    [navigate],
  )

  if (isLoading) return <SettingsLoading />
  if (isError || !data) return <SettingsError />

  return (
    <div className="space-y-4">
      <InfoCardGrid cols={4} className="gap-3.5 w-full min-w-0">
        <InfoCard
          label="Overall Health"
          value={data.overall}
          icon={Activity}
          variant="blue"
          subtitle="Composite readiness status"
        />
        <InfoCard
          label="Configured Providers"
          value={`${configuredCount} / ${rows.length}`}
          icon={Plug}
          variant="blue"
          subtitle="Credentials stored"
        />
        <InfoCard
          label="Healthy Adapters"
          value={healthyCount}
          icon={CheckCircle2}
          variant="blue"
          subtitle="Passing health check"
        />
        <InfoCard
          label="Recent Failures"
          value={totalFailures}
          icon={AlertTriangle}
          variant="blue"
          subtitle={totalFailures === 0 ? 'All channels stable' : 'Requires adapter attention'}
        />
      </InfoCardGrid>

      <SectionCard
        title="External Integration Providers"
        subtitle="Select any channel below to manage provider credentials, routing options, and run live connection probes."
        icon={<Plug className="w-4 h-4" />}
        hideDividers
        className="rounded-2xl"
        headerRight={
          <StatusPill label={`${rows.length} Channels`} tone="blue" showDot={false} />
        }
        bodyClassName="p-0"
      >
        <DataTable
          columns={columns}
          data={rows}
          rowIdKey="integration"
          pageSizeOptions={[20]}
          hideToolbar
          hidePagination
          compact
          onRowClick={(row) => {
            const path = INTEGRATION_ROUTES[row.integration.toLowerCase()]
            if (path) navigate(path)
          }}
          resultLabel="integrations"
          emptyState={{
            title: 'No integrations reported',
            description: 'Integration provider checks will appear here.',
          }}
        />
      </SectionCard>
    </div>
  )
}

export default IntegrationsOverviewPage
