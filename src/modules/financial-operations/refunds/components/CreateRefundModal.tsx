import React, { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { AlertCircle, RefreshCw } from 'lucide-react'
import { OperationsService } from '@/modules/operations/services'
import { TransactionLedgerService } from '@/modules/financial-operations/services'
import { useCreateRefund } from '../hooks'
import {
  FinanceFormModal,
  FINANCE_INPUT_CLASS,
  FINANCE_TEXTAREA_CLASS,
  formatStatusLabel,
} from '../../components'
import type { RefundRequest, RefundSource, RefundType } from '../types'

interface UseCreateRefundFormOptions {
  initialTransactionId?: string
  initialRideId?: string
  initialDisputeId?: string
  initialSource?: RefundSource
  initialAmount?: number
  initialReason?: string
  resetTrigger?: unknown
  onSuccess?: (created: RefundRequest) => void
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function useCreateRefundForm({
  initialTransactionId = '',
  initialRideId = '',
  initialDisputeId = '',
  initialSource = 'manual',
  initialAmount = 0,
  initialReason = '',
  resetTrigger,
  onSuccess,
}: UseCreateRefundFormOptions) {
  const { mutate: createTicket, isPending } = useCreateRefund()

  const defaultMode: 'transaction' | 'ride' =
    initialRideId && !initialTransactionId ? 'ride' : 'transaction'

  const [targetMode, setTargetMode] = useState<'transaction' | 'ride'>(defaultMode)
  const [transactionLookup, setTransactionLookup] = useState(initialTransactionId)
  const [rideId, setRideId] = useState(initialRideId)
  const [disputeId, setDisputeId] = useState(initialDisputeId)
  const [refundSource, setRefundSource] = useState<RefundSource>(initialSource)
  const [refundType, setRefundType] = useState<RefundType>(
    defaultMode === 'transaction' ? 'WALLET_RECHARGE_REFUND' : 'FARE_OVERCHARGED',
  )
  const [amount, setAmount] = useState<number>(initialAmount)
  const [reason, setReason] = useState(initialReason)
  const [error, setError] = useState('')

  useEffect(() => {
    const mode: 'transaction' | 'ride' =
      initialRideId && !initialTransactionId ? 'ride' : 'transaction'
    setTargetMode(mode)
    setTransactionLookup(initialTransactionId)
    setRideId(initialRideId)
    setDisputeId(initialDisputeId)
    setRefundSource(initialSource)
    setRefundType(mode === 'transaction' ? 'WALLET_RECHARGE_REFUND' : 'FARE_OVERCHARGED')
    setAmount(initialAmount)
    setReason(initialReason)
    setError('')
  }, [
    initialTransactionId,
    initialRideId,
    initialDisputeId,
    initialSource,
    initialAmount,
    initialReason,
    resetTrigger,
  ])

  const trimmedTxnLookup = transactionLookup.trim()
  const {
    data: matchedTxn,
    isLoading: isLoadingTxn,
    isError: isTxnError,
  } = useQuery({
    queryKey: ['financial', 'refund-txn-validation', trimmedTxnLookup],
    queryFn: async () => {
      if (UUID_PATTERN.test(trimmedTxnLookup) || (initialTransactionId && trimmedTxnLookup === initialTransactionId.trim())) {
        try {
          return await TransactionLedgerService.getTransactionById(trimmedTxnLookup)
        } catch {
          // Fall through to search by gateway reference or holder if direct ID lookup fails
        }
      }
      const res = await TransactionLedgerService.getTransactions({
        search: trimmedTxnLookup,
        status: 'captured',
        limit: 10,
      })
      const rows = res.data || []
      return (
        rows.find(
          (t) =>
            t.id === trimmedTxnLookup ||
            t.transactionId.toLowerCase() === trimmedTxnLookup.toLowerCase(),
        ) ??
        rows.find((t) => !t.rideId) ??
        rows[0] ??
        null
      )
    },
    enabled: targetMode === 'transaction' && trimmedTxnLookup.length >= 4,
    retry: false,
  })

  useEffect(() => {
    if (targetMode !== 'transaction' || !matchedTxn) return
    if (matchedTxn.purpose === 'DRIVER_SUBSCRIPTION_PAYMENT') {
      setRefundType('SUBSCRIPTION_PLAN_REFUND')
      setAmount(matchedTxn.amountCaptured || matchedTxn.amountCharged)
    } else if (amount <= 0) {
      setAmount(matchedTxn.amountCaptured || matchedTxn.amountCharged)
    }
  }, [matchedTxn, targetMode])

  const {
    data: ride,
    isLoading: isLoadingRide,
    isError: isRideError,
  } = useQuery({
    queryKey: ['financial', 'refund-ride-validation', rideId],
    queryFn: () => OperationsService.getRideById(rideId),
    enabled: targetMode === 'ride' && rideId.trim().length >= 8,
    retry: false,
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    if (targetMode === 'transaction') {
      if (!trimmedTxnLookup) {
        setError('Gateway Transaction ID or Payment Reference (pay_...) is required.')
        return
      }
      if (!matchedTxn) {
        setError('Please enter a valid captured Transaction ID or Razorpay Payment Reference.')
        return
      }
      if (amount <= 0) {
        setError('Refund requested amount must be greater than zero.')
        return
      }
      if (matchedTxn.purpose === 'DRIVER_SUBSCRIPTION_PAYMENT' && amount !== matchedTxn.amountCaptured) {
        setError('Driver subscription plan payments can only be refunded in full.')
        return
      }
      if (!reason.trim()) {
        setError('Refund reason details are required.')
        return
      }

      createTicket(
        {
          transactionId: matchedTxn.id,
          disputeId: disputeId.trim() || undefined,
          riderName: matchedTxn.accountHolderName || matchedTxn.driverCode || 'Driver',
          refundType,
          requestedAmount: amount,
          reason: reason.trim(),
          refundSource,
        },
        {
          onSuccess: (created) => {
            onSuccess?.(created)
          },
          onError: (err) => {
            const maybe = err as {
              response?: { data?: { error?: { message?: string }; message?: string } }
              message?: string
            }
            setError(
              maybe?.response?.data?.error?.message ||
                maybe?.response?.data?.message ||
                (err instanceof Error ? err.message : 'Failed to submit refund request.'),
            )
          },
        },
      )
      return
    }

    if (!rideId.trim()) {
      setError('Associated Ride ID is required.')
      return
    }
    if (!ride) {
      setError('Please provide a valid, existing Ride ID.')
      return
    }
    if (amount <= 0) {
      setError('Refund requested amount must be greater than zero.')
      return
    }
    if (!reason.trim()) {
      setError('Refund reason details are required.')
      return
    }

    createTicket(
      {
        rideId: ride.id,
        disputeId: disputeId.trim() || undefined,
        riderId: ride.riderId,
        riderName: ride.riderName,
        refundType,
        requestedAmount: amount,
        reason: reason.trim(),
        refundSource,
      },
      {
        onSuccess: (created) => {
          onSuccess?.(created)
        },
        onError: (err) => {
          const maybe = err as {
            response?: { data?: { error?: { message?: string }; message?: string } }
            message?: string
          }
          setError(
            maybe?.response?.data?.error?.message ||
              maybe?.response?.data?.message ||
              (err instanceof Error ? err.message : 'Failed to submit refund request.'),
          )
        },
      },
    )
  }

  return {
    targetMode,
    setTargetMode,
    transactionLookup,
    setTransactionLookup,
    matchedTxn,
    isLoadingTxn,
    isTxnError,
    rideId,
    setRideId,
    disputeId,
    setDisputeId,
    refundSource,
    setRefundSource,
    refundType,
    setRefundType,
    amount,
    setAmount,
    reason,
    setReason,
    error,
    ride,
    isLoadingRide,
    isRideError,
    isPending,
    handleSubmit,
  }
}

type RefundFormFieldsProps = Omit<ReturnType<typeof useCreateRefundForm>, 'handleSubmit' | 'isPending'>

export const RefundFormFields: React.FC<RefundFormFieldsProps> = ({
  targetMode,
  setTargetMode,
  transactionLookup,
  setTransactionLookup,
  matchedTxn,
  isLoadingTxn,
  isTxnError,
  rideId,
  setRideId,
  disputeId,
  setDisputeId,
  refundSource,
  setRefundSource,
  refundType,
  setRefundType,
  amount,
  setAmount,
  reason,
  setReason,
  error,
  ride,
  isLoadingRide,
  isRideError,
}) => (
  <>
    {error && (
      <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 font-semibold flex items-center gap-2">
        <AlertCircle className="h-4 w-4 shrink-0" />
        <span>{error}</span>
      </div>
    )}

    <div className="flex items-center gap-2 rounded-xl bg-slate-100/80 dark:bg-slate-800/60 p-1">
      <button
        type="button"
        onClick={() => {
          setTargetMode('transaction')
          setRefundType('WALLET_RECHARGE_REFUND')
        }}
        className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold transition cursor-pointer ${
          targetMode === 'transaction'
            ? 'bg-white dark:bg-slate-900 text-[#1F2B6D] dark:text-white shadow-2xs'
            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
        }`}
      >
        Gateway Transaction (Recharge / Plan)
      </button>
      <button
        type="button"
        onClick={() => {
          setTargetMode('ride')
          setRefundType('FARE_OVERCHARGED')
        }}
        className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold transition cursor-pointer ${
          targetMode === 'ride'
            ? 'bg-white dark:bg-slate-900 text-[#1F2B6D] dark:text-white shadow-2xs'
            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
        }`}
      >
        Ride Reference (Legacy)
      </button>
    </div>

    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      {targetMode === 'transaction' ? (
        <div className="space-y-1.5">
          <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
            Gateway Payment / Transaction ID <span className="text-rose-500">*</span>
          </label>
          <div className="relative">
            <input
              type="text"
              required
              placeholder="e.g. pay_U8fegpKhmm1VVL or Txn UUID"
              value={transactionLookup}
              onChange={(e) => setTransactionLookup(e.target.value)}
              className={FINANCE_INPUT_CLASS}
            />
            {isLoadingTxn && (
              <RefreshCw className="h-4 w-4 text-slate-400 absolute right-3 top-3 animate-spin" />
            )}
          </div>
          {matchedTxn && (
            <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">
              ✓ Matched: {matchedTxn.transactionId} ·{' '}
              {matchedTxn.accountHolderName || matchedTxn.driverCode || 'Driver'} (₹
              {matchedTxn.amountCaptured.toFixed(2)})
            </p>
          )}
          {!matchedTxn && !isLoadingTxn && (isTxnError || transactionLookup.trim().length >= 4) && (
            <p className="text-[11px] text-rose-600 dark:text-rose-400 font-semibold">
              ⚠ No captured transaction found for this ID / pay_ reference.
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-1.5">
          <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
            Associated Ride ID <span className="text-rose-500">*</span>
          </label>
          <div className="relative">
            <input
              type="text"
              required
              placeholder="e.g. ride-101"
              value={rideId}
              onChange={(e) => setRideId(e.target.value)}
              className={FINANCE_INPUT_CLASS}
            />
            {isLoadingRide && (
              <RefreshCw className="h-4 w-4 text-slate-400 absolute right-3 top-3 animate-spin" />
            )}
          </div>
          {ride && (
            <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">
              ✓ Valid Ride: {ride.riderName} (Rider) → {ride.driverName || 'Unassigned'}
            </p>
          )}
          {isRideError && rideId.trim().length >= 8 && (
            <p className="text-[11px] text-rose-600 dark:text-rose-400 font-semibold">
              ⚠ Failed to locate ride record. Check Ride ID.
            </p>
          )}
        </div>
      )}

      <div className="space-y-1.5">
        <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
          Linked Dispute ID (Optional)
        </label>
        <input
          type="text"
          placeholder="e.g. dis-401"
          value={disputeId}
          onChange={(e) => setDisputeId(e.target.value)}
          className={FINANCE_INPUT_CLASS}
        />
      </div>
    </div>

    {targetMode === 'transaction' && matchedTxn && (
      <div className="p-3.5 bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 rounded-xl grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-600 dark:text-slate-300">
        <div className="space-y-1">
          <p>
            <strong className="text-[#1F2B6D] dark:text-white">Purpose:</strong>{' '}
            {formatStatusLabel(matchedTxn.purpose || matchedTxn.type)}
          </p>
          <p>
            <strong className="text-[#1F2B6D] dark:text-white">Account Holder:</strong>{' '}
            {matchedTxn.accountHolderName || 'Driver'}
            {matchedTxn.driverCode ? ` (${matchedTxn.driverCode})` : ''}
          </p>
        </div>
        <div className="space-y-1">
          <p>
            <strong className="text-[#1F2B6D] dark:text-white">Captured Amount:</strong>{' '}
            <span className="font-mono font-bold">₹{matchedTxn.amountCaptured.toFixed(2)}</span>
          </p>
          <p>
            <strong className="text-[#1F2B6D] dark:text-white">Gateway:</strong>{' '}
            <span className="font-mono uppercase">
              {matchedTxn.paymentGateway} ({matchedTxn.transactionId})
            </span>
          </p>
        </div>
      </div>
    )}

    {targetMode === 'ride' && ride && (
      <div className="p-3.5 bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 rounded-xl grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-600 dark:text-slate-300">
        <div className="space-y-1">
          <p>
            <strong className="text-[#1F2B6D] dark:text-white">Pickup:</strong>{' '}
            {ride.pickupLocation}
          </p>
          <p>
            <strong className="text-[#1F2B6D] dark:text-white">Drop:</strong> {ride.dropLocation}
          </p>
        </div>
        <div className="space-y-1">
          <p>
            <strong className="text-[#1F2B6D] dark:text-white">Charged Fare:</strong>{' '}
            <span className="font-mono font-bold">₹{ride.finalFare.toFixed(2)}</span>
          </p>
          <p>
            <strong className="text-[#1F2B6D] dark:text-white">Payment Status:</strong>{' '}
            <span className="font-mono">
              {ride.paymentStatus.toUpperCase()} ({ride.paymentMethod.toUpperCase()})
            </span>
          </p>
        </div>
      </div>
    )}

    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      <div className="space-y-1.5">
        <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
          Refund Source <span className="text-rose-500">*</span>
        </label>
        <select
          value={refundSource}
          onChange={(e) => setRefundSource(e.target.value as RefundSource)}
          className={FINANCE_INPUT_CLASS}
        >
          <option value="manual">Manual Request</option>
          <option value="dispute">From Dispute Link</option>
          <option value="complaint">Escalated Complaint</option>
          <option value="ride">Ride Adjustment</option>
        </select>
      </div>

      <div className="space-y-1.5">
        <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
          Refund Category <span className="text-rose-500">*</span>
        </label>
        <select
          value={refundType}
          onChange={(e) => setRefundType(e.target.value as RefundType)}
          className={FINANCE_INPUT_CLASS}
        >
          <optgroup label="Driver Gateway Payments">
            <option value="WALLET_RECHARGE_REFUND">Wallet Recharge Refund</option>
            <option value="SUBSCRIPTION_PLAN_REFUND">Subscription Plan Refund</option>
            <option value="DUPLICATE_RECHARGE">Duplicate Gateway Recharge</option>
            <option value="PLAN_CANCELLATION">Plan Cancellation Refund</option>
            <option value="PAYMENT_FAILURE">UPI / Gateway Capture Issue</option>
            <option value="GOODWILL_COMPENSATION">Goodwill / Account Adjustment</option>
          </optgroup>
          <optgroup label="Legacy Ride Categories">
            <option value="FARE_OVERCHARGED">Fare Overcharged</option>
            <option value="RIDE_CANCELLED">Ride Cancelled Waiver</option>
            <option value="DOUBLE_PAYMENT">Double Payment Charged</option>
            <option value="DRIVER_NO_SHOW">Driver No Show Compensation</option>
            <option value="SERVICE_ISSUE">Service Complaint</option>
            <option value="DISPUTE_RESOLUTION">Dispute Resolution Adjustment</option>
          </optgroup>
        </select>
      </div>

      <div className="space-y-1.5">
        <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
          Requested Amount (₹) <span className="text-rose-500">*</span>
        </label>
        <input
          type="number"
          required
          min="0.01"
          step="0.01"
          max={matchedTxn ? matchedTxn.amountCaptured : undefined}
          placeholder="e.g. 123.00"
          value={amount || ''}
          onChange={(e) => setAmount(parseFloat(e.target.value) || 0)}
          className={FINANCE_INPUT_CLASS}
        />
      </div>
    </div>

    <div className="space-y-1.5">
      <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
        Justification Description <span className="text-rose-500">*</span>
      </label>
      <textarea
        required
        rows={4}
        placeholder="Provide Razorpay payment reference, duplicate recharge note, or approval justification..."
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        className={FINANCE_TEXTAREA_CLASS}
      />
    </div>
  </>
)

interface CreateRefundModalProps {
  isOpen: boolean
  initialTransactionId?: string
  initialRideId?: string
  initialDisputeId?: string
  initialSource?: RefundSource
  initialAmount?: number
  initialReason?: string
  onClose: () => void
  onCreated?: (request: RefundRequest) => void
}

export const CreateRefundModal: React.FC<CreateRefundModalProps> = ({
  isOpen,
  initialTransactionId = '',
  initialRideId = '',
  initialDisputeId = '',
  initialSource = 'manual',
  initialAmount = 0,
  initialReason = '',
  onClose,
  onCreated,
}) => {
  const form = useCreateRefundForm({
    initialTransactionId,
    initialRideId,
    initialDisputeId,
    initialSource,
    initialAmount,
    initialReason,
    resetTrigger: isOpen,
    onSuccess: (created) => {
      onClose()
      onCreated?.(created)
    },
  })

  return (
    <FinanceFormModal
      isOpen={isOpen}
      onClose={onClose}
      icon={<RefreshCw className="w-5 h-5" />}
      title="Create Gateway Refund Request"
      subtitle="Reverse a driver commission wallet recharge or subscription plan payment on Razorpay."
      submitLabel={form.isPending ? 'Submitting…' : 'File Refund Request'}
      isSubmitting={form.isPending}
      submitDisabled={form.isLoadingRide || form.isLoadingTxn}
      onSubmit={form.handleSubmit}
    >
      <RefundFormFields {...form} />
    </FinanceFormModal>
  )
}

export default CreateRefundModal
