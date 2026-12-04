import React, { useEffect, useState } from 'react'
import { Landmark, Info } from 'lucide-react'
import { useToast } from '@/shared/context/toast'
import { SuccessModal } from '@/shared/components/SuccessModal'
import { FinanceFormModal } from '../../components'
import { useExecutePayout } from '../hooks'

interface Props {
  isOpen: boolean
  onClose: () => void
  initialValues?: {
    driverId: string
    driverName?: string
    settlementId: string
    bankAccountId?: string
    bankLabel?: string
    amount: number
  } | null
}

export const InitiatePayoutModal: React.FC<Props> = ({ isOpen, onClose, initialValues }) => {
  const { error } = useToast()
  const executeMutation = useExecutePayout()
  const [successNotice, setSuccessNotice] = useState<{ title: string; message: string } | null>(null)

  const [driverId, setDriverId] = useState('')
  const [settlementId, setSettlementId] = useState('')
  const [bankAccountId, setBankAccountId] = useState('')
  const [amount, setAmount] = useState('')

  useEffect(() => {
    if (!isOpen) return
    if (initialValues) {
      setDriverId(initialValues.driverId)
      setSettlementId(initialValues.settlementId)
      setBankAccountId(initialValues.bankAccountId ?? '')
      setAmount(initialValues.amount > 0 ? String(initialValues.amount) : '')
    } else {
      setDriverId('')
      setSettlementId('')
      setBankAccountId('')
      setAmount('')
    }
  }, [isOpen, initialValues])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const numAmount = Number(amount)
    if (!driverId.trim() || !settlementId.trim() || !bankAccountId.trim()) {
      error('Missing details', 'Driver ID, Settlement ID, and Verified Bank Account ID are required.')
      return
    }
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      error('Invalid amount', 'Enter a positive payout amount.')
      return
    }
    executeMutation.mutate(
      {
        driverId: driverId.trim(),
        settlementId: settlementId.trim(),
        bankAccountId: bankAccountId.trim(),
        amount: numAmount,
      },
      {
        onSuccess: () => {
          onClose()
          setSuccessNotice({
            title: 'Payout Reserved',
            message:
              'Step 1 complete! Transfer the amount via your bank portal, then click Confirm UTR.',
          })
        },
        onError: (err) => {
          error('Could not record payout', err instanceof Error ? err.message : 'Check bank verification and available balance.')
        },
      },
    )
  }

  return (
    <>
      <FinanceFormModal
        isOpen={isOpen}
        onClose={onClose}
        icon={<Landmark className="w-5 h-5" />}
        title={
          initialValues?.driverName
            ? `Start Payout — ${initialValues.driverName}`
            : 'Start New Driver Payout'
      }
      subtitle="Step 1 of 2: Reserve funds before sending the NEFT / IMPS transfer from your bank."
      onSubmit={handleSubmit}
      isSubmitting={executeMutation.isPending}
      submitLabel="Reserve Payout"
    >
      <div className="space-y-3.5">
        <div className="rounded-xl bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900 p-3 flex items-start gap-2.5 text-xs text-blue-900 dark:text-blue-200">
          <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
          <p>
            This locks the payout amount in the driver&apos;s wallet so it cannot be paid twice. Money only leaves after you enter the bank UTR number in Step 2.
          </p>
        </div>

        {initialValues?.bankLabel && (
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 p-3 text-xs">
            <span className="text-slate-400 block text-[11px]">Destination Bank Account</span>
            <span className="font-bold text-[#1F2B6D] dark:text-white">{initialValues.bankLabel}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Driver UUID
            </label>
            <input
              type="text"
              value={driverId}
              onChange={(e) => setDriverId(e.target.value)}
              placeholder="Driver UUID"
              readOnly={Boolean(initialValues?.driverId)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Driver Settlement UUID
            </label>
            <input
              type="text"
              value={settlementId}
              onChange={(e) => setSettlementId(e.target.value)}
              placeholder="Settlement UUID"
              readOnly={Boolean(initialValues?.settlementId)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Verified Bank Account UUID
            </label>
            <input
              type="text"
              value={bankAccountId}
              onChange={(e) => setBankAccountId(e.target.value)}
              placeholder="Bank Account UUID"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Amount (INR)
            </label>
            <input
              type="number"
              step="0.01"
              min="1"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="e.g. 1250.00"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-mono font-bold text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>
      </div>
    </FinanceFormModal>
    <SuccessModal
      isOpen={Boolean(successNotice)}
      onClose={() => setSuccessNotice(null)}
      title={successNotice?.title}
      message={successNotice?.message}
      primaryButtonText="Done"
    />
  </>
  )
}

export default InitiatePayoutModal
