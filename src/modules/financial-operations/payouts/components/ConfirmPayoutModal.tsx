import React, { useState } from 'react'
import { CheckCircle2 } from 'lucide-react'
import { useToast } from '@/shared/context/toast'
import { SuccessModal } from '@/shared/components/SuccessModal'
import { FinanceFormModal } from '../../components'
import { useConfirmPayout } from '../hooks'

interface Props {
  payout: {
    id: string
    driverName: string
    amount: number
    bankLabel?: string
  } | null
  onClose: () => void
}

export const ConfirmPayoutModal: React.FC<Props> = ({ payout, onClose }) => {
  const { error } = useToast()
  const confirmMutation = useConfirmPayout()
  const [utr, setUtr] = useState('')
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
    if (!utr.trim()) {
      error('Reference required', 'Enter the bank UTR / NEFT / IMPS transaction reference.')
      return
    }
    confirmMutation.mutate(
      { id: payout.id, externalReference: utr.trim() },
      {
        onSuccess: () => {
          const driverLabel = payout.driverName
          setUtr('')
          onClose()
          setSuccessNotice({
            title: 'Bank Transfer Confirmed',
            message: `Payout for ${driverLabel} has been marked PAID.`,
          })
        },
        onError: (err) => {
          error('Confirmation failed', err instanceof Error ? err.message : 'Unable to confirm payout')
        },
      },
    )
  }

  return (
    <FinanceFormModal
      isOpen={Boolean(payout)}
      onClose={onClose}
      icon={<CheckCircle2 className="w-5 h-5" />}
      title="Confirm Bank Transfer (Enter UTR)"
      subtitle={`Confirm you transferred ₹${payout.amount.toFixed(2)} to ${payout.driverName}`}
      onSubmit={handleSubmit}
      isSubmitting={confirmMutation.isPending}
      submitLabel="Confirm Transfer"
      submitTone="emerald"
      submitDisabled={!utr.trim()}
    >
      <div className="space-y-3">
        {payout.bankLabel && (
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 p-3 text-xs">
            <span className="text-slate-400 block text-[11px]">Paid Into Account</span>
            <span className="font-bold text-[#1F2B6D] dark:text-white">{payout.bankLabel}</span>
          </div>
        )}
        <p className="text-xs text-slate-600 dark:text-slate-300">
          Only confirm this <strong>after</strong> the NEFT / IMPS / UPI bank transfer has succeeded in your company bank portal. Confirming debits the driver&apos;s wallet and marks their settlement <strong>PAID</strong>.
        </p>
        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
            Bank Reference / UTR Number (required)
          </label>
          <input
            type="text"
            value={utr}
            onChange={(e) => setUtr(e.target.value)}
            placeholder="e.g. UTR329847120938"
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100"
          />
        </div>
      </div>
    </FinanceFormModal>
  )
}

export default ConfirmPayoutModal
