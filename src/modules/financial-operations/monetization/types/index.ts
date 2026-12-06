export interface CommissionWalletItem {
  driverId: string
  driverCode: string
  driverName: string
  paymentModel: string | null
  pendingPaymentModel: string | null
  balance: number
  reservedBalance?: number
  availableBalance?: number
  currency: string
  lastTransactionAt: string | null
  totals: {
    recharged: number
    commissionDeducted: number
    gstRecovered?: number
    refunded: number
    adminCredited: number
    adminDebited?: number
  }
  canCoverCommission: boolean
}

export interface DriverWalletReservationItem {
  id: string
  rideId: string
  rideCode: string
  rideStatus: string
  commissionAmount: number
  gstRecoveryAmount: number
  totalReservedAmount: number
  revision: number
  status: 'ACTIVE' | 'CONSUMED' | 'RELEASED' | string
  createdAt: string
  resolvedAt: string | null
}

export interface WalletRechargeOptionItem {
  id: string
  amount: number
  label: string | null
  sortOrder: number
  status: 'ACTIVE' | 'INACTIVE'
  createdAt: string
  updatedAt: string
}

export interface WalletRechargeListResponse {
  data: WalletRechargeOptionItem[]
  bounds: {
    minRecharge: number
    maxRecharge: number
  }
}

export interface CommissionWalletTxnItem {
  id: string
  txnType: string
  amount: number
  balanceAfter: number
  referenceType: string | null
  referenceId: string | null
  description: string | null
  rideId: string | null
  ride: { id: string; pickupAddress: string | null; dropAddress: string | null } | null
  createdAt: string
}

export interface SubscriptionPlanSummary {
  id: string
  name: string
  billingPeriod: string
  price: number
  currency: string
  status: string
  activeSubscribers: number
  createdAt: string
}

export interface DriverSubscriptionItem {
  id: string
  driverId: string
  driverCode: string
  driverName: string
  planId: string
  planName: string
  billingPeriod: string
  paidAmount: number | null
  currentPlanPrice: number
  currency: string
  status: string
  paymentStatus: string
  startDate: string | null
  expiryDate: string | null
  autoRenew: boolean
  cancelRequested: boolean
  pendingPlanName: string | null
  createdAt: string
}

export interface SettlementFailureItem {
  id: string
  rideId: string
  rideCode?: string | null
  rideCompletedAt?: string | null
  rideTotalFare?: number | null
  driverId: string
  driverCode?: string | null
  driverName?: string | null
  driverPhone?: string | null
  driverStatus?: string | null
  currentWalletBalance?: number
  currentAvailableBalance?: number
  canCollectNow?: boolean
  kind: 'COMMISSION' | 'GST_RECOVERY' | string
  amount: number
  balanceAtAttempt: number
  status: 'OPEN' | 'RECOVERED' | 'WAIVED' | string
  waiverReason: string | null
  resolvedBy: string | null
  resolvedAt: string | null
  createdAt: string
}
