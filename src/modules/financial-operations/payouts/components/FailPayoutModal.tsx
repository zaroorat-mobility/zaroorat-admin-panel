import React, { useState } from 'react'
import { AlertCircle } from 'lucide-react'
import { useToast } from '@/shared/context/toast'
import { SuccessModal } from '@/shared/components/SuccessModal'
import { FinanceFormModal } from '../../components'
import { useFailPayout } from '../hooks'

interface Props {
  payout: {
    id: string
    driverName: string
    amount: number
  } | null
  onClose: () => void
}

export const FailPayoutModal: React.FC<Props> = ({ payout, onClose }) => {
  const { error } = useToast()
  const failMutation = useFailPayout()
  const [reason, setReason] = useState('')
  const [successNotice, setSuccessNotice] = useState<{ title: string; message: string } | null>(null)

  if (!payout) {
    return (
      <SuccessModal
        isOpen={Boolean(successNotice)}
        onClose={() => setSuccessNotice(null)}
        title={successNotice?.title}
        message={successNotice?.message}
        primaryButtonText="Back to Payouts"
      />
    )
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!reason.trim()) {
      error('Reason required', 'Explain why the bank transfer did not go through.')
      return
    }
    failMutation.mutate(
      { id: payout.id, reason: reason.trim() },
      {
        onSuccess: () => {
          const driverLabel = payout.driverName
          const amt = payout.amount
          setReason('')
          onClose()
          setSuccessNotice({
            title: 'Payout Marked Failed',
            message: `Reserved ₹${amt.toFixed(2)} was released back to ${driverLabel}'s available balance.`,
          })
        },
        onError: (err) => {
          error('Action failed', err instanceof Error ? err.message : 'Unable to mark payout failed')
        },
      },
    )
  }

  return (
    <FinanceFormModal
      isOpen={Boolean(payout)}
      onClose={onClose}
      icon={<AlertCircle className="w-5 h-5" />}
      title="Mark Payout Failed"
      subtitle={`Release ₹${payout.amount.toFixed(2)} reserved for ${payout.driverName}`}
      onSubmit={handleSubmit}
      isSubmitting={failMutation.isPending}
      submitLabel="Mark Failed & Release"
      submitTone="rose"
      submitDisabled={!reason.trim()}
    >
      <div className="space-y-3">
        <p className="text-xs text-slate-600 dark:text-slate-300">
          Use this if the bank transfer could not be sent (for example, wrong IFSC or bank rejection). The audit history is kept and the money stays available for retry.
        </p>
        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
            Failure Reason (required)
          </label>
          <textarea
            rows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. NEFT returned due to inactive beneficiary account"
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
          />
        </div>
      </div>
    </FinanceFormModal>
  )
}

export default FailPayoutModal
