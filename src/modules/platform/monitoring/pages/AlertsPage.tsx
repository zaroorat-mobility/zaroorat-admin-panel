import React, { useMemo, useState } from 'react'
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Clock,
  Eye,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react'
import { ConfirmationModal } from '@/shared/components/ConfirmationModal'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { InfoCard, InfoCardGrid } from '@/shared/components/InfoCard'
import { SuccessModal } from '@/shared/components/SuccessModal'
import { useToast } from '@/shared/context/toast'
import {
  DetailsModal,
  ExecutiveDetailsKpiCard,
  ExecutiveFilterBar,
  ExecutiveFilterSelect,
  ExecutiveSearchInput,
  SectionCard,
  SpecList,
  SpecRow,
  StatusPill,
  EXECUTIVE_OUTLINE_BTN_CLASS,
  EXECUTIVE_PRIMARY_BTN_CLASS,
} from '@/shared/components/executive'
import { cn } from '@/shared/utils'
import {
  formatPlatformTimestamp,
  InlineSegmentFilter,
  SeverityStatusPill,
  type InlineSegmentOption,
} from '../../components'
import { usePlatformPageActions } from '../../layout/platform-page-context'
import { useAckMonitoringAlert, useMonitoringAlerts } from '../hooks'
import type { AlertSeverity, MonitoringAlert } from '../types'

type AlertTab = 'all' | 'open' | 'critical' | 'acknowledged'

