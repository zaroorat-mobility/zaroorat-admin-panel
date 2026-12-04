import React, { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  BellRing,
  CheckCircle,
  Clock,
  Eye,
  FileWarning,
  MapPin,
  PackageSearch,
  ShieldAlert,
} from 'lucide-react'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { useAuthStore } from '@/store/auth.store'
import { hasPermission } from '@/infrastructure/permissions'
import { InfoCard, InfoCardGrid } from '@/shared/components/InfoCard'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { ConfirmationModal } from '@/shared/components/ConfirmationModal'
import { SuccessModal } from '@/shared/components/SuccessModal'
import {
  ExecutiveFilterBar,
  ExecutiveFilterSelect,
  ExecutivePageHeader,
  ExecutiveSearchInput,
  PillTabs,
  SectionCard,
  EXECUTIVE_OUTLINE_BTN_CLASS,
  EXECUTIVE_PAGE_WRAPPER_CLASS,
  formatExecutiveTimestamp,
  type ExecutiveTabItem,
} from '@/shared/components/executive'
import {
  useAcknowledgeIncident,
  useAddIncidentNote,
  useEscalateIncident,
  useIncident,
  useIncidents,
  useResolveIncident,
} from '../../hooks'
import type { BackendSafetyIncidentListItem } from '../../api'
import {
  SafetyEscalateModal,
  SafetyIncidentDetailsModal,
  SafetyNoteModal,
  SafetyResolveModal,
  SafetySeverityPill,
  SafetyStatusPill,
  SafetyTypePill,
} from '../components'

type SafetyTypeTab = 'all' | 'SOS' | 'ACCIDENT' | 'MISCONDUCT' | 'LOST_FOUND'

