import type { BaseEntity } from '@/shared/types'

export type DisputeType =
  | 'FARE_DIFFERENCE'
  | 'UNCOLLECTED_CASH'
  | 'DOUBLE_CHARGE'
  | 'REFUND_REQUEST'
  | 'SURGE_DISPUTE'
  | 'CANCELLATION_FEE_DISPUTE'
  | 'WAITING_CHARGE_DISPUTE'
  | 'OTHER'

export type DisputeStatus =
  | 'open'
  | 'assigned'
  | 'investigating'
  | 'pending_approval'
  | 'resolved'
  | 'closed'

export type DisputeResolutionType =
  | 'Approve Refund'
  | 'Reject Claim'
  | 'Reverse Driver Due'
  | 'Adjust Fare'
  | 'Mark Paid'
  | 'Write Off'

export interface DisputeTimelineEvent {
  action: string
  actor: string
  timestamp: string
  notes?: string
}

export const DISPUTE_DEPARTMENTS = [
  'Operations',
  'Support',
  'Finance',
  'Risk & Safety',
  'Engineering/Tech',
] as const

export type DisputeDepartment = (typeof DISPUTE_DEPARTMENTS)[number]

export interface PaymentDispute extends BaseEntity {
  rideId: string
  complaintId?: string
  type: DisputeType
  status: DisputeStatus
  riderId: string
  riderName: string
  driverId: string
  driverName: string
  amount: number
  requestedAmount?: number
  reason: string
  concernedDepartment?: DisputeDepartment
  assignedTo?: string
  assignedAt?: string
  resolvedBy?: string
  resolvedAt?: string
  resolutionType?: DisputeResolutionType
  resolutionNotes?: string
  adjustmentAmount?: number
  version?: number
  timeline: DisputeTimelineEvent[]
}

export interface GatewayChargeback {
  id: string
  transactionId: string
  gatewayTxnId: string | null
  gateway: string | null
  purpose: string
  userId: string
  accountHolderName: string
  rideId: string | null
  rideCode: string | null
  amount: number
  reasonCode: string | null
  status: string
  gatewayCaseId: string | null
  evidenceDueAt: string | null
  resolvedAt: string | null
  createdAt: string
}
