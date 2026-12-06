import React from 'react'
import { CreditCard, Tag, Globe, ArrowUpRight } from 'lucide-react'
import type { Transaction } from '../types'
import {
  FinanceSectionCard,
  FinanceSpecList,
  FinanceSpecRow,
  formatStatusLabel,
} from '@/modules/financial-operations/components'

interface Props {
  txn: Transaction
}

export const TransactionSummaryCard: React.FC<Props> = ({ txn }) => {
  return (
    <FinanceSectionCard
      title="Gateway Details"
      subtitle="Payment processor routing and ledger references"
      icon={<CreditCard className="w-4 h-4" />}
      bodyClassName="p-4 sm:p-5"
    >
      <FinanceSpecList>
        <FinanceSpecRow
          icon={<Tag className="w-3.5 h-3.5" />}
          label="Ledger Reference"
          value={txn.transactionId}
          valueClassName="font-mono"
        />
        <FinanceSpecRow
          icon={<Globe className="w-3.5 h-3.5" />}
          label="Payment Gateway"
          value={txn.paymentGateway ? formatStatusLabel(txn.paymentGateway) : 'None'}
        />
        <FinanceSpecRow
          icon={<CreditCard className="w-3.5 h-3.5" />}
          label="Gateway Reference"
          value={txn.gatewayReference || 'N/A'}
          valueClassName="font-mono"
        />
        <FinanceSpecRow
          icon={<ArrowUpRight className="w-3.5 h-3.5" />}
          label="Directional Movement"
          value={txn.direction ? formatStatusLabel(txn.direction) : 'N/A'}
        />
      </FinanceSpecList>
    </FinanceSectionCard>
  )
}

export default TransactionSummaryCard
