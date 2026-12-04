import React, { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  Activity,
  AlertTriangle,
  Car,
  CheckCircle,
  Clock,
  DollarSign,
  Eye,
  History,
  LifeBuoy,
  MessageSquare,
  Phone,
  Send,
  ShieldAlert,
  User,
  UserCheck,
} from 'lucide-react'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { useAuthStore } from '@/store/auth.store'
import { hasPermission } from '@/infrastructure/permissions'
import { InfoCard, InfoCardGrid } from '@/shared/components/InfoCard'
import { SuccessModal } from '@/shared/components/SuccessModal'
import { AuditLogService } from '@/modules/audit-log/services'
import { FinancialService } from '@/modules/financial-operations'
import { CreateDisputeModal } from '@/modules/financial-operations/disputes/components'
import {
  ExecutivePageHeader,
  SectionCard,
  SpecList,
  SpecRow,
  StatusPill,
  UnderlineTabs,
  EXECUTIVE_OUTLINE_BTN_CLASS,
  EXECUTIVE_PAGE_WRAPPER_CLASS,
  EXECUTIVE_PRIMARY_BTN_CLASS,
  EXECUTIVE_TEXTAREA_CLASS,
  formatExecutiveTimestamp,
  formatStatusLabel,
  type ExecutiveTabItem,
} from '@/shared/components/executive'
import {
  useAddComplaintMessage,
  useAssignComplaint,
  useCloseComplaint,
  useComplaint,
  useResolveComplaint,
  useUpdateComplaintStatus,
} from '../../hooks'
import { OperationsService } from '../../services'
import {
  ComplaintPriorityPill,
  ComplaintStatusBadge,
  ComplaintTimeline,
  ResolutionModal,
  isComplaintSlaBreached,
} from '../components'

type ComplaintDetailTab = 'overview' | 'conversation' | 'ride' | 'timeline' | 'audit'