export const AlertsPage: React.FC = () => {
  const { error } = useToast()
  const [activeTab, setActiveTab] = useState<AlertTab>('all')
  const [severityFilter, setSeverityFilter] = useState<'all' | AlertSeverity>('all')
  const [search, setSearch] = useState('')
  const [detailAlert, setDetailAlert] = useState<MonitoringAlert | null>(null)
  const [ackTarget, setAckTarget] = useState<MonitoringAlert | null>(null)
  const [successNotice, setSuccessNotice] = useState<{ title: string; message: string } | null>(
    null,
  )

  const { data = [], isLoading, isError, refetch, isFetching } = useMonitoringAlerts()
  const ackMutation = useAckMonitoringAlert()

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

  const openCount = useMemo(() => data.filter((a) => !a.acknowledged).length, [data])
  const ackCount = data.length - openCount
  const criticalOpenCount = useMemo(
    () => data.filter((a) => a.severity === 'critical' && !a.acknowledged).length,
    [data],
  )

  const filteredAlerts = useMemo(() => {
    const q = search.trim().toLowerCase()
    return data.filter((a) => {
      if (activeTab === 'open' && a.acknowledged) return false
      if (activeTab === 'acknowledged' && !a.acknowledged) return false
      if (activeTab === 'critical' && (a.severity !== 'critical' || a.acknowledged)) return false
      if (severityFilter !== 'all' && a.severity !== severityFilter) return false
      if (q) {
        const hit =
          a.title.toLowerCase().includes(q) ||
          a.message.toLowerCase().includes(q) ||
          a.source.toLowerCase().includes(q)
        if (!hit) return false
      }
      return true
    })
  }, [data, activeTab, severityFilter, search])

  const handleConfirmAck = () => {
    if (!ackTarget) return
    const target = ackTarget
    ackMutation.mutate(target.id, {
      onSuccess: () => {
        setAckTarget(null)
        setSuccessNotice({
          title: 'Alert Acknowledged',
          message: `"${target.title}" has been marked as acknowledged.`,
        })
      },
      onError: (err) => {
        setAckTarget(null)
        error(
          'Acknowledge Failed',
          err instanceof Error ? err.message : 'Unable to acknowledge alert. Please try again.',
        )
      },
    })
  }

  const columns: DataTableColumn<MonitoringAlert>[] = useMemo(
    () => [
      {
        key: 'severity',
        label: 'Severity',
        align: 'center',
        render: (val: AlertSeverity) => <SeverityStatusPill severity={val} />,
      },
      {
        key: 'title',
        label: 'Alert & Details',
        align: 'left',
        render: (val: string, row) => (
          <div className="max-w-md text-left">
            <p className="font-bold text-xs text-[#1F2B6D] dark:text-white">{val}</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5">
              {row.message}
            </p>
          </div>
        ),
      },
      {
        key: 'source',
        label: 'Source',
        align: 'left',
        render: (val: string) => (
          <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-200">
            {val}
          </span>
        ),
      },
      {
        key: 'acknowledged',
        label: 'Status',
        align: 'center',
        render: (val: boolean) => (
          <StatusPill
            label={val ? 'Acknowledged' : 'Open'}
            tone={val ? 'emerald' : 'amber'}
            pulse={!val}
          />
        ),
      },
      {
        key: 'id',
        label: 'Actions',
        align: 'right',
        render: (_val: string, row) => (
          <div
            className="flex items-center justify-end gap-1.5"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setDetailAlert(row)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[#1F2B6D] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition shadow-2xs cursor-pointer"
            >
              <Eye className="w-3 h-3" />
              <span>View</span>
            </button>
            {!row.acknowledged && (
              <button
                type="button"
                disabled={ackMutation.isPending}
                onClick={() => setAckTarget(row)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-[#1F2B6D] hover:bg-[#182258] text-white shadow-2xs transition cursor-pointer disabled:opacity-50"
              >
                <CheckCircle2 className="w-3 h-3" />
                <span>Acknowledge</span>
              </button>
            )}
          </div>
        ),
      },
    ],
    [ackMutation.isPending],
  )

  const segmentOptions: InlineSegmentOption<AlertTab>[] = [
    { id: 'all', label: 'All Alerts', count: data.length },
    { id: 'open', label: 'Open', count: openCount, dotTone: 'amber' },
    { id: 'critical', label: 'Critical Open', count: criticalOpenCount, dotTone: 'rose' },
    { id: 'acknowledged', label: 'Acknowledged', count: ackCount, dotTone: 'emerald' },
  ]

  const hasFilters = Boolean(search.trim() || severityFilter !== 'all' || activeTab !== 'all')

  return (
    <div className="space-y-4">
      <InfoCardGrid cols={4} className="gap-3.5 w-full min-w-0">
        <InfoCard
          label="Total Alerts"
          value={data.length}
          icon={Bell}
          variant="blue"
          loading={isLoading}
          subtitle="Active monitoring rules"
        />
        <InfoCard
          label="Open Alerts"
          value={openCount}
          icon={AlertTriangle}
          variant={openCount > 0 ? 'amber' : 'green'}
          loading={isLoading}
          subtitle={openCount > 0 ? 'Awaiting acknowledgment' : 'Queue cleared'}
        />
        <InfoCard
          label="Critical Unacked"
          value={criticalOpenCount}
          icon={ShieldAlert}
          variant={criticalOpenCount > 0 ? 'red' : 'green'}
          loading={isLoading}
          subtitle={criticalOpenCount > 0 ? 'Requires operator attention' : 'No unacked criticals'}
        />
        <InfoCard
          label="Acknowledged"
          value={ackCount}
          icon={CheckCircle2}
          variant="green"
          loading={isLoading}
          subtitle="Triaged by team"
        />
      </InfoCardGrid>

      <ExecutiveFilterBar
        hasActiveFilters={hasFilters}
        onReset={() => {
          setSearch('')
          setSeverityFilter('all')
          setActiveTab('all')
        }}
      >
        <ExecutiveSearchInput
          label="Search"
          value={search}
          onChange={setSearch}
          placeholder="Search alert title, message, or source..."
          className="lg:col-span-8"
        />
        <ExecutiveFilterSelect
          label="Severity"
          value={severityFilter}
          onChange={(v) => setSeverityFilter(v as 'all' | AlertSeverity)}
          options={[
            { value: 'all', label: 'All severities' },
            { value: 'critical', label: 'Critical' },
            { value: 'operational', label: 'Operational' },
            { value: 'business', label: 'Business' },
          ]}
          className="lg:col-span-4"
        />
      </ExecutiveFilterBar>

      <SectionCard
        title={`System Alerts (${filteredAlerts.length})`}
        subtitle="Derived alerts from readiness checks, queue backlogs, outbox status, and API error rates"
        icon={<Bell className="w-4 h-4" />}
        hideDividers
        className="rounded-2xl"
        headerRight={
          <InlineSegmentFilter
            options={segmentOptions}
            value={activeTab}
            onChange={(tab) => setActiveTab(tab)}
          />
        }
        bodyClassName="p-0"
      >
        <DataTable
          columns={columns}
          data={filteredAlerts}
          isLoading={isLoading}
          isError={isError}
          onRetry={() => void refetch()}
          onRowClick={(row) => setDetailAlert(row)}
          hideToolbar
          compact
          resultLabel="alerts"
          emptyState={{
            title: 'No alerts found',
            description: hasFilters
              ? 'No alerts match the selected filter criteria.'
              : 'All system monitors are currently nominal.',
          }}
        />
      </SectionCard>

      <DetailsModal
        isOpen={Boolean(detailAlert)}
        onClose={() => setDetailAlert(null)}
        badge={<Bell className="w-4 h-4" />}
        title={detailAlert?.title || 'Alert Details'}
        subtitle={
          detailAlert ? `Created ${formatPlatformTimestamp(detailAlert.createdAt)}` : undefined
        }
        statusBadges={
          detailAlert
            ? [
                {
                  label: detailAlert.severity.toUpperCase(),
                  tone:
                    detailAlert.severity === 'critical'
                      ? 'rose'
                      : detailAlert.severity === 'operational'
                        ? 'amber'
                        : 'blue',
                },
                {
                  label: detailAlert.acknowledged ? 'Acknowledged' : 'Open',
                  tone: detailAlert.acknowledged ? 'emerald' : 'amber',
                },
              ]
            : []
        }
        footerActions={
          detailAlert && !detailAlert.acknowledged ? (
            <button
              type="button"
              onClick={() => {
                const target = detailAlert
                setDetailAlert(null)
                setAckTarget(target)
              }}
              className={EXECUTIVE_PRIMARY_BTN_CLASS}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Acknowledge Alert</span>
            </button>
          ) : undefined
        }
      >
        {detailAlert && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <ExecutiveDetailsKpiCard
                highlighted
                mono={false}
                icon={<ShieldAlert className="w-3.5 h-3.5" />}
                label="Severity"
                value={detailAlert.severity.toUpperCase()}
              />
              <ExecutiveDetailsKpiCard
                mono={false}
                icon={<Bell className="w-3.5 h-3.5" />}
                label="Source"
                value={detailAlert.source}
              />
              <ExecutiveDetailsKpiCard
                mono={false}
                icon={<Clock className="w-3.5 h-3.5" />}
                label="Triggered"
                value={formatPlatformTimestamp(detailAlert.createdAt)}
              />
            </div>
            <SpecList>
              <SpecRow label="Message" value={detailAlert.message} highlight />
              {detailAlert.acknowledged && (
                <>
                  <SpecRow
                    label="Acknowledged At"
                    value={formatPlatformTimestamp(detailAlert.acknowledgedAt)}
                  />
                  <SpecRow label="Acknowledged By" value={detailAlert.acknowledgedBy || '—'} />
                </>
              )}
            </SpecList>
          </>
        )}
      </DetailsModal>

      <ConfirmationModal
        isOpen={Boolean(ackTarget)}
        title="Acknowledge System Alert?"
        description="Marking this alert as acknowledged records that an operator has reviewed the underlying issue."
        itemName={ackTarget?.title}
        confirmText="Acknowledge"
        variant="info"
        loading={ackMutation.isPending}
        onConfirm={handleConfirmAck}
        onCancel={() => setAckTarget(null)}
      />

      <SuccessModal
        isOpen={Boolean(successNotice)}
        onClose={() => setSuccessNotice(null)}
        title={successNotice?.title}
        message={successNotice?.message}
        primaryButtonText="Done"
      />
    </div>
  )
}

export default AlertsPage
