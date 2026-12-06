import type { BaseEntity } from '@/shared/types'

// ─── Status ────────────────────────────────────────────────────────────────

export type SettlementStatus = 'draft' | 'pending' | 'processing' | 'completed' | 'failed'

// ─── Ledger Entry Types ─────────────────────────────────────────────────────

export type LedgerEntryType =
  | 'RIDE_EARNING'
  | 'PLATFORM_COMMISSION'
  | 'GST_RECOVERY'
  | 'REFUND_DEDUCTION'
  | 'PENALTY'
  | 'BONUS'
  | 'INCENTIVE'
  | 'SETTLEMENT_PAYOUT'
  | 'ADJUSTMENT'
  | 'ADMIN_DEBIT'

// ─── Core Entities ──────────────────────────────────────────────────────────

export interface DriverSettlementBankAccount {
  id: string
  bankName: string
  accountHolderName: string
  ifscCode: string
  last4: string | null
  payoutEnabled: boolean
  verificationStatus: string
}

export interface DriverSettlementPayoutSummary {
  id: string
  status: 'INITIATED' | 'COMPLETED' | 'FAILED'
  amount: number
  externalReference: string | null
  failureReason: string | null
  initiatedAt: string
  completedAt: string | null
}

export interface DriverSettlement {
  settlementId?: string
  driverId: string
  driverName: string
  totalTrips: number
  grossEarnings: number
  commissionAmount: number
  commissionPercent: number
  refundAdjustments: number
  penalties: number
  bonuses: number
  incentives: number
  netPayable: number
  walletBalance: number
  availableWalletBalance?: number
  commissionWalletBalance?: number
  status: 'pending' | 'paid'
  settlementStatus?: string
  bankAccount?: DriverSettlementBankAccount | null
  payout?: DriverSettlementPayoutSummary | null
}

export interface SettlementAdjustment {
  id: string
  driverId: string
  driverName: string
  type: 'deduction' | 'addition'
  reason: string
  amount: number
  appliedAt: string
}

export interface SettlementTimelineEvent {
  action: string
  actor: string
  timestamp: string
  notes?: string
}

export interface SettlementBatch extends BaseEntity {
  batchNumber: string
  periodStart: string
  periodEnd: string
  totalDrivers: number
  totalGrossAmount: number
  totalCommission: number
  totalRefundAdjustments: number
  totalPenalties: number
  totalBonuses: number
  totalNetPayable: number
  status: SettlementStatus
  generatedBy: string
  processedAt?: string
  completedAt?: string
  drivers: DriverSettlement[]
  adjustments: SettlementAdjustment[]
  timeline: SettlementTimelineEvent[]
}

export interface DriverLedgerEntry extends BaseEntity {
  driverId: string
  driverName: string
  walletKind?: 'earnings' | 'commission'
  type: LedgerEntryType
  description: string
  amount: number          // positive = credit, negative = debit
  rideId?: string
  settlementBatchId?: string
  balance: number         // running balance after this entry
  entryDate: string
}

export interface DriverFinancialSummary {
  driverId: string
  driverCode: string
  driverName: string
  phoneNumber: string | null
  driverStatus: string
  paymentModel: string
  pendingPaymentModel: string | null
  commissionWallet: {
    id: string | null
    balance: number
    reservedBalance: number
    availableBalance: number
    currency: string
    lastTransactionAt: string | null
    canCoverCommission: boolean
    totals: {
      recharged: number
      commissionDeducted: number
      gstRecovered: number
      adminCredited: number
      adminDebited: number
      refunded: number
    }
  }
  earningsWallet: {
    balance: number
    lockedBalance: number
    availableBalance: number
  }
  activeSubscription: {
    id: string
    planId: string
    planName: string
    billingPeriod: string
    price: number
    status: string
    startDate: string | null
    expiryDate: string | null
    autoRenew: boolean
    cancelRequested: boolean
  } | null
  openFailuresCount: number
  openFailuresAmount: number
  openFailures: Array<{
    id: string
    rideId: string
    rideCode: string
    kind: string
    amount: number
    createdAt: string
  }>
  activeReservations: Array<{
    id: string
    rideId: string
    rideCode: string
    rideStatus: string
    commissionAmount: number
    gstRecoveryAmount: number
    totalReservedAmount: number
    revision: number
    createdAt: string
  }>
}
