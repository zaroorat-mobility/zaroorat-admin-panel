import React, { useEffect, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle,
  Clock,
  ExternalLink,
  FileText,
  MapPin,
  Paperclip,
  Phone,
  ShieldAlert,
  User,
} from 'lucide-react'
import {
  DetailsModal,
  ExecutiveDetailsKpiCard,
  ExecutiveTimeline,
  FormModal,
  SpecList,
  SpecRow,
  StatusPill,
  EXECUTIVE_INPUT_CLASS,
  EXECUTIVE_OUTLINE_BTN_CLASS,
  EXECUTIVE_TEXTAREA_CLASS,
  formatStatusLabel,
  type DetailsBadge,
  type ExecutiveTimelineItem,
  type StatusPillTone,
} from '@/shared/components/executive'
import type { BackendSafetyIncidentDetail } from '../../api'

export const getSafetyTypeTone = (type: string): StatusPillTone => {
  if (type === 'SOS') return 'rose'
  if (type === 'ACCIDENT') return 'amber'
  if (type === 'MISCONDUCT') return 'purple'
  return 'blue'
}

export const getSafetySeverityTone = (severity: string): StatusPillTone => {
  if (severity === 'CRITICAL') return 'rose'
  if (severity === 'HIGH') return 'amber'
  if (severity === 'MEDIUM') return 'blue'
  return 'slate'
}

export const getSafetyStatusTone = (status: string): StatusPillTone => {
  if (status === 'RESOLVED' || status === 'CLOSED') return 'emerald'
  if (status === 'OPEN') return 'rose'
  if (status === 'ACKNOWLEDGED' || status === 'INVESTIGATING') return 'amber'
  return 'slate'
}

export const SafetyStatusPill: React.FC<{ status: string }> = ({ status }) => (
  <StatusPill
    label={formatStatusLabel(status)}
    tone={getSafetyStatusTone(status)}
    pulse={status === 'OPEN'}
  />
)

export const SafetySeverityPill: React.FC<{ severity: string }> = ({ severity }) => (
  <StatusPill
    label={formatStatusLabel(severity)}
    tone={getSafetySeverityTone(severity)}
    pulse={severity === 'CRITICAL'}
  />
)

export const SafetyTypePill: React.FC<{ type: string }> = ({ type }) => (
  <StatusPill label={formatStatusLabel(type)} tone={getSafetyTypeTone(type)} showDot={false} />
)

interface SafetyIncidentDetailsModalProps {
  isOpen: boolean
  isLoading: boolean
  incident?: BackendSafetyIncidentDetail
  incidentId: string | null
  isAcknowledging?: boolean
  canWrite?: boolean
  onClose: () => void
  onViewRide: (rideId: string) => void
  onAcknowledge: (id: string) => void
  onOpenResolve: () => void
  onOpenEscalate: () => void
  onOpenNote: () => void
}

