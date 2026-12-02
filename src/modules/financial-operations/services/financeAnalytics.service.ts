import { api, API_ENDPOINTS } from '@/infrastructure/api'

export interface RevenueOverview {
  gtv: number
  netRevenue: number
  todayCollection: number
  weeklyCollection: number
  monthlyCollection: number
  outstandingRefunds: number
  outstandingSettlements: number
  openDisputesValue: number
  suspenseBalance?: number
  pendingPayoutsAmount?: number
}

export interface ActionRequiredMetrics {
  failedTransactions: number
  openDisputes: number
  refundsPendingReview: number
  settlementVariances: number
  unreconciledTransactions: number
  transactionsStuck: number
  openReviewCases?: number
  initiatedPayouts?: number
  failedPayouts?: number
  parkedWebhooks?: number
  deadLetterEvents?: number
  pendingBankVerifications?: number
}

export interface TransactionHealth {
  successRate: number
  refundRatio: number
  disputeRatio: number
  settlementSuccessRate: number
}

export interface FinancialDashboardStats {
  revenue: RevenueOverview
  actions: ActionRequiredMetrics
  health: TransactionHealth
}

const getDashboardStats = async (params?: {
  from?: string
  to?: string
}): Promise<FinancialDashboardStats> => {
  const response = await api.get<{ data: FinancialDashboardStats }>(API_ENDPOINTS.finance.dashboard, {
    params,
  })
  return response.data.data
}

export const FinanceAnalyticsService = {
  getDashboardStats,
}

export default FinanceAnalyticsService
