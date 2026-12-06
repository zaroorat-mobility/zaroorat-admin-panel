import React, { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useAuthStore } from '@/store/auth.store'
import { hasPermission } from '@/infrastructure/permissions'
import { useRefund, useApproveRefund, useRejectRefund } from '../hooks'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { SuccessModal } from '@/shared/components/SuccessModal'
import {
  FinancePageHeader,
  FinanceSectionCard,
  FINANCE_INPUT_CLASS,
  FINANCE_OUTLINE_BTN_CLASS,
  FINANCE_PAGE_WRAPPER_CLASS,
  FINANCE_TEXTAREA_CLASS,
} from '../../components'
import { AlertCircle, ArrowLeft, Save, ShieldAlert, ShieldCheck } from 'lucide-react'

export const RefundReviewPage: React.FC = () => {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const canProcessRefunds =
    hasPermission(user, 'finance:execute') || hasPermission(user, 'refunds:process_any')

  const { data: request, isLoading, isError } = useRefund(id || '')
  const { mutate: approve, isPending: isApproving } = useApproveRefund()
  const { mutate: reject, isPending: isRejecting } = useRejectRefund()

  const [decision, setDecision] = useState<'approve' | 'reject'>('approve')
  const [approvedAmount, setApprovedAmount] = useState<number>(0)
  const [notes, setNotes] = useState('')
  const [error, setError] = useState('')
  const [completedOutcome, setCompletedOutcome] = useState<'approved' | 'rejected' | null>(null)

  useEffect(() => {
    if (request) {
      setApprovedAmount(request.requestedAmount)
    }
  }, [request])

  if (isLoading) {
    return (
      <PageWrapper className={FINANCE_PAGE_WRAPPER_CLASS}>
        <div className="flex items-center justify-center p-16 text-xs text-[#1F2B6D] dark:text-slate-300 font-semibold animate-pulse">
          Loading review board…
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    if (!canProcessRefunds) {
      setError('You do not have permission to approve or reject refunds.')
      return
    }

    if (!notes.trim()) {
      setError('Justification notes are required.')
      return
    }

    const getErr = (err: unknown, fallback: string) => {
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

    if (decision === 'approve') {
      if (approvedAmount <= 0) {
        setError('Approved amount must be greater than zero.')
        return
      }
      if (approvedAmount > request.requestedAmount) {
        setError('Approved amount cannot exceed requested amount limit.')
        return
      }

      approve(
        { id: request.id, approvedAmount, notes },
        {
          onSuccess: () => setCompletedOutcome('approved'),
          onError: (err) => setError(getErr(err, 'Failed to approve refund.')),
        },
      )
    } else {
      reject(
        { id: request.id, reason: notes },
        {
          onSuccess: () => setCompletedOutcome('rejected'),
          onError: (err) => setError(getErr(err, 'Failed to reject refund.')),
        },
      )
    }
  }

  const isEscalated = decision === 'approve' && approvedAmount > 500

  return (
    <PageWrapper className={FINANCE_PAGE_WRAPPER_CLASS}>
      <FinancePageHeader
        title={`Review Refund #${request.refundId}`}
        description="Verify financial calculations, validate transaction references, and submit approvals."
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

      <form onSubmit={handleSubmit} className="max-w-3xl">
        <FinanceSectionCard
          title="Operator Assessment Form"
          subtitle="Submit approval or rejection decision. Finance Manager sign-off required for amounts > ₹500."
          icon={<ShieldCheck className="w-[18px] h-[18px]" />}
          bodyClassName="p-5 sm:p-6 space-y-5 text-xs"
        >
          {error && (
            <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 font-semibold flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="p-4 bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 rounded-xl space-y-1.5 text-slate-600 dark:text-slate-300">
            <p>
              <strong className="text-[#1F2B6D] dark:text-white">
                {request.rideId ? 'Rider / Passenger:' : 'Driver / Account Holder:'}
              </strong>{' '}
              {request.accountHolderName || request.riderName}
              {request.driverCode ? ` (${request.driverCode})` : ''}
            </p>
            <p>
              <strong className="text-[#1F2B6D] dark:text-white">Requested Amount:</strong>{' '}
              <span className="font-mono font-bold">₹{request.requestedAmount.toFixed(2)}</span>
            </p>
            <p>
              <strong className="text-[#1F2B6D] dark:text-white">Justification:</strong> &ldquo;
              {request.reason}&rdquo;
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
                Review Action Decision
              </label>
              <select
                value={decision}
                onChange={(e) => setDecision(e.target.value as 'approve' | 'reject')}
                className={FINANCE_INPUT_CLASS}
              >
                <option value="approve">Approve Refund Request</option>
                <option value="reject">Reject Refund Request</option>
              </select>
            </div>

            {decision === 'approve' && (
              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
                  Approved Amount (₹)
                </label>
                <input
                  type="number"
                  required
                  min="0.01"
                  step="0.01"
                  max={request.requestedAmount}
                  value={approvedAmount}
                  onChange={(e) => setApprovedAmount(parseFloat(e.target.value) || 0)}
                  className={FINANCE_INPUT_CLASS}
                />
              </div>
            )}
          </div>

          {isEscalated && (
            <div className="p-3.5 rounded-xl bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-900 text-xs text-purple-800 dark:text-purple-200 flex gap-2.5">
              <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-purple-600 dark:text-purple-400" />
              <div>
                <strong className="font-bold">Finance Escalation Triggered</strong>
                <p className="mt-0.5 text-[11.5px]">
                  Because the approved amount exceeds ₹500.00, this approval requires final
                  authorization from a Finance Admin Manager.
                </p>
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
              {decision === 'approve'
                ? 'Approval Notes / Justification'
                : 'Rejection Reason Explanation'}
            </label>
            <textarea
              required
              rows={3}
              placeholder="Document review findings and verified transaction references..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className={FINANCE_TEXTAREA_CLASS}
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => navigate(`/financial-operations/refunds/${request.id}`)}
              className={FINANCE_OUTLINE_BTN_CLASS}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isApproving || isRejecting}
              className={`px-4 py-2 rounded-[10px] text-xs sm:text-sm font-semibold text-white inline-flex items-center gap-1.5 shadow-sm transition cursor-pointer disabled:opacity-50 ${
                decision === 'approve'
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-rose-600 hover:bg-rose-700'
              }`}
            >
              <Save className="w-4 h-4" />
              <span>Confirm {decision === 'approve' ? 'Approval' : 'Rejection'}</span>
            </button>
          </div>
        </FinanceSectionCard>
      </form>

      <SuccessModal
        isOpen={Boolean(completedOutcome)}
        onClose={() => {
          setCompletedOutcome(null)
          navigate(`/financial-operations/refunds/${request.id}`)
        }}
        title={completedOutcome === 'approved' ? 'Refund Approved' : 'Refund Rejected'}
        message={`Refund #${request.refundId} has been ${completedOutcome === 'approved' ? 'approved and queued for gateway dispatch' : 'rejected with recorded notes'}.`}
        primaryButtonText="Back to Refund Details"
        onPrimaryAction={() => {
          setCompletedOutcome(null)
          navigate(`/financial-operations/refunds/${request.id}`)
        }}
      />
    </PageWrapper>
  )
}

export default RefundReviewPage
