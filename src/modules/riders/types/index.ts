import type { BaseEntity } from '@/shared/types'

export type RiderStatus = 'active' | 'suspended' | 'blocked'

export type CustomerLtvMetric = 'gmv' | 'commission' | 'gst'

export interface CustomerLtvSummary {
  totalGmv: number
  commission: number
  gst: number
  completedRides: number
  currency?: 'INR'
  reportingTimeZone?: string
  startDate?: string
  endDate?: string
}

export interface RiderDetailQueryParams {
  startDate?: string
  endDate?: string
}

export type DeletionRequestStatus = 'PENDING' | 'ERASED' | 'CANCELLED'

export interface RiderDeletionRequestItem {
  id: string
  userId: string
  riderId: string
  fullName: string
  mobileNumber: string
  email?: string
  riderStatus: RiderStatus
  status: DeletionRequestStatus
  requestedAt: string
  scheduledFor: string
  erasedAt?: string
  cancelledAt?: string
}

export interface RiderDeletionRequestsQuery {
  page?: number
  limit?: number
  search?: string
  status?: DeletionRequestStatus | 'all'
}

export interface RiderDeletionRequestsResponse {
  data: RiderDeletionRequestItem[]
  meta: {
    currentPage: number
    totalPages: number
    pageSize: number
    totalCount: number
  }
  counts: {
    all: number
    pending: number
    erased: number
    cancelled: number
  }
}

export interface RiderOverviewDto {
  counts: {
    totalCustomers: number
    activeCustomers: number
    suspendedCustomers: number
    blockedCustomers: number
    phoneVerifiedCustomers: number
    customersWithRides: number
    repeatCustomers: number
    pendingDeletionRequests: number
  }
  ltv: CustomerLtvSummary
  recentCustomers: RiderEntity[]
  upcomingDeletions: RiderDeletionRequestItem[]
}

export interface RiderListResponse {
  data: RiderEntity[]
  meta: {
    currentPage: number
    totalPages: number
    pageSize: number
    totalCount: number
  }
  counts?: {
    all: number
    active: number
    suspended: number
    blocked: number
  }
  cohortLtv?: CustomerLtvSummary
}

export interface RiderEmergencyContact {
  id?: string
  name: string
  phone: string
  relationship?: string
  priority?: number
}

export interface RiderDevice {
  id: string
  deviceId?: string
  platform?: string
  trustState: string
  appVersion?: string
  osVersion?: string
  isRooted: boolean
  isJailbroken: boolean
  hasPushToken: boolean
  lastSeenAt?: string
  createdAt: string
}

export interface RiderSavedPlace {
  id: string
  label: string
  address?: string
  buildingName?: string
  landmark?: string
  floor?: string
  instructions?: string
  latitude?: number
  longitude?: number
  createdAt: string
}

export interface RiderSupportTicket {
  id: string
  ticketNumber: string
  subject: string
  category?: string
  status: string
  priority: string
  channel: string
  createdAt: string
  resolvedAt?: string
}

export interface RiderReview {
  id: string
  rideCode: string
  rating: number
  ratedBy: 'DRIVER' | 'CUSTOMER'
  driverName?: string
  driverPhone?: string
  tags: string[]
  comment?: string
  createdAt: string
}

export interface RiderRideStats {
  totalRides: number
  completedRides: number
  cancelledByCustomer: number
  cancelledByDriver: number
  totalSpent: number
  cancelRate: number
  noShowCount: number
}

export interface RiderRatingBreakdown {
  avgRating: number
  totalRatings: number
  star5: number
  star4: number
  star3: number
  star2: number
  star1: number
}

export interface RiderRideHistoryItem {
  id: string
  rideId?: string
  date: string
  pickupAddress: string
  dropAddress: string
  fare: number
  paymentMethod: string
  status: string
  driverName?: string
  driverPhone?: string
  vehicleType?: string
  vehiclePlate?: string
  cancellationReason?: string
  cancelledBy?: string
}

export interface RiderEntity extends BaseEntity {
  riderId: string
  fullName: string
  mobileNumber: string
  email?: string
  gender?: string
  dateOfBirth?: string
  riderStatus: RiderStatus
  ratingAvg: number
  totalRides: number
  walletBalance: number
  ltv?: CustomerLtvSummary
  joinedAt: string
  lastActiveAt?: string
  emergencyContacts: RiderEmergencyContact[]
}

export interface RiderDetails extends RiderEntity {
  country?: string
  state?: string
  city?: string
  postcode?: string
  addressLine1?: string
  addressLine2?: string
  preferredPaymentMethod?: 'cash' | 'upi' | 'card' | 'wallet'
  isPhoneVerified?: boolean
  isEmailVerified?: boolean
  hasRidePin?: boolean
  ridePinVersion?: number
  ridePinUpdatedAt?: string
  languageCode?: string
  referralCode?: string
  referralsCount?: number
  deletionRequest?: {
    status: string
    requestedAt: string
    scheduledFor: string
  }
  stats?: RiderRideStats
  ratingBreakdown?: RiderRatingBreakdown
  devices?: RiderDevice[]
  savedPlaces?: RiderSavedPlace[]
  emergencyContactsList?: RiderEmergencyContact[]
  supportTickets?: RiderSupportTicket[]
  reviews?: RiderReview[]
  cancelRate: number
  noShowCount: number
  safetyIncidentsCount?: number
  ledger: {
    id: string
    date: string
    type: 'TOPUP' | 'PAYMENT' | 'REFUND' | 'CASHBACK'
    amount: number
    balanceAfter: number
    rideId?: string
  }[]
  rideHistory: RiderRideHistoryItem[]
  timeline: {
    id: string
    action: string
    actor: string
    timestamp: string
    notes?: string
    isSystem?: boolean
  }[]
  auditLogs: {
    action: string
    operator: string
    timestamp: string
    notes?: string
  }[]
}
