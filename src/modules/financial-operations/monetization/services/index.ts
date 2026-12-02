import { api, API_ENDPOINTS } from '@/infrastructure/api'
import type { PaginatedResponse } from '@/shared/types'
import type {
  CommissionWalletItem,
  CommissionWalletTxnItem,
  DriverSubscriptionItem,
  SettlementFailureItem,
  SubscriptionPlanSummary,
} from '../types'

const listCommissionWallets = async (params?: {
  search?: string
  page?: number
  limit?: number
}): Promise<PaginatedResponse<CommissionWalletItem>> => {
  const response = await api.get<PaginatedResponse<CommissionWalletItem>>(
    API_ENDPOINTS.finance.commissionWallets,
    { params },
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

const listSubscriptionPlans = async (): Promise<SubscriptionPlanSummary[]> => {
  const response = await api.get<{ data: SubscriptionPlanSummary[] }>(
    API_ENDPOINTS.finance.subscriptionPlans,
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
  listSubscriptionPlans,
  listDriverSubscriptions,
  listSettlementFailures,
  recoverSettlementFailure,
  waiveSettlementFailure,
}

export default MonetizationOpsService
