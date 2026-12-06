import type { BaseEntity } from '@/shared/types'
import type { VehicleType } from '@/modules/driver-management/types'

export type RideStatus =
  | 'REQUESTED'
  | 'SEARCHING'
  | 'DRIVER_ASSIGNED'
  | 'DRIVER_ARRIVING'
  | 'DRIVER_ARRIVED'
  | 'OTP_VERIFIED'
  | 'IN_PROGRESS'
  | 'DRIVER_AT_DROPOFF'
  | 'PAYMENT_PENDING'
  | 'COMPLETED'
  | 'CANCELLED_BY_RIDER'
  | 'CANCELLED_BY_DRIVER'
  | 'NO_DRIVER_FOUND'
  | 'RIDER_NO_SHOW'
  | 'UNKNOWN'

export type RidePaymentStatus = 'pending' | 'completed' | 'failed'
export type RidePaymentMethod = 'cash' | 'card' | 'wallet' | 'upi'

export interface RideTimelineEvent {
  stage: string
  timestamp: string
  description: string
  actorType?: string | null
}

export interface Ride extends BaseEntity {
  rideCode?: string
  riderId: string
  riderName: string
  riderMobile: string
  driverId?: string
  driverName?: string
  driverMobile?: string
  vehiclePlate?: string
  vehicleType: VehicleType
  vehicleModel?: string
  status: RideStatus
  paymentStatus: RidePaymentStatus
  paymentMethod: RidePaymentMethod
  pickupLocation: string
  dropLocation: string
  pickupLat?: number | null
  pickupLng?: number | null
  dropLat?: number | null
  dropLng?: number | null
  distance: number
  duration: number
  baseFare: number
  distanceCharge: number
  timeCharge: number
  waitingCharge?: number
  surgeCharge: number
  taxAmount?: number
  tollAmount?: number
  platformFee?: number
  discount: number
  quotedFare?: number | null
  finalFare: number
  hasFinalFareBreakdown?: boolean
  driverEarning?: number
  platformCommission?: number
  otp: string
  sosState: 'none' | 'raised' | 'acknowledged' | 'resolved'
  timeline: RideTimelineEvent[]
  rawStatus?: string
  isScheduled?: boolean
  scheduledFor?: string | null
  ratings?: Array<{
    id: string
    ratedBy: string
    rating: number
    tags: string[]
    comment: string | null
    createdAt: string
  }>
  opsNotes?: Array<{
    id: string
    note: string
    createdAt: string
    author: {
      id: string
      fullName: string
      phoneNumber: string
    }
  }>
}
