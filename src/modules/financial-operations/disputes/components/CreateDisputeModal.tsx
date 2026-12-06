import React, { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { AlertCircle, RefreshCw, ShieldAlert } from 'lucide-react'
import { OperationsService } from '@/modules/operations/services'
import { useCreateDispute } from '../../hooks'
import {
  FinanceFormModal,
  FINANCE_INPUT_CLASS,
  FINANCE_TEXTAREA_CLASS,
} from '../../components'
import {
  DISPUTE_DEPARTMENTS,
  type DisputeDepartment,
  type DisputeType,
  type PaymentDispute,
} from '../types'

interface UseCreateDisputeFormOptions {
  initialRideId?: string
  resetTrigger?: unknown
  onSuccess?: (created: PaymentDispute) => void
}

export function useCreateDisputeForm({
  initialRideId = '',
  resetTrigger,
  onSuccess,
}: UseCreateDisputeFormOptions) {
  const { mutate: createTicket, isPending } = useCreateDispute()
  const submittingRef = useRef(false)

  const [rideId, setRideId] = useState(initialRideId)
  const [type, setType] = useState<DisputeType>('FARE_DIFFERENCE')
  const [concernedDepartment, setConcernedDepartment] = useState<DisputeDepartment | ''>('')
  const [amount, setAmount] = useState<number>(0)
  const [requestedAmount, setRequestedAmount] = useState<number>(0)
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    submittingRef.current = false
    setRideId(initialRideId)
    setType('FARE_DIFFERENCE')
    setConcernedDepartment('')
    setAmount(0)
    setRequestedAmount(0)
    setReason('')
    setError('')
  }, [initialRideId, resetTrigger])

  const {
    data: ride,
    isLoading: isLoadingRide,
    isError: isRideError,
  } = useQuery({
    queryKey: ['financial', 'dispute-ride-validation', rideId],
    queryFn: () => OperationsService.getRideById(rideId),
    enabled: rideId.trim().length >= 8,
    retry: false,
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (submittingRef.current || isPending) return
    setError('')

    if (!rideId.trim()) {
      setError('Ride ID is required.')
      return
    }
    if (!ride) {
      setError('Please provide a valid, existing Ride ID before logging the dispute.')
      return
    }
    if (!ride.driverId) {
      setError('This ride does not have an assigned driver and cannot be linked to a payment dispute.')
      return
    }
    if (amount <= 0) {
      setError('Disputed amount must be greater than zero.')
      return
    }
    if (!reason.trim()) {
      setError('Dispute description reason is required.')
      return
    }

    submittingRef.current = true
    createTicket(
      {
        rideId: ride.id,
        type,
        status: 'open',
        riderId: ride.riderId,
        riderName: ride.riderName,
        driverId: ride.driverId,
        driverName: ride.driverName || undefined,
        amount,
        requestedAmount: requestedAmount > 0 ? requestedAmount : amount,
        reason: reason.trim(),
        ...(concernedDepartment ? { concernedDepartment } : {}),
      },
      {
        onSuccess: (created) => {
          submittingRef.current = false
          onSuccess?.(created)
        },
        onError: (err) => {
          submittingRef.current = false
          const maybe = err as {
            response?: { data?: { error?: { message?: string }; message?: string } }
            message?: string
          }
          setError(
            maybe?.response?.data?.error?.message ||
              maybe?.response?.data?.message ||
              (err instanceof Error ? err.message : 'Failed to log dispute ticket.'),
          )
        },
      },
    )
  }

  return {
    rideId,
    setRideId,
    type,
    setType,
    concernedDepartment,
    setConcernedDepartment,
    amount,
    setAmount,
    requestedAmount,
    setRequestedAmount,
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

type DisputeFormFieldsProps = Omit<ReturnType<typeof useCreateDisputeForm>, 'handleSubmit' | 'isPending'>

export const DisputeFormFields: React.FC<DisputeFormFieldsProps> = ({
  rideId,
  setRideId,
  type,
  setType,
  concernedDepartment,
  setConcernedDepartment,
  amount,
  setAmount,
  requestedAmount,
  setRequestedAmount,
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
            ✓ Valid Ride: {ride.riderName} (Rider) → {ride.driverName || 'Unassigned'} (Driver)
          </p>
        )}
        {isRideError && rideId.trim().length >= 8 && (
          <p className="text-[11px] text-rose-600 dark:text-rose-400 font-semibold">
            ⚠ Failed to find ride. Please verify Ride ID.
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
          Dispute Category <span className="text-rose-500">*</span>
        </label>
        <select
          value={type}
          onChange={(e) => setType(e.target.value as DisputeType)}
          className={FINANCE_INPUT_CLASS}
        >
          <option value="FARE_DIFFERENCE">Fare Difference (Estimate vs. Final)</option>
          <option value="UNCOLLECTED_CASH">Driver Claims Unpaid Cash</option>
          <option value="DOUBLE_CHARGE">Rider Double Charged</option>
          <option value="REFUND_REQUEST">Cancellation Refund Request</option>
          <option value="SURGE_DISPUTE">Surge Charges Dispute</option>
          <option value="CANCELLATION_FEE_DISPUTE">Incorrect Cancellation Fee</option>
          <option value="WAITING_CHARGE_DISPUTE">Incorrect Waiting Charges</option>
          <option value="OTHER">Other Dispute Reason</option>
        </select>
      </div>
    </div>

    <div className="space-y-1.5">
      <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
        Concerned Department
      </label>
      <select
        value={concernedDepartment}
        onChange={(e) => setConcernedDepartment(e.target.value as DisputeDepartment | '')}
        className={FINANCE_INPUT_CLASS}
      >
        <option value="">Select Concerned Department (Optional)</option>
        {DISPUTE_DEPARTMENTS.map((dept) => (
          <option key={dept} value={dept}>
            {dept}
          </option>
        ))}
      </select>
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

    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <div className="space-y-1.5">
        <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
          Disputed Amount (₹) <span className="text-rose-500">*</span>
        </label>
        <input
          type="number"
          required
          min="0.01"
          step="0.01"
          placeholder="e.g. 70.00"
          value={amount || ''}
          onChange={(e) => setAmount(parseFloat(e.target.value) || 0)}
          className={FINANCE_INPUT_CLASS}
        />
      </div>

      <div className="space-y-1.5">
        <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
          Rider Requested Refund / Write-off (₹)
        </label>
        <input
          type="number"
          min="0"
          step="0.01"
          placeholder="e.g. 70.00"
          value={requestedAmount || ''}
          onChange={(e) => setRequestedAmount(parseFloat(e.target.value) || 0)}
          className={FINANCE_INPUT_CLASS}
        />
      </div>
    </div>

    <div className="space-y-1.5">
      <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
        Detailed Dispute Reason <span className="text-rose-500">*</span>
      </label>
      <textarea
        required
        rows={4}
        placeholder="Provide incident details, customer claim context, and fare discrepancies..."
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        className={FINANCE_TEXTAREA_CLASS}
      />
    </div>
  </>
)

interface CreateDisputeModalProps {
  isOpen: boolean
  initialRideId?: string
  onClose: () => void
  onCreated?: (dispute: PaymentDispute) => void
}

export const CreateDisputeModal: React.FC<CreateDisputeModalProps> = ({
  isOpen,
  initialRideId = '',
  onClose,
  onCreated,
}) => {
  const form = useCreateDisputeForm({
    initialRideId,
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
      icon={<ShieldAlert className="w-5 h-5" />}
      title="Log Payment Dispute"
      subtitle="Initiate ride billing investigations, commission adjustments, and dispute resolutions."
      submitLabel={form.isPending ? 'Logging Ticket…' : 'File Financial Ticket'}
      isSubmitting={form.isPending}
      submitDisabled={form.isLoadingRide}
      onSubmit={form.handleSubmit}
    >
      <DisputeFormFields {...form} />
    </FinanceFormModal>
  )
}

export default CreateDisputeModal
