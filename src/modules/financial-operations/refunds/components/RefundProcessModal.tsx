import React from 'react'
import { ArrowRight, CheckCircle2, CreditCard } from 'lucide-react'
import { useMarkRefundCompleted, useMarkRefundProcessing } from '../hooks'
import {
  FinanceFormModal,
  FinanceStatusPill,
  FINANCE_PRIMARY_BTN_CLASS,
} from '../../components'
import type { RefundRequest } from '../types'

interface RefundProcessModalProps {
  request: RefundRequest | null
  onClose: () => void
  onProcessingStarted?: (updated: RefundRequest) => void
  onCompleted?: (updated: RefundRequest) => void
}

/**
 * Portal payout settlement modal for transitioning approved refunds through processing/completion.
 */
export const RefundProcessModal: React.FC<RefundProcessModalProps> = ({
  request,
  onClose,
  onProcessingStarted,
  onCompleted,
}) => {
  const { mutate: markProcessing, isPending: isMarkingProcessing } = useMarkRefundProcessing()
  const { mutate: markCompleted, isPending: isMarkingCompleted } = useMarkRefundCompleted()

  if (!request) return null

  const isBusy = isMarkingProcessing || isMarkingCompleted

  return (
    <FinanceFormModal
      isOpen={Boolean(request)}
      onClose={onClose}
      icon={<CreditCard className="w-5 h-5" />}
      title={`Process Payout #${request.refundId}`}
      subtitle="Transition the approved refund value through gateway processing stages."
      maxWidthClass="max-w-lg"
      isSubmitting={isBusy}
      cancelLabel="Close"
      footerActions={
        <>
          {request.status === 'approved' && (
            <button
              type="button"
              disabled={isBusy}
              onClick={() =>
                markProcessing(
                  { id: request.id },
                  {
                    onSuccess: (updated) => {
                      onProcessingStarted?.(updated)
                    },
                  },
                )
              }
              className={FINANCE_PRIMARY_BTN_CLASS}
            >
              <CreditCard className="w-4 h-4" />
              <span>{isMarkingProcessing ? 'Updating…' : 'Mark Processing'}</span>
            </button>
          )}
          {['approved', 'processing'].includes(request.status) && (
            <button
              type="button"
              disabled={isBusy}
              onClick={() =>
                markCompleted(
                  { id: request.id },
                  {
                    onSuccess: (updated) => {
                      onClose()
                      onCompleted?.(updated)
                    },
                  },
                )
              }
              className="bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white px-4 py-2 rounded-[10px] text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm transition cursor-pointer disabled:opacity-50"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{isMarkingCompleted ? 'Updating…' : 'Mark Completed'}</span>
            </button>
          )}
        </>
      }
    >
      <div className="p-4 bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 rounded-xl space-y-2 text-slate-600 dark:text-slate-300">
        <p>
          <strong className="text-[#1F2B6D] dark:text-white">Rider / Passenger:</strong>{' '}
          {request.riderName}
        </p>
        <p>
          <strong className="text-[#1F2B6D] dark:text-white">Approved Amount:</strong>{' '}
          <strong className="text-[#1F2B6D] dark:text-blue-400 font-mono">
            ₹{(request.approvedAmount ?? request.requestedAmount).toFixed(2)}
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

      <div className="flex items-center justify-center gap-3 py-2 flex-wrap">
        <FinanceStatusPill label="Approved" tone="purple" />
        <ArrowRight className="h-4 w-4 text-slate-300 dark:text-slate-600" />
        <FinanceStatusPill
          label="Processing"
          tone={
            request.status === 'processing' || request.status === 'completed' ? 'indigo' : 'slate'
          }
        />
        <ArrowRight className="h-4 w-4 text-slate-300 dark:text-slate-600" />
        <FinanceStatusPill
          label="Completed"
          tone={request.status === 'completed' ? 'emerald' : 'slate'}
        />
      </div>
    </FinanceFormModal>
  )
}

export default RefundProcessModal
