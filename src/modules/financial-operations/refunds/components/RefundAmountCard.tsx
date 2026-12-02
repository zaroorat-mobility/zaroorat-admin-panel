import React from 'react'
import { DollarSign, ShieldAlert, CheckCircle2 } from 'lucide-react'
import { InfoCard, InfoCardGrid } from '@/shared/components/InfoCard'
import { formatStatusLabel } from '@/modules/financial-operations/components'

interface RefundAmountCardProps {
  requestedAmount: number
  approvedAmount?: number
  status: string
}

export const RefundAmountCard: React.FC<RefundAmountCardProps> = ({
  requestedAmount,
  approvedAmount,
  status,
}) => {
  return (
    <InfoCardGrid cols={3}>
      <InfoCard
        label="Refund Requested"
        value={`₹${requestedAmount.toFixed(2)}`}
        subtitle="Original customer claim amount"
        variant="blue"
        icon={DollarSign}
      />
      <InfoCard
        label="Refund Approved"
        value={approvedAmount !== undefined ? `₹${approvedAmount.toFixed(2)}` : 'Pending Approval'}
        subtitle={
          approvedAmount !== undefined ? 'Approved settlement amount' : 'Awaiting tier review'
        }
        variant="blue"
        icon={CheckCircle2}
      />
      <InfoCard
        label="Settlement Stage"
        value={formatStatusLabel(status)}
        subtitle="Current refund pipeline stage"
        variant="blue"
        icon={ShieldAlert}
      />
    </InfoCardGrid>
  )
}

export default RefundAmountCard
