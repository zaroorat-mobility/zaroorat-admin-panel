import React, { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { AlertCircle, RefreshCw } from 'lucide-react'
import { OperationsService } from '@/modules/operations/services'
import { useCreateRefund } from '../hooks'
import {
  FinanceFormModal,
  FINANCE_INPUT_CLASS,
  FINANCE_TEXTAREA_CLASS,
} from '../../components'
import type { RefundRequest, RefundSource, RefundType } from '../types'

interface UseCreateRefundFormOptions {
  initialRideId?: string
  initialDisputeId?: string
  initialSource?: RefundSource
  initialAmount?: number
  initialReason?: string
  resetTrigger?: unknown
  onSuccess?: (created: RefundRequest) => void
}

export function useCreateRefundForm({
  initialRideId = '',
  initialDisputeId = '',
  initialSource = 'manual',
  initialAmount = 0,
  initialReason = '',
  resetTrigger,
  onSuccess,
}: UseCreateRefundFormOptions) {
  const { mutate: createTicket, isPending } = useCreateRefund()

  const [rideId, setRideId] = useState(initialRideId)
  const [disputeId, setDisputeId] = useState(initialDisputeId)
  const [refundSource, setRefundSource] = useState<RefundSource>(initialSource)
  const [refundType, setRefundType] = useState<RefundType>('FARE_OVERCHARGED')
  const [amount, setAmount] = useState<number>(initialAmount)
  const [reason, setReason] = useState(initialReason)
  const [error, setError] = useState('')

  useEffect(() => {
    setRideId(initialRideId)
    setDisputeId(initialDisputeId)
    setRefundSource(initialSource)
    setRefundType('FARE_OVERCHARGED')
    setAmount(initialAmount)
    setReason(initialReason)
    setError('')
  }, [
    initialRideId,
    initialDisputeId,
    initialSource,
    initialAmount,
    initialReason,
    resetTrigger,
  ])

  const {
    data: ride,
    isLoading: isLoadingRide,
    isError: isRideError,
  } = useQuery({
    queryKey: ['financial', 'refund-ride-validation', rideId],
    queryFn: () => OperationsService.getRideById(rideId),
    enabled: rideId.trim().length >= 8,
    retry: false,
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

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
          setError(err instanceof Error ? err.message : 'Failed to submit refund request.')
        },
      },
    )
  }

  return {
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

    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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

    {ride && (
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
          <option value="ride">Ride Details Waiver</option>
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
          <option value="FARE_OVERCHARGED">Fare Overcharged</option>
          <option value="RIDE_CANCELLED">Ride Cancelled (Waiver fee)</option>
          <option value="DOUBLE_PAYMENT">Double Payment Charged</option>
          <option value="PAYMENT_FAILURE">UPI Payment Failure Delay</option>
          <option value="DRIVER_NO_SHOW">Driver No Show Compensation</option>
          <option value="SERVICE_ISSUE">Ride Safety / Service Complaint</option>
          <option value="GOODWILL_COMPENSATION">Goodwill Credit Gift</option>
          <option value="DISPUTE_RESOLUTION">Dispute Resolution Adjustment</option>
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
          placeholder="e.g. 100.00"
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
        placeholder="Provide double-payment UPI reference or fare discrepancy audit notes..."
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        className={FINANCE_TEXTAREA_CLASS}
      />
    </div>
  </>
)

interface CreateRefundModalProps {
  isOpen: boolean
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
  initialRideId = '',
  initialDisputeId = '',
  initialSource = 'manual',
  initialAmount = 0,
  initialReason = '',
  onClose,
  onCreated,
}) => {
  const form = useCreateRefundForm({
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
      title="Create Refund Request"
      subtitle="Initiate gateway credit adjustments, wallet deposit compensations, and cancel waivers."
      submitLabel={form.isPending ? 'Submitting…' : 'File Refund Request'}
      isSubmitting={form.isPending}
      submitDisabled={form.isLoadingRide}
      onSubmit={form.handleSubmit}
    >
      <RefundFormFields {...form} />
    </FinanceFormModal>
  )
}

export default CreateRefundModal
