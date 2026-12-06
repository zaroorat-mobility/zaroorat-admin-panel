export type ReviewCaseStatus =
  | 'OPEN'
  | 'RESOLVED_CREDIT'
  | 'RESOLVED_REFUND'
  | 'RESOLVED_NO_ACTION'

export type ReviewCaseKind =
  | 'AMOUNT_MISMATCH'
  | 'CURRENCY_MISMATCH'
  | 'ORDER_MISMATCH'
  | 'PAYMENT_ID_REUSED'
  | 'MULTIPLE_CAPTURES'
  | 'UNMATCHED_CAPTURE'
  | 'UNKNOWN_ORDER'
  | 'EXTERNAL_REFUND'

export type ReviewResolutionChoice = 'CREDIT' | 'REFUND' | 'NO_ACTION'

export interface PaymentReviewCase {
  id: string
  kind: ReviewCaseKind | string
  status: ReviewCaseStatus | string
  intentId: string | null
  paymentTransactionId: string | null
  gateway: string
  providerPaymentId: string
  providerOrderId: string | null
  expectedAmount: string | number | null
  observedAmount: string | number
  expectedCurrency: string | null
  observedCurrency: string
  evidence?: Record<string, unknown>
  refundId: string | null
  resolvedBy: string | null
  resolvedAt: string | null
  resolutionNote: string | null
  createdAt: string
  updatedAt: string
  intent?: {
    id: string
    userId: string
    amount: string | number
    currency: string
    status: string
    purpose: string
    gatewayIntentId: string | null
    transactions?: Array<{
      id: string
      txnType: string
      status: string
      amount: string | number
      gateway: string | null
      gatewayTxnId: string | null
      createdAt: string
    }>
    events?: Array<{
      id: string
      eventType: string
      fromStatus: string | null
      toStatus: string
      path: string | null
      reason: string | null
      createdAt: string
    }>
  } | null
  refund?: {
    id: string
    status: string
    amount: string | number
    gatewayRefundId: string | null
  } | null
}

export interface PaymentLookupIntent {
  id: string
  userId: string
  rideId: string | null
  amount: string | number
  currency: string
  methodType: string
  status: string
  gateway: string | null
  gatewayIntentId: string | null
  purpose: string
  createdAt: string
  transactions: Array<{
    id: string
    txnType: string
    amount: string | number
    status: string
    gateway: string | null
    gatewayTxnId: string | null
    errorMessage: string | null
    createdAt: string
  }>
  events: Array<{
    id: string
    eventType: string
    fromStatus: string | null
    toStatus: string
    path: string | null
    providerOrderId: string | null
    providerPaymentId: string | null
    reason: string | null
    createdAt: string
  }>
  reviewCases: Array<{
    id: string
    kind: string
    status: string
    observedAmount: string | number
    providerPaymentId: string
    createdAt: string
  }>
}

export interface ReconciliationRunRecord {
  id: string
  job: string
  windowStart: string | null
  windowEnd: string | null
  startedAt: string
  finishedAt: string | null
  status: string
  counts: Record<string, unknown> | null
  error: string | null
}

export interface DeadLetterOutboxItem {
  id: string
  aggregateType?: string | null
  aggregateId?: string | null
  eventType: string
  status: string
  retries: number
  lastError: string | null
  createdAt: string
  nextAttemptAt: string | null
}

export interface PricingInvariantResult {
  id: number
  name: string
  passed: boolean
  driftAmount: number
  violationCount: number
  details: Record<string, unknown>
}

export interface PricingReconciliationReport {
  checkedAt: string
  allPassed: boolean
  invariants: PricingInvariantResult[]
}

export const REVIEW_KIND_LABELS: Record<string, { title: string; hint: string }> = {
  AMOUNT_MISMATCH: {
    title: 'Amount Differs From Expected',
    hint: 'The customer paid a different amount at the gateway than our order expected.',
  },
  CURRENCY_MISMATCH: {
    title: 'Wrong Currency Paid',
    hint: 'Gateway payment currency does not match INR.',
  },
  ORDER_MISMATCH: {
    title: 'Order Reference Mismatch',
    hint: 'Gateway payment order reference does not match our saved order.',
  },
  PAYMENT_ID_REUSED: {
    title: 'Duplicate Gateway Payment ID',
    hint: 'Same provider payment ID appeared on a second payment attempt.',
  },
  MULTIPLE_CAPTURES: {
    title: 'Paid More Than Once',
    hint: 'Customer already succeeded once on this order; extra capture cannot be credited.',
  },
  UNMATCHED_CAPTURE: {
    title: 'Unmatched Gateway Payment',
    hint: 'Payment arrived at Razorpay/Stripe without a pending checkout record.',
  },
  UNKNOWN_ORDER: {
    title: 'Unknown Order',
    hint: 'Gateway webhook arrived for an order ID not found in Zaroorat.',
  },
  EXTERNAL_REFUND: {
    title: 'Refunded Directly at Gateway',
    hint: 'Someone triggered a refund from the Razorpay/Stripe dashboard outside Zaroorat.',
  },
}

export const REVIEW_STATUS_LABELS: Record<string, string> = {
  OPEN: 'Needs Your Check',
  RESOLVED_CREDIT: 'Applied & Credited',
  RESOLVED_REFUND: 'Refund Sent',
  RESOLVED_NO_ACTION: 'Closed (No Money Moved)',
}
