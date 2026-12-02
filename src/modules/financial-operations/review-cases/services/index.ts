import { api, API_ENDPOINTS } from '@/infrastructure/api'
import type {
  DeadLetterOutboxItem,
  PaymentLookupIntent,
  PaymentReviewCase,
  PricingReconciliationReport,
  ReconciliationRunRecord,
  ReviewResolutionChoice,
} from '../types'

interface PagedResponse<T> {
  data: T[]
  meta: {
    page?: number
    currentPage?: number
    limit?: number
    pageSize?: number
    totalCount: number
    totalPages: number
  }
}

const listReviewCases = async (params?: {
  status?: string
  kind?: string
  page?: number
  limit?: number
}): Promise<PagedResponse<PaymentReviewCase>> => {
  const response = await api.get<PagedResponse<PaymentReviewCase>>(
    API_ENDPOINTS.finance.paymentReviewCases,
    { params },
  )
  return response.data
}

const getReviewCase = async (id: string): Promise<PaymentReviewCase> => {
  const response = await api.get<{ data: PaymentReviewCase }>(
    API_ENDPOINTS.finance.paymentReviewCase(id),
  )
  return response.data.data
}

const resolveReviewCase = async (
  id: string,
  resolution: ReviewResolutionChoice,
  note: string,
): Promise<PaymentReviewCase> => {
  const response = await api.post<{ data: PaymentReviewCase }>(
    API_ENDPOINTS.finance.paymentReviewCaseResolve(id),
    { resolution, note },
  )
  return response.data.data
}

const lookupPayments = async (q: string): Promise<PaymentLookupIntent[]> => {
  const response = await api.get<{ data: PaymentLookupIntent[] }>(
    API_ENDPOINTS.finance.paymentLookup,
    { params: { q } },
  )
  return response.data.data
}

const listReconciliationRuns = async (params?: {
  job?: string
  status?: string
  page?: number
  limit?: number
}): Promise<PagedResponse<ReconciliationRunRecord>> => {
  const response = await api.get<PagedResponse<ReconciliationRunRecord>>(
    API_ENDPOINTS.finance.reconciliationRuns,
    { params },
  )
  return response.data
}

const listDeadLetters = async (params?: {
  page?: number
  limit?: number
}): Promise<PagedResponse<DeadLetterOutboxItem>> => {
  const response = await api.get<PagedResponse<DeadLetterOutboxItem>>(
    API_ENDPOINTS.finance.outboxDeadLetters,
    { params },
  )
  return response.data
}

const requeueDeadLetter = async (eventId: string): Promise<DeadLetterOutboxItem> => {
  const response = await api.post<{ data: DeadLetterOutboxItem }>(
    API_ENDPOINTS.finance.outboxRequeue(eventId),
    {},
  )
  return response.data.data
}

const getPricingReconciliation = async (): Promise<PricingReconciliationReport> => {
  const response = await api.get<{ data: PricingReconciliationReport }>(
    API_ENDPOINTS.pricingGovernance.reconciliation,
  )
  return response.data.data
}

const sweepStaleReservations = async (): Promise<{
  releasedCancelledCount: number
  alertedCompletedRideIds: string[]
}> => {
  const response = await api.post<{
    data: { releasedCancelledCount: number; alertedCompletedRideIds: string[] }
  }>(API_ENDPOINTS.pricingGovernance.sweepReservations, {})
  return response.data.data
}

export const PaymentOpsService = {
  listReviewCases,
  getReviewCase,
  resolveReviewCase,
  lookupPayments,
  listReconciliationRuns,
  listDeadLetters,
  requeueDeadLetter,
  getPricingReconciliation,
  sweepStaleReservations,
}

export default PaymentOpsService
