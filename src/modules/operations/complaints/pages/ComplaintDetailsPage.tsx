import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  AlertTriangle,
  Archive,
  ArrowDown,
  Car,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FileText,
  History,
  LifeBuoy,
  Lock,
  MessageSquare,
  Phone,
  Send,
  ShieldAlert,
  Sparkles,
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
  EXECUTIVE_INPUT_CLASS,
  EXECUTIVE_OUTLINE_BTN_CLASS,
  EXECUTIVE_PAGE_WRAPPER_CLASS,
  EXECUTIVE_PRIMARY_BTN_CLASS,
  ExecutivePageHeader,
  PillTabs,
  SectionCard,
  SpecList,
  SpecRow,
  StatusPill,
  formatExecutiveTimestamp,
  type ExecutiveTabItem,
} from '@/shared/components/executive'
import { cn } from '@/shared/utils'
import {
  useAddComplaintMessage,
  useAssignComplaint,
  useCloseComplaint,
  useComplaint,
  useResolveComplaint,
  useTicketAgents,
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
import type { ComplaintMessage, ComplaintStatus } from '../types'

type ComplaintDetailTab = 'conversation' | 'overview' | 'ride' | 'timeline' | 'audit'

interface AuditRecord {
  id?: string
  action?: string
  actor?: string
  notes?: string
  timestamp?: string
  createdAt?: string
}

interface QuickReplyTemplate {
  id: string
  label: string
  text: string
}

const QUICK_REPLY_TEMPLATES: QuickReplyTemplate[] = [
  {
    id: 'investigating',
    label: 'Investigating',
    text: 'Hi, we have received your report and our support team is reviewing the details now.',
  },
  {
    id: 'need-details',
    label: 'Request Info',
    text: 'Could you please share any additional details so we can resolve this quickly?',
  },
  {
    id: 'fare-audit',
    label: 'Fare Audit',
    text: 'We are reviewing the fare and payment breakdown for this ride and will update you shortly.',
  },
  {
    id: 'resolved-check',
    label: 'Wrap-up',
    text: 'We have completed our review and addressed this issue. Please reply if you need further help.',
  },
]

const STATUS_OVERRIDE_OPTIONS: Array<{ value: ComplaintStatus; label: string }> = [
  { value: 'open', label: 'Open · In Queue' },
  { value: 'investigating', label: 'Investigating' },
  { value: 'waiting_customer', label: 'Awaiting Customer' },
]

function formatStatusLabel(value: string): string {
  return value
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
}

function getInitials(name?: string): string {
  const cleaned = (name || '').trim()
  if (!cleaned) return 'U'
  const parts = cleaned.split(/\s+/).slice(0, 2)
  return parts.map((p) => p[0]?.toUpperCase() || '').join('') || 'U'
}

function formatMessageTime(iso: string): string {
  const parsed = new Date(iso)
  if (Number.isNaN(parsed.getTime())) return ''
  return parsed.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  })
}

function formatTimeOnly(iso: string): string {
  const parsed = new Date(iso)
  if (Number.isNaN(parsed.getTime())) return ''
  return parsed.toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
  })
}

