import React, { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle, CheckCircle2, Clock, MapPin, ShieldAlert } from 'lucide-react'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { InfoCard, InfoCardGrid } from '@/shared/components/InfoCard'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { SuccessModal } from '@/shared/components/SuccessModal'
import {
  ExecutivePageHeader,
  PillTabs,
  SectionCard,
  StatusPill,
  EXECUTIVE_OUTLINE_BTN_CLASS,
  EXECUTIVE_PAGE_WRAPPER_CLASS,
  formatStatusLabel,
  type ExecutiveTabItem,
  type StatusPillTone,
} from '@/shared/components/executive'

interface MishapEvent {
  id: string
  rideId: string
  reportedAt: string
  type: 'accident' | 'medical' | 'vehicle_breakdown' | 'harassment'
  severity: 'low' | 'medium' | 'high' | 'critical'
  status: 'reported' | 'first_responder_dispatched' | 'resolved'
  description: string
}

const INITIAL_MISHAPS: MishapEvent[] = [
  {
    id: 'MSH-101',
    rideId: 'R-7702',
    reportedAt: '2026-07-24 16:15',
    type: 'accident',
    severity: 'critical',
    status: 'first_responder_dispatched',
    description: 'Minor collision at outer ring road junction. Police contacted.',
  },
  {
    id: 'MSH-102',
    rideId: 'R-7705',
    reportedAt: '2026-07-24 15:40',
    type: 'vehicle_breakdown',
    severity: 'medium',
    status: 'reported',
    description: 'Flat tire near highway toll. Dispatching towing service.',
  },
  {
    id: 'MSH-103',
    rideId: 'R-7690',
    reportedAt: '2026-07-24 12:10',
    type: 'medical',
    severity: 'high',
    status: 'resolved',
    description:
      'Passenger complained of extreme dizziness. Ambulance dispatched; passenger stabilized.',
  },
  {
    id: 'MSH-104',
    rideId: 'R-7685',
    reportedAt: '2026-07-23 18:20',
    type: 'harassment',
    severity: 'high',
    status: 'resolved',
    description: 'Verbal dispute reported. Safety call center intervened and closed dispute.',
  },
]

const getSeverityTone = (severity: MishapEvent['severity']): StatusPillTone => {
  if (severity === 'critical') return 'rose'
  if (severity === 'high' || severity === 'medium') return 'amber'
  return 'slate'
}

const getStatusTone = (status: MishapEvent['status']): StatusPillTone => {
  if (status === 'resolved') return 'emerald'
  if (status === 'first_responder_dispatched') return 'rose'
  return 'indigo'
}

