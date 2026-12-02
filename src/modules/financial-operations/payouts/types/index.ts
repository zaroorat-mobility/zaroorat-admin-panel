export type PayoutStatus = 'INITIATED' | 'COMPLETED' | 'FAILED'

export interface PayoutRecord {
  id: string
  driverId: string
  driverCode: string
  driverName: string
  driverPhone: string
  settlementId: string | null
  bankAccountId: string | null
  amount: number
  status: PayoutStatus
  gateway: string | null
  externalReference: string | null
  failureReason: string | null
  initiatedAt: string
  completedAt: string | null
  settlement: {
    id: string
    periodStart: string
    periodEnd: string
    netPayable: number
    status: string
    settlementBatchId: string | null
  } | null
  bankAccount: {
    id: string
    accountHolderName: string | null
    bankName: string | null
    ifscCode: string | null
    last4: string | null
    verificationStatus: string
    status: string
    payoutEnabled: boolean
  } | null
}

export interface ExecutePayoutInput {
  driverId: string
  settlementId?: string
  bankAccountId: string
  amount: number
}

export interface ConfirmPayoutInput {
  id: string
  externalReference: string
}

export interface FailPayoutInput {
  id: string
  reason: string
}

export interface BatchConfirmPayoutsInput {
  items: Array<{ payoutId: string; externalReference: string }>
}

export const PAYOUT_STATUS_LABELS: Record<PayoutStatus, string> = {
  INITIATED: 'Waiting Bank Transfer',
  COMPLETED: 'Transferred & Paid',
  FAILED: 'Transfer Failed',
}
