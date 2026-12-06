import React, { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  AlertCircle,
  Calendar,
  Car,
  Clock,
  Eye,
  FileText,
  LifeBuoy,
  RefreshCw,
  ShieldAlert,
  Tag,
  User,
} from 'lucide-react'
import {
  DetailsModal,
  ExecutiveDetailsKpiCard,
  FormModal,
  SpecList,
  SpecRow,
  EXECUTIVE_INPUT_CLASS,
  EXECUTIVE_OUTLINE_BTN_CLASS,
  EXECUTIVE_TEXTAREA_CLASS,
  formatStatusLabel,
  type DetailsBadge,
} from '@/shared/components/executive'
import { useCreateComplaint } from '../../hooks'
import { OperationsService } from '../../services'
import type {
  Complaint,
  ComplaintCategory,
  ComplaintPriority,
  ComplaintStatus,
} from '../types'

interface UseCreateComplaintFormOptions {
  initialRideId?: string
  initialRaisedBy?: 'rider' | 'driver' | 'admin'
  initialRaisedByName?: string
  lockRideId?: boolean
  lockRaiser?: boolean
  resetTrigger?: unknown
  onSuccess?: (created: Complaint) => void
}

export function useCreateComplaintForm({
  initialRideId = '',
  initialRaisedBy = 'admin',
  initialRaisedByName = '',
  lockRideId = false,
  lockRaiser = false,
  resetTrigger,
  onSuccess,
}: UseCreateComplaintFormOptions = {}) {
  const { mutate: createTicket, isPending } = useCreateComplaint()
  const submittingRef = useRef(false)

  const [category, setCategory] = useState<ComplaintCategory>('Driver Behaviour')
  const [priority, setPriority] = useState<ComplaintPriority>('medium')
  const [raisedBy, setRaisedBy] = useState<'rider' | 'driver' | 'admin'>(initialRaisedBy)
  const [raisedByName, setRaisedByName] = useState(initialRaisedByName)
  const [userPhoneNumber, setUserPhoneNumber] = useState('')
  const [rideId, setRideId] = useState(initialRideId)
  const [description, setDescription] = useState('')
  const [error, setError] = useState('')

  const trimmedRideRef = rideId.trim()
  const shouldLookupRide = trimmedRideRef.length >= 3
  const {
    data: verifiedRide,
    isLoading: isLoadingRide,
    isError: isRideError,
  } = useQuery({
    queryKey: ['operations', 'complaint-ride-lookup', trimmedRideRef],
    queryFn: () => OperationsService.getRideById(trimmedRideRef),
    enabled: shouldLookupRide,
    retry: false,
  })

  useEffect(() => {
    submittingRef.current = false
    setCategory('Driver Behaviour')
    setPriority('medium')
    setRaisedBy(initialRaisedBy)
    setRaisedByName(initialRaisedByName)
    setUserPhoneNumber('')
    setRideId(initialRideId)
    setDescription('')
    setError('')
  }, [initialRideId, initialRaisedBy, initialRaisedByName, resetTrigger])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (submittingRef.current || isPending) return

    if (!raisedByName.trim() || raisedByName.trim().length < 2) {
      setError('Raiser name must be at least 2 characters.')
      return
    }
    if (!description.trim() || description.trim().length < 3) {
      setError('Description must be at least 3 characters.')
      return
    }
    if (trimmedRideRef && isLoadingRide) {
      setError('Verifying the associated ride reference. Please wait a moment.')
      return
    }
    if (trimmedRideRef && (isRideError || !verifiedRide)) {
      setError(`Associated ride "${trimmedRideRef}" could not be found. Verify the Ride ID or Ride Code.`)
      return
    }
    if (raisedBy === 'driver' && verifiedRide && !verifiedRide.driverId && !userPhoneNumber.trim()) {
      setError('This ride has no assigned driver. Enter the driver phone number or switch Raiser Entity.')
      return
    }

    setError('')
    submittingRef.current = true
    createTicket(
      {
        category,
        priority,
        raisedBy,
        raisedByName: raisedByName.trim(),
        userPhoneNumber: userPhoneNumber.trim() || undefined,
        rideId: verifiedRide ? verifiedRide.id : trimmedRideRef || undefined,
        userId: verifiedRide && raisedBy !== 'driver' ? verifiedRide.riderId : undefined,
        driverId: verifiedRide && raisedBy === 'driver' ? verifiedRide.driverId : undefined,
        description: description.trim(),
        status: 'open',
      },
      {
        onSuccess: (created) => {
          submittingRef.current = false
          onSuccess?.(created)
        },
        onError: (err) => {
          submittingRef.current = false
          setError(err instanceof Error ? err.message : 'Failed to log complaint ticket.')
        },
      },
    )
  }

  return {
    category,
    setCategory,
    priority,
    setPriority,
    raisedBy,
    setRaisedBy,
    raisedByName,
    setRaisedByName,
    userPhoneNumber,
    setUserPhoneNumber,
    rideId,
    setRideId,
    verifiedRide,
    isLoadingRide,
    isRideError,
    shouldLookupRide,
    description,
    setDescription,
    error,
    lockRideId,
    lockRaiser,
    isPending,
    handleSubmit,
  }
}

