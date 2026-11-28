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
  resolved: 'emerald',
  closed: 'slate',
}

export const ComplaintStatusBadge: React.FC<ComplaintStatusBadgeProps> = ({ status }) => (
  <StatusPill
    label={formatStatusLabel(status)}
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
