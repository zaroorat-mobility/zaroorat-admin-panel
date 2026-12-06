import React from 'react'
import type { RefundStatus } from '../types'
import {
  FinanceStatusPill,
  formatStatusLabel,
  type FinancePillTone,
} from '../../components/FinanceStatusPill'

interface RefundStatusBadgeProps {
  status: RefundStatus
}

const STATUS_TONE: Record<RefundStatus, FinancePillTone> = {
  requested: 'blue',
  under_review: 'amber',
  approved: 'purple',
  processing: 'indigo',
  failed: 'rose',
  completed: 'emerald',
  rejected: 'rose',
}

export const RefundStatusBadge: React.FC<RefundStatusBadgeProps> = ({ status }) => (
  <FinanceStatusPill
    label={formatStatusLabel(status)}
    tone={STATUS_TONE[status] ?? 'slate'}
  />
)

export default RefundStatusBadge