export const SafetyCenterPage: React.FC = () => {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const canWriteSafety = hasPermission(user, 'operations:write') || hasPermission(user, 'safety:write')
  const [activeType, setActiveType] = useState<SafetyTypeTab>('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [refreshInterval, setRefreshInterval] = useState<number>(15000)
  const [lastUpdated, setLastUpdated] = useState(() => formatExecutiveTimestamp())

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [ackTargetId, setAckTargetId] = useState<string | null>(null)
  const [isResolveOpen, setIsResolveOpen] = useState(false)
  const [isEscalateOpen, setIsEscalateOpen] = useState(false)
  const [isNoteOpen, setIsNoteOpen] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [successNotice, setSuccessNotice] = useState<{
    title: string
    message: string
  } | null>(null)

  const {
    data: incidentsRes,
    isLoading,
    isFetching,
    isError,
    refetch,
  } = useIncidents(
    {
      type: activeType === 'all' ? undefined : activeType,
      status: statusFilter === 'all' ? undefined : statusFilter,
      search: search || undefined,
      limit: 50,
    },
    { refetchInterval: refreshInterval > 0 ? refreshInterval : false },
  )

  const {
    data: incidentDetail,
    isLoading: isLoadingDetail,
    refetch: refetchDetail,
  } = useIncident(selectedId || '')

  const { mutate: acknowledgeIncident, isPending: isAcknowledging } = useAcknowledgeIncident()
  const { mutate: resolveIncident, isPending: isResolving } = useResolveIncident()
  const { mutate: escalateIncident, isPending: isEscalating } = useEscalateIncident()
  const { mutate: addIncidentNote, isPending: isAddingNote } = useAddIncidentNote()

  const incidents = incidentsRes?.data || []

  const handleRefresh = async () => {
    await Promise.allSettled([refetch(), selectedId ? refetchDetail() : Promise.resolve()])
    setLastUpdated(formatExecutiveTimestamp())
  }

  const criticalOpenCount = useMemo(
    () =>
      incidents.filter(
        (i) => i.severity === 'CRITICAL' && i.status !== 'RESOLVED' && i.status !== 'CLOSED',
      ).length,
    [incidents],
  )
  const unackCount = useMemo(
    () => incidents.filter((i) => i.status === 'OPEN').length,
    [incidents],
  )
  const investigatingCount = useMemo(
    () => incidents.filter((i) => i.status === 'ACKNOWLEDGED' || i.status === 'INVESTIGATING').length,
    [incidents],
  )
  const resolvedCount = useMemo(
    () => incidents.filter((i) => i.status === 'RESOLVED' || i.status === 'CLOSED').length,
    [incidents],
  )

  const handleConfirmAcknowledge = () => {
    if (!ackTargetId || !canWriteSafety) return
    const targetId = ackTargetId
    setActionError(null)
    acknowledgeIncident(
      { id: targetId, notes: 'Acknowledged via Operations Safety Center' },
      {
        onSuccess: () => {
          setAckTargetId(null)
          void handleRefresh()
          setSuccessNotice({
            title: 'Incident Acknowledged',
            message: 'Emergency alert status moved to Acknowledged and response clock recorded.',
          })
        },
        onError: (err) => {
          setAckTargetId(null)
          setActionError(err instanceof Error ? err.message : 'Failed to acknowledge safety incident.')
        },
      },
    )
  }

  const handleResolveSubmit = (payload: { resolutionType: string; resolutionNotes: string }) => {
    if (!selectedId || !canWriteSafety) return
    setActionError(null)
    resolveIncident(
      { id: selectedId, ...payload },
      {
        onSuccess: () => {
          setIsResolveOpen(false)
          void handleRefresh()
          setSuccessNotice({
            title: 'Safety Incident Resolved',
            message: 'Resolution outcome saved and safety incident closed.',
          })
        },
        onError: (err) => {
          setActionError(err instanceof Error ? err.message : 'Failed to resolve safety incident.')
        },
      },
    )
  }

  const handleEscalateSubmit = (payload: { severity: string; notes: string }) => {
    if (!selectedId || !canWriteSafety) return
    setActionError(null)
    escalateIncident(
      { id: selectedId, severity: payload.severity, notes: payload.notes },
      {
        onSuccess: () => {
          setIsEscalateOpen(false)
          void handleRefresh()
          setSuccessNotice({
            title: 'Incident Escalated',
            message: `Incident severity updated to ${payload.severity}.`,
          })
        },
        onError: (err) => {
          setActionError(err instanceof Error ? err.message : 'Failed to escalate safety incident.')
        },
      },
    )
  }

  const handleNoteSubmit = (notes: string) => {
    if (!selectedId || !canWriteSafety) return
    setActionError(null)
    addIncidentNote(
      { id: selectedId, notes },
      {
        onSuccess: () => {
          setIsNoteOpen(false)
          void handleRefresh()
          setSuccessNotice({
            title: 'Investigation Note Added',
            message: 'Telemetry check / call outreach log appended to the incident timeline.',
          })
        },
        onError: (err) => {
          setActionError(err instanceof Error ? err.message : 'Failed to append investigation note.')
        },
      },
    )
  }

  const columns: DataTableColumn<BackendSafetyIncidentListItem>[] = [
    {
      key: 'incidentNumber',
      label: 'Incident',
      sortable: true,
      align: 'left',
      render: (val: string, row) => (
        <div className="space-y-0.5 text-left">
          <span className="font-mono font-bold text-[#1F2B6D] dark:text-blue-400 text-xs">
            {val || `#${row.id.slice(0, 8)}`}
          </span>
          {row.ride?.rideCode && (
            <div className="text-[10px] font-mono text-slate-500">Ride {row.ride.rideCode}</div>
          )}
        </div>
      ),
    },
    {
      key: 'type',
      label: 'Type',
      align: 'center',
      render: (val: string) => <SafetyTypePill type={val} />,
    },
    {
      key: 'severity',
      label: 'Severity',
      align: 'center',
      render: (val: string) => <SafetySeverityPill severity={val} />,
    },
    {
      key: 'reporter',
      label: 'Reporter',
      align: 'left',
      render: (_, row) => (
        <div className="space-y-0.5 text-left text-xs">
          <div className="font-semibold text-[#1F2B6D] dark:text-white">
            {row.reporter?.fullName || 'Unknown'}
          </div>
          {row.reporter?.phone && (
            <div className="font-mono text-[11px] text-slate-500">{row.reporter.phone}</div>
          )}
        </div>
      ),
    },
    {
      key: 'locationAddress',
      label: 'Location & Summary',
      align: 'left',
      render: (val: string | null | undefined, row) => (
        <div className="max-w-xs space-y-0.5 text-left text-xs">
          <div className="flex items-center gap-1 font-medium text-slate-700 dark:text-slate-200 truncate">
            <MapPin className="w-3 h-3 text-rose-500 shrink-0" />
            <span className="truncate">{val || 'GPS pending'}</span>
          </div>
          {row.description && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {row.description}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      align: 'center',
      render: (val: string) => <SafetyStatusPill status={val} />,
    },
    {
      key: 'createdAt',
      label: 'Reported At',
      sortable: true,
      align: 'left',
      render: (val: string) => (
        <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
          {new Date(val).toLocaleString('en-IN')}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (_, row) => (
        <div className="flex items-center justify-end gap-2" onClick={(e) => e.stopPropagation()}>
          {canWriteSafety && row.status === 'OPEN' && (
            <button
              type="button"
              onClick={() => setAckTargetId(row.id)}
              className="px-2.5 py-1 text-[11px] font-semibold rounded-md bg-amber-600 hover:bg-amber-700 text-white transition cursor-pointer"
            >
              Ack
            </button>
          )}
          <button
            type="button"
            onClick={() => setSelectedId(row.id)}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-md border border-slate-200 dark:border-slate-700 text-[#1F2B6D] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
          >
            <Eye className="w-3 h-3" />
            <span>Inspect</span>
          </button>
        </div>
      ),
    },
  ]

  const tabs: ExecutiveTabItem[] = [
    { id: 'all', label: 'All Incidents', icon: ShieldAlert },
    { id: 'SOS', label: 'SOS Alarms', icon: BellRing },
    { id: 'ACCIDENT', label: 'Road Mishaps', icon: AlertTriangle },
    { id: 'MISCONDUCT', label: 'Misconduct', icon: FileWarning },
    { id: 'LOST_FOUND', label: 'Lost & Found', icon: PackageSearch },
  ]

  const hasFilters = Boolean(search.trim() || statusFilter !== 'all')

  return (
    <PageWrapper className={EXECUTIVE_PAGE_WRAPPER_CLASS}>
      <ExecutivePageHeader
        title="Safety & Emergency Response Center"
        description="Unified SOS alarms, road mishaps, misconduct escalations, and real-time dispatch intervention."
        liveIndicator={refreshInterval > 0}
        lastUpdated={lastUpdated}
        onRefresh={() => void handleRefresh()}
        isRefreshing={isFetching}
        actions={
          <select
            aria-label="Polling Interval"
            value={refreshInterval}
            onChange={(e) => setRefreshInterval(Number(e.target.value))}
            className={`${EXECUTIVE_OUTLINE_BTN_CLASS} pr-3`}
          >
            <option value={5000}>Poll: 5s</option>
            <option value={15000}>Poll: 15s</option>
            <option value={30000}>Poll: 30s</option>
            <option value={60000}>Poll: 60s</option>
            <option value={0}>Poll: Manual</option>
          </select>
        }
      />

      {actionError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 px-4 py-3 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between gap-3"
        >
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="font-semibold underline cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      <InfoCardGrid cols={4}>
        <InfoCard
          label="Critical SOS Alarms"
          value={criticalOpenCount}
          icon={BellRing}
          variant="blue"
          subtitle="Immediate escalation priority"
        />
        <InfoCard
          label="Unacknowledged Alerts"
          value={unackCount}
          icon={AlertTriangle}
          variant="blue"
          subtitle="Awaiting dispatcher pickup"
        />
        <InfoCard
          label="Investigating / Dispatched"
          value={investigatingCount}
          icon={Clock}
          variant="blue"
          subtitle="Active safety follow-up"
        />
        <InfoCard
          label="Resolved Incidents"
          value={resolvedCount}
          icon={CheckCircle}
          variant="blue"
          subtitle="Safely closed tickets"
        />
      </InfoCardGrid>

      <PillTabs
        tabs={tabs}
        activeTab={activeType}
        onChange={(id) => setActiveType(id as SafetyTypeTab)}
      />

      <ExecutiveFilterBar
        hasActiveFilters={hasFilters}
        onReset={() => {
          setSearch('')
          setStatusFilter('all')
        }}
      >
        <ExecutiveFilterSelect
          label="Incident Status"
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { value: 'all', label: 'All Statuses' },
            { value: 'OPEN', label: 'Open (Unacknowledged)' },
            { value: 'ACKNOWLEDGED', label: 'Acknowledged' },
            { value: 'INVESTIGATING', label: 'Investigating' },
            { value: 'RESOLVED', label: 'Resolved' },
            { value: 'CLOSED', label: 'Closed' },
          ]}
          className="lg:col-span-4"
        />
        <ExecutiveSearchInput
          label="Search Incidents"
          value={search}
          onChange={setSearch}
          placeholder="Search incident code, reporter name, phone, or ride ID..."
          className="lg:col-span-8"
        />
      </ExecutiveFilterBar>

      <SectionCard
        title={`SAFETY & SOS INCIDENTS (${incidents.length})`}
        subtitle="Click any incident to open telemetry, GPS coordinates, and emergency response actions."
        icon={<ShieldAlert className="w-[18px] h-[18px]" strokeWidth={2} />}
      >
        <DataTable
          columns={columns}
          data={incidents}
          compact={true}
          isLoading={isLoading}
          isError={isError}
          onRetry={() => void refetch()}
          selectable={false}
          hideToolbar={true}
          className="border-0 shadow-none rounded-none bg-transparent"
          onRowClick={(row) => setSelectedId(row.id)}
          resultLabel="incidents"
          pageSizeOptions={[5, 10, 25, 50]}
        />
      </SectionCard>

      <SafetyIncidentDetailsModal
        isOpen={Boolean(selectedId)}
        isLoading={isLoadingDetail}
        incident={incidentDetail}
        incidentId={selectedId}
        isAcknowledging={isAcknowledging}
        canWrite={canWriteSafety}
        onClose={() => setSelectedId(null)}
        onViewRide={(rideId) => navigate(`/operations/ride-monitor/${rideId}`)}
        onAcknowledge={(id) => setAckTargetId(id)}
        onOpenResolve={() => setIsResolveOpen(true)}
        onOpenEscalate={() => setIsEscalateOpen(true)}
        onOpenNote={() => setIsNoteOpen(true)}
      />

      <SafetyResolveModal
        isOpen={isResolveOpen}
        isPending={isResolving}
        onClose={() => setIsResolveOpen(false)}
        onSubmit={handleResolveSubmit}
      />

      <SafetyEscalateModal
        isOpen={isEscalateOpen}
        isPending={isEscalating}
        onClose={() => setIsEscalateOpen(false)}
        onSubmit={handleEscalateSubmit}
      />

      <SafetyNoteModal
        isOpen={isNoteOpen}
        isPending={isAddingNote}
        onClose={() => setIsNoteOpen(false)}
        onSubmit={handleNoteSubmit}
      />

      <ConfirmationModal
        isOpen={Boolean(ackTargetId)}
        title="Acknowledge Safety Alert"
        description="Confirm that an emergency response operator is actively reviewing this incident and initiating contact."
        confirmText="Acknowledge Alert"
        variant="warning"
        loading={isAcknowledging}
        onConfirm={handleConfirmAcknowledge}
        onCancel={() => setAckTargetId(null)}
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

export default SafetyCenterPage
