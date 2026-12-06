import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { PayoutOpsService } from '../services'
import type {
  BatchConfirmPayoutsInput,
  ConfirmPayoutInput,
  ExecutePayoutInput,
  FailPayoutInput,
} from '../types'

const QK = {
  payouts: (params?: Record<string, unknown>) => ['finance', 'payouts', params ?? {}] as const,
  payout: (id: string) => ['finance', 'payout', id] as const,
}

const invalidateAllFinance = (qc: ReturnType<typeof useQueryClient>) => {
  qc.invalidateQueries({ queryKey: ['finance'] })
  qc.invalidateQueries({ queryKey: ['financial'] })
}

export const usePayouts = (params?: {
  status?: string
  driverId?: string
  settlementId?: string
  search?: string
  page?: number
  limit?: number
}) =>
  useQuery({
    queryKey: QK.payouts(params),
    queryFn: () => PayoutOpsService.listPayouts(params),
  })

export const usePayout = (id: string) =>
  useQuery({
    queryKey: QK.payout(id),
    queryFn: () => PayoutOpsService.getPayout(id),
    enabled: Boolean(id),
  })

export const useExecutePayout = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: ExecutePayoutInput) => PayoutOpsService.executePayout(input),
    onSuccess: () => invalidateAllFinance(qc),
  })
}

export const useConfirmPayout = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: ConfirmPayoutInput) => PayoutOpsService.confirmPayout(input),
    onSuccess: () => invalidateAllFinance(qc),
  })
}

export const useFailPayout = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: FailPayoutInput) => PayoutOpsService.failPayout(input),
    onSuccess: () => invalidateAllFinance(qc),
  })
}

export const useBatchConfirmPayouts = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: BatchConfirmPayoutsInput) => PayoutOpsService.batchConfirmPayouts(input),
    onSuccess: () => invalidateAllFinance(qc),
  })
}
