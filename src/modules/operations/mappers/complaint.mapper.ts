import type { BackendTicketListItem, BackendTicketDetail } from '../api'
import type {
  Complaint,
  ComplaintCategory,
  ComplaintMessage,
  ComplaintPriority,
  ComplaintStatus,
  ComplaintTimelineEvent,
} from '../types'

export function mapBackendStatusToComplaintStatus(status: string): ComplaintStatus {
  switch (status) {
    case 'OPEN':
    case 'REOPENED':
      return 'open'
    case 'IN_PROGRESS':
      return 'investigating'
    case 'WAITING_CUSTOMER':
      return 'waiting_customer'
    case 'RESOLVED':
      return 'resolved'
    case 'CLOSED':
      return 'closed'
    default:
      return 'open'
  }
}

export function mapBackendPriorityToComplaintPriority(priority: string): ComplaintPriority {
  switch (priority) {
    case 'LOW':
      return 'low'
    case 'NORMAL':
      return 'medium'
    case 'HIGH':
      return 'high'
    case 'URGENT':
      return 'critical'
    default:
      return 'medium'
  }
}

export function mapBackendCategoryToComplaintCategory(code?: string, name?: string): ComplaintCategory {
  switch (code) {
    case 'DRIVER_COMPLAINT':
      return 'Driver Behaviour'
    case 'RIDER_BEHAVIOUR':
      return 'Rider Behaviour'
    case 'RIDE_ISSUE':
      return 'Fare Dispute'
    case 'PAYMENT':
    case 'BILLING_REFUND':
      return 'Payment'
    case 'SAFETY':
      return 'Safety'
    case 'SOS_RELATED':
      return 'SOS Related'
    case 'VEHICLE_CONDITION':
      return 'Vehicle Condition'
    case 'LOST_ITEM':
      return 'Lost Item'
    case 'APP_ISSUE':
      return 'App Issue'
    case 'OTHER':
      return 'Other'
    default:
      if (name?.toLowerCase().includes('driver')) return 'Driver Behaviour'
      if (name?.toLowerCase().includes('rider')) return 'Rider Behaviour'
      if (name?.toLowerCase().includes('sos')) return 'SOS Related'
      if (name?.toLowerCase().includes('vehicle')) return 'Vehicle Condition'
      if (name?.toLowerCase().includes('fare') || name?.toLowerCase().includes('ride')) return 'Fare Dispute'
      if (name?.toLowerCase().includes('payment')) return 'Payment'
      if (name?.toLowerCase().includes('safety')) return 'Safety'
      if (name?.toLowerCase().includes('lost')) return 'Lost Item'
      if (name?.toLowerCase().includes('app')) return 'App Issue'
      return 'Other'
  }
}