export const SafetyIncidentDetailsModal: React.FC<SafetyIncidentDetailsModalProps> = ({
  isOpen,
  isLoading,
  incident,
  incidentId,
  isAcknowledging = false,
  canWrite = true,
  onClose,
  onViewRide,
  onAcknowledge,
  onOpenResolve,
  onOpenEscalate,
  onOpenNote,
}) => {
  const badges: DetailsBadge[] = incident
    ? [
        { label: formatStatusLabel(incident.type), tone: getSafetyTypeTone(incident.type) as DetailsBadge['tone'] },
        {
          label: formatStatusLabel(incident.severity),
          tone: getSafetySeverityTone(incident.severity) as DetailsBadge['tone'],
        },
        {
          label: formatStatusLabel(incident.status),
          tone: getSafetyStatusTone(incident.status) as DetailsBadge['tone'],
        },
      ]
    : []

  const timelineItems: ExecutiveTimelineItem[] = (incident?.events ?? []).map((ev) => ({
    title: ev.eventType.replace(/_/g, ' '),
    timestamp: new Date(ev.createdAt).toLocaleString('en-IN'),
    actor: ev.actorName || undefined,
    description: ev.notes || undefined,
    icon: <Clock className="w-4 h-4" />,
    nodeBgClass: 'bg-blue-50 text-[#1F2B6D] dark:bg-blue-950/60 dark:text-blue-400',
  }))

  const isClosed = incident?.status === 'RESOLVED' || incident?.status === 'CLOSED'

  return (
    <DetailsModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass="max-w-3xl"
      badge={<ShieldAlert className="w-4 h-4" />}
      title={`Safety Command · ${incident?.incidentNumber || incidentId?.slice(0, 8) || ''}`}
      subtitle={
        incident
          ? `Reported at ${new Date(incident.createdAt).toLocaleString('en-IN')}`
          : 'Loading incident response telemetry...'
      }
      statusBadges={badges}
      footerActions={
        incident ? (
          <>
            {incident.ride && (
              <button
                type="button"
                onClick={() => {
                  onClose()
                  onViewRide(incident.ride!.id)
                }}
                className={EXECUTIVE_OUTLINE_BTN_CLASS}
              >
                <ExternalLink className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
                <span>View Ride ({incident.ride.rideCode})</span>
              </button>
            )}
            {canWrite && incident.status === 'OPEN' && (
              <button
                type="button"
                disabled={isAcknowledging}
                onClick={() => onAcknowledge(incident.id)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold shadow-sm transition cursor-pointer disabled:opacity-50"
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>{isAcknowledging ? 'Acknowledging…' : 'Acknowledge Alert'}</span>
              </button>
            )}
            {canWrite && !isClosed && (
              <>
                <button
                  type="button"
                  onClick={onOpenEscalate}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] border border-rose-300 dark:border-rose-800 bg-white dark:bg-slate-800 text-xs font-semibold text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition cursor-pointer"
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>Escalate</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenNote}
                  className={EXECUTIVE_OUTLINE_BTN_CLASS}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Add Note</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenResolve}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm transition cursor-pointer"
                >
                  <CheckCircle className="w-3.5 h-3.5" />
                  <span>Resolve Incident</span>
                </button>
              </>
            )}
          </>
        ) : undefined
      }
    >
      {isLoading ? (
        <div className="py-12 text-center text-xs text-slate-500 font-semibold animate-pulse">
          Loading safety incident timeline…
        </div>
      ) : incident ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <ExecutiveDetailsKpiCard
              highlighted
              mono={false}
              icon={<ShieldAlert className="w-3.5 h-3.5" />}
              label="Incident Severity"
              value={formatStatusLabel(incident.severity)}
              sublabel={formatStatusLabel(incident.type)}
            />
            <ExecutiveDetailsKpiCard
              icon={<Clock className="w-3.5 h-3.5" />}
              label="Response Events"
              value={incident.events.length}
              sublabel={formatStatusLabel(incident.status)}
            />
            <ExecutiveDetailsKpiCard
              icon={<Paperclip className="w-3.5 h-3.5" />}
              label="Evidence Files"
              value={incident.evidenceFileIds?.length ?? 0}
              sublabel={incident.latitude ? 'GPS coordinates captured' : 'No GPS telemetry'}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <SpecList>
              <SpecRow
                icon={<FileText className="w-4 h-4" />}
                label="Description"
                value={incident.description || 'No description provided'}
              />
              <SpecRow
                icon={<User className="w-4 h-4" />}
                label="Reporter"
                value={
                  <span className="inline-flex items-center gap-1.5">
                    <span>{incident.reporter.fullName}</span>
                    <span className="font-mono text-[11px] text-slate-500 flex items-center gap-0.5">
                      <Phone className="w-3 h-3" />
                      {incident.reporter.phone}
                    </span>
                  </span>
                }
              />
              {incident.subject && (
                <SpecRow
                  icon={<User className="w-4 h-4" />}
                  label="Subject"
                  value={`${incident.subject.fullName} (${incident.subject.phone})`}
                />
              )}
            </SpecList>

            <SpecList>
              <SpecRow
                icon={<MapPin className="w-4 h-4 text-rose-500" />}
                label="Location Address"
                value={incident.locationAddress || 'Not specified'}
              />
              {incident.latitude !== null && incident.longitude !== null && (
                <SpecRow
                  icon={<MapPin className="w-4 h-4 text-emerald-500" />}
                  label="GPS Coordinates"
                  value={`${incident.latitude.toFixed(4)}, ${incident.longitude.toFixed(4)}`}
                  valueClassName="font-mono text-emerald-600 dark:text-emerald-400"
                />
              )}
              {incident.resolutionType && (
                <SpecRow
                  highlight
                  icon={<CheckCircle className="w-4 h-4 text-emerald-600" />}
                  label={`Resolution (${incident.resolutionType})`}
                  value={incident.resolutionNotes || 'Resolved'}
                />
              )}
            </SpecList>
          </div>

          {incident.evidenceFileIds && incident.evidenceFileIds.length > 0 && (
            <div className="p-4 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30 space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#1F2B6D] dark:text-slate-300 flex items-center gap-1.5">
                <Paperclip className="w-3.5 h-3.5" />
                <span>Attached Evidence ({incident.evidenceFileIds.length})</span>
              </p>
              <div className="flex flex-wrap gap-2">
                {incident.evidenceFileIds.map((fileId) => (
                  <StatusPill key={fileId} label={`File ${fileId.slice(0, 8)}`} tone="slate" showDot={false} />
                ))}
              </div>
            </div>
          )}

          <div className="space-y-2.5">
            <h4 className="text-[11px] font-bold uppercase tracking-wider text-[#1F2B6D] dark:text-slate-300">
              Incident Response Timeline ({incident.events.length})
            </h4>
            <ExecutiveTimeline
              items={timelineItems}
              emptyText="No response timeline events recorded yet."
            />
          </div>
        </>
      ) : null}
    </DetailsModal>
  )
}

