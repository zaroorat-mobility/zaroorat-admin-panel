import React from 'react'
import { StatusPill, type StatusPillTone, formatStatusLabel } from '@/shared/components/executive'
import type { ComplaintPriority, ComplaintStatus } from '../types'

interface ComplaintStatusBadgeProps {
  status: ComplaintStatus
}

const STATUS_TONE: Record<ComplaintStatus, StatusPillTone> = {
  open: 'blue',
  assigned: 'indigo',
  investigating: 'amber',
  waiting_customer: 'indigo',
  resolved: 'emerald',
  closed: 'slate',
}

const STATUS_LABEL: Record<ComplaintStatus, string> = {
  open: 'Open',
  assigned: 'Assigned',
  investigating: 'Investigating',
  waiting_customer: 'Awaiting Customer',
  resolved: 'Resolved',
  closed: 'Closed',
}

export const ComplaintStatusBadge: React.FC<ComplaintStatusBadgeProps> = ({ status }) => (
  <StatusPill
    label={STATUS_LABEL[status] ?? formatStatusLabel(status)}
    tone={STATUS_TONE[status] ?? 'slate'}
    pulse={status === 'open' || status === 'investigating'}
  />
)

const PRIORITY_TONE: Record<ComplaintPriority, StatusPillTone> = {
  critical: 'rose',
  high: 'amber',
  medium: 'blue',
  low: 'slate',
}

export const ComplaintPriorityPill: React.FC<{ priority: ComplaintPriority | string }> = ({
  priority,
}) => (
  <StatusPill
    label={formatStatusLabel(priority)}
    tone={PRIORITY_TONE[priority as ComplaintPriority] ?? 'slate'}
    showDot={false}
  />
)

export default ComplaintStatusBadge
