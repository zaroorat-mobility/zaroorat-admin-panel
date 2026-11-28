import React from 'react'
import { AlertCircle, TrendingUp } from 'lucide-react'
import type { RefundRequest } from '../types'
import type { Ride } from '@/modules/operations/ride-monitor/types'
import {
  FinanceSectionCard,
  FinanceSpecList,
  FinanceSpecRow,
} from '@/modules/financial-operations/components'

interface RefundFinancialBreakdownProps {
  request: RefundRequest
  ride?: Ride
}

export const RefundFinancialBreakdown: React.FC<RefundFinancialBreakdownProps> = ({
  request,
  ride,
}) => {
  const estBaseFare = ride?.baseFare || 0
  const estDistanceCharge = Math.max(
    0,
    (ride?.distanceCharge || 0) - (ride?.id === 'ride-101' ? 50 : 0),
  )
  const estTimeCharge = Math.max(0, (ride?.timeCharge || 0) - (ride?.id === 'ride-101' ? 20 : 0))
  const estFinalFare = estBaseFare + estDistanceCharge + estTimeCharge - (ride?.discount || 0)

  const items = [
    { name: 'Estimated Upfront Fare', amount: estFinalFare, highlight: false },
    { name: 'Final Charged Fare', amount: ride?.finalFare || 0, highlight: false },
    {
      name: 'Rider Paid Amount',
      amount: ride?.paymentStatus === 'completed' ? ride.finalFare : 0,
      highlight: false,
    },
    { name: 'Refund Requested Value', amount: request.requestedAmount, highlight: true },
    { name: 'Refund Approved Value', amount: request.approvedAmount ?? 0, highlight: true },
    {
      name: 'Remaining Pending Value',
      amount: Math.max(0, request.requestedAmount - (request.approvedAmount ?? 0)),
      highlight: false,
    },
  ]

  return (
    <FinanceSectionCard
      title="Financial Auditing Breakdown"
      subtitle="Booking fare reconciliation against claim amounts"
      icon={<TrendingUp className="w-4 h-4" />}
      bodyClassName="p-4 sm:p-5 space-y-4"
    >
      <FinanceSpecList>
        {items.map((item) => (
          <FinanceSpecRow
            key={item.name}
            label={item.name}
            highlight={item.highlight}
            value={item.amount > 0 ? `₹${item.amount.toFixed(2)}` : '₹0.00'}
            valueClassName="font-mono"
          />
        ))}
      </FinanceSpecList>

      {ride && ride.paymentStatus !== 'completed' && (
        <div className="p-3.5 rounded-xl bg-amber-50/80 border border-amber-200/80 dark:bg-amber-950/20 dark:border-amber-800/60 text-xs text-amber-800 dark:text-amber-300 leading-relaxed flex gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
          <div>
            <p className="font-bold">Uncollected Transaction Warning</p>
            <p className="mt-0.5">
              The linked ride payment collection status is currently{' '}
              <strong className="font-semibold">&ldquo;{ride.paymentStatus}&rdquo;</strong>. Ensure
              payment is reconciled before processing refund payouts.
            </p>
          </div>
        </div>
      )}
    </FinanceSectionCard>
  )
}

export default RefundFinancialBreakdown