function formatDayLabel(iso: string): string {
  const parsed = new Date(iso)
  if (Number.isNaN(parsed.getTime())) return ''
  const now = new Date()
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const startOfDay = new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate()).getTime()
  const diffDays = Math.round((startOfToday - startOfDay) / 86_400_000)
  if (diffDays === 0) return 'Today'
  if (diffDays === 1) return 'Yesterday'
  return parsed.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export const ComplaintDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const authUser = useAuthStore((s) => s.user)

  const canWriteComplaints =
    hasPermission(authUser, 'operations:write') || hasPermission(authUser, 'support:write')
  const canTriageDisputes =
    hasPermission(authUser, 'finance:execute') ||
    hasPermission(authUser, 'operations:write') ||
    hasPermission(authUser, 'support:write')
  const canReadDisputes =
    hasPermission(authUser, 'operations:read') ||
    hasPermission(authUser, 'support:read') ||
    hasPermission(authUser, 'finance:read')
  const canReadAudit = hasPermission(authUser, 'audit:read')
  const disputeBasePath = hasPermission(authUser, 'operations:read')
    ? '/operations/disputes'
    : '/financial-operations/disputes'

  const [activeTab, setActiveTab] = useState<ComplaintDetailTab>('conversation')
  const [messageInput, setMessageInput] = useState('')
  const [isInternalNote, setIsInternalNote] = useState(false)
  const [isResolveModalOpen, setIsResolveModalOpen] = useState(false)
  const [isCloseModalOpen, setIsCloseModalOpen] = useState(false)
  const [isDisputeModalOpen, setIsDisputeModalOpen] = useState(false)
  const [selectedAgentValue, setSelectedAgentValue] = useState('')
  const [copiedField, setCopiedField] = useState<'ticket' | 'uuid' | 'phone' | null>(null)
  const [inlineComposerNotice, setInlineComposerNotice] = useState<{
    tone: 'emerald' | 'rose'
    text: string
  } | null>(null)
  const [successDialog, setSuccessDialog] = useState<{
    title: string
    message: string
    primaryText?: string
    onPrimary?: () => void
  } | null>(null)
  const [lastUpdated, setLastUpdated] = useState(() => formatExecutiveTimestamp())
  const [showScrollToBottom, setShowScrollToBottom] = useState(false)

  const chatScrollRef = useRef<HTMLDivElement | null>(null)
  const isNearBottomRef = useRef(true)
  const prevMsgCountRef = useRef(0)

  const { data: ticket, isLoading, isFetching, isError, refetch } = useComplaint(id || '', 5000)
  const { data: agents = [] } = useTicketAgents()

  const rideId = ticket?.rideId
  const {
    data: ride,
    isLoading: isLoadingRide,
    refetch: refetchRide,
  } = useQuery({
    queryKey: ['operations', 'complaint-ride', rideId],
    queryFn: () => OperationsService.getRideById(rideId!),
    enabled: Boolean(rideId),
  })

  const { data: auditsRes, refetch: refetchAudits } = useQuery({
    queryKey: ['operations', 'complaint-audits', id],
    queryFn: () => AuditLogService.getAuditLogs({ search: id }),
    enabled: Boolean(id) && canReadAudit,
  })
  const linkedAudits = useMemo<AuditRecord[]>(
    () => (Array.isArray(auditsRes?.data) ? (auditsRes.data as AuditRecord[]) : []),
    [auditsRes],
  )

  const { data: disputesRes, refetch: refetchDisputes } = useQuery({
    queryKey: ['operations', 'complaint-disputes', rideId],
    queryFn: () => FinancialService.getDisputes({ search: rideId }),
    enabled: Boolean(rideId) && canReadDisputes,
  })
  const linkedDisputes = useMemo(
    () => (disputesRes?.data || []).filter((d) => d.rideId === rideId),
    [disputesRes, rideId],
  )

  const assignMutation = useAssignComplaint()
  const statusMutation = useUpdateComplaintStatus()
  const messageMutation = useAddComplaintMessage()
  const resolveMutation = useResolveComplaint()
  const closeMutation = useCloseComplaint()

  const messages = useMemo<ComplaintMessage[]>(() => {
    if (!ticket) return []
    if (ticket.messages && ticket.messages.length > 0) return ticket.messages
    if (ticket.description) {
      return [
        {
          id: `${ticket.id}-initial`,
          authorType: 'CUSTOMER',
          authorName: ticket.raisedByName,
          body: ticket.description,
          isInternal: false,
          createdAt: ticket.createdAt,
        },
      ]
    }
    return []
  }, [ticket])

  useEffect(() => {
    if (!ticket) return
    if (ticket.assignedTo && agents.length > 0) {
      const matched = agents.find(
        (a) =>
          a.displayName === ticket.assignedTo ||
          a.id === ticket.assignedTo ||
          a.userId === ticket.assignedTo,
      )
      setSelectedAgentValue(matched ? matched.displayName || matched.id : '')
      return
    }
    setSelectedAgentValue('')
  }, [ticket, agents])

  const scrollChatToBottom = (behavior: ScrollBehavior = 'auto') => {
    const el = chatScrollRef.current
    if (!el) return
    if (typeof el.scrollTo === 'function') {
      el.scrollTo({ top: el.scrollHeight, behavior })
    } else {
      el.scrollTop = el.scrollHeight
    }
    isNearBottomRef.current = true
    setShowScrollToBottom(false)
  }

  const handleChatScroll = () => {
    const el = chatScrollRef.current
    if (!el) return
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight
    const nearBottom = distanceFromBottom <= 80
    isNearBottomRef.current = nearBottom
    setShowScrollToBottom(!nearBottom)
  }

  useEffect(() => {
    if (activeTab !== 'conversation') return
    const prevCount = prevMsgCountRef.current
    const nextCount = messages.length
    prevMsgCountRef.current = nextCount

    if (prevCount === 0 && nextCount > 0) {
      scrollChatToBottom('auto')
    } else if (nextCount > prevCount && isNearBottomRef.current) {
      scrollChatToBottom('smooth')
    }
  }, [messages.length, activeTab])

  const handleRefresh = async () => {
    await Promise.all([
      refetch(),
      rideId ? refetchRide() : Promise.resolve(),
      canReadAudit ? refetchAudits() : Promise.resolve(),
      rideId && canReadDisputes ? refetchDisputes() : Promise.resolve(),
    ])
    setLastUpdated(formatExecutiveTimestamp())
  }

  const handleCopy = async (value: string, field: 'ticket' | 'uuid' | 'phone') => {
    try {
      await navigator.clipboard?.writeText(value)
      setCopiedField(field)
      setTimeout(() => setCopiedField(null), 1800)
    } catch {
      // Clipboard may be unavailable in restricted contexts.
    }
  }

  const handleAssignAgent = async (agentNameOrId: string) => {
    if (!id || !canWriteComplaints || !agentNameOrId) return
    setSelectedAgentValue(agentNameOrId)
    try {
      await assignMutation.mutateAsync({ id, agentName: agentNameOrId })
      setLastUpdated(formatExecutiveTimestamp())
      setInlineComposerNotice({
        tone: 'emerald',
        text: `Assigned ticket to ${agentNameOrId}.`,
      })
      setTimeout(() => setInlineComposerNotice(null), 3500)
    } catch (err) {
      setInlineComposerNotice({
        tone: 'rose',
        text: err instanceof Error ? err.message : 'Unable to assign specialist.',
      })
    }
  }

  const handleAssignToMe = async () => {
    if (!id || !canWriteComplaints) return
    const matchedAgent = agents.find((a) => a.userId === authUser?.id || a.displayName === authUser?.name)
    const targetName =
      matchedAgent?.displayName || matchedAgent?.id || authUser?.name || agents[0]?.displayName || 'Support Specialist'
    await handleAssignAgent(targetName)
  }

  const handleStatusChange = async (status: ComplaintStatus) => {
    if (!id || !canWriteComplaints || !ticket || ticket.status === status) return
    try {
      await statusMutation.mutateAsync({
        id,
        status,
        notes: `Status changed to ${formatStatusLabel(status)} from investigation desk.`,
      })
      setLastUpdated(formatExecutiveTimestamp())
      setInlineComposerNotice({
        tone: 'emerald',
        text: `Ticket status updated to ${formatStatusLabel(status)}.`,
      })
      setTimeout(() => setInlineComposerNotice(null), 3500)
    } catch (err) {
      setInlineComposerNotice({
        tone: 'rose',
        text: err instanceof Error ? err.message : 'Unable to update status.',
      })
    }
  }

  const handleSendMessage = async (e?: React.FormEvent) => {
    e?.preventDefault()
    if (!id || !messageInput.trim() || !canWriteComplaints || messageMutation.isPending) return
    const body = messageInput.trim()
    const internal = isInternalNote
    try {
      await messageMutation.mutateAsync({ id, body, isInternal: internal })
      setMessageInput('')
      setIsInternalNote(false)
      isNearBottomRef.current = true
      setLastUpdated(formatExecutiveTimestamp())
      setInlineComposerNotice({
        tone: 'emerald',
        text: internal
          ? 'Internal specialist note added.'
          : 'Reply sent to customer · status updated to Awaiting Customer.',
      })
      setTimeout(() => setInlineComposerNotice(null), 4000)
    } catch (err) {
      setInlineComposerNotice({
        tone: 'rose',
        text: err instanceof Error ? err.message : 'Failed to send reply.',
      })
    }
  }

  const handleComposerKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault()
      void handleSendMessage()
    }
  }

  const handleResolveConfirm = async (notes: string) => {
    if (!id || !canWriteComplaints) return
    try {
      await resolveMutation.mutateAsync({ id, resolutionNotes: notes })
      setIsResolveModalOpen(false)
      setLastUpdated(formatExecutiveTimestamp())
      setSuccessDialog({
        title: 'Ticket Marked Resolved',
        message: 'Resolution summary saved and ticket marked as Resolved.',
      })
    } catch (err) {
      setInlineComposerNotice({
        tone: 'rose',
        text: err instanceof Error ? err.message : 'Failed to resolve ticket.',
      })
    }
  }

  const handleCloseConfirm = async (notes: string) => {
    if (!id || !canWriteComplaints) return
    try {
      await closeMutation.mutateAsync({ id, notes })
      setIsCloseModalOpen(false)
      setLastUpdated(formatExecutiveTimestamp())
      setSuccessDialog({
        title: 'Ticket Closed & Archived',
        message: 'Final closure notes logged and conversation archived.',
      })
    } catch (err) {
      setInlineComposerNotice({
        tone: 'rose',
        text: err instanceof Error ? err.message : 'Failed to close ticket.',
      })
    }
  }

  if (isLoading) {
    return (
      <PageWrapper className={EXECUTIVE_PAGE_WRAPPER_CLASS}>
        <div className="space-y-4 py-2">
          <div className="h-24 rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-24 rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
            ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 h-96 rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
            <div className="h-96 rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
          </div>
        </div>
      </PageWrapper>
    )
  }

  if (isError || !ticket) {
    return (
      <PageWrapper className={EXECUTIVE_PAGE_WRAPPER_CLASS}>
        <ExecutivePageHeader
          title="Ticket Not Found"
          description={`Complaint record #${id || 'unknown'} could not be retrieved.`}
          backTo="/operations/complaints"
          backTitle="Back to Complaints"
        />
        <SectionCard
          title="UNABLE TO LOAD TICKET"
          subtitle="Verify the ticket identifier or retry fetching from the operations server."
          icon={<AlertTriangle className="w-[18px] h-[18px]" />}
        >
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => void refetch()} className={EXECUTIVE_PRIMARY_BTN_CLASS}>
              Retry Lookup
            </button>
            <button
              type="button"
              onClick={() => navigate('/operations/complaints')}
              className={EXECUTIVE_OUTLINE_BTN_CLASS}
            >
              Return to Complaints Queue
            </button>
          </div>
        </SectionCard>
      </PageWrapper>
    )
  }

  const ticketCode = ticket.ticketNumber || `#${ticket.id.slice(0, 8)}`
  const ticketTitle = ticket.subject ? `${ticketCode} · ${ticket.subject}` : `${ticketCode} · ${ticket.category}`
  const isResolved = ticket.status === 'resolved' || ticket.status === 'closed'
  const isClosed = ticket.status === 'closed'
  const slaBreached = isComplaintSlaBreached(ticket.createdAt, ticket.priority, ticket.resolvedAt)

  const tabs: ExecutiveTabItem[] = [
    { id: 'conversation', label: 'Conversation', count: messages.length, icon: MessageSquare },
    { id: 'overview', label: 'Ticket Overview', icon: FileText },
    { id: 'ride', label: 'Ride & Disputes', count: linkedDisputes.length, icon: Car },
    { id: 'timeline', label: 'SLA Timeline', count: ticket.timeline.length, icon: Clock },
    { id: 'audit', label: 'Audit Logs', count: linkedAudits.length, icon: History },
  ]

  return (
    <PageWrapper className={EXECUTIVE_PAGE_WRAPPER_CLASS}>
      <ExecutivePageHeader
        title={ticketTitle}
        description={`${ticket.category} · Reported by ${ticket.raisedByName} (${ticket.raisedBy})${
          ticket.userPhoneNumber ? ` · ${ticket.userPhoneNumber}` : ''
        }`}
        backTo="/operations/complaints"
        backTitle="Back to Complaints Queue"
        lastUpdated={lastUpdated}
        onRefresh={() => void handleRefresh()}
        isRefreshing={isFetching}
        liveIndicator={!isClosed}
        badge={
          <div className="flex flex-wrap items-center gap-1.5">
            <ComplaintStatusBadge status={ticket.status} />
            <ComplaintPriorityPill priority={ticket.priority} />
            <StatusPill
              label={slaBreached ? 'SLA Breached' : 'Within SLA'}
              tone={slaBreached ? 'rose' : 'emerald'}
              showDot={false}
            />
          </div>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canWriteComplaints && !isResolved && (
              <>
                {agents.length > 0 ? (
                  <select
                    aria-label="Assign Specialist"
                    value={selectedAgentValue}
                    disabled={assignMutation.isPending}
                    onChange={(e) => {
                      if (e.target.value) void handleAssignAgent(e.target.value)
                    }}
                    className="h-9 px-3 rounded-[10px] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#1F2B6D]/20"
                  >
                    <option value="">
                      {assignMutation.isPending ? 'Assigning...' : 'Assign Specialist...'}
                    </option>
                    {agents.map((agent) => {
                      const label = agent.displayName || agent.id
                      return (
                        <option key={agent.id} value={label}>
                          {label} ({agent.activeTickets} open)
                        </option>
                      )
                    })}
                  </select>
                ) : (
                  <button
                    type="button"
                    disabled={assignMutation.isPending}
                    onClick={() => void handleAssignToMe()}
                    className={EXECUTIVE_OUTLINE_BTN_CLASS}
                  >
                    <UserCheck className="w-4 h-4" />
                    <span>{assignMutation.isPending ? 'Assigning...' : 'Assign to Me'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setIsResolveModalOpen(true)}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-[10px] text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm transition cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Resolve Ticket</span>
                </button>
              </>
            )}

            {canWriteComplaints && !isClosed && (
              <button
                type="button"
                onClick={() => setIsCloseModalOpen(true)}
                className={EXECUTIVE_OUTLINE_BTN_CLASS}
              >
                <Archive className="w-4 h-4" />
                <span>Close Ticket</span>
              </button>
            )}

            {ticket.rideId && canTriageDisputes && (
              <button
                type="button"
                onClick={() => setIsDisputeModalOpen(true)}
                className={EXECUTIVE_OUTLINE_BTN_CLASS}
              >
                <ShieldAlert className="w-4 h-4 text-rose-500" />
                <span>Log Dispute</span>
              </button>
            )}
          </div>
        }
      />

      {activeTab !== 'conversation' && (
        <InfoCardGrid cols={4}>
          <InfoCard
            label="Priority & Category"
            value={ticket.priority.toUpperCase()}
            icon={ShieldAlert}
            variant="blue"
            subtitle={ticket.category}
          />
          <InfoCard
            label="SLA Health"
            value={slaBreached ? 'Breached' : 'On Track'}
            icon={Clock}
            variant="blue"
            subtitle={
              ticket.slaDueAt
                ? `Due ${formatMessageTime(ticket.slaDueAt)}`
                : `Logged ${new Date(ticket.createdAt).toLocaleDateString('en-IN')}`
            }
          />
          <InfoCard
            label="Assigned Specialist"
            value={ticket.assignedTo || 'Unassigned'}
            icon={UserCheck}
            variant="blue"
            subtitle={`${messages.length} message${messages.length === 1 ? '' : 's'} logged`}
          />
          <InfoCard
            label="Linked Trip & Channel"
            value={ticket.rideCode || (ticket.rideId ? `#${ticket.rideId.slice(0, 8)}` : 'General')}
            icon={Car}
            variant="blue"
            subtitle={`Channel: ${(ticket.channel || 'IN_APP').replace(/_/g, ' ')}`}
          />
        </InfoCardGrid>
      )}

      <PillTabs
        tabs={tabs}
        activeTab={activeTab}
        onChange={(next) => setActiveTab(next as ComplaintDetailTab)}
      />

      {activeTab === 'conversation' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
          {/* LEFT 2/3: Bounded Scrollable Chat Workspace & Docked Composer */}
          <SectionCard
            className="lg:col-span-2 h-[540px] lg:h-[calc(100vh-250px)] lg:min-h-[460px] lg:max-h-[640px]"
            title="SUPPORT CONVERSATION"
            subtitle="Real-time customer chat & internal investigation notes."
            icon={<MessageSquare className="w-[18px] h-[18px]" />}
            count={messages.length}
            headerRight={
              <div className="flex items-center gap-2">
                {!isClosed ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    Auto-syncing
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-semibold">
                    Archived
                  </span>
                )}
              </div>
            }
            bodyClassName="p-0 flex flex-col min-h-0 overflow-hidden"
          >
            {/* Internal Scrollable Message Feed */}
            <div className="relative flex-1 min-h-0 flex flex-col">
              <div
                ref={chatScrollRef}
                onScroll={handleChatScroll}
                className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-2 bg-slate-50/80 dark:bg-slate-950/40 [scrollbar-width:thin]"
              >
                {messages.length === 0 ? (
                  <div className="h-full flex items-center justify-center py-12 text-center text-xs text-slate-500">
                    No messages on this ticket yet. Send the first response below.
                  </div>
                ) : (
                  messages.map((msg, idx) => {
                    const prevMsg = idx > 0 ? messages[idx - 1] : null
                    const currentDay = formatDayLabel(msg.createdAt)
                    const prevDay = prevMsg ? formatDayLabel(prevMsg.createdAt) : ''
                    const showDayDivider = idx === 0 || currentDay !== prevDay

                    const isSameAuthorBurst =
                      Boolean(prevMsg) &&
                      !showDayDivider &&
                      !msg.isInternal &&
                      !prevMsg?.isInternal &&
                      prevMsg?.authorType === msg.authorType &&
                      prevMsg?.authorName === msg.authorName &&
                      Math.abs(
                        new Date(msg.createdAt).getTime() -
                          new Date(prevMsg!.createdAt).getTime(),
                      ) <= 180_000

                    const dayDividerEl = showDayDivider ? (
                      <div key={`${msg.id}-day`} className="flex justify-center py-1.5">
                        <span className="px-3 py-0.5 rounded-full bg-slate-200/80 dark:bg-slate-800 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          {currentDay}
                        </span>
                      </div>
                    ) : null

                    if (msg.isInternal) {
                      return (
                        <React.Fragment key={msg.id}>
                          {dayDividerEl}
                          <div className="my-2 rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/90 dark:bg-amber-950/30 px-4 py-2.5 text-xs space-y-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="inline-flex items-center gap-1.5 font-bold text-amber-800 dark:text-amber-300">
                                <Lock className="w-3.5 h-3.5" />
                                <span>INTERNAL NOTE · Hidden from Customer</span>
                              </div>
                              <span className="text-[11px] font-mono text-amber-700/80 dark:text-amber-400">
                                {msg.authorName} · {formatTimeOnly(msg.createdAt)}
                              </span>
                            </div>
                            <p className="text-slate-700 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                              {msg.body}
                            </p>
                          </div>
                        </React.Fragment>
                      )
                    }

                    if (msg.authorType === 'SYSTEM') {
                      return (
                        <React.Fragment key={msg.id}>
                          {dayDividerEl}
                          <div className="flex justify-center py-1">
                            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-200/70 dark:bg-slate-800 text-[11px] text-slate-600 dark:text-slate-300 font-medium">
                              <span>{msg.body}</span>
                              <span className="text-slate-400 font-mono">
                                {formatTimeOnly(msg.createdAt)}
                              </span>
                            </div>
                          </div>
                        </React.Fragment>
                      )
                    }

                    if (msg.authorType === 'CUSTOMER') {
                      return (
                        <React.Fragment key={msg.id}>
                          {dayDividerEl}
                          <div
                            className={cn(
                              'flex items-start gap-2.5 max-w-[82%]',
                              isSameAuthorBurst ? 'pt-0.5' : 'pt-2',
                            )}
                          >
                            {isSameAuthorBurst ? (
                              <div className="w-8 shrink-0" />
                            ) : (
                              <div className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-800 text-[#1F2B6D] dark:text-slate-200 font-bold text-[11px] flex items-center justify-center shrink-0">
                                {getInitials(msg.authorName || ticket.raisedByName)}
                              </div>
                            )}
                            <div className="flex flex-col items-start gap-1 min-w-0">
                              {!isSameAuthorBurst && (
                                <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                                  <span className="font-bold text-slate-700 dark:text-slate-200">
                                    {msg.authorName || ticket.raisedByName}
                                  </span>
                                  <span className="px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 text-[9px] font-bold uppercase tracking-wide">
                                    Customer
                                  </span>
                                  <span className="font-mono text-[10px]">
                                    {formatTimeOnly(msg.createdAt)}
                                  </span>
                                </div>
                              )}
                              <div className="w-fit max-w-full rounded-2xl rounded-tl-sm bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 px-3.5 py-2 text-xs sm:text-[13px] text-slate-800 dark:text-slate-100 shadow-2xs whitespace-pre-wrap break-words leading-relaxed">
                                {msg.body}
                              </div>
                            </div>
                          </div>
                        </React.Fragment>
                      )
                    }

                    return (
                      <React.Fragment key={msg.id}>
                        {dayDividerEl}
                        <div
                          className={cn(
                            'flex items-start justify-end gap-2.5 ml-auto max-w-[82%]',
                            isSameAuthorBurst ? 'pt-0.5' : 'pt-2',
                          )}
                        >
                          <div className="flex flex-col items-end gap-1 min-w-0">
                            {!isSameAuthorBurst && (
                              <div className="flex items-center justify-end gap-1.5 text-[11px] text-slate-500">
                                <span className="font-mono text-[10px]">
                                  {formatTimeOnly(msg.createdAt)}
                                </span>
                                <span className="px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-950/60 text-[#1F2B6D] dark:text-blue-300 text-[9px] font-bold uppercase tracking-wide">
                                  Support Agent
                                </span>
                                <span className="font-bold text-slate-700 dark:text-slate-200">
                                  {msg.authorName || 'Support Specialist'}
                                </span>
                              </div>
                            )}
                            <div className="w-fit max-w-full rounded-2xl rounded-tr-sm bg-[#1F2B6D] text-white px-3.5 py-2 text-xs sm:text-[13px] shadow-sm text-left whitespace-pre-wrap break-words leading-relaxed">
                              {msg.body}
                            </div>
                          </div>
                          {isSameAuthorBurst ? (
                            <div className="w-8 shrink-0" />
                          ) : (
                            <div className="w-8 h-8 rounded-full bg-[#1F2B6D] text-white font-bold text-[11px] flex items-center justify-center shrink-0">
                              {getInitials(msg.authorName || 'Support')}
                            </div>
                          )}
                        </div>
                      </React.Fragment>
                    )
                  })
                )}
              </div>

              {showScrollToBottom && (
                <button
                  type="button"
                  onClick={() => scrollChatToBottom('smooth')}
                  className="absolute bottom-3 right-4 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-md text-[11px] font-bold text-[#1F2B6D] dark:text-blue-300 hover:bg-slate-50 transition cursor-pointer"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                  <span>Latest</span>
                </button>
              )}
            </div>

            {/* Docked Composer */}
            {canWriteComplaints && !isClosed ? (
              <form
                onSubmit={(e) => void handleSendMessage(e)}
                className={cn(
                  'shrink-0 border-t border-slate-200 dark:border-slate-800 px-4 py-3 space-y-2 transition-colors',
                  isInternalNote
                    ? 'bg-amber-50/60 dark:bg-amber-950/20'
                    : 'bg-white dark:bg-slate-900',
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex rounded-xl p-0.5 bg-slate-100 dark:bg-slate-800">
                    <button
                      type="button"
                      onClick={() => setIsInternalNote(false)}
                      className={cn(
                        'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer',
                        !isInternalNote
                          ? 'bg-[#1F2B6D] text-white shadow-2xs'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900',
                      )}
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>Public Reply</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsInternalNote(true)}
                      className={cn(
                        'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer',
                        isInternalNote
                          ? 'bg-amber-600 text-white shadow-2xs'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900',
                      )}
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>Internal Note</span>
                    </button>
                  </div>

                  <span className="text-[11px] text-slate-500">
                    {isInternalNote
                      ? 'Visible only to operations & support team'
                      : 'Sends push/chat update to customer'}
                  </span>
                </div>

                {/* Quick Reply Chips */}
                {!isInternalNote && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-slate-400 mr-1">
                      <Sparkles className="w-3 h-3" />
                      Quick Replies:
                    </span>
                    {QUICK_REPLY_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() =>
                          setMessageInput((prev) => (prev.trim() ? `${prev.trim()} ${tpl.text}` : tpl.text))
                        }
                        className="px-2.5 py-0.5 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-slate-700 text-[11px] font-semibold text-slate-600 dark:text-slate-200 transition cursor-pointer"
                      >
                        {tpl.label}
                      </button>
                    ))}
                  </div>
                )}

                <textarea
                  rows={2}
                  value={messageInput}
                  onChange={(e) => setMessageInput(e.target.value)}
                  onKeyDown={handleComposerKeyDown}
                  placeholder={
                    isInternalNote
                      ? 'Write a private investigation note for support specialists...'
                      : `Reply to ${ticket.raisedByName}... (Press Ctrl+Enter to send)`
                  }
                  className={cn(
                    'w-full px-3 py-2 text-xs sm:text-[13px] min-h-[56px] max-h-[120px] resize-none rounded-xl border text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 transition',
                    isInternalNote
                      ? 'bg-white dark:bg-slate-900 border-amber-300 dark:border-amber-700 focus:ring-amber-500/25'
                      : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 focus:ring-[#1F2B6D]/20 focus:border-[#1F2B6D]',
                  )}
                />

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[11px] min-h-[16px]">
                    {inlineComposerNotice ? (
                      <span
                        className={cn(
                          'font-semibold',
                          inlineComposerNotice.tone === 'emerald'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400',
                        )}
                      >
                        {inlineComposerNotice.text}
                      </span>
                    ) : (
                      <span className="text-slate-400">Tip: Press Ctrl+Enter to send immediately</span>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={!messageInput.trim() || messageMutation.isPending}
                    className={cn(
                      'px-4 py-1.5 rounded-[10px] text-xs font-semibold inline-flex items-center gap-1.5 text-white shadow-sm transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed',
                      isInternalNote
                        ? 'bg-amber-600 hover:bg-amber-700'
                        : 'bg-[#1F2B6D] hover:bg-[#182258]',
                    )}
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>
                      {messageMutation.isPending
                        ? 'Sending...'
                        : isInternalNote
                          ? 'Save Internal Note'
                          : 'Send Reply'}
                    </span>
                  </button>
                </div>
              </form>
            ) : (
              <div className="shrink-0 border-t border-slate-200 dark:border-slate-800 p-4 bg-slate-50 dark:bg-slate-900/80 text-xs text-slate-500 text-center">
                {isClosed
                  ? 'This ticket is closed and archived. Conversation is read-only.'
                  : 'You have read-only access to this conversation.'}
              </div>
            )}
          </SectionCard>

          {/* RIGHT 1/3: Sticky Investigation Context Rail */}
          <div className="space-y-4 lg:sticky lg:top-4">
            <SectionCard
              title="CUSTOMER & CASE CONTEXT"
              icon={<LifeBuoy className="w-[18px] h-[18px]" />}
              bodyClassName="p-4 space-y-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-[#1F2B6D] dark:text-white">
                    {ticket.raisedByName}
                  </p>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 mt-0.5">
                    {ticket.raisedBy} Account
                  </p>
                </div>
                <ComplaintStatusBadge status={ticket.status} />
              </div>

              {ticket.userPhoneNumber && (
                <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700">
                  <a
                    href={`tel:${ticket.userPhoneNumber}`}
                    className="inline-flex items-center gap-2 text-xs font-mono font-bold text-[#1F2B6D] dark:text-blue-400 hover:underline"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    <span>{ticket.userPhoneNumber}</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => void handleCopy(ticket.userPhoneNumber!, 'phone')}
                    className="text-[11px] font-semibold text-slate-500 hover:text-[#1F2B6D] inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copiedField === 'phone' ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-600" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
              )}

              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2 py-1 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-500">Ticket Ref</span>
                  <button
                    type="button"
                    onClick={() => void handleCopy(ticketCode, 'ticket')}
                    className="font-mono font-bold text-[#1F2B6D] dark:text-blue-400 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>{ticketCode}</span>
                    {copiedField === 'ticket' ? (
                      <Check className="w-3 h-3 text-emerald-600" />
                    ) : (
                      <Copy className="w-3 h-3 opacity-60" />
                    )}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 py-1 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-500">Internal UUID</span>
                  <button
                    type="button"
                    onClick={() => void handleCopy(ticket.id, 'uuid')}
                    title={ticket.id}
                    className="font-mono text-[11px] text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 inline-flex items-center gap-1 cursor-pointer max-w-[165px] truncate"
                  >
                    <span className="truncate">{ticket.id}</span>
                    {copiedField === 'uuid' ? (
                      <Check className="w-3 h-3 text-emerald-600 shrink-0" />
                    ) : (
                      <Copy className="w-3 h-3 opacity-60 shrink-0" />
                    )}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 py-1 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-500">Logged At</span>
                  <span className="font-mono text-[11px] text-slate-700 dark:text-slate-300">
                    {formatMessageTime(ticket.createdAt)}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 py-1">
                  <span className="text-slate-500">Channel</span>
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    {(ticket.channel || 'IN_APP').replace(/_/g, ' ')}
                  </span>
                </div>
              </div>

              {canWriteComplaints && !isResolved && (
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                  <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-500">
                    Quick Status Transition
                  </label>
                  <select
                    aria-label="Ticket Status"
                    value={
                      ticket.status === 'assigned'
                        ? 'investigating'
                        : STATUS_OVERRIDE_OPTIONS.some((o) => o.value === ticket.status)
                          ? ticket.status
                          : 'investigating'
                    }
                    disabled={statusMutation.isPending}
                    onChange={(e) => void handleStatusChange(e.target.value as ComplaintStatus)}
                    className={EXECUTIVE_INPUT_CLASS}
                  >
                    {STATUS_OVERRIDE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </SectionCard>

            <SectionCard
              title="INITIAL REPORT"
              icon={<FileText className="w-[18px] h-[18px]" />}
              bodyClassName="p-4 space-y-3"
            >
              <p className="text-xs text-slate-700 dark:text-slate-200 whitespace-pre-wrap leading-relaxed bg-slate-50 dark:bg-slate-800/70 rounded-xl p-3 border border-slate-100 dark:border-slate-800">
                {ticket.description}
              </p>

              {ticket.resolutionNotes && (
                <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 space-y-1">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                    Resolution Summary
                  </p>
                  <p className="text-xs text-emerald-900 dark:text-emerald-100 whitespace-pre-wrap">
                    {ticket.resolutionNotes}
                  </p>
                </div>
              )}
            </SectionCard>

            <SectionCard
              title="LINKED RIDE SNAPSHOT"
              icon={<Car className="w-[18px] h-[18px]" />}
              bodyClassName="p-4 space-y-3"
            >
              {ticket.rideId ? (
                <>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono font-bold text-[#1F2B6D] dark:text-blue-400">
                      {ticket.rideCode || ride?.rideCode || `#${ticket.rideId.slice(0, 8)}`}
                    </span>
                    {ride && (
                      <StatusPill label={formatStatusLabel(ride.status)} tone="blue" showDot={false} />
                    )}
                  </div>

                  {ride ? (
                    <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                      <p className="truncate" title={ride.pickupLocation}>
                        <span className="font-semibold text-slate-500">From:</span> {ride.pickupLocation}
                      </p>
                      <p className="truncate" title={ride.dropLocation}>
                        <span className="font-semibold text-slate-500">To:</span> {ride.dropLocation}
                      </p>
                      <div className="flex items-center justify-between pt-1 border-t border-slate-100 dark:border-slate-800">
                        <span className="text-slate-500">
                          Driver: {ride.driverName || ticket.driverName || 'Assigned'}
                        </span>
                        <span className="font-mono font-bold text-slate-900 dark:text-white">
                          ₹{ride.finalFare.toFixed(2)}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">
                      {isLoadingRide ? 'Loading ride summary...' : 'Open ride monitor for full telemetry.'}
                    </p>
                  )}

                  <div className="flex flex-col sm:flex-row gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => navigate(`/operations/ride-monitor/${ticket.rideId}`)}
                      className={`${EXECUTIVE_PRIMARY_BTN_CLASS} flex-1 text-xs`}
                    >
                      Open Ride Monitor
                    </button>
                    {canTriageDisputes && (
                      <button
                        type="button"
                        onClick={() => setIsDisputeModalOpen(true)}
                        className={`${EXECUTIVE_OUTLINE_BTN_CLASS} text-xs`}
                      >
                        Dispute
                      </button>
                    )}
                  </div>
                </>
              ) : (
                <p className="text-xs text-slate-500">
                  General support ticket — not linked to a specific trip.
                </p>
              )}
            </SectionCard>
          </div>
        </div>
      )}

      {activeTab === 'overview' && (
        <SectionCard
          title="TICKET SPECIFICATION"
          subtitle="Full metadata, participant identifiers, and resolution details."
          icon={<FileText className="w-[18px] h-[18px]" />}
        >
          <SpecList>
            <SpecRow label="Ticket Number" value={ticketCode} valueClassName="font-mono" />
            <SpecRow label="Internal Ticket UUID" value={ticket.id} valueClassName="font-mono text-xs" />
            <SpecRow label="Subject" value={ticket.subject || ticket.category} />
            <SpecRow label="Category" value={ticket.category} />
            <SpecRow label="Status" value={<ComplaintStatusBadge status={ticket.status} />} />
            <SpecRow label="Priority" value={<ComplaintPriorityPill priority={ticket.priority} />} />
            <SpecRow
              label="Raised By"
              value={`${ticket.raisedByName} (${ticket.raisedBy.toUpperCase()})`}
            />
            {ticket.userPhoneNumber && (
              <SpecRow label="Customer Phone" value={ticket.userPhoneNumber} valueClassName="font-mono" />
            )}
            <SpecRow label="Assigned Specialist" value={ticket.assignedTo || 'Unassigned'} />
            <SpecRow label="Channel" value={(ticket.channel || 'IN_APP').replace(/_/g, ' ')} />
            <SpecRow label="Driver Partner" value={ticket.driverName || 'N/A'} />
            <SpecRow
              label="Logged Timestamp"
              value={new Date(ticket.createdAt).toLocaleString('en-IN')}
              valueClassName="font-mono"
            />
            {ticket.resolvedAt && (
              <SpecRow
                label="Resolved Timestamp"
                value={new Date(ticket.resolvedAt).toLocaleString('en-IN')}
                valueClassName="font-mono"
                highlight
              />
            )}
          </SpecList>
        </SectionCard>
      )}

      {activeTab === 'ride' && (
        <div className="space-y-4">
          <SectionCard
            title="LINKED TRIP TELEMETRY"
            subtitle="Trip summary pulled directly from Operations Ride Monitor."
            icon={<Car className="w-[18px] h-[18px]" />}
            headerRight={
              ticket.rideId ? (
                <button
                  type="button"
                  onClick={() => navigate(`/operations/ride-monitor/${ticket.rideId}`)}
                  className={EXECUTIVE_OUTLINE_BTN_CLASS}
                >
                  Open Full Ride Monitor
                </button>
              ) : undefined
            }
          >
            {ride ? (
              <SpecList>
                <SpecRow
                  label="Ride Code"
                  value={ticket.rideCode || ride.rideCode || `#${ride.id}`}
                  valueClassName="font-mono"
                />
                <SpecRow label="Ride ID" value={ride.id} valueClassName="font-mono text-xs" />
                <SpecRow label="Pickup" value={ride.pickupLocation} />
                <SpecRow label="Drop" value={ride.dropLocation} />
                <SpecRow
                  label="Fare & Method"
                  value={`₹${ride.finalFare.toFixed(2)} (${ride.paymentMethod.toUpperCase()})`}
                  valueClassName="font-mono"
                />
                <SpecRow label="Trip Status" value={formatStatusLabel(ride.status)} />
                <SpecRow label="Driver Partner" value={ride.driverName || 'N/A'} />
                {ride.driverMobile && (
                  <SpecRow label="Driver Mobile" value={ride.driverMobile} valueClassName="font-mono" />
                )}
              </SpecList>
            ) : (
              <p className="text-xs text-slate-500 py-4">
                {ticket.rideId
                  ? isLoadingRide
                    ? 'Loading linked ride record...'
                    : 'Ride telemetry could not be retrieved.'
                  : 'This complaint is not tied to a specific ride.'}
              </p>
            )}
          </SectionCard>

          <SectionCard
            title={`LINKED PAYMENT DISPUTES (${linkedDisputes.length})`}
            subtitle="Financial dispute records tied to the same ride."
            icon={<ShieldAlert className="w-[18px] h-[18px]" />}
            headerRight={
              ticket.rideId &&
              canTriageDisputes && (
                <button
                  type="button"
                  onClick={() => setIsDisputeModalOpen(true)}
                  className={EXECUTIVE_PRIMARY_BTN_CLASS}
                >
                  <ShieldAlert className="w-4 h-4" />
                  <span>Log Dispute</span>
                </button>
              )
            }
          >
            {linkedDisputes.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">
                No financial dispute tickets logged for this trip yet.
              </p>
            ) : (
              <div className="space-y-2.5">
                {linkedDisputes.map((dispute) => (
                  <button
                    key={dispute.id}
                    type="button"
                    onClick={() => navigate(`${disputeBasePath}/${dispute.id}`)}
                    className="w-full text-left flex items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition cursor-pointer"
                  >
                    <div className="space-y-0.5">
                      <p className="text-xs font-bold text-[#1F2B6D] dark:text-white">
                        Dispute #{dispute.id} · {formatStatusLabel(dispute.type)}
                      </p>
                      <p className="text-[11px] text-slate-500 font-mono">
                        Amount: ₹{dispute.amount.toFixed(2)}
                      </p>
                    </div>
                    <StatusPill label={formatStatusLabel(dispute.status)} tone="amber" />
                  </button>
                ))}
              </div>
            )}
          </SectionCard>
        </div>
      )}

      {activeTab === 'timeline' && (
        <SectionCard
          title="SLA & ESCALATION TIMELINE"
          subtitle="Chronological log of ticket creation, assignments, messages, and resolution events."
          icon={<Clock className="w-[18px] h-[18px]" />}
          count={ticket.timeline.length}
        >
          <ComplaintTimeline timeline={ticket.timeline} />
        </SectionCard>
      )}

      {activeTab === 'audit' && (
        <SectionCard
          title={`AUDIT TRAIL (${linkedAudits.length})`}
          subtitle="Security and compliance events logged for this ticket."
          icon={<History className="w-[18px] h-[18px]" />}
        >
          {linkedAudits.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">
              No external audit log records linked to ticket {ticketCode}.
            </p>
          ) : (
            <div className="space-y-2.5">
              {linkedAudits.map((log, index) => (
                <div
                  key={log.id || index}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                >
                  <div className="space-y-0.5">
                    <p className="text-xs font-bold text-[#1F2B6D] dark:text-white">
                      {log.action || 'Ticket Audit Event'}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Actor: {log.actor || 'System'}
                      {log.notes ? ` · ${log.notes}` : ''}
                    </p>
                  </div>
                  <span className="font-mono text-[11px] text-slate-400">
                    {log.timestamp || log.createdAt
                      ? new Date(log.timestamp || log.createdAt || '').toLocaleString('en-IN')
                      : '—'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      )}

      <ResolutionModal
        isOpen={isResolveModalOpen}
        onCancel={() => setIsResolveModalOpen(false)}
        onConfirm={(notes) => void handleResolveConfirm(notes)}
        title={`Resolve ${ticketCode}`}
        description="Document the verified resolution taken to close this support ticket."
        confirmText="Confirm Resolution"
        loading={resolveMutation.isPending}
      />

      <ResolutionModal
        isOpen={isCloseModalOpen}
        onCancel={() => setIsCloseModalOpen(false)}
        onConfirm={(notes) => void handleCloseConfirm(notes)}
        title={`Close & Archive ${ticketCode}`}
        description="Add a final summary before archiving this conversation."
        confirmText="Archive Ticket"
        loading={closeMutation.isPending}
      />

      {ticket.rideId && canTriageDisputes && (
        <CreateDisputeModal
          isOpen={isDisputeModalOpen}
          initialRideId={ticket.rideId}
          onClose={() => setIsDisputeModalOpen(false)}
          onCreated={(created) => {
            void refetchDisputes()
            setSuccessDialog({
              title: 'Payment Dispute Logged',
              message: `Dispute #${created.id} was created for ride ${
                ticket.rideCode || `#${created.rideId}`
              }.`,
              primaryText: 'Open Dispute',
              onPrimary: () => navigate(`${disputeBasePath}/${created.id}`),
            })
          }}
        />
      )}

      <SuccessModal
        isOpen={Boolean(successDialog)}
        onClose={() => setSuccessDialog(null)}
        title={successDialog?.title || 'Action Completed'}
        message={successDialog?.message || ''}
        primaryButtonText={successDialog?.primaryText}
        onPrimaryAction={successDialog?.onPrimary}
        secondaryButtonText={successDialog?.onPrimary ? 'Stay on Ticket' : undefined}
      />
    </PageWrapper>
  )
}

export default ComplaintDetailsPage
