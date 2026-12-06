import type { BaseEntity } from '@/shared/types'

export type ComplaintCategory =
  | 'Driver Behaviour'
  | 'Rider Behaviour'
  | 'Safety'
  | 'SOS Related'
  | 'Payment'
  | 'Fare Dispute'
  | 'Vehicle Condition'
  | 'Lost Item'
  | 'App Issue'
  | 'Other'

export type ComplaintPriority = 'low' | 'medium' | 'high' | 'critical'
export type ComplaintStatus =
  | 'open'
  | 'assigned'
  | 'investigating'
  | 'waiting_customer'
  | 'resolved'
  | 'closed'

export interface ComplaintMessage {
  id: string
  body: string
  isInternal: boolean
  authorType: 'CUSTOMER' | 'AGENT' | 'SYSTEM' | string
  authorId?: string | null
  authorName: string
  createdAt: string
}

export interface ComplaintTimelineEvent {
  action: string
  actor: string
  timestamp: string
  notes?: string
}

export interface Complaint extends BaseEntity {
  ticketNumber?: string
  subject?: string
  channel?: string
  slaDueAt?: string
  messagesCount?: number
  rideId?: string
  rideCode?: string
  userId?: string
  driverId?: string
  userPhoneNumber?: string
  driverName?: string
  driverPhone?: string
  raisedBy: 'rider' | 'driver' | 'admin'
  raisedByName: string
  category: ComplaintCategory
  priority: ComplaintPriority
  status: ComplaintStatus
  description: string
  assignedTo?: string
  assignedAt?: string
  resolvedBy?: string
  resolvedAt?: string
  resolutionNotes?: string
  messages?: ComplaintMessage[]
  timeline: ComplaintTimelineEvent[]
}