type ComplaintFormFieldsProps = Omit<
  ReturnType<typeof useCreateComplaintForm>,
  'handleSubmit' | 'isPending'
>

export const ComplaintFormFields: React.FC<ComplaintFormFieldsProps> = ({
  category,
  setCategory,
  priority,
  setPriority,
  raisedBy,
  setRaisedBy,
  raisedByName,
  setRaisedByName,
  userPhoneNumber,
  setUserPhoneNumber,
  rideId,
  setRideId,
  verifiedRide,
  isLoadingRide,
  isRideError,
  shouldLookupRide,
  description,
  setDescription,
  error,
  lockRideId,
  lockRaiser,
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
          Complaint Category <span className="text-rose-500">*</span>
        </label>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as ComplaintCategory)}
          className={EXECUTIVE_INPUT_CLASS}
        >
          <option value="Driver Behaviour">Driver Behaviour</option>
          <option value="Rider Behaviour">Rider Behaviour</option>
          <option value="Safety">Safety</option>
          <option value="SOS Related">SOS Related</option>
          <option value="Payment">Payment</option>
          <option value="Fare Dispute">Fare Dispute</option>
          <option value="Vehicle Condition">Vehicle Condition</option>
          <option value="Lost Item">Lost Item</option>
          <option value="App Issue">App Issue</option>
          <option value="Other">Other</option>
        </select>
      </div>

      <div className="space-y-1.5">
        <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
          Priority SLA <span className="text-rose-500">*</span>
        </label>
        <select
          value={priority}
          onChange={(e) => setPriority(e.target.value as ComplaintPriority)}
          className={EXECUTIVE_INPUT_CLASS}
        >
          <option value="low">Low (24h response)</option>
          <option value="medium">Medium (4h response)</option>
          <option value="high">High (1h response)</option>
          <option value="critical">Critical (15m response)</option>
        </select>
      </div>
    </div>

    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      <div className="space-y-1.5">
        <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
          Raiser Entity
        </label>
        <select
          value={raisedBy}
          disabled={lockRaiser}
          onChange={(e) => setRaisedBy(e.target.value as 'rider' | 'driver' | 'admin')}
          className={EXECUTIVE_INPUT_CLASS}
        >
          {!lockRaiser && <option value="admin">Admin / Operator</option>}
          <option value="rider">Rider / Passenger</option>
          <option value="driver">Driver / Partner</option>
        </select>
      </div>

      <div className="space-y-1.5 sm:col-span-2">
        <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
          Raiser Name <span className="text-rose-500">*</span>
        </label>
        <input
          type="text"
          required
          minLength={2}
          readOnly={lockRaiser}
          placeholder="e.g. Aditya Sharma"
          value={raisedByName}
          onChange={(e) => setRaisedByName(e.target.value)}
          className={EXECUTIVE_INPUT_CLASS}
        />
      </div>
    </div>

    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <div className="space-y-1.5">
        <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
          Customer / Driver Phone (Optional)
        </label>
        <input
          type="tel"
          placeholder="e.g. +919876543210"
          value={userPhoneNumber}
          onChange={(e) => setUserPhoneNumber(e.target.value)}
          className={`${EXECUTIVE_INPUT_CLASS} font-mono`}
        />
      </div>

      <div className="space-y-1.5">
        <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
          Associated Ride ID / Code (Optional)
        </label>
        <div className="relative">
          <input
            type="text"
            readOnly={lockRideId}
            placeholder="e.g. Ride Code or UUID"
            value={rideId}
            onChange={(e) => setRideId(e.target.value)}
            className={`${EXECUTIVE_INPUT_CLASS} font-mono`}
          />
          {shouldLookupRide && isLoadingRide && (
            <RefreshCw className="h-3.5 w-3.5 text-slate-400 absolute right-3 top-3 animate-spin" />
          )}
        </div>
        {shouldLookupRide && verifiedRide && (
          <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">
            ✓ Verified Ride: {verifiedRide.riderName} (Rider)
            {verifiedRide.driverName ? ` · ${verifiedRide.driverName} (Driver)` : ''}
          </p>
        )}
        {shouldLookupRide && isRideError && (
          <p className="text-[11px] text-rose-600 dark:text-rose-400 font-semibold">
            ⚠ Ride not found. Check the Ride ID or Ride Code.
          </p>
        )}
      </div>
    </div>

    <div className="space-y-1.5">
      <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
        Description of Incident <span className="text-rose-500">*</span>
      </label>
      <textarea
        required
        minLength={3}
        rows={4}
        placeholder="Provide customer concern, safety report, or trip issue notes (min 3 characters)..."
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        className={EXECUTIVE_TEXTAREA_CLASS}
      />
    </div>
  </>
)

