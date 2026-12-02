import { api, API_ENDPOINTS } from '@/infrastructure/api'
import type { PaginatedResponse } from '@/shared/types'
import type {
  BatchConfirmPayoutsInput,
  ConfirmPayoutInput,
  ExecutePayoutInput,
  FailPayoutInput,
  PayoutRecord,
} from '../types'

const nextIdempotencyKey = () => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `payout-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

const listPayouts = async (params?: {
  status?: string
  driverId?: string
  settlementId?: string
  search?: string
  page?: number
  limit?: number
}): Promise<PaginatedResponse<PayoutRecord>> => {
  const cleanParams = {
    ...params,
    status: params?.status && params.status !== 'all' ? params.status : undefined,
  }
  const response = await api.get<PaginatedResponse<PayoutRecord>>(API_ENDPOINTS.finance.payouts, {
    params: cleanParams,
  })
  return response.data
}

const getPayout = async (id: string): Promise<PayoutRecord> => {
  const response = await api.get<{ data: PayoutRecord }>(API_ENDPOINTS.finance.payout(id))
  return response.data.data
}

const executePayout = async (input: ExecutePayoutInput): Promise<PayoutRecord> => {
  const response = await api.post<{ data: PayoutRecord }>(
    API_ENDPOINTS.finance.payouts,
    input,
    { headers: { 'Idempotency-Key': nextIdempotencyKey() } },
  )
  return response.data.data
}

const confirmPayout = async ({ id, externalReference }: ConfirmPayoutInput): Promise<PayoutRecord> => {
  const response = await api.post<{ data: PayoutRecord }>(
    API_ENDPOINTS.finance.payoutConfirm(id),
    { externalReference },
  )
  return response.data.data
}

const failPayout = async ({ id, reason }: FailPayoutInput): Promise<PayoutRecord> => {
  const response = await api.post<{ data: PayoutRecord }>(
    API_ENDPOINTS.finance.payoutFail(id),
    { reason },
  )
  return response.data.data
}

const batchConfirmPayouts = async (
  input: BatchConfirmPayoutsInput,
): Promise<{
  confirmed: Array<{ id: string }>
  failed: Array<{ payoutId: string; error: string }>
}> => {
  const response = await api.post<{
    data: {
      confirmed: Array<{ id: string }>
      failed: Array<{ payoutId: string; error: string }>
    }
  }>(API_ENDPOINTS.finance.payoutBatchConfirm, input, {
    headers: { 'Idempotency-Key': nextIdempotencyKey() },
  })
  return response.data.data
}

export const PayoutOpsService = {
  listPayouts,
  getPayout,
  executePayout,
  confirmPayout,
  failPayout,
  batchConfirmPayouts,
}

export default PayoutOpsService
