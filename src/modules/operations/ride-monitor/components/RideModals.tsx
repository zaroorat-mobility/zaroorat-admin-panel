import React, { useEffect, useState } from 'react'
import {
  AlertTriangle,
  Car,
  Clock,
  CreditCard,
  DollarSign,
  Eye,
  MapPin,
  Navigation,
  Phone,
  ShieldAlert,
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
import type { BackendActiveRide } from '../../api'
import type { Ride, RideStatus } from '../types'

interface RideDetailsModalProps {
  ride: Ride | null
  onClose: () => void
  onInvestigate: (id: string) => void
  onViewDriver?: (driverId: string) => void
  onViewRider?: (riderId: string) => void
}

const getRideTone = (status: RideStatus): DetailsBadge['tone'] => {
  if (['IN_PROGRESS', 'OTP_VERIFIED', 'DRIVER_AT_DROPOFF', 'COMPLETED'].includes(status)) {
    return 'emerald'
  }
  if (['CANCELLED_BY_RIDER', 'CANCELLED_BY_DRIVER', 'NO_DRIVER_FOUND', 'RIDER_NO_SHOW'].includes(status)) {
    return 'rose'
  }
  if (['DRIVER_ARRIVING', 'PAYMENT_PENDING', 'SEARCHING'].includes(status)) {
    return 'amber'
  }
  return 'blue'
}

export const RideDetailsModal: React.FC<RideDetailsModalProps> = ({
  ride,
  onClose,
  onInvestigate,
  onViewDriver,
  onViewRider,
}) => {
  if (!ride) return null
  const displayRideId = ride.rideCode || `#${ride.id.slice(0, 8)}`

  return (
    <DetailsModal
      isOpen={Boolean(ride)}
      onClose={onClose}
      badge={<Car className="w-4 h-4" />}
      title={`Ride · ${displayRideId}`}
      subtitle={`${ride.pickupLocation} → ${ride.dropLocation}`}
      statusBadges={[
        { label: formatStatusLabel(ride.status), tone: getRideTone(ride.status) },
        ...(ride.sosState && ride.sosState !== 'none'
          ? [{ label: `SOS ${ride.sosState}`, tone: 'rose' as const }]
          : []),
      ]}
      footerActions={
        <>
          <button
            type="button"
            onClick={() => {
              onClose()
              onInvestigate(ride.id)
            }}
            className={EXECUTIVE_OUTLINE_BTN_CLASS}
          >
            <Eye className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
            <span>Open Full Investigation</span>
          </button>
          {ride.driverId && onViewDriver && (
            <button
              type="button"
              onClick={() => {
                onClose()
                onViewDriver(ride.driverId!)
              }}
              className={EXECUTIVE_OUTLINE_BTN_CLASS}
            >
              <Car className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
              <span>Driver Profile</span>
            </button>
          )}
          {onViewRider && (
            <button
              type="button"
              onClick={() => {
                onClose()
                onViewRider(ride.riderId)
              }}
              className={EXECUTIVE_OUTLINE_BTN_CLASS}
            >
              <User className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
              <span>Rider Profile</span>
            </button>
          )}
        </>
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <ExecutiveDetailsKpiCard
          highlighted
          icon={<DollarSign className="w-3.5 h-3.5" />}
          label="Final Fare"
          value={`₹${ride.finalFare.toFixed(2)}`}
          sublabel={`${ride.paymentMethod.toUpperCase()} · ${formatStatusLabel(ride.paymentStatus)}`}
        />
        <ExecutiveDetailsKpiCard
          icon={<Navigation className="w-3.5 h-3.5" />}
          label="Distance / Duration"
          value={ride.distance > 0 ? `${ride.distance.toFixed(1)} km` : 'Pending'}
          sublabel={ride.duration > 0 ? `${ride.duration} mins elapsed` : 'Duration not recorded'}
        />
        <ExecutiveDetailsKpiCard
          mono={false}
          icon={<ShieldAlert className="w-3.5 h-3.5" />}
          label="Security / SOS"
          value={ride.otp ? `OTP ${ride.otp}` : 'OTP N/A'}
          sublabel={`SOS State: ${formatStatusLabel(ride.sosState)}`}
        />
      </div>

      <SpecList>
        <SpecRow
          icon={<User className="w-4 h-4" />}
          label="Rider / Passenger"
          value={
            <span className="inline-flex items-center gap-2">
              <span>{ride.riderName}</span>
              <span className="font-mono text-[11px] text-slate-500 flex items-center gap-1">
                <Phone className="w-3 h-3" />
                {ride.riderMobile}
              </span>
            </span>
          }
        />
        <SpecRow
          icon={<Car className="w-4 h-4" />}
          label="Driver & Vehicle"
          value={
            ride.driverName
              ? `${ride.driverName} · ${ride.vehiclePlate || 'N/A'} (${ride.vehicleType})`
              : 'Unassigned / Searching'
          }
        />
        <SpecRow
          icon={<MapPin className="w-4 h-4 text-emerald-500" />}
          label="Pickup Address"
          value={ride.pickupLocation}
        />
        <SpecRow
          icon={<MapPin className="w-4 h-4 text-rose-500" />}
          label="Drop Address"
          value={ride.dropLocation}
        />
        <SpecRow
          icon={<CreditCard className="w-4 h-4" />}
          label="Payment Status"
          value={`${ride.paymentMethod.toUpperCase()} · ${formatStatusLabel(ride.paymentStatus)}`}
          valueClassName="font-mono"
        />
        <SpecRow
          icon={<Clock className="w-4 h-4" />}
          label="Created At"
          value={new Date(ride.createdAt).toLocaleString('en-IN')}
          valueClassName="font-mono"
        />
      </SpecList>
    </DetailsModal>
  )
}

interface CancelRideModalProps {
  isOpen: boolean
  rideId: string
  rideLabel?: string
  isSubmitting: boolean
  onClose: () => void
  onConfirm: (payload: { reasonCode: string; reasonText: string }) => void
}

export const CancelRideModal: React.FC<CancelRideModalProps> = ({
  isOpen,
  rideId,
  rideLabel,
  isSubmitting,
  onClose,
  onConfirm,
}) => {
  const [reasonCode, setReasonCode] = useState('ADMIN_FORCE_CANCEL')
  const [reasonText, setReasonText] = useState('')

  useEffect(() => {
    if (!isOpen) return
    setReasonCode('ADMIN_FORCE_CANCEL')
    setReasonText('')
  }, [isOpen])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!reasonText.trim()) return
    onConfirm({ reasonCode, reasonText: reasonText.trim() })
  }

  return (
    <FormModal
      isOpen={isOpen}
      onClose={onClose}
      icon={<AlertTriangle className="w-5 h-5" />}
      title={`Force Cancel Ride ${rideLabel || `#${rideId.slice(0, 8)}`}`}
      subtitle="Administrative emergency cancellation frees the driver partner and terminates the active trip."
      maxWidthClass="max-w-lg"
      onSubmit={handleSubmit}
      submitLabel={isSubmitting ? 'Cancelling…' : 'Confirm Force Cancel'}
      submitTone="rose"
      isSubmitting={isSubmitting}
    >
      <div className="space-y-1.5">
        <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
          Cancellation Reason Code
        </label>
        <select
          value={reasonCode}
          onChange={(e) => setReasonCode(e.target.value)}
          className={EXECUTIVE_INPUT_CLASS}
        >
          <option value="ADMIN_FORCE_CANCEL">Administrative Force Cancel</option>
          <option value="VEHICLE_BREAKDOWN">Vehicle Breakdown / Mechanical Failure</option>
          <option value="DRIVER_UNRESPONSIVE">Driver Unresponsive / No Movement</option>
          <option value="CUSTOMER_UNREACHABLE">Customer Unreachable</option>
          <option value="SAFETY_EMERGENCY">Safety / Security Intervention</option>
          <option value="OTHER">Other Operational Reason</option>
        </select>
      </div>

      <div className="space-y-1.5">
        <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
          Detailed Operational Notes <span className="text-rose-500">*</span>
        </label>
        <textarea
          required
          rows={3}
          value={reasonText}
          onChange={(e) => setReasonText(e.target.value)}
          placeholder="Document operator reason, caller details, or emergency telemetry..."
          className={EXECUTIVE_TEXTAREA_CLASS}
        />
      </div>
    </FormModal>
  )
}

interface ActiveRideDetailsModalProps {
  activeRide: BackendActiveRide | null
  onClose: () => void
  onInvestigate: (id: string) => void
}

export const ActiveRideDetailsModal: React.FC<ActiveRideDetailsModalProps> = ({
  activeRide,
  onClose,
  onInvestigate,
}) => {
  if (!activeRide) return null

  const statusTone: DetailsBadge['tone'] =
    activeRide.status === 'IN_PROGRESS'
      ? 'emerald'
      : activeRide.status === 'DRIVER_ARRIVING' || activeRide.status === 'DRIVER_ARRIVED'
        ? 'amber'
        : 'blue'

  return (
    <DetailsModal
      isOpen={Boolean(activeRide)}
      onClose={onClose}
      badge={<Car className="w-4 h-4" />}
      title={`Live Ride · ${activeRide.rideCode || activeRide.id.slice(0, 8)}`}
      subtitle={`${activeRide.pickup.address} → ${activeRide.drop.address}`}
      statusBadges={[{ label: formatStatusLabel(activeRide.status), tone: statusTone }]}
      footerActions={
        <button
          type="button"
          onClick={() => {
            onClose()
            onInvestigate(activeRide.id)
          }}
          className={EXECUTIVE_OUTLINE_BTN_CLASS}
        >
          <Eye className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
          <span>Open Full Investigation</span>
        </button>
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <ExecutiveDetailsKpiCard
          highlighted
          icon={<Clock className="w-3.5 h-3.5" />}
          label="Elapsed Time"
          value={`${activeRide.elapsedMinutes}m`}
          sublabel="Active trip duration"
        />
        <ExecutiveDetailsKpiCard
          icon={<AlertTriangle className="w-3.5 h-3.5" />}
          label="Wait Duration"
          value={`${activeRide.waitTimeMin}m`}
          sublabel={activeRide.waitTimeMin > 5 ? 'Long wait alert' : 'Within normal threshold'}
        />
        <ExecutiveDetailsKpiCard
          mono={false}
          icon={<Car className="w-3.5 h-3.5" />}
          label="Vehicle"
          value={activeRide.vehicle.licensePlate || 'Pending'}
          sublabel={activeRide.vehicle.typeName || activeRide.vehicle.typeCode}
        />
      </div>

      <SpecList>
        <SpecRow
          icon={<User className="w-4 h-4" />}
          label="Customer"
          value={`${activeRide.customer.fullName || 'Customer'} (${activeRide.customer.phone})`}
        />
        <SpecRow
          icon={<Car className="w-4 h-4" />}
          label="Assigned Driver"
          value={activeRide.driver ? activeRide.driver.fullName : 'Searching for driver...'}
        />
        <SpecRow
          icon={<MapPin className="w-4 h-4 text-emerald-500" />}
          label="Pickup Location"
          value={activeRide.pickup.address}
        />
        <SpecRow
          icon={<MapPin className="w-4 h-4 text-rose-500" />}
          label="Drop Location"
          value={activeRide.drop.address}
        />
        <SpecRow
          icon={<Clock className="w-4 h-4" />}
          label="Booking Time"
          value={new Date(activeRide.bookingTime).toLocaleString('en-IN')}
          valueClassName="font-mono"
        />
      </SpecList>
    </DetailsModal>
  )
}