export const ComplaintDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const canWriteComplaints =
    hasPermission(user, 'operations:write') || hasPermission(user, 'support:write')
  const canTriageDisputes =
    hasPermission(user, 'finance:execute') ||
    hasPermission(user, 'operations:write') ||
    hasPermission(user, 'support:write')
  const canReadDisputes =
    hasPermission(user, 'operations:read') ||
    hasPermission(user, 'support:read') ||
    hasPermission(user, 'finance:read')
  const canReadAudit = hasPermission(user, 'audit:read')
  const disputeBasePath = hasPermission(user, 'operations:read')
    ? '/operations/disputes'
    : '/financial-operations/disputes'

  const [activeTab, setActiveTab] = useState<ComplaintDetailTab>('overview')
  const [lastUpdated, setLastUpdated] = useState(() => formatExecutiveTimestamp())
  const [messageInput, setMessageInput] = useState('')
  const [isInternalNote, setIsInternalNote] = useState(false)
  const [isResolveOpen, setIsResolveOpen] = useState(false)
  const [isCloseOpen, setIsCloseOpen] = useState(false)
  const [isDisputeModalOpen, setIsDisputeModalOpen] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [successNotice, setSuccessNotice] = useState<{
    title: string
    message: string
    primaryText?: string
    onPrimary?: () => void
  } | null>(null)

  const { data: ticket, isLoading, isFetching, isError, refetch } = useComplaint(id || '')

  const { mutate: assignComplaint, isPending: isAssigning } = useAssignComplaint()
  const { mutate: updateStatus, isPending: isUpdatingStatus } = useUpdateComplaintStatus()
  const { mutate: resolveComplaint, isPending: isResolving } = useResolveComplaint()
  const { mutate: closeComplaint, isPending: isClosing } = useCloseComplaint()
  const { mutate: addMessage, isPending: isSendingMessage } = useAddComplaintMessage()

  const rideId = ticket?.rideId || ''
  const { data: ride, refetch: refetchRide } = useQuery({
    queryKey: ['operations', 'complaint-ride', rideId],
    queryFn: () => OperationsService.getRideById(rideId),
    enabled: Boolean(rideId),
  })

  const { data: auditsRes, refetch: refetchAudits } = useQuery({
    queryKey: ['operations', 'complaint-audits', id],
    queryFn: () => AuditLogService.getAuditLogs({ search: id }),
    enabled: Boolean(id) && canReadAudit,
  })
  const linkedAudits = auditsRes?.data || []

  const { data: disputesRes, refetch: refetchDisputes } = useQuery({
    queryKey: ['operations', 'complaint-disputes', rideId],
    queryFn: () => FinancialService.getDisputes({ search: rideId }),
    enabled: Boolean(rideId) && canReadDisputes,
  })
  const linkedDisputes = useMemo(
    () => (disputesRes?.data || []).filter((d) => d.rideId === rideId),
    [disputesRes, rideId],
  )

  const handleRefresh = async () => {
    await Promise.allSettled([
      refetch(),
      rideId ? refetchRide() : Promise.resolve(),
      refetchAudits(),
      rideId ? refetchDisputes() : Promise.resolve(),
    ])
    setLastUpdated(formatExecutiveTimestamp())
  }

  const handleAssignToMe = () => {
    if (!id || !canWriteComplaints) return
    setActionError(null)
    assignComplaint(
      { id, agentName: 'Support Specialist' },
      {
        onSuccess: () => {
          void handleRefresh()
          setSuccessNotice({
            title: 'Ticket Assigned',
            message: `Ticket #${id} is now assigned to Support Specialist for investigation.`,
          })
        },
        onError: (err) => {
          setActionError(err instanceof Error ? err.message : 'Failed to assign ticket.')
        },
      },
    )
  }

  const handleMarkInvestigating = () => {
    if (!id || !canWriteComplaints) return
    setActionError(null)
    updateStatus(
      { id, status: 'investigating' },
      {
        onSuccess: () => {
          void handleRefresh()
        },
        onError: (err) => {
          setActionError(err instanceof Error ? err.message : 'Failed to update ticket status.')
        },
      },
    )
  }

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault()
    if (!id || !messageInput.trim() || !canWriteComplaints) return
    setActionError(null)
    addMessage(
      { id, body: messageInput.trim(), isInternal: isInternalNote },
      {
        onSuccess: () => {
          setMessageInput('')
          void handleRefresh()
          setSuccessNotice({
            title: isInternalNote ? 'Internal Note Added' : 'Reply Dispatched',
            message: isInternalNote
              ? 'Internal investigation note logged to case timeline.'
              : 'Support update posted to ticket conversation log.',
          })
        },
        onError: (err) => {
          setActionError(err instanceof Error ? err.message : 'Failed to post ticket update.')
        },
      },
    )
  }

  const handleResolveConfirm = (notes: string) => {
    if (!id || !canWriteComplaints) return
    setActionError(null)
    resolveComplaint(
      { id, resolutionNotes: notes },
      {
        onSuccess: () => {
          setIsResolveOpen(false)
          void handleRefresh()
          setSuccessNotice({
            title: 'Complaint Ticket Resolved',
            message: `Resolution notes saved and ticket #${id} marked Resolved.`,
          })
        },
        onError: (err) => {
          setIsResolveOpen(false)
          setActionError(err instanceof Error ? err.message : 'Failed to resolve ticket.')
        },
      },
    )
  }

  const handleCloseConfirm = (notes: string) => {
    if (!id || !canWriteComplaints) return
    setActionError(null)
    closeComplaint(
      { id, notes },
      {
        onSuccess: () => {
          setIsCloseOpen(false)
          void handleRefresh()
          setSuccessNotice({
            title: 'Complaint Ticket Closed',
            message: `Ticket #${id} has been formally closed and archived.`,
          })
        },
        onError: (err) => {
          setIsCloseOpen(false)
          setActionError(err instanceof Error ? err.message : 'Failed to close ticket.')
        },
      },
    )
  }

  if (isLoading) {
    return (
      <PageWrapper className={EXECUTIVE_PAGE_WRAPPER_CLASS}>
        <ExecutivePageHeader
          title="Complaint Investigation"
          backTo="/operations/complaints"
          backTitle="Back to Support & Complaints"
        />
        <div className="p-16 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-center text-xs font-semibold text-slate-500 animate-pulse">
          Loading complaint case record and correspondence…
        </div>
      </PageWrapper>
    )
  }

  if (isError || !ticket) {
    return (
      <PageWrapper className={EXECUTIVE_PAGE_WRAPPER_CLASS}>
        <ExecutivePageHeader
          title="Complaint Investigation"
          backTo="/operations/complaints"
          backTitle="Back to Support & Complaints"
        />
        <div className="p-16 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-center space-y-3">
          <AlertTriangle className="h-8 w-8 text-rose-500 mx-auto" />
          <h3 className="text-sm font-bold text-[#1F2B6D] dark:text-white">
            Complaint Ticket Not Found
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Could not locate complaint #{id}. Verify the ticket ID or return to the desk queue.
          </p>
        </div>
      </PageWrapper>
    )
  }

  const breached = isComplaintSlaBreached(ticket.createdAt, ticket.priority, ticket.resolvedAt)
  const isClosed = ticket.status === 'closed'
  const isResolved = ticket.status === 'resolved' || ticket.status === 'closed'
  const conversationEvents = ticket.timeline.filter((ev) => Boolean(ev.notes))

  const tabs: ExecutiveTabItem[] = [
    { id: 'overview', label: 'Overview', icon: LifeBuoy },
    {
      id: 'conversation',
      label: 'Correspondence',
      count: conversationEvents.length,
      icon: MessageSquare,
    },
    { id: 'ride', label: 'Ride & Disputes', count: linkedDisputes.length, icon: Car },
    { id: 'timeline', label: 'SLA Timeline', count: ticket.timeline.length, icon: Clock },
    { id: 'audit', label: 'Audit Logs', count: linkedAudits.length, icon: History },
  ]

  return (
    <PageWrapper className={EXECUTIVE_PAGE_WRAPPER_CLASS}>
      <ExecutivePageHeader
        title={`Ticket · #${ticket.id}`}
        description={`${ticket.category} reported by ${ticket.raisedByName} (${ticket.raisedBy})`}
        backTo="/operations/complaints"
        backTitle="Back to Support & Complaints"
        lastUpdated={lastUpdated}
        onRefresh={() => void handleRefresh()}
        isRefreshing={isFetching}
        badge={
          <div className="flex flex-wrap items-center gap-2">
            <ComplaintStatusBadge status={ticket.status} />
            <ComplaintPriorityPill priority={ticket.priority} />
            <StatusPill
              label={breached ? 'Breached SLA' : 'Within SLA'}
              tone={breached ? 'rose' : 'emerald'}
              showDot={false}
            />
          </div>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {ticket.rideId && canTriageDisputes && (
              <button
                type="button"
                onClick={() => setIsDisputeModalOpen(true)}
                className={EXECUTIVE_OUTLINE_BTN_CLASS}
              >
                <DollarSign className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
                <span>Log Payment Dispute</span>
              </button>
            )}
            {canWriteComplaints && ticket.status === 'open' && (
              <button
                type="button"
                disabled={isAssigning}
                onClick={handleAssignToMe}
                className={EXECUTIVE_OUTLINE_BTN_CLASS}
              >
                <UserCheck className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
                <span>{isAssigning ? 'Assigning…' : 'Assign to Specialist'}</span>
              </button>
            )}
            {canWriteComplaints && ticket.status === 'assigned' && (
              <button
                type="button"
                disabled={isUpdatingStatus}
                onClick={handleMarkInvestigating}
                className={EXECUTIVE_OUTLINE_BTN_CLASS}
              >
                <Activity className="w-3.5 h-3.5 text-amber-600" />
                <span>Start Investigating</span>
              </button>
            )}
            {canWriteComplaints && !isResolved && (
              <button
                type="button"
                onClick={() => setIsResolveOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm transition cursor-pointer"
              >
                <CheckCircle className="w-3.5 h-3.5" />
                <span>Resolve Ticket</span>
              </button>
            )}
            {canWriteComplaints && ticket.status === 'resolved' && !isClosed && (
              <button
                type="button"
                onClick={() => setIsCloseOpen(true)}
                className={EXECUTIVE_PRIMARY_BTN_CLASS}
              >
                <CheckCircle className="w-3.5 h-3.5" />
                <span>Close & Archive</span>
              </button>
            )}
          </div>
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
          label="Ticket Priority"
          value={formatStatusLabel(ticket.priority)}
          icon={ShieldAlert}
          variant="blue"
          subtitle={`Category: ${ticket.category}`}
        />
        <InfoCard
          label="SLA Compliance"
          value={breached ? 'Breached' : 'On Track'}
          icon={Clock}
          variant="blue"
          subtitle={`Logged ${new Date(ticket.createdAt).toLocaleDateString('en-IN')}`}
        />
        <InfoCard
          label="Assigned Owner"
          value={ticket.assignedTo || 'Unassigned'}
          icon={UserCheck}
          variant="blue"
          subtitle={`Timeline entries: ${ticket.timeline.length}`}
        />
        <InfoCard
          label="Linked Disputes"
          value={linkedDisputes.length}
          icon={DollarSign}
          variant="blue"
          subtitle={ticket.rideId ? `Ride #${ticket.rideId}` : 'General Inquiry'}
        />
      </InfoCardGrid>

      <UnderlineTabs
        tabs={tabs}
        activeTab={activeTab}
        onChange={(id) => setActiveTab(id as ComplaintDetailTab)}
      />

      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <SectionCard
            title="CASE & ENTITY SUMMARY"
            subtitle="Structured customer report and driver involvement context."
            icon={<LifeBuoy className="w-[18px] h-[18px]" strokeWidth={2} />}
          >
            <SpecList>
              <SpecRow
                icon={<User className="w-4 h-4" />}
                label="Raised By"
                value={`${ticket.raisedByName} (${ticket.raisedBy})`}
              />
              {ticket.driverName && (
                <SpecRow
                  icon={<Car className="w-4 h-4" />}
                  label="Driver Partner"
                  value={ticket.driverName}
                />
              )}
              {ticket.driverPhone && (
                <SpecRow
                  icon={<Phone className="w-4 h-4" />}
                  label="Driver Phone"
                  value={ticket.driverPhone}
                  valueClassName="font-mono"
                />
              )}
              <SpecRow
                icon={<Clock className="w-4 h-4" />}
                label="Created At"
                value={new Date(ticket.createdAt).toLocaleString('en-IN')}
                valueClassName="font-mono"
              />
              {ticket.resolvedAt && (
                <SpecRow
                  highlight
                  icon={<CheckCircle className="w-4 h-4 text-emerald-600" />}
                  label="Resolved At"
                  value={new Date(ticket.resolvedAt).toLocaleString('en-IN')}
                  valueClassName="font-mono text-emerald-700 dark:text-emerald-400"
                />
              )}
            </SpecList>
          </SectionCard>

          <SectionCard
            title="INCIDENT REPORT & RESOLUTION"
            subtitle="Full problem statement and documented resolution notes."
            icon={<MessageSquare className="w-[18px] h-[18px]" strokeWidth={2} />}
          >
            <div className="space-y-4">
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30 space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#1F2B6D] dark:text-slate-300">
                  Reported Issue Details
                </p>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                  {ticket.description}
                </p>
              </div>

              {ticket.resolutionNotes && (
                <div className="p-4 rounded-xl border border-emerald-200 dark:border-emerald-900/40 bg-emerald-50/50 dark:bg-emerald-950/20 space-y-1.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                    Resolution Summary
                  </p>
                  <p className="text-xs text-emerald-900 dark:text-emerald-200 leading-relaxed">
                    {ticket.resolutionNotes}
                  </p>
                </div>
              )}
            </div>
          </SectionCard>
        </div>
      )}

      {activeTab === 'conversation' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {canWriteComplaints && (
            <SectionCard
              title="SEND REPLY / LOG NOTE"
              subtitle="Append a support specialist reply or internal investigation note."
              icon={<Send className="w-[18px] h-[18px]" strokeWidth={2} />}
              className="lg:col-span-1"
            >
              <form onSubmit={handleSendMessage} className="space-y-4">
                <textarea
                  rows={4}
                  required
                  placeholder="Write specialist outreach notes, driver confirmation, or policy update..."
                  value={messageInput}
                  onChange={(e) => setMessageInput(e.target.value)}
                  className={EXECUTIVE_TEXTAREA_CLASS}
                />
                <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={isInternalNote}
                    onChange={(e) => setIsInternalNote(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <span>Mark as internal specialist note (hidden from customer)</span>
                </label>
                <button
                  type="submit"
                  disabled={isSendingMessage || !messageInput.trim()}
                  className={`${EXECUTIVE_PRIMARY_BTN_CLASS} w-full justify-center`}
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isSendingMessage ? 'Posting…' : 'Send Update'}</span>
                </button>
              </form>
            </SectionCard>
          )}

          <SectionCard
            title={`CORRESPONDENCE & NOTES (${conversationEvents.length})`}
            subtitle="Replies and notes captured along this complaint ticket."
            icon={<MessageSquare className="w-[18px] h-[18px]" strokeWidth={2} />}
            className={canWriteComplaints ? 'lg:col-span-2' : 'lg:col-span-3'}
          >
            {conversationEvents.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
                No correspondence messages posted yet.
              </p>
            ) : (
              <div className="space-y-3">
                {conversationEvents.map((ev, index) => (
                  <div
                    key={`${ev.timestamp}-${index}`}
                    className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30 space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-[#1F2B6D] dark:text-white">
                        {ev.actor} · {ev.action}
                      </span>
                      <span className="font-mono text-slate-500">
                        {new Date(ev.timestamp).toLocaleString('en-IN')}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                      {ev.notes}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>
        </div>
      )}

      {activeTab === 'ride' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <SectionCard
            title="ASSOCIATED RIDE CONTEXT"
            subtitle="Trip details linked to this complaint ticket."
            icon={<Car className="w-[18px] h-[18px]" strokeWidth={2} />}
            headerRight={
              ticket.rideId && (
                <button
                  type="button"
                  onClick={() => navigate(`/operations/ride-monitor/${ticket.rideId}`)}
                  className={EXECUTIVE_OUTLINE_BTN_CLASS}
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Open Ride</span>
                </button>
              )
            }
          >
            {ride ? (
              <SpecList>
                <SpecRow label="Ride ID" value={`#${ride.id}`} valueClassName="font-mono" />
                <SpecRow label="Pickup" value={ride.pickupLocation} />
                <SpecRow label="Drop" value={ride.dropLocation} />
                <SpecRow
                  label="Final Fare"
                  value={`₹${ride.finalFare.toFixed(2)} (${ride.paymentMethod.toUpperCase()})`}
                  valueClassName="font-mono"
                />
                <SpecRow label="Trip Status" value={formatStatusLabel(ride.status)} />
              </SpecList>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
                {ticket.rideId
                  ? `Loading ride details for #${ticket.rideId}…`
                  : 'This complaint is not tied to a specific ride.'}
              </p>
            )}
          </SectionCard>

          <SectionCard
            title={`LINKED PAYMENT DISPUTES (${linkedDisputes.length})`}
            subtitle="Escalate billing anomalies directly into Financial Operations."
            icon={<DollarSign className="w-[18px] h-[18px]" strokeWidth={2} />}
            headerRight={
              ticket.rideId &&
              canTriageDisputes && (
                <button
                  type="button"
                  onClick={() => setIsDisputeModalOpen(true)}
                  className={EXECUTIVE_OUTLINE_BTN_CLASS}
                >
                  <DollarSign className="w-3.5 h-3.5" />
                  <span>Log Dispute</span>
                </button>
              )
            }
          >
            {linkedDisputes.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
                No financial dispute tickets logged for this trip yet.
              </p>
            ) : (
              <div className="space-y-3">
                {linkedDisputes.map((dispute) => (
                  <div
                    key={dispute.id}
                    onClick={() => navigate(`${disputeBasePath}/${dispute.id}`)}
                    className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30 flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-100/70 transition"
                  >
                    <div className="space-y-0.5">
                      <p className="text-xs font-bold text-[#1F2B6D] dark:text-white">
                        Dispute #{dispute.id} · {formatStatusLabel(dispute.type)}
                      </p>
                      <p className="text-[11px] font-mono text-slate-500">
                        Amount: ₹{dispute.amount.toFixed(2)}
                      </p>
                    </div>
                    <StatusPill label={formatStatusLabel(dispute.status)} tone="amber" />
                  </div>
                ))}
              </div>
            )}
          </SectionCard>
        </div>
      )}

      {activeTab === 'timeline' && (
        <SectionCard
          title="SLA & CASE LIFECYCLE TIMELINE"
          subtitle="Chronological assignment, escalation, and resolution milestones."
          icon={<Clock className="w-[18px] h-[18px]" strokeWidth={2} />}
        >
          <ComplaintTimeline timeline={ticket.timeline} />
        </SectionCard>
      )}

      {activeTab === 'audit' && (
        <SectionCard
          title={`AUDIT TRAIL (${linkedAudits.length})`}
          subtitle="System & specialist mutations matching this ticket ID."
          icon={<History className="w-[18px] h-[18px]" strokeWidth={2} />}
        >
          {linkedAudits.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
              No external audit log records linked to ticket #{ticket.id}.
            </p>
          ) : (
            <div className="space-y-3">
              {linkedAudits.map((log, index) => (
                <div
                  key={log.id || index}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30 flex items-start justify-between gap-4"
                >
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-[#1F2B6D] dark:text-white">{log.action}</p>
                    <p className="text-[11px] text-slate-500">
                      Actor: {log.actor || 'System'}
                      {log.notes ? ` · ${log.notes}` : ''}
                    </p>
                  </div>
                  <span className="text-[11px] font-mono text-slate-500 shrink-0">
                    {log.timestamp || log.createdAt
                      ? new Date(log.timestamp || log.createdAt).toLocaleString('en-IN')
                      : ''}
                  </span>
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      )}

      <ResolutionModal
        isOpen={isResolveOpen}
        onCancel={() => setIsResolveOpen(false)}
        onConfirm={handleResolveConfirm}
        title={`Resolve Ticket #${ticket.id}`}
        description="Document verified customer outreach and corrective actions before marking resolved."
        confirmText="Confirm Resolution"
        loading={isResolving}
      />

      <ResolutionModal
        isOpen={isCloseOpen}
        onCancel={() => setIsCloseOpen(false)}
        onConfirm={handleCloseConfirm}
        title={`Close & Archive Ticket #${ticket.id}`}
        description="Confirm customer satisfaction or final disposition to archive this support case."
        confirmText="Close Ticket"
        loading={isClosing}
      />

      {ticket.rideId && canTriageDisputes && (
        <CreateDisputeModal
          isOpen={isDisputeModalOpen}
          initialRideId={ticket.rideId}
          onClose={() => setIsDisputeModalOpen(false)}
          onCreated={(created) => {
            void refetchDisputes()
            setSuccessNotice({
              title: 'Payment Dispute Logged',
              message: `Dispute #${created.id} was created for ride #${created.rideId}.`,
              primaryText: 'Open Dispute',
              onPrimary: () => navigate(`${disputeBasePath}/${created.id}`),
            })
          }}
        />
      )}

      <SuccessModal
        isOpen={Boolean(successNotice)}
        onClose={() => setSuccessNotice(null)}
        title={successNotice?.title}
        message={successNotice?.message}
        primaryButtonText={successNotice?.primaryText || 'Continue'}
        onPrimaryAction={() => {
          const cb = successNotice?.onPrimary
          setSuccessNotice(null)
          cb?.()
        }}
        secondaryButtonText={successNotice?.onPrimary ? 'Stay on Ticket' : 'Close'}
        onSecondaryAction={() => setSuccessNotice(null)}
      />
    </PageWrapper>
  )
}

export default ComplaintDetailsPage