interface CreateComplaintModalProps {
  isOpen: boolean
  initialRideId?: string
  initialRaisedBy?: 'rider' | 'driver' | 'admin'
  initialRaisedByName?: string
  lockRideId?: boolean
  lockRaiser?: boolean
  onClose: () => void
  onCreated?: (ticket: Complaint) => void
}

export const CreateComplaintModal: React.FC<CreateComplaintModalProps> = ({
  isOpen,
  initialRideId = '',
  initialRaisedBy = 'admin',
  initialRaisedByName = '',
  lockRideId = false,
  lockRaiser = false,
  onClose,
  onCreated,
}) => {
  const form = useCreateComplaintForm({
    initialRideId,
    initialRaisedBy,
    initialRaisedByName,
    lockRideId,
    lockRaiser,
    resetTrigger: isOpen,
    onSuccess: (created) => {
      onClose()
      onCreated?.(created)
    },
  })

  return (
    <FormModal
      isOpen={isOpen}
      onClose={onClose}
      icon={<LifeBuoy className="w-5 h-5" />}
      title="File Support Complaint"
      subtitle="Establish support ticket logs with SLA priority tracking and optional ride links."
      submitLabel={form.isPending ? 'Logging Ticket…' : 'File Support Ticket'}
      isSubmitting={form.isPending}
      onSubmit={form.handleSubmit}
    >
      <ComplaintFormFields {...form} />
    </FormModal>
  )
}

export function isComplaintSlaBreached(
  createdAt: string,
  priority: string,
  resolvedAt?: string,
): boolean {
  const limits: Record<string, number> = {
    critical: 15 * 60 * 1000,
    high: 60 * 60 * 1000,
    medium: 4 * 60 * 60 * 1000,
    low: 24 * 60 * 60 * 1000,
  }
  const limit = limits[priority.toLowerCase()] || 24 * 60 * 60 * 1000
  const createdTime = new Date(createdAt).getTime()
  const endTime = resolvedAt ? new Date(resolvedAt).getTime() : Date.now()
  return endTime - createdTime > limit
}

const getComplaintTone = (status: ComplaintStatus): DetailsBadge['tone'] => {
  if (status === 'resolved') return 'emerald'
  if (status === 'open') return 'rose'
  if (status === 'investigating' || status === 'assigned' || status === 'waiting_customer') return 'amber'
  return 'slate'
}