export const SafetyResolveModal: React.FC<{
  isOpen: boolean
  isPending: boolean
  onClose: () => void
  onSubmit: (payload: { resolutionType: string; resolutionNotes: string }) => void
}> = ({ isOpen, isPending, onClose, onSubmit }) => {
  const [resolutionType, setResolutionType] = useState('CUSTOMER_SAFE')
  const [resolutionNotes, setResolutionNotes] = useState('')

  useEffect(() => {
    if (!isOpen) return
    setResolutionType('CUSTOMER_SAFE')
    setResolutionNotes('')
  }, [isOpen])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!resolutionNotes.trim()) return
    onSubmit({ resolutionType, resolutionNotes: resolutionNotes.trim() })
  }

  return (
    <FormModal
      isOpen={isOpen}
      onClose={onClose}
      icon={<CheckCircle className="w-5 h-5" />}
      title="Resolve Safety Incident"
      subtitle="Document final resolution category and closure summary."
      maxWidthClass="max-w-lg"
      onSubmit={handleSubmit}
      submitLabel={isPending ? 'Resolving…' : 'Confirm Resolution'}
      submitTone="emerald"
      isSubmitting={isPending}
    >
      <div className="space-y-1.5">
        <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
          Resolution Category
        </label>
        <select
          value={resolutionType}
          onChange={(e) => setResolutionType(e.target.value)}
          className={EXECUTIVE_INPUT_CLASS}
        >
          <option value="CUSTOMER_SAFE">Customer Safe / Reached Destination</option>
          <option value="DRIVER_SAFE">Driver Safe / Issue Resolved</option>
          <option value="FALSE_ALARM">False Alarm / Accidental Trigger</option>
          <option value="POLICE_ESCALATED">Emergency Services / Police Intervened</option>
          <option value="RETURNED_TO_OWNER">Item Returned to Owner</option>
          <option value="OTHER">Other Resolution</option>
        </select>
      </div>
      <div className="space-y-1.5">
        <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
          Resolution Notes &amp; Summary <span className="text-rose-500">*</span>
        </label>
        <textarea
          required
          rows={3}
          value={resolutionNotes}
          onChange={(e) => setResolutionNotes(e.target.value)}
          placeholder="Describe investigation outcome, confirmation details, and any actions taken..."
          className={EXECUTIVE_TEXTAREA_CLASS}
        />
      </div>
    </FormModal>
  )
}

export const SafetyEscalateModal: React.FC<{
  isOpen: boolean
  isPending: boolean
  onClose: () => void
  onSubmit: (payload: { severity: string; notes: string }) => void
}> = ({ isOpen, isPending, onClose, onSubmit }) => {
  const [severity, setSeverity] = useState('CRITICAL')
  const [notes, setNotes] = useState('')

  useEffect(() => {
    if (!isOpen) return
    setSeverity('CRITICAL')
    setNotes('')
  }, [isOpen])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!notes.trim()) return
    onSubmit({ severity, notes: notes.trim() })
  }

  return (
    <FormModal
      isOpen={isOpen}
      onClose={onClose}
      icon={<ShieldAlert className="w-5 h-5" />}
      title="Escalate Incident Severity"
      subtitle="Update severity classification and log escalation justification."
      maxWidthClass="max-w-lg"
      onSubmit={handleSubmit}
      submitLabel={isPending ? 'Escalating…' : 'Escalate Incident'}
      submitTone="rose"
      isSubmitting={isPending}
    >
      <div className="space-y-1.5">
        <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
          Target Severity Level
        </label>
        <select
          value={severity}
          onChange={(e) => setSeverity(e.target.value)}
          className={EXECUTIVE_INPUT_CLASS}
        >
          <option value="CRITICAL">CRITICAL (Immediate Dispatch / Senior Intervention)</option>
          <option value="HIGH">HIGH (Urgent Response)</option>
          <option value="MEDIUM">MEDIUM (Standard Escalation)</option>
        </select>
      </div>
      <div className="space-y-1.5">
        <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
          Reason for Escalation <span className="text-rose-500">*</span>
        </label>
        <textarea
          required
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Explain why this incident is being escalated..."
          className={EXECUTIVE_TEXTAREA_CLASS}
        />
      </div>
    </FormModal>
  )
}

export const SafetyNoteModal: React.FC<{
  isOpen: boolean
  isPending: boolean
  onClose: () => void
  onSubmit: (notes: string) => void
}> = ({ isOpen, isPending, onClose, onSubmit }) => {
  const [note, setNote] = useState('')

  useEffect(() => {
    if (!isOpen) return
    setNote('')
  }, [isOpen])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!note.trim()) return
    onSubmit(note.trim())
  }

  return (
    <FormModal
      isOpen={isOpen}
      onClose={onClose}
      icon={<FileText className="w-5 h-5" />}
      title="Add Investigation Note"
      subtitle="Append operator telemetry verification or outreach notes to the incident trail."
      maxWidthClass="max-w-lg"
      onSubmit={handleSubmit}
      submitLabel={isPending ? 'Saving…' : 'Save Note'}
      isSubmitting={isPending}
    >
      <div className="space-y-1.5">
        <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
          Note Content <span className="text-rose-500">*</span>
        </label>
        <textarea
          required
          rows={3}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Enter details from driver call, rider check-in, or telemetry check..."
          className={EXECUTIVE_TEXTAREA_CLASS}
        />
      </div>
    </FormModal>
  )
}
