import React, { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BellRing, CheckCircle, Clock, Eye, ShieldAlert } from 'lucide-react'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { InfoCard, InfoCardGrid } from '@/shared/components/InfoCard'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import {
  ExecutiveFilterBar,
  ExecutivePageHeader,
  ExecutiveSearchInput,
  PillTabs,
  SectionCard,
  StatusPill,
  EXECUTIVE_OUTLINE_BTN_CLASS,
  EXECUTIVE_PAGE_WRAPPER_CLASS,
  formatExecutiveTimestamp,
  formatStatusLabel,
  type ExecutiveTabItem,
  type StatusPillTone,
} from '@/shared/components/executive'
import { useSOSAlerts } from '../../hooks'
import { SosDetailsDrawer, SosSeverityBadge, SosTimer } from '../components'
import type { SOSAlert } from '../types'

const getSosStatusTone = (status: string): StatusPillTone => {
  if (status === 'resolved') return 'emerald'
  if (status === 'acknowledged') return 'amber'
  return 'rose'
}

export const SosMonitorPage: React.FC = () => {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [activeTab, setActiveTab] = useState<'open' | 'acknowledged' | 'resolved'>('open')
  const [selectedAlert, setSelectedAlert] = useState<SOSAlert | null>(null)
  const [lastUpdated, setLastUpdated] = useState(() => formatExecutiveTimestamp())

  const { data, isLoading, isFetching, isError, refetch } = useSOSAlerts({ search })
  const allAlerts = data?.data || []

  const handleRefresh = async () => {
    await refetch()
    setLastUpdated(formatExecutiveTimestamp())
  }

  const openAlerts = useMemo(
    () => allAlerts.filter((a) => a.status === 'open' || a.status === 'escalated'),
    [allAlerts],
  )
  const ackAlerts = useMemo(
    () => allAlerts.filter((a) => a.status === 'acknowledged'),
    [allAlerts],
  )
  const resolvedTodayAlerts = useMemo(() => {
    const startOfToday = new Date()
    startOfToday.setHours(0, 0, 0, 0)
    return allAlerts.filter(
      (a) =>
        a.status === 'resolved' && new Date(a.updatedAt).getTime() >= startOfToday.getTime(),
    )
  }, [allAlerts])

  const alerts =
    activeTab === 'open'
      ? openAlerts
      : activeTab === 'acknowledged'
        ? ackAlerts
        : resolvedTodayAlerts

  const criticalCount = useMemo(
    () => allAlerts.filter((a) => a.priority === 'critical' && a.status !== 'resolved').length,
    [allAlerts],
  )

  const columns: DataTableColumn<SOSAlert>[] = [
    {
      key: 'id',
      label: 'Incident ID',
      align: 'left',
      render: (val: string) => (
        <span className="font-mono font-bold text-[#1F2B6D] dark:text-blue-400 text-xs">{val}</span>
      ),
    },
    {
      key: 'rideId',
      label: 'Ride ID',
      align: 'left',
      render: (val: string) => (
        <button
          type="button"
          onClick={() => navigate(`/operations/ride-monitor/${val}`)}
          className="font-mono font-semibold text-xs text-[#1F2B6D] dark:text-blue-400 hover:underline cursor-pointer"
        >
          #{val}
        </button>
      ),
    },
    {
      key: 'riderName',
      label: 'Rider / Passenger',
      align: 'left',
      render: (val: string) => (
        <span className="font-semibold text-[#1F2B6D] dark:text-white text-xs">{val}</span>
      ),
    },
    {
      key: 'driverName',
      label: 'Driver / Vehicle',
      align: 'left',
      render: (val: string, row) => (
        <div className="space-y-0.5 text-left text-xs">
          <div className="font-semibold text-[#1F2B6D] dark:text-white">{val}</div>
          <div className="text-[11px] font-mono text-slate-500 uppercase">{row.vehiclePlate}</div>
        </div>
      ),
    },
    {
      key: 'priority',
      label: 'Severity',
      align: 'center',
      render: (val: SOSAlert['priority']) => <SosSeverityBadge priority={val} />,
    },
    {
      key: 'status',
      label: 'Status',
      align: 'center',
      render: (val: string) => (
        <StatusPill
          label={formatStatusLabel(val)}
          tone={getSosStatusTone(val)}
          pulse={val === 'open' || val === 'escalated'}
        />
      ),
    },
    {
      key: 'timeRaised',
      label: 'Elapsed Time',
      align: 'center',
      render: (val: string, row) => <SosTimer timeRaised={val} status={row.status} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (_, row) => (
        <button
          type="button"
          onClick={() => setSelectedAlert(row)}
          className={EXECUTIVE_OUTLINE_BTN_CLASS}
        >
          <Eye className="w-3.5 h-3.5" />
          <span>
            {row.status === 'open' || row.status === 'escalated'
              ? 'Investigate'
              : row.status === 'acknowledged'
                ? 'Resolve'
                : 'View Logs'}
          </span>
        </button>
      ),
    },
  ]

  const tabs: ExecutiveTabItem[] = [
    { id: 'open', label: 'Open Alerts', count: openAlerts.length, icon: BellRing },
    { id: 'acknowledged', label: 'Acknowledged', count: ackAlerts.length, icon: Clock },
    { id: 'resolved', label: 'Resolved Today', count: resolvedTodayAlerts.length, icon: CheckCircle },
  ]

  return (
    <PageWrapper className={EXECUTIVE_PAGE_WRAPPER_CLASS}>
      <ExecutivePageHeader
        title="SOS Monitoring Center"
        description="Live incident logs, dispatch responses, and operator acknowledgement tracking."
        liveIndicator
        lastUpdated={lastUpdated}
        onRefresh={() => void handleRefresh()}
        isRefreshing={isFetching}
      />

      <InfoCardGrid cols={4}>
        <InfoCard
          label="Active Alerts"
          value={openAlerts.length}
          icon={BellRing}
          variant={openAlerts.length > 0 ? 'red' : 'blue'}
          subtitle="Live emergencies"
        />
        <InfoCard
          label="Acknowledged"
          value={ackAlerts.length}
          icon={Clock}
          variant="blue"
          subtitle="Under investigation"
        />
        <InfoCard
          label="Critical Unresolved"
          value={criticalCount}
          icon={ShieldAlert}
          variant={criticalCount > 0 ? 'red' : 'blue'}
          subtitle="Priority escalations"
        />
        <InfoCard
          label="Resolved Today"
          value={resolvedTodayAlerts.length}
          icon={CheckCircle}
          variant="green"
          subtitle="Handled safely"
        />
      </InfoCardGrid>

      <PillTabs
        tabs={tabs}
        activeTab={activeTab}
        onChange={(id) => setActiveTab(id as 'open' | 'acknowledged' | 'resolved')}
      />

      <ExecutiveFilterBar hasActiveFilters={Boolean(search.trim())} onReset={() => setSearch('')}>
        <ExecutiveSearchInput
          label="Search SOS Alerts"
          value={search}
          onChange={setSearch}
          placeholder="Search Incident ID, Ride ID, Rider, or Driver..."
          className="lg:col-span-12"
        />
      </ExecutiveFilterBar>

      <SectionCard
        title={`SOS ALERT QUEUE (${alerts.length})`}
        subtitle="Select an incident to inspect telemetry or record acknowledgement."
        icon={<ShieldAlert className="w-[18px] h-[18px]" strokeWidth={2} />}
      >
        <DataTable
          columns={columns}
          data={alerts}
          compact={true}
          isLoading={isLoading}
          isError={isError}
          onRetry={() => void refetch()}
          selectable={false}
          hideToolbar={true}
          className="border-0 shadow-none rounded-none bg-transparent"
          resultLabel="alerts"
        />
      </SectionCard>

      {selectedAlert && (
        <SosDetailsDrawer
          alert={selectedAlert}
          onClose={() => {
            setSelectedAlert(null)
            void handleRefresh()
          }}
        />
      )}
    </PageWrapper>
  )
}

export default SosMonitorPage
