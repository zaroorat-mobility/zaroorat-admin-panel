import { api, API_ENDPOINTS } from '@/infrastructure/api'
import type { PaginatedResponse } from '@/shared/types'
import type {
  CommissionWalletItem,
  CommissionWalletTxnItem,
  DriverSubscriptionItem,
  DriverWalletReservationItem,
  SettlementFailureItem,
  SubscriptionPlanSummary,
  WalletRechargeListResponse,
  WalletRechargeOptionItem,
} from '../types'

const nextIdempotencyKey = () => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `monetization-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

const listCommissionWallets = async (params?: {
  search?: string
  status?: string
  page?: number
  limit?: number
}): Promise<PaginatedResponse<CommissionWalletItem>> => {
  const response = await api.get<PaginatedResponse<CommissionWalletItem>>(
    API_ENDPOINTS.finance.commissionWallets,
    {
      params: {
        ...params,
        status: params?.status && params.status !== 'all' ? params.status : undefined,
      },
    },
  )
  return response.data
}

const listCommissionWalletTransactions = async (
  driverId: string,
  limit = 50,
): Promise<CommissionWalletTxnItem[]> => {
  const response = await api.get<{ data: CommissionWalletTxnItem[] }>(
    API_ENDPOINTS.finance.commissionWalletTransactions(driverId),
    { params: { limit } },
  )
  return response.data.data
}

const adjustCommissionWallet = async (
  driverId: string,
  payload: { direction: 'CREDIT' | 'DEBIT'; amount: number; reason: string },
) => {
  const response = await api.post<{
    data: {
      walletId: string
      driverId: string
      transactionId: string
      direction: 'CREDIT' | 'DEBIT'
      amount: number
      previousBalance: number
      balance: number
      createdAt: string
    }
  }>(API_ENDPOINTS.finance.commissionWalletAdjust(driverId), payload, {
    headers: { 'Idempotency-Key': nextIdempotencyKey() },
  })
  return response.data.data
}

const listDriverReservations = async (driverId: string): Promise<DriverWalletReservationItem[]> => {
  const response = await api.get<{ data: DriverWalletReservationItem[] }>(
    API_ENDPOINTS.finance.commissionWalletReservations(driverId),
  )
  return response.data.data
}

const releaseDriverReservation = async (driverId: string, rideId: string, reason: string) => {
  const response = await api.post<{
    data: { id: string; rideId: string; driverId: string; status: string; releasedAmount: number }
  }>(API_ENDPOINTS.finance.commissionWalletReleaseReservation(driverId, rideId), { reason })
  return response.data.data
}

const listRechargeOptions = async (): Promise<WalletRechargeListResponse> => {
  const response = await api.get<WalletRechargeListResponse>(API_ENDPOINTS.finance.rechargeOptions)
  return response.data
}

const createRechargeOption = async (payload: {
  amount: number
  label?: string | null
  sortOrder?: number
}): Promise<WalletRechargeOptionItem> => {
  const response = await api.post<{ data: WalletRechargeOptionItem }>(
    API_ENDPOINTS.finance.rechargeOptions,
    payload,
  )
  return response.data.data
}

const updateRechargeOption = async (
  id: string,
  payload: { amount?: number; label?: string | null; sortOrder?: number },
): Promise<WalletRechargeOptionItem> => {
  const response = await api.patch<{ data: WalletRechargeOptionItem }>(
    API_ENDPOINTS.finance.rechargeOption(id),
    payload,
  )
  return response.data.data
}

const setRechargeOptionStatus = async (
  id: string,
  status: 'ACTIVE' | 'INACTIVE',
): Promise<WalletRechargeOptionItem> => {
  const response = await api.patch<{ data: WalletRechargeOptionItem }>(
    API_ENDPOINTS.finance.rechargeOptionStatus(id),
    { status },
  )
  return response.data.data
}

const listSubscriptionPlans = async (): Promise<SubscriptionPlanSummary[]> => {
  const response = await api.get<{ data: SubscriptionPlanSummary[] }>(
    API_ENDPOINTS.finance.subscriptionPlans,
  )
  return response.data.data
}

const createSubscriptionPlan = async (payload: {
  name: string
  billingPeriod: 'DAILY' | 'WEEKLY' | 'MONTHLY'
  price: number
}): Promise<SubscriptionPlanSummary> => {
  const response = await api.post<{ data: SubscriptionPlanSummary }>(
    API_ENDPOINTS.finance.subscriptionPlans,
    payload,
  )
  return response.data.data
}

const updateSubscriptionPlan = async (
  id: string,
  payload: { name?: string; billingPeriod?: 'DAILY' | 'WEEKLY' | 'MONTHLY'; price?: number },
): Promise<SubscriptionPlanSummary> => {
  const response = await api.patch<{ data: SubscriptionPlanSummary }>(
    API_ENDPOINTS.finance.subscriptionPlan(id),
    payload,
  )
  return response.data.data
}

const setSubscriptionPlanStatus = async (
  id: string,
  status: 'ACTIVE' | 'INACTIVE',
): Promise<SubscriptionPlanSummary> => {
  const response = await api.patch<{ data: SubscriptionPlanSummary }>(
    API_ENDPOINTS.finance.subscriptionPlanStatus(id),
    { status },
  )
  return response.data.data
}

const listDriverSubscriptions = async (params?: {
  status?: string
  page?: number
  limit?: number
}): Promise<PaginatedResponse<DriverSubscriptionItem>> => {
  const response = await api.get<PaginatedResponse<DriverSubscriptionItem>>(
    API_ENDPOINTS.finance.driverSubscriptions,
    {
      params: {
        ...params,
        status: params?.status && params.status !== 'all' ? params.status : undefined,
      },
    },
  )
  return response.data
}

const listSettlementFailures = async (params?: {
  status?: string
  page?: number
  limit?: number
}): Promise<PaginatedResponse<SettlementFailureItem>> => {
  const response = await api.get<PaginatedResponse<SettlementFailureItem>>(
    API_ENDPOINTS.pricingGovernance.settlementFailures,
    {
      params: {
        ...params,
        status: params?.status && params.status !== 'all' ? params.status : undefined,
      },
    },
  )
  return response.data
}

const recoverSettlementFailure = async (id: string) => {
  const response = await api.post(API_ENDPOINTS.pricingGovernance.recoverSettlementFailure(id), {})
  return response.data
}

const waiveSettlementFailure = async (id: string, reason: string) => {
  const response = await api.post(API_ENDPOINTS.pricingGovernance.waiveSettlementFailure(id), {
    reason,
  })
  return response.data
}

export const MonetizationOpsService = {
  listCommissionWallets,
  listCommissionWalletTransactions,
  adjustCommissionWallet,
  listDriverReservations,
  releaseDriverReservation,
  listRechargeOptions,
  createRechargeOption,
  updateRechargeOption,
  setRechargeOptionStatus,
  listSubscriptionPlans,
  createSubscriptionPlan,
  updateSubscriptionPlan,
  setSubscriptionPlanStatus,
  listDriverSubscriptions,
  listSettlementFailures,
  recoverSettlementFailure,
  waiveSettlementFailure,
}

export default MonetizationOpsService
