import React from 'react'
import { FileText, User, Calendar, Tag, ShieldCheck } from 'lucide-react'
import type { RefundRequest } from '../types'
import {
  FinanceSectionCard,
  FinanceSpecList,
  FinanceSpecRow,
  FinanceStatusPill,
  formatStatusLabel,
} from '@/modules/financial-operations/components'

interface RefundSummaryCardProps {
  request: RefundRequest
}

export const RefundSummaryCard: React.FC<RefundSummaryCardProps> = ({ request }) => {
  return (
    <FinanceSectionCard
      title="Refund Request Summary"
      subtitle="Claim reference metadata and approval escalation tier"
      icon={<FileText className="w-4 h-4" />}
      bodyClassName="p-4 sm:p-5"
    >
      <FinanceSpecList>
        <FinanceSpecRow
          icon={<Tag className="w-3.5 h-3.5" />}
          label="Refund Reference"
          value={request.refundId}
          valueClassName="font-mono"
        />
        <FinanceSpecRow
          icon={<User className="w-3.5 h-3.5" />}
          label={request.rideId ? 'Rider / Passenger' : 'Driver / Account Holder'}
          value={
            request.driverCode
              ? `${request.accountHolderName || request.riderName} (${request.driverCode})`
              : request.accountHolderName || request.riderName
          }
        />
        {request.purpose && (
          <FinanceSpecRow
            icon={<Tag className="w-3.5 h-3.5" />}
            label="Payment Purpose"
            value={formatStatusLabel(request.purpose)}
          />
        )}
        {request.gatewayTxnId && (
          <FinanceSpecRow
            icon={<Tag className="w-3.5 h-3.5" />}
            label="Gateway Payment Ref"
            value={request.gatewayTxnId}
            valueClassName="font-mono"
          />
        )}
        <FinanceSpecRow
          icon={<Calendar className="w-3.5 h-3.5" />}
          label="Requested Date"
          value={new Date(request.requestedAt).toLocaleString('en-IN')}
          valueClassName="font-mono"
        />
        <FinanceSpecRow
          icon={<ShieldCheck className="w-3.5 h-3.5" />}
          label="Approval Level Required"
          value={
            <FinanceStatusPill
              label={`${formatStatusLabel(request.approvalLevel)} Tier`}
              tone={request.approvalLevel === 'finance' ? 'rose' : 'indigo'}
              showDot={false}
            />
          }
        />
        <FinanceSpecRow
          icon={<FileText className="w-3.5 h-3.5" />}
          label="Origin Source"
          value={formatStatusLabel(request.refundSource)}
          valueClassName="font-mono"
        />
      </FinanceSpecList>
    </FinanceSectionCard>
  )
}

export default RefundSummaryCard
