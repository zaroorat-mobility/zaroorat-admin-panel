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
    refunded: number
    adminCredited: number
  }
  canCoverCommission: boolean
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
  driverId: string
  kind: 'COMMISSION' | 'GST_RECOVERY' | string
  amount: number
  balanceAtAttempt: number
  status: 'OPEN' | 'RECOVERED' | 'WAIVED' | string
  waiverReason: string | null
  resolvedBy: string | null
  resolvedAt: string | null
  createdAt: string
}