interface ComplaintDetailsModalProps {
  ticket: Complaint | null
  onClose: () => void
  onViewDetails: (id: string) => void
  onViewRide?: (rideId: string) => void
}

export const ComplaintDetailsModal: React.FC<ComplaintDetailsModalProps> = ({
  ticket,
  onClose,
  onViewDetails,
  onViewRide,
}) => {
  if (!ticket) return null

  const breached = isComplaintSlaBreached(ticket.createdAt, ticket.priority, ticket.resolvedAt)

  return (
    <DetailsModal
      isOpen={Boolean(ticket)}
      onClose={onClose}
      badge={<LifeBuoy className="w-4 h-4" />}
      title={ticket.ticketNumber ? `${ticket.ticketNumber} · ${ticket.subject || ticket.category}` : `Ticket · #${ticket.id}`}
      subtitle={`${ticket.category} reported by ${ticket.raisedByName} (${ticket.raisedBy}).`}
      statusBadges={[
        { label: formatStatusLabel(ticket.status), tone: getComplaintTone(ticket.status) },
        {
          label: breached ? 'Breached SLA' : 'Within SLA',
          tone: breached ? 'rose' : 'emerald',
        },
      ]}
      footerActions={
        <button
          type="button"
          onClick={() => {
            onClose()
            onViewDetails(ticket.id)
          }}
          className={EXECUTIVE_OUTLINE_BTN_CLASS}
        >
          <Eye className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
          <span>Open Full Ticket</span>
        </button>
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <ExecutiveDetailsKpiCard
          highlighted
          mono={false}
          icon={<Tag className="w-3.5 h-3.5" />}
          label="Category"
          value={ticket.category}
          sublabel={`Source: ${formatStatusLabel(ticket.raisedBy)}`}
        />
        <ExecutiveDetailsKpiCard
          mono={false}
          icon={<ShieldAlert className="w-3.5 h-3.5" />}
          label="Priority SLA"
          value={formatStatusLabel(ticket.priority)}
          sublabel={breached ? 'SLA threshold exceeded' : 'Within SLA window'}
        />
        <ExecutiveDetailsKpiCard
          mono={false}
          icon={<User className="w-3.5 h-3.5" />}
          label="Assigned Agent"
          value={ticket.assignedTo || 'Unassigned'}
          sublabel={`Events: ${ticket.timeline?.length ?? 0}`}
        />
      </div>

      <SpecList>
        <SpecRow
          icon={<User className="w-4 h-4" />}
          label="Raised By"
          value={`${ticket.raisedByName} (${formatStatusLabel(ticket.raisedBy)})`}
        />
        {ticket.driverName && (
          <SpecRow
            icon={<Car className="w-4 h-4" />}
            label="Driver Partner"
            value={
              ticket.driverPhone
                ? `${ticket.driverName} (${ticket.driverPhone})`
                : ticket.driverName
            }
          />
        )}
        {ticket.rideId && (
          <SpecRow
            icon={<Car className="w-4 h-4" />}
            label="Linked Ride"
            value={
              onViewRide ? (
                <button
                  type="button"
                  onClick={() => {
                    onClose()
                    onViewRide(ticket.rideId!)
                  }}
                  className="font-mono text-[#1F2B6D] dark:text-blue-400 hover:underline cursor-pointer"
                >
                  {ticket.rideCode || `#${ticket.rideId}`}
                </button>
              ) : (
                <span className="font-mono">#{ticket.rideId}</span>
              )
            }
          />
        )}
        <SpecRow
          icon={<Calendar className="w-4 h-4" />}
          label="Logged At"
          value={new Date(ticket.createdAt).toLocaleString('en-IN')}
          valueClassName="font-mono"
        />
        <SpecRow
          icon={<Clock className="w-4 h-4" />}
          label="Last Updated"
          value={new Date(ticket.updatedAt).toLocaleString('en-IN')}
          valueClassName="font-mono"
        />
        <SpecRow
          icon={<FileText className="w-4 h-4" />}
          label="Incident Description"
          value={
            <span className="font-medium text-slate-600 dark:text-slate-300">
              {ticket.description}
            </span>
          }
        />
      </SpecList>
    </DetailsModal>
  )
}
