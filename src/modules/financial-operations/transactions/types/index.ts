import type { BaseEntity } from '@/shared/types'

// ─── Status & Type Descriptors ──────────────────────────────────────────────

export type TransactionType =
  | 'ride_payment'
  | 'commission_recharge'
  | 'subscription_payment'
  | 'wallet_topup'
  | 'refund'
  | 'settlement'
  | 'adjustment'
  | 'penalty'
  | 'bonus'

export type TransactionSource =
  | 'ride'
  | 'commission_wallet'
  | 'subscription'
  | 'customer_wallet'
  | 'refund'
  | 'settlement'
  | 'manual_adjustment'
  | 'penalty'
  | 'bonus'

export type TransactionStatus =
  | 'initiated'
  | 'processing'
  | 'captured'
  | 'failed'
  | 'partially_refunded'
  | 'fully_refunded'
  | 'reversed'

export type TransactionDirection = 'credit' | 'debit'

export type PaymentMethod = 'cash' | 'upi' | 'card' | 'wallet' | 'netbanking' | 'unknown'

export type PaymentGateway = 'razorpay' | 'stripe' | 'mock'

export type VarianceStatus = 'matched' | 'variance_found' | 'under_review' | 'resolved'

export type EntityType = 'ride' | 'refund' | 'dispute' | 'settlement' | 'adjustment' | 'commission_wallet' | 'subscription' | 'wallet' | 'driver'

// ─── Core Transaction Entity ────────────────────────────────────────────────

export interface Transaction extends BaseEntity {
  transactionId: string
  rideId?: string
  riderId?: string
  payerUserId?: string
  driverId?: string
  driverCode?: string
  entityType: EntityType
  entityId: string
  linkedRefundId?: string
  linkedRefunds?: Array<{
    id: string
    refundId: string
    refundType?: string
    status: string
    gatewayStatus: string
    amount: number
    createdAt: string
  }>
  fareBreakdown?: {
    baseFare: number
    distanceFare: number
    timeFare: number
    waitingCharge: number
    surgeAmount: number
    tollAmount: number
    discountAmount: number
    taxAmount: number
    platformFee: number
    platformCommission: number
    driverEarning: number
    totalFare: number
  }
  linkedDisputes?: Array<{
    id: string
    disputeCode: string
    type: string
    status: string
    amount: number
    createdAt: string
  }>
  linkedSettlement?: {
    settlementId: string
    batchId?: string
    batchNumber?: string
    batchStatus?: string
    settlementStatus: string
    payoutStatus?: string
    payoutReference?: string
  }
  type: TransactionType
  source: TransactionSource
  purpose?: string
  accountHolderName?: string
  direction: TransactionDirection
  amount: number
  currency: 'INR'
  paymentMethod: PaymentMethod
  paymentGateway?: PaymentGateway
  gatewayReference?: string
  gatewayStatus?: string
  gatewayFee?: number
  gatewayTax?: number
  gatewayErrorCode?: string
  gatewayErrorMessage?: string
  
  // Financial breakdown reconciliation fields
  rideFare: number
  amountCharged: number
  amountCaptured: number
  refundAmount: number
  settlementImpact: number
  variance: number
  varianceStatus: VarianceStatus
  reconciledBy?: string
  lastReconciledAt?: string
  
  // Analytics / Gateway health performance tracking
  collectionTimeMs?: number
  gatewayResponseTimeMs?: number
  retryAttempts?: number
  failureCount?: number
  
  status: TransactionStatus
  createdAt: string
  completedAt?: string
}

// ─── Finance Audit Log Entity ───────────────────────────────────────────────

export interface FinanceAuditLog extends BaseEntity {
  correlationId: string
  user: string
  ipAddress?: string
  action: string
  module:
    | 'transactions'
    | 'disputes'
    | 'refunds'
    | 'settlements'
    | 'payouts'
    | 'review_cases'
    | 'outbox'
    | 'dashboard'
  entityType: EntityType
  entityId: string
  oldValue?: string
  newValue?: string
  severity: 'info' | 'warning' | 'critical'
  notes?: string
}
