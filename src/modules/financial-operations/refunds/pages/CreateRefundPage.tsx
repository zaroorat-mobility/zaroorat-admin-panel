import React, { useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { SuccessModal } from '@/shared/components/SuccessModal'
import { RefundFormFields, useCreateRefundForm } from '../components'
import {
  FinancePageHeader,
  FinanceSectionCard,
  FINANCE_OUTLINE_BTN_CLASS,
  FINANCE_PAGE_WRAPPER_CLASS,
  FINANCE_PRIMARY_BTN_CLASS,
} from '../../components'
import { ArrowLeft, RefreshCw, Save } from 'lucide-react'
import type { RefundRequest, RefundSource } from '../types'

export const CreateRefundPage: React.FC = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const [createdRefund, setCreatedRefund] = useState<RefundRequest | null>(null)

  const queryParams = new URLSearchParams(location.search)
  const defaultTransactionId = queryParams.get('transactionId') || ''
  const defaultRideId = queryParams.get('rideId') || ''
  const defaultDisputeId = queryParams.get('disputeId') || ''
  const defaultSource = (queryParams.get('source') as RefundSource) || 'manual'
  const defaultAmount = parseFloat(queryParams.get('amount') || '0')
  const defaultReason = queryParams.get('reason') || ''

  const form = useCreateRefundForm({
    initialTransactionId: defaultTransactionId,
    initialRideId: defaultRideId,
    initialDisputeId: defaultDisputeId,
    initialSource: defaultSource,
    initialAmount: Number.isNaN(defaultAmount) ? 0 : defaultAmount,
    initialReason: defaultReason,
    onSuccess: (created) => setCreatedRefund(created),
  })

  return (
    <PageWrapper className={FINANCE_PAGE_WRAPPER_CLASS}>
      <FinancePageHeader
        title="Create Gateway Refund Request"
        description="Reverse a driver commission wallet recharge or subscription plan payment on Razorpay."
        backTo="/financial-operations/refunds"
        backTitle="Back to Refunds"
        actions={
          <button
            type="button"
            onClick={() => navigate('/financial-operations/refunds')}
            className={FINANCE_OUTLINE_BTN_CLASS}
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
            <span>Back to Refunds</span>
          </button>
        }
      />

      <form onSubmit={form.handleSubmit} className="max-w-3xl">
        <FinanceSectionCard
          title="Refund Details"
          subtitle="Define category, origin source, requested amount, and justification notes."
          icon={<RefreshCw className="w-[18px] h-[18px]" />}
          bodyClassName="p-5 sm:p-6 space-y-5 text-xs"
        >
          <RefundFormFields {...form} />

          <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => navigate('/financial-operations/refunds')}
              className={FINANCE_OUTLINE_BTN_CLASS}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={form.isPending || form.isLoadingRide || form.isLoadingTxn}
              className={FINANCE_PRIMARY_BTN_CLASS}
            >
              <Save className="w-4 h-4" />
              <span>{form.isPending ? 'Submitting…' : 'File Refund Request'}</span>
            </button>
          </div>
        </FinanceSectionCard>
      </form>

      <SuccessModal
        isOpen={Boolean(createdRefund)}
        onClose={() => {
          setCreatedRefund(null)
          navigate('/financial-operations/refunds')
        }}
        title="Refund Request Created"
        message={`Refund${createdRefund?.refundId ? ` #${createdRefund.refundId}` : ''} has been submitted and queued for review.`}
        primaryButtonText="Back to Refunds"
        onPrimaryAction={() => {
          setCreatedRefund(null)
          navigate('/financial-operations/refunds')
        }}
        secondaryButtonText={createdRefund?.id ? 'Inspect Refund' : undefined}
        onSecondaryAction={
          createdRefund?.id
            ? () => {
                const targetId = createdRefund.id
                setCreatedRefund(null)
                navigate(`/financial-operations/refunds/${targetId}`)
              }
            : undefined
        }
      />
    </PageWrapper>
  )
}

export default CreateRefundPage
