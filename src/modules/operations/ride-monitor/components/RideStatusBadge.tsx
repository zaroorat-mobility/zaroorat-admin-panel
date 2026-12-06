import React from 'react'
import { StatusPill, type StatusPillTone, formatStatusLabel } from '@/shared/components/executive'
import type { RideStatus } from '../types'

interface RideStatusBadgeProps {
  status: RideStatus
}

const getStatusConfig = (state: RideStatus): { tone: StatusPillTone; pulse?: boolean } => {
  switch (state) {
    case 'REQUESTED':
    case 'DRIVER_ASSIGNED':
      return { tone: 'indigo' }
    case 'SEARCHING':
      return { tone: 'blue', pulse: true }
    case 'DRIVER_ARRIVING':
    case 'PAYMENT_PENDING':
      return { tone: 'amber' }
    case 'DRIVER_ARRIVED':
      return { tone: 'purple' }
    case 'OTP_VERIFIED':
    case 'IN_PROGRESS':
      return { tone: 'emerald' }
    case 'DRIVER_AT_DROPOFF':
      return { tone: 'emerald', pulse: true }
    case 'COMPLETED':
      return { tone: 'slate' }
    case 'CANCELLED_BY_RIDER':
    case 'CANCELLED_BY_DRIVER':
    case 'NO_DRIVER_FOUND':
    case 'RIDER_NO_SHOW':
      return { tone: 'rose' }
    default:
      return { tone: 'slate' }
  }
}

export const RideStatusBadge: React.FC<RideStatusBadgeProps> = ({ status }) => {
  const { tone, pulse } = getStatusConfig(status)
  return <StatusPill label={formatStatusLabel(status)} tone={tone} pulse={pulse} />
}

export default RideStatusBadge
