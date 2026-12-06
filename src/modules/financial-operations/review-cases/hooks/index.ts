import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { PaymentOpsService } from '../services'
import type { ReviewResolutionChoice } from '../types'

const QK = {
  reviewCases: (params?: Record<string, unknown>) =>
    ['finance', 'review-cases', params ?? {}] as const,
  reviewCase: (id: string) => ['finance', 'review-case', id] as const,
  lookup: (q: string) => ['finance', 'payment-lookup', q] as const,
  runs: (params?: Record<string, unknown>) =>
    ['finance', 'reconciliation-runs', params ?? {}] as const,
  deadLetters: (params?: Record<string, unknown>) =>
    ['finance', 'outbox-dead-letters', params ?? {}] as const,
  pricingReconciliation: () => ['finance', 'pricing-reconciliation'] as const,
}

export const usePaymentReviewCases = (params?: {
  status?: string
  kind?: string
  page?: number
  limit?: number
}) =>
  useQuery({
    queryKey: QK.reviewCases(params),
    queryFn: () => PaymentOpsService.listReviewCases(params),
  })

export const usePaymentReviewCase = (id: string) =>
  useQuery({
    queryKey: QK.reviewCase(id),
    queryFn: () => PaymentOpsService.getReviewCase(id),
    enabled: Boolean(id),
  })

export const useResolveReviewCase = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      id,
      resolution,
      note,
    }: {
      id: string
      resolution: ReviewResolutionChoice
      note: string
    }) => PaymentOpsService.resolveReviewCase(id, resolution, note),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['finance'] })
    },
  })
}

export const usePaymentLookup = (q: string) =>
  useQuery({
    queryKey: QK.lookup(q),
    queryFn: () => PaymentOpsService.lookupPayments(q.trim()),
    enabled: q.trim().length >= 3,
  })

export const useReconciliationRuns = (params?: {
  job?: string
  status?: string
  page?: number
  limit?: number
}) =>
  useQuery({
    queryKey: QK.runs(params),
    queryFn: () => PaymentOpsService.listReconciliationRuns(params),
  })

export const useDeadLetters = (
  params?: { page?: number; limit?: number },
  enabled = true,
) =>
  useQuery({
    queryKey: QK.deadLetters(params),
    queryFn: () => PaymentOpsService.listDeadLetters(params),
    enabled,
  })

export const useRequeueDeadLetter = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (eventId: string) => PaymentOpsService.requeueDeadLetter(eventId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['finance'] })
    },
  })
}

export const usePricingReconciliation = (enabled = true) =>
  useQuery({
    queryKey: QK.pricingReconciliation(),
    queryFn: () => PaymentOpsService.getPricingReconciliation(),
    enabled,
  })

export const useSweepReservations = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => PaymentOpsService.sweepStaleReservations(),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['finance'] })
    },
  })
}
