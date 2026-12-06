import React from 'react'
import type { SettlementStatus } from '../types'
import {
  FinanceStatusPill,
  formatStatusLabel,
  type FinancePillTone,
} from '../../components/FinanceStatusPill'

interface Props {
  status: SettlementStatus
}

const STATUS_TONE: Record<SettlementStatus, FinancePillTone> = {
  draft: 'slate',
  pending: 'blue',
  processing: 'indigo',
  completed: 'emerald',
  failed: 'rose',
}

export const SettlementStatusBadge: React.FC<Props> = ({ status }) => (
  <FinanceStatusPill
    label={formatStatusLabel(status)}
    tone={STATUS_TONE[status] ?? 'slate'}
  />
)

export default SettlementStatusBadge
