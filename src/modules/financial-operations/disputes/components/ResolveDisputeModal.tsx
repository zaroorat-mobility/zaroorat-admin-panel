import React, { useEffect, useState } from 'react'
import { ShieldCheck } from 'lucide-react'
import type { DisputeResolutionType } from '../types'
import {
  FinanceFormModal,
  FINANCE_INPUT_CLASS,
  FINANCE_TEXTAREA_CLASS,
} from '../../components'

interface ResolveDisputeModalProps {
  isOpen: boolean
  isSubmitting: boolean
  defaultAmount?: number
  onClose: () => void
  onConfirm: (payload: {
    resolutionType: DisputeResolutionType
    adjustmentAmount?: number
    notes: string
  }) => void
}

/**
 * Portal resolution modal using the shared Pricing-style FinanceFormModal shell.
 */
export const ResolveDisputeModal: React.FC<ResolveDisputeModalProps> = ({
  isOpen,
  isSubmitting,
  defaultAmount = 0,
  onClose,
  onConfirm,
}) => {
  const [resolutionType, setResolutionType] = useState<DisputeResolutionType>('Adjust Fare')
  const [adjustmentAmount, setAdjustmentAmount] = useState<number>(defaultAmount)
  const [notes, setNotes] = useState('')

  useEffect(() => {
    if (!isOpen) return
    setResolutionType('Adjust Fare')
    setAdjustmentAmount(defaultAmount)
    setNotes('')
  }, [isOpen, defaultAmount])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!notes.trim()) return
    onConfirm({
      resolutionType,
      adjustmentAmount: adjustmentAmount > 0 ? adjustmentAmount : undefined,
      notes: notes.trim(),
    })
  }

  return (
    <FinanceFormModal
      isOpen={isOpen}
      onClose={onClose}
      icon={<ShieldCheck className="w-5 h-5" />}
      title="Resolve Financial Dispute"
      subtitle="Select a resolution outcome and record audit notes."
      maxWidthClass="max-w-lg"
      onSubmit={handleSubmit}
      submitLabel={isSubmitting ? 'Resolving…' : 'Confirm Resolution'}
      submitTone="emerald"
      isSubmitting={isSubmitting}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
            Resolution Option
          </label>
          <select
            value={resolutionType}
            onChange={(e) => setResolutionType(e.target.value as DisputeResolutionType)}
            className={FINANCE_INPUT_CLASS}
          >
            <option value="Approve Refund">Approve Refund</option>
            <option value="Reject Claim">Reject Claim</option>
            <option value="Reverse Driver Due">Reverse Driver Due</option>
            <option value="Adjust Fare">Adjust Fare</option>
            <option value="Mark Paid">Mark Paid</option>
            <option value="Write Off">Write Off</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
            Adjustment Amount (₹, Optional)
          </label>
          <input
            type="number"
            min="0"
            step="0.01"
            placeholder="e.g. 70.00"
            value={adjustmentAmount}
            onChange={(e) => setAdjustmentAmount(parseFloat(e.target.value) || 0)}
            className={FINANCE_INPUT_CLASS}
          />
        </div>
      </div>

      <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 px-3 py-2 text-[11px] text-slate-600 dark:text-slate-300">
        {resolutionType === 'Approve Refund' &&
          'Credits the adjustment amount to the rider wallet and posts a balanced ledger adjustment.'}
        {resolutionType === 'Adjust Fare' &&
          'Credits the adjustment amount to the rider wallet as a fare difference refund.'}
        {resolutionType === 'Reverse Driver Due' &&
          'Credits the adjustment amount back to the driver commission wallet (or earnings wallet for legacy drivers) and posts a balanced ledger entry.'}
        {resolutionType === 'Write Off' &&
          'Records the unpaid disputed amount as bad debt expense in the general ledger.'}
        {(resolutionType === 'Reject Claim' || resolutionType === 'Mark Paid') &&
          'Closes this dispute with no additional wallet adjustment.'}
      </div>

      <div className="space-y-1.5">
        <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
          Resolution Notes / Explanation <span className="text-rose-500">*</span>
        </label>
        <textarea
          required
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Enter final review explanation..."
          className={FINANCE_TEXTAREA_CLASS}
        />
      </div>
    </FinanceFormModal>
  )
}

export default ResolveDisputeModal