export const MishapReportingPage: React.FC = () => {
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState<'active' | 'resolved'>('active')
  const [mishaps, setMishaps] = useState<MishapEvent[]>(INITIAL_MISHAPS)
  const [notice, setNotice] = useState<{ title: string; message: string } | null>(null)

  const activeList = useMemo(() => mishaps.filter((m) => m.status !== 'resolved'), [mishaps])
  const resolvedList = useMemo(() => mishaps.filter((m) => m.status === 'resolved'), [mishaps])
  const filteredMishaps = activeTab === 'active' ? activeList : resolvedList

  const handleEscalate = (mishap: MishapEvent) => {
    setMishaps((prev) =>
      prev.map((m) =>
        m.id === mishap.id
          ? { ...m, severity: 'critical', status: 'first_responder_dispatched' }
          : m,
      ),
    )
    setNotice({
      title: 'Level-3 Emergency Dispatched',
      message: `Mishap ${mishap.id} (Ride #${mishap.rideId}) escalated to critical emergency dispatch.`,
    })
  }

  const handleResolve = (mishap: MishapEvent) => {
    setMishaps((prev) =>
      prev.map((m) => (m.id === mishap.id ? { ...m, status: 'resolved' } : m)),
    )
    setNotice({
      title: 'Mishap Marked Resolved',
      message: `Mishap ${mishap.id} has been archived cleanly.`,
    })
  }

  const columns: DataTableColumn<MishapEvent>[] = [
    {
      key: 'id',
      label: 'Mishap ID',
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
        <span className="font-mono font-semibold text-xs text-[#1F2B6D] dark:text-blue-400">
          #{val}
        </span>
      ),
    },
    {
      key: 'type',
      label: 'Incident Type',
      align: 'left',
      render: (val: string) => (
        <span className="text-xs font-semibold text-[#1F2B6D] dark:text-white">
          {formatStatusLabel(val)}
        </span>
      ),
    },
    {
      key: 'severity',
      label: 'Severity',
      align: 'center',
      render: (val: MishapEvent['severity']) => (
        <StatusPill
          label={formatStatusLabel(val)}
          tone={getSeverityTone(val)}
          pulse={val === 'critical'}
        />
      ),
    },
    {
      key: 'reportedAt',
      label: 'Reported At',
      align: 'left',
      render: (val: string) => <span className="font-mono text-[11px] text-slate-500">{val}</span>,
    },
    {
      key: 'description',
      label: 'Mishap Summary',
      align: 'left',
      render: (val: string) => (
        <span
          className="text-xs text-slate-600 dark:text-slate-400 block max-w-xs truncate"
          title={val}
        >
          {val}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      align: 'center',
      render: (val: MishapEvent['status']) => (
        <StatusPill
          label={formatStatusLabel(val)}
          tone={getStatusTone(val)}
          pulse={val === 'first_responder_dispatched'}
        />
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (_, row) =>
        row.status !== 'resolved' ? (
          <div className="flex justify-end gap-1.5">
            <button
              type="button"
              onClick={() => handleEscalate(row)}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-md bg-rose-600 hover:bg-rose-700 text-white transition cursor-pointer"
            >
              <ShieldAlert className="h-3 w-3" />
              <span>Escalate</span>
            </button>
            <button
              type="button"
              onClick={() => handleResolve(row)}
              className={EXECUTIVE_OUTLINE_BTN_CLASS}
            >
              <CheckCircle2 className="h-3 w-3 text-emerald-600" />
              <span>Resolve</span>
            </button>
          </div>
        ) : (
          <span className="text-[11px] text-slate-400 font-semibold">Archived</span>
        ),
    },
  ]

  const tabs: ExecutiveTabItem[] = [
    { id: 'active', label: 'Active Incidents', count: activeList.length, icon: AlertTriangle },
    { id: 'resolved', label: 'Resolved / Archived', count: resolvedList.length, icon: CheckCircle2 },
  ]

  return (
    <PageWrapper className={EXECUTIVE_PAGE_WRAPPER_CLASS}>
      <ExecutivePageHeader
        title="Mishap Reporting Console"
        description="Monitor road mishaps, medical emergencies, and coordinate critical response escalation."
        actions={
          <button
            type="button"
            onClick={() => navigate('/operations/safety-center')}
            className={EXECUTIVE_OUTLINE_BTN_CLASS}
          >
            Open Safety Center
          </button>
        }
      />

      <InfoCardGrid cols={3}>
        <InfoCard
          label="Active Road Mishaps"
          value={activeList.length}
          icon={AlertTriangle}
          variant={activeList.length > 0 ? 'red' : 'blue'}
          subtitle="Critical emergency dispatches"
        />
        <InfoCard
          label="Average Dispatch SLA"
          value="4.8 Minutes"
          icon={Clock}
          variant="blue"
          subtitle="Within 5-minute threshold"
        />
        <InfoCard
          label="Active Responders"
          value="12 Hotspots"
          icon={MapPin}
          variant="indigo"
          subtitle="Trauma network connected"
        />
      </InfoCardGrid>

      <PillTabs
        tabs={tabs}
        activeTab={activeTab}
        onChange={(id) => setActiveTab(id as 'active' | 'resolved')}
      />

      <SectionCard
        title={`ROAD MISHAP LOGS (${filteredMishaps.length})`}
        subtitle="Track emergency dispatches and confirm resolution closures."
        icon={<AlertTriangle className="w-[18px] h-[18px]" strokeWidth={2} />}
      >
        <DataTable
          columns={columns}
          data={filteredMishaps}
          compact={true}
          selectable={false}
          hideToolbar={true}
          className="border-0 shadow-none rounded-none bg-transparent"
          resultLabel="mishap incidents"
        />
      </SectionCard>

      <SuccessModal
        isOpen={Boolean(notice)}
        onClose={() => setNotice(null)}
        title={notice?.title}
        message={notice?.message}
        primaryButtonText="Done"
        onPrimaryAction={() => setNotice(null)}
      />
    </PageWrapper>
  )
}

export default MishapReportingPage
