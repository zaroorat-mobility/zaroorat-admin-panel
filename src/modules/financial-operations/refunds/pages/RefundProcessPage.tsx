import React, { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useRefund, useMarkRefundProcessing, useMarkRefundCompleted } from '../hooks'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { SuccessModal } from '@/shared/components/SuccessModal'
import {
  FinancePageHeader,
  FinanceSectionCard,
  FinanceStatusPill,
  FINANCE_OUTLINE_BTN_CLASS,
  FINANCE_PAGE_WRAPPER_CLASS,
  FINANCE_PRIMARY_BTN_CLASS,
} from '../../components'
import { ArrowLeft, ArrowRight, CheckCircle2, CreditCard, ShieldAlert } from 'lucide-react'

export const RefundProcessPage: React.FC = () => {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [showSuccess, setShowSuccess] = useState(false)

  const { data: request, isLoading, isError, refetch } = useRefund(id || '')
  const { mutate: markProcessing, isPending: isMarkingProcessing } = useMarkRefundProcessing()
  const { mutate: markCompleted, isPending: isMarkingCompleted } = useMarkRefundCompleted()

  if (isLoading) {
    return (
      <PageWrapper className={FINANCE_PAGE_WRAPPER_CLASS}>
        <div className="flex items-center justify-center p-16 text-xs text-[#1F2B6D] dark:text-slate-300 font-semibold animate-pulse">
          Loading settlement board…
        </div>
      </PageWrapper>
    )
  }

  if (isError || !request) {
    return (
      <PageWrapper className={FINANCE_PAGE_WRAPPER_CLASS}>
        <FinanceSectionCard bodyClassName="p-12 text-center space-y-3">
          <ShieldAlert className="w-10 h-10 text-amber-500 mx-auto" />
          <h3 className="text-base font-bold text-[#1F2B6D] dark:text-white">
            Refund Request Not Found
          </h3>
          <button
            type="button"
            onClick={() => navigate('/financial-operations/refunds')}
            className={FINANCE_OUTLINE_BTN_CLASS}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Refunds</span>
          </button>
        </FinanceSectionCard>
      </PageWrapper>
    )
  }

  const handleMarkProcessing = () => {
    markProcessing({ id: request.id }, { onSuccess: () => void refetch() })
  }

  const handleMarkCompleted = () => {
    markCompleted({ id: request.id }, { onSuccess: () => setShowSuccess(true) })
  }

  return (
    <PageWrapper className={FINANCE_PAGE_WRAPPER_CLASS}>
      <FinancePageHeader
        title={`Process Refund Settlement #${request.refundId}`}
        description="Verify gateway payout settlement batch codes and update ledger registers."
        backTo={`/financial-operations/refunds/${request.id}`}
        backTitle="Back to Refund Details"
        actions={
          <button
            type="button"
            onClick={() => navigate(`/financial-operations/refunds/${request.id}`)}
            className={FINANCE_OUTLINE_BTN_CLASS}
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
            <span>Back to Details</span>
          </button>
        }
      />

      <div className="max-w-3xl">
        <FinanceSectionCard
          title="Payout Settlement Workflow"
          subtitle="Transition the approved refund value through gateway processing steps."
          icon={<CreditCard className="w-[18px] h-[18px]" />}
          bodyClassName="p-5 sm:p-6 space-y-5 text-xs"
        >
          <div className="p-4 bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 rounded-xl space-y-2 text-slate-600 dark:text-slate-300">
            <p>
              <strong className="text-[#1F2B6D] dark:text-white">Passenger / Rider:</strong>{' '}
              {request.riderName}
            </p>
            <p>
              <strong className="text-[#1F2B6D] dark:text-white">Approved Amount:</strong>{' '}
              <strong className="text-[#1F2B6D] dark:text-blue-400 font-mono">
                ₹{(request.approvedAmount || request.requestedAmount).toFixed(2)}
              </strong>
            </p>
            <p>
              <strong className="text-[#1F2B6D] dark:text-white">Approved By:</strong>{' '}
              {request.reviewedBy || 'Admin Operator'}
            </p>
            {request.notes && (
              <p>
                <strong className="text-[#1F2B6D] dark:text-white">Approval Notes:</strong> &ldquo;
                {request.notes}&rdquo;
              </p>
            )}
          </div>

          <div className="flex items-center justify-center gap-3 py-3 flex-wrap">
            <FinanceStatusPill label="Approved" tone="purple" />
            <ArrowRight className="h-4 w-4 text-slate-300 dark:text-slate-600" />
            <FinanceStatusPill
              label="Processing"
              tone={
                request.status === 'processing' || request.status === 'completed'
                  ? 'indigo'
                  : 'slate'
              }
            />
            <ArrowRight className="h-4 w-4 text-slate-300 dark:text-slate-600" />
            <FinanceStatusPill
              label="Completed"
              tone={request.status === 'completed' ? 'emerald' : 'slate'}
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800 flex-wrap">
            <button
              type="button"
              onClick={() => navigate(`/financial-operations/refunds/${request.id}`)}
              className={FINANCE_OUTLINE_BTN_CLASS}
            >
              Back to Details
            </button>

            {request.status === 'approved' && (
              <button
                type="button"
                onClick={handleMarkProcessing}
                disabled={isMarkingProcessing}
                className={FINANCE_PRIMARY_BTN_CLASS}
              >
                <CreditCard className="w-4 h-4" />
                <span>{isMarkingProcessing ? 'Updating…' : 'Mark as Processing'}</span>
              </button>
            )}

            {['approved', 'processing'].includes(request.status) && (
              <button
                type="button"
                onClick={handleMarkCompleted}
                disabled={isMarkingCompleted}
                className="bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white px-4 py-2 rounded-[10px] text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 shadow-sm transition cursor-pointer disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{isMarkingCompleted ? 'Updating…' : 'Mark as Completed'}</span>
              </button>
            )}
          </div>
        </FinanceSectionCard>
      </div>

      <SuccessModal
        isOpen={showSuccess}
        onClose={() => {
          setShowSuccess(false)
          navigate(`/financial-operations/refunds/${request.id}`)
        }}
        title="Refund Settlement Completed"
        message={`Refund #${request.refundId} payout of ₹${(
          request.approvedAmount || request.requestedAmount
        ).toFixed(2)} has been marked as Completed.`}
        primaryButtonText="Back to Refund Details"
        onPrimaryAction={() => {
          setShowSuccess(false)
          navigate(`/financial-operations/refunds/${request.id}`)
        }}
      />
    </PageWrapper>
  )
}

export default RefundProcessPage
