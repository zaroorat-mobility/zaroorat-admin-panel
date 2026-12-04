import React from 'react'
import {
  Activity,
  CheckSquare,
  CreditCard,
  Navigation,
  Search,
  ShieldAlert,
  XOctagon,
} from 'lucide-react'
import { InfoCard, InfoCardGrid } from '@/shared/components/InfoCard'
import type { Ride } from '../types'

interface RideSummaryCardProps {
  rides: Ride[]
  isLoading?: boolean
}

export const RideSummaryCard: React.FC<RideSummaryCardProps> = ({ rides, isLoading = false }) => {
  const live = rides.filter((r) =>
    [
      'REQUESTED',
      'SEARCHING',
      'DRIVER_ASSIGNED',
      'DRIVER_ARRIVING',
      'DRIVER_ARRIVED',
      'OTP_VERIFIED',
      'IN_PROGRESS',
      'DRIVER_AT_DROPOFF',
      'PAYMENT_PENDING',
    ].includes(r.status),
  ).length
  const searching = rides.filter(
    (r) => r.status === 'SEARCHING' || r.status === 'REQUESTED',
  ).length
  const assigned = rides.filter(
    (r) =>
      r.status === 'DRIVER_ASSIGNED' ||
      r.status === 'DRIVER_ARRIVING' ||
      r.status === 'DRIVER_ARRIVED',
  ).length
  const inProgress = rides.filter(
    (r) =>
      r.status === 'IN_PROGRESS' ||
      r.status === 'OTP_VERIFIED' ||
      r.status === 'DRIVER_AT_DROPOFF',
  ).length
  const paymentPending = rides.filter((r) => r.status === 'PAYMENT_PENDING').length

  const startOfToday = new Date()
  startOfToday.setHours(0, 0, 0, 0)

  const completedToday = rides.filter(
    (r) => r.status === 'COMPLETED' && new Date(r.updatedAt).getTime() >= startOfToday.getTime(),
  ).length

  const cancelledToday = rides.filter(
    (r) =>
      ['CANCELLED_BY_RIDER', 'CANCELLED_BY_DRIVER', 'NO_DRIVER_FOUND', 'RIDER_NO_SHOW'].includes(
        r.status,
      ) && new Date(r.updatedAt).getTime() >= startOfToday.getTime(),
  ).length

  return (
    <InfoCardGrid cols={3} className="grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6 gap-3.5 w-full min-w-0">
      <InfoCard
        label="Live Rides"
        value={live}
        icon={Activity}
        variant="blue"
        loading={isLoading}
        subtitle={`${assigned} assigned · ${inProgress} on trip`}
      />
      <InfoCard
        label="Searching"
        value={searching}
        icon={Search}
        variant="blue"
        loading={isLoading}
        subtitle="Awaiting driver match"
      />
      <InfoCard
        label="Assigned"
        value={assigned}
        icon={ShieldAlert}
        variant="blue"
        loading={isLoading}
        subtitle="Driver en route to pickup"
      />
      <InfoCard
        label="In Progress"
        value={inProgress}
        icon={Navigation}
        variant="blue"
        loading={isLoading}
        subtitle={paymentPending > 0 ? `${paymentPending} payment pending` : 'Active trip execution'}
      />
      <InfoCard
        label="Completed Today"
        value={completedToday}
        icon={CheckSquare}
        variant="blue"
        loading={isLoading}
        subtitle="Settled rides today"
      />
      <InfoCard
        label="Cancelled Today"
        value={cancelledToday}
        icon={XOctagon}
        variant="blue"
        loading={isLoading}
        subtitle="Rider / driver / timeout"
      />
    </InfoCardGrid>
  )
}

export { CreditCard }
export default RideSummaryCard
