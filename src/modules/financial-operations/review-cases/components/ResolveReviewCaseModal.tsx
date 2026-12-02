import React, { useState } from 'react'
import { AlertTriangle, CheckCircle2, RefreshCw, ShieldCheck } from 'lucide-react'
import { useToast } from '@/shared/context/toast'
import { SuccessModal } from '@/shared/components/SuccessModal'
import { FinanceFormModal } from '../../components'
import { useResolveReviewCase } from '../hooks'
import {
  REVIEW_KIND_LABELS,
  type PaymentReviewCase,
  type ReviewResolutionChoice,
} from '../types'

interface Props {
  reviewCase: PaymentReviewCase | null
  onClose: () => void
}

export const ResolveReviewCaseModal: React.FC<Props> = ({ reviewCase, onClose }) => {
  const { error } = useToast()
  const resolveMutation = useResolveReviewCase()
  const [choice, setChoice] = useState<ReviewResolutionChoice>('REFUND')
  const [note, setNote] = useState('')
  const [successNotice, setSuccessNotice] = useState<{ title: string; message: string } | null>(null)

  if (!reviewCase) {
    return (
      <SuccessModal
        isOpen={Boolean(successNotice)}
        onClose={() => setSuccessNotice(null)}
        title={successNotice?.title}
        message={successNotice?.message}
        primaryButtonText="Back to Reconciliation"
      />
    )
  }

  const expected = Number(reviewCase.expectedAmount ?? 0)
  const observed = Number(reviewCase.observedAmount ?? 0)
  const canCredit =
    reviewCase.kind !== 'MULTIPLE_CAPTURES' &&
    Boolean(reviewCase.intentId && reviewCase.paymentTransactionId) &&
    reviewCase.observedCurrency === 'INR' &&
    observed >= expected
  const canRefund = Boolean(reviewCase.paymentTransactionId || reviewCase.providerPaymentId)
  const kindInfo = REVIEW_KIND_LABELS[reviewCase.kind] ?? {
    title: reviewCase.kind,
    hint: 'Review expected vs received amounts before deciding.',
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!note.trim()) {
      error('Note required', 'Please enter a short explanation for the audit log.')
      return
    }
    resolveMutation.mutate(
      { id: reviewCase.id, resolution: choice, note: note.trim() },
      {
        onSuccess: () => {
          const decision = choice
          setNote('')
          onClose()
          setSuccessNotice({
            title: 'Payment Case Resolved',
            message: `Review case decision (${decision}) has been applied and recorded.`,
          })
        },
        onError: (err) => {
          error('Resolution failed', err instanceof Error ? err.message : 'Unable to resolve case')
        },
      },
    )
  }

  return (
    <FinanceFormModal
      isOpen={Boolean(reviewCase)}
      onClose={onClose}
      icon={<ShieldCheck className="w-5 h-5" />}
      title="Resolve Stuck / Mismatched Payment"
      subtitle={kindInfo.title}
      onSubmit={handleSubmit}
      isSubmitting={resolveMutation.isPending}
      submitLabel="Apply Decision"
      submitDisabled={!note.trim()}
    >
      <div className="space-y-4">
        <div className="rounded-xl bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900 p-3 flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-1 text-xs">
            <p className="font-semibold text-amber-900 dark:text-amber-200">{kindInfo.hint}</p>
            <p className="font-mono text-[11px] text-amber-800 dark:text-amber-300">
              Payment Ref: {reviewCase.providerPaymentId} · Gateway: {reviewCase.gateway}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
            <p className="text-[11px] text-slate-400 font-semibold">We Expected</p>
            <p className="text-base font-mono font-bold text-[#1F2B6D] dark:text-white mt-0.5">
              {reviewCase.expectedAmount != null
                ? `₹${expected.toFixed(2)} (${reviewCase.expectedCurrency ?? 'INR'})`
                : 'No order record'}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
            <p className="text-[11px] text-slate-400 font-semibold">Customer Actually Paid</p>
            <p className="text-base font-mono font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
              ₹{observed.toFixed(2)} ({reviewCase.observedCurrency})
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-bold text-[#1F2B6D] dark:text-white">
            Choose what should happen to this money:
          </p>

          <label
            className={`flex items-start gap-3 rounded-xl border p-3 cursor-pointer transition ${
              !canCredit
                ? 'opacity-50 cursor-not-allowed border-slate-200 dark:border-slate-800'
                : choice === 'CREDIT'
                  ? 'border-[#1F2B6D] bg-blue-50/40 dark:bg-blue-950/20'
                  : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
            }`}
          >
            <input
              type="radio"
              name="reviewResolution"
              checked={choice === 'CREDIT'}
              disabled={!canCredit}
              onChange={() => setChoice('CREDIT')}
              className="mt-1"
            />
            <div className="text-xs">
              <p className="font-bold text-[#1F2B6D] dark:text-white flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>Apply & Credit Customer/Driver Wallet</span>
              </p>
              <p className="text-slate-500 mt-0.5">
                {canCredit
                  ? 'Applies the expected payment amount and automatically refunds any overpayment.'
                  : 'Unavailable for duplicate captures, missing orders, non-INR, or underpayments.'}
              </p>
            </div>
          </label>

          <label
            className={`flex items-start gap-3 rounded-xl border p-3 cursor-pointer transition ${
              !canRefund
                ? 'opacity-50 cursor-not-allowed border-slate-200 dark:border-slate-800'
                : choice === 'REFUND'
                  ? 'border-[#1F2B6D] bg-blue-50/40 dark:bg-blue-950/20'
                  : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
            }`}
          >
            <input
              type="radio"
              name="reviewResolution"
              checked={choice === 'REFUND'}
              disabled={!canRefund}
              onChange={() => setChoice('REFUND')}
              className="mt-1"
            />
            <div className="text-xs">
              <p className="font-bold text-[#1F2B6D] dark:text-white flex items-center gap-1.5">
                <RefreshCw className="w-3.5 h-3.5 text-amber-600" />
                <span>Refund Held Money Back to Payer</span>
              </p>
              <p className="text-slate-500 mt-0.5">
                Releases the suspense hold and starts a gateway refund for ₹{observed.toFixed(2)}.
              </p>
            </div>
          </label>

          <label
            className={`flex items-start gap-3 rounded-xl border p-3 cursor-pointer transition ${
              choice === 'NO_ACTION'
                ? 'border-[#1F2B6D] bg-blue-50/40 dark:bg-blue-950/20'
                : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
            }`}
          >
            <input
              type="radio"
              name="reviewResolution"
              checked={choice === 'NO_ACTION'}
              onChange={() => setChoice('NO_ACTION')}
              className="mt-1"
            />
            <div className="text-xs">
              <p className="font-bold text-[#1F2B6D] dark:text-white">
                Close Without Moving Money
              </p>
              <p className="text-slate-500 mt-0.5">
                Use only when the case is already handled or informational (e.g., external refund or duplicate alert).
              </p>
            </div>
          </label>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
            Audit Note (required)
          </label>
          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Explain why you chose this decision..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#1F2B6D]/20"
          />
        </div>
      </div>
    </FinanceFormModal>
  )
}

export default ResolveReviewCaseModal
