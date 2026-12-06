import React, { useState } from 'react'
import { ArrowRight, CheckCircle2, CreditCard, RefreshCw } from 'lucide-react'
import { useMarkRefundCompleted, useMarkRefundProcessing, useRetryRefund } from '../hooks'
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
  const { mutate: retryRefund, isPending: isRetrying } = useRetryRefund()
  const [error, setError] = useState('')

  if (!request) return null

  const isBusy = isMarkingProcessing || isMarkingCompleted || isRetrying

  const parseError = (err: unknown, fallback: string) => {
    const maybe = err as {
      response?: { data?: { error?: { message?: string }; message?: string } }
      message?: string
    }
    return (
      maybe?.response?.data?.error?.message ||
      maybe?.response?.data?.message ||
      (err instanceof Error ? err.message : fallback)
    )
  }

  return (
    <FinanceFormModal
      isOpen={Boolean(request)}
      onClose={onClose}
      icon={<CreditCard className="w-5 h-5" />}
      title={`Process Refund #${request.refundId}`}
      subtitle="Transition the approved refund value through gateway processing stages."
      maxWidthClass="max-w-lg"
      isSubmitting={isBusy}
      cancelLabel="Close"
      footerActions={
        <>
          {request.status === 'failed' && (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => {
                setError('')
                retryRefund(
                  { id: request.id },
                  {
                    onSuccess: (updated) => {
                      if (updated.status === 'completed') {
                        onClose()
                        onCompleted?.(updated)
                      } else {
                        onProcessingStarted?.(updated)
                      }
                    },
                    onError: (err) => setError(parseError(err, 'Failed to retry refund dispatch.')),
                  },
                )
              }}
              className={FINANCE_PRIMARY_BTN_CLASS}
            >
              <RefreshCw className="w-4 h-4" />
              <span>{isRetrying ? 'Retrying…' : 'Retry Refund Dispatch'}</span>
            </button>
          )}
          {request.status === 'approved' && (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => {
                setError('')
                markProcessing(
                  { id: request.id },
                  {
                    onSuccess: (updated) => {
                      onProcessingStarted?.(updated)
                    },
                    onError: (err) =>
                      setError(parseError(err, 'Failed to mark refund as processing.')),
                  },
                )
              }}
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
              onClick={() => {
                setError('')
                markCompleted(
                  { id: request.id },
                  {
                    onSuccess: (updated) => {
                      onClose()
                      onCompleted?.(updated)
                    },
                    onError: (err) =>
                      setError(parseError(err, 'Failed to complete refund settlement.')),
                  },
                )
              }}
              className="bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white px-4 py-2 rounded-[10px] text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm transition cursor-pointer disabled:opacity-50"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{isMarkingCompleted ? 'Updating…' : 'Mark Completed'}</span>
            </button>
          )}
        </>
      }
    >
      {error && (
        <div
          role="alert"
          className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-xs font-semibold text-rose-700 dark:text-rose-300"
        >
          {error}
        </div>
      )}
      {request.failureReason && (
        <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-xs text-amber-800 dark:text-amber-300">
          <strong className="font-bold">Last Gateway Error:</strong> {request.failureReason}
        </div>
      )}
      <div className="p-4 bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 rounded-xl space-y-2 text-slate-600 dark:text-slate-300">
        <p>
          <strong className="text-[#1F2B6D] dark:text-white">
            {request.rideId ? 'Rider / Passenger:' : 'Driver / Account Holder:'}
          </strong>{' '}
          {request.accountHolderName || request.riderName}
          {request.driverCode ? ` (${request.driverCode})` : ''}
        </p>
        <p>
          <strong className="text-[#1F2B6D] dark:text-white">Approved Amount:</strong>{' '}
          <strong className="text-[#1F2B6D] dark:text-blue-400 font-mono">
            ₹{(request.approvedAmount ?? request.requestedAmount).toFixed(2)}
          </strong>
        </p>
        <p>
          <strong className="text-[#1F2B6D] dark:text-white">Approved By:</strong>{' '}
          {request.approvedBy || request.reviewedBy || '—'}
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
