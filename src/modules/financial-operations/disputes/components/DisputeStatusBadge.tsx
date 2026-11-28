import React from 'react'
import type { DisputeStatus } from '../types'
import {
  FinanceStatusPill,
  formatStatusLabel,
  type FinancePillTone,
} from '../../components/FinanceStatusPill'

interface DisputeStatusBadgeProps {
  status: DisputeStatus
}

const STATUS_TONE: Record<DisputeStatus, FinancePillTone> = {
  open: 'blue',
  assigned: 'indigo',
  investigating: 'amber',
  pending_approval: 'purple',
  resolved: 'emerald',
  closed: 'slate',
}

export const DisputeStatusBadge: React.FC<DisputeStatusBadgeProps> = ({ status }) => (
  <FinanceStatusPill
    label={formatStatusLabel(status)}
    tone={STATUS_TONE[status] ?? 'slate'}
  />
)

export default DisputeStatusBadge
