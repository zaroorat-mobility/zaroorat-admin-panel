import React, { useEffect, useState } from 'react'
import {
  AlertCircle,
  Calendar,
  Car,
  Clock,
  Eye,
  FileText,
  LifeBuoy,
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

  const [category, setCategory] = useState<ComplaintCategory>('Driver Behaviour')
  const [priority, setPriority] = useState<ComplaintPriority>('medium')
  const [raisedBy, setRaisedBy] = useState<'rider' | 'driver' | 'admin'>(initialRaisedBy)
  const [raisedByName, setRaisedByName] = useState(initialRaisedByName)
  const [rideId, setRideId] = useState(initialRideId)
  const [description, setDescription] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    setCategory('Driver Behaviour')
    setPriority('medium')
    setRaisedBy(initialRaisedBy)
    setRaisedByName(initialRaisedByName)
    setRideId(initialRideId)
    setDescription('')
    setError('')
  }, [initialRideId, initialRaisedBy, initialRaisedByName, resetTrigger])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!raisedByName.trim()) {
      setError('Raised by name is required.')
      return
    }
    if (!description.trim()) {
      setError('Description is required.')
      return
    }

    setError('')
    createTicket(
      {
        category,
        priority,
        raisedBy,
        raisedByName: raisedByName.trim(),
        rideId: rideId.trim() || undefined,
        description: description.trim(),
        status: 'open',
      },
      {
        onSuccess: (created) => {
          onSuccess?.(created)
        },
        onError: (err) => {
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
    rideId,
    setRideId,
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
  rideId,
  setRideId,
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
          readOnly={lockRaiser}
          placeholder="e.g. Aditya Sharma"
          value={raisedByName}
          onChange={(e) => setRaisedByName(e.target.value)}
          className={EXECUTIVE_INPUT_CLASS}
        />
      </div>
    </div>

    <div className="space-y-1.5">
      <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
        Associated Ride ID (Optional)
      </label>
      <input
        type="text"
        readOnly={lockRideId}
        placeholder="e.g. ride-101"
        value={rideId}
        onChange={(e) => setRideId(e.target.value)}
        className={`${EXECUTIVE_INPUT_CLASS} font-mono`}
      />
    </div>

    <div className="space-y-1.5">
      <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
        Description of Incident <span className="text-rose-500">*</span>
      </label>
      <textarea
        required
        rows={4}
        placeholder="Provide customer concern, safety report, or trip issue notes..."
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
  if (status === 'investigating' || status === 'assigned') return 'amber'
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
      title={`Ticket · #${ticket.id}`}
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
                  #{ticket.rideId}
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