export function mapBackendTicketToUiComplaint(ticket: BackendTicketListItem | BackendTicketDetail): Complaint {
  const detail = ticket as Partial<BackendTicketDetail>

  const timeline: ComplaintTimelineEvent[] = [
    {
      action: 'Ticket Created',
      actor: ticket.user?.fullName || 'Customer',
      timestamp: ticket.createdAt,
      notes: ticket.description || ticket.subject,
    },
  ]

  if (ticket.firstResponseAt) {
    timeline.push({
      action: 'First Response',
      actor: ticket.assignedAgent?.displayName || 'Support Agent',
      timestamp: ticket.firstResponseAt,
    })
  }

  if (detail.assignments && detail.assignments.length > 0) {
    detail.assignments.forEach((a) => {
      timeline.push({
        action: `Assigned to ${a.agentName || 'Agent'}`,
        actor: a.assignedBy ? 'Admin' : 'System',
        timestamp: a.assignedAt,
        notes: a.reason || undefined,
      })
    })
  }

  const rawMessages = detail.messages ?? []
  const createdMs = new Date(ticket.createdAt).getTime()
  const normalizedDescription = (ticket.description || ticket.subject || '').trim()

  const messages: ComplaintMessage[] = rawMessages
    .map((m) => ({
      id: m.id,
      body: m.body,
      isInternal: Boolean(m.isInternal),
      authorType: m.authorType || 'CUSTOMER',
      authorId: m.authorId ?? null,
      authorName:
        m.authorName ||
        (m.authorType === 'CUSTOMER'
          ? ticket.user?.fullName || 'Customer'
          : m.authorType === 'SYSTEM'
            ? 'System'
            : 'Support Specialist'),
      createdAt: m.createdAt,
    }))
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())

  if (messages.length > 0) {
    messages.forEach((m, index) => {
      const msgMs = new Date(m.createdAt).getTime()
      const isDuplicateInitial =
        index === 0 &&
        m.authorType === 'CUSTOMER' &&
        !m.isInternal &&
        normalizedDescription.length > 0 &&
        m.body.trim() === normalizedDescription &&
        Math.abs(msgMs - createdMs) <= 10_000

      if (isDuplicateInitial) return

      timeline.push({
        action: m.isInternal ? 'Internal Note Added' : `Reply by ${m.authorName}`,
        actor: m.authorName,
        timestamp: m.createdAt,
        notes: m.body,
      })
    })
  } else if (normalizedDescription) {
    // Fallback for tickets logged without an initial message row
    messages.push({
      id: `initial-${ticket.id}`,
      body: normalizedDescription,
      isInternal: false,
      authorType: 'CUSTOMER',
      authorId: ticket.user?.id ?? null,
      authorName: ticket.user?.fullName || 'Customer',
      createdAt: ticket.createdAt,
    })
  }

  if (ticket.resolvedAt) {
    timeline.push({
      action: 'Ticket Resolved',
      actor: ticket.assignedAgent?.displayName || 'Admin Operator',
      timestamp: ticket.resolvedAt,
    })
  }

  if (ticket.closedAt) {
    timeline.push({
      action: 'Ticket Closed',
      actor: 'Admin Operator',
      timestamp: ticket.closedAt,
    })
  }

  // Sort timeline by timestamp ascending
  timeline.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime())

  const isDriver =
    Boolean(ticket.ride?.driverPhone && ticket.user?.phone && ticket.ride.driverPhone === ticket.user.phone) ||
    Boolean(ticket.ride?.driverName && ticket.user?.fullName && ticket.ride.driverName === ticket.user.fullName) ||
    (ticket as any).raisedBy === 'driver' ||
    Boolean(ticket.subject && ticket.subject.toLowerCase().includes('grievance'))

  const raisedBy: 'rider' | 'driver' = isDriver ? 'driver' : 'rider'
  const raisedByName = ticket.user?.fullName || (isDriver ? 'Partner Driver' : 'Customer')

  return {
    id: ticket.id,
    ticketNumber: ticket.ticketNumber || undefined,
    subject: ticket.subject || undefined,
    channel: ticket.channel || undefined,
    slaDueAt: ticket.slaDueAt || undefined,
    messagesCount: (ticket as BackendTicketListItem).messagesCount ?? messages.length,
    rideId: ticket.ride?.id || undefined,
    rideCode: ticket.ride?.rideCode || undefined,
    userId: ticket.user?.id || undefined,
    userPhoneNumber: ticket.user?.phone || undefined,
    driverName: ticket.ride?.driverName || undefined,
    driverPhone: ticket.ride?.driverPhone || undefined,
    raisedBy,
    raisedByName,
    category: mapBackendCategoryToComplaintCategory(ticket.category?.code, ticket.category?.name),
    priority: mapBackendPriorityToComplaintPriority(ticket.priority),
    status: mapBackendStatusToComplaintStatus(ticket.status),
    description: ticket.description || ticket.subject,
    assignedTo: ticket.assignedAgent?.displayName || undefined,
    assignedAt: ticket.assignedAgent ? ticket.updatedAt : undefined,
    resolvedBy: ticket.resolvedAt ? (ticket.assignedAgent?.displayName || 'Support Ops') : undefined,
    resolvedAt: ticket.resolvedAt || undefined,
    resolutionNotes: undefined,
    messages,
    timeline,
    createdAt: ticket.createdAt,
    updatedAt: ticket.updatedAt,
  }
}
