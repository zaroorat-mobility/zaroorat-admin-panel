import React from 'react'
import type { TransactionStatus } from '../types'
import {
  FinanceStatusPill,
  formatStatusLabel,
  type FinancePillTone,
} from '../../components/FinanceStatusPill'

interface Props {
  status: TransactionStatus
}

const STATUS_TONE: Record<TransactionStatus, FinancePillTone> = {
  initiated: 'slate',
  processing: 'indigo',
  captured: 'emerald',
  failed: 'rose',
  partially_refunded: 'amber',
  fully_refunded: 'amber',
  reversed: 'slate',
}

export const TransactionStatusBadge: React.FC<Props> = ({ status }) => (
  <FinanceStatusPill
    label={formatStatusLabel(status)}
    tone={STATUS_TONE[status] ?? 'slate'}
  />
)

export default TransactionStatusBadge
