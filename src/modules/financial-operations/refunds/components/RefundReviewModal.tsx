import React, { useEffect, useState } from 'react'
import { AlertCircle, ShieldAlert, ShieldCheck } from 'lucide-react'
import { useApproveRefund, useRejectRefund } from '../hooks'
import {
  FinanceFormModal,
  FINANCE_INPUT_CLASS,
  FINANCE_TEXTAREA_CLASS,
} from '../../components'
import type { RefundRequest } from '../types'

interface RefundReviewModalProps {
  request: RefundRequest | null
  onClose: () => void
  onCompleted?: (outcome: 'approved' | 'rejected', updated: RefundRequest) => void
}

/**
 * Portal modal for reviewing and approving/rejecting a refund request without navigating away.
 */
export const RefundReviewModal: React.FC<RefundReviewModalProps> = ({
  request,
  onClose,
  onCompleted,
}) => {
  const { mutate: approve, isPending: isApproving } = useApproveRefund()
  const { mutate: reject, isPending: isRejecting } = useRejectRefund()

  const [decision, setDecision] = useState<'approve' | 'reject'>('approve')
  const [approvedAmount, setApprovedAmount] = useState<number>(0)
  const [notes, setNotes] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!request) return
    setDecision('approve')
    setApprovedAmount(request.requestedAmount)
    setNotes('')
    setError('')
  }, [request])

  if (!request) return null

  const isSubmitting = isApproving || isRejecting
  const isEscalated = decision === 'approve' && approvedAmount > 500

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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    if (!notes.trim()) {
      setError('Justification notes are required.')
      return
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
        { id: request.id, approvedAmount, notes: notes.trim() },
        {
          onSuccess: (updated) => {
            onClose()
            onCompleted?.('approved', updated)
          },
          onError: (err) => {
            setError(getErr(err, 'Failed to approve refund.'))
          },
        },
      )
    } else {
      reject(
        { id: request.id, reason: notes.trim() },
        {
          onSuccess: (updated) => {
            onClose()
            onCompleted?.('rejected', updated)
          },
          onError: (err) => {
            setError(getErr(err, 'Failed to reject refund.'))
          },
        },
      )
    }
  }

  return (
    <FinanceFormModal
      isOpen={Boolean(request)}
      onClose={onClose}
      icon={<ShieldCheck className="w-5 h-5" />}
      title={`Review Refund #${request.refundId}`}
      subtitle="Verify claim details and submit approval or rejection decision."
      submitLabel={
        isSubmitting
          ? 'Saving Decision…'
          : decision === 'approve'
            ? 'Confirm Approval'
            : 'Confirm Rejection'
      }
      submitTone={decision === 'approve' ? 'emerald' : 'rose'}
      isSubmitting={isSubmitting}
      onSubmit={handleSubmit}
    >
      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 font-semibold flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="p-3.5 bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 rounded-xl space-y-1 text-slate-600 dark:text-slate-300">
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
          <strong className="text-[#1F2B6D] dark:text-white">Reason:</strong> &ldquo;
          {request.reason}&rdquo;
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
            Review Decision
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
              Approved values exceeding ₹500.00 require Finance Admin Manager sign-off.
            </p>
          </div>
        </div>
      )}

      <div className="space-y-1.5">
        <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
          {decision === 'approve' ? 'Approval Notes / Justification' : 'Rejection Reason'}{' '}
          <span className="text-rose-500">*</span>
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
    </FinanceFormModal>
  )
}

export default RefundReviewModal
