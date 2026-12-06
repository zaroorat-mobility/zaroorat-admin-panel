import { api, API_ENDPOINTS } from '@/infrastructure/api'
import type { PaginatedResponse } from '@/shared/types'

export interface RevenueOverview {
  gtv: number
  netRevenue: number
  todayCollection: number
  weeklyCollection: number
  monthlyCollection: number
  commissionRechargeGtv?: number
  subscriptionRevenueGtv?: number
  outstandingRefunds: number
  outstandingSettlements: number
  openDisputesValue: number
  openChargebacksValue?: number
  suspenseBalance?: number
  pendingPayoutsAmount?: number
  totalCommissionEarned?: number
  totalGst?: number
  ledgerGst?: number
  unpostedRideGst?: number
  totalRazorpayFee?: number
  totalRazorpayTax?: number
  razorpayFeeTxnCount?: number
  totalDriverWalletBalance?: number
  totalDriverWalletLocked?: number
  driverWalletCount?: number
  totalCommissionWalletBalance?: number
  totalCommissionWalletReserved?: number
  totalCommissionWalletAvailable?: number
  commissionWalletCount?: number
  blockedCommissionDriversCount?: number
  pendingFeeRecoveriesAmount?: number
  activeSubscriptionsCount?: number
  expiringSubscriptionsCount?: number
}

export interface CommissionLedgerRecord {
  id: string
  entryGroup: string
  direction: 'CREDIT' | 'DEBIT'
  commissionAmount: number
  grossFare: number | null
  referenceType: string
  referenceId?: string
  rideId?: string
  rideCode?: string
  driverId?: string
  driverCode?: string
  driverName?: string
  description: string
  createdAt: string
}

export interface CommissionLedgerResponse extends PaginatedResponse<CommissionLedgerRecord> {
  summary: {
    totalCommissionEarned: number
    entryCount: number
  }
}

export interface GstLedgerRecord {
  id: string
  source: 'ledger' | 'unposted_ride_fare'
  gstAmount: number
  grossFare: number | null
  referenceType: string
  referenceId?: string
  rideCode?: string
  description: string
  createdAt: string
}

export interface GstLedgerResponse extends PaginatedResponse<GstLedgerRecord> {
  summary: {
    totalGst: number
    ledgerGst: number
    unpostedRideGst: number
    ledgerCount: number
    unpostedCount: number
  }
}

export interface DriverWalletBalanceRecord {
  walletId: string
  driverId: string
  driverCode: string
  driverName: string
  phoneNumber: string
  driverStatus: string
  walletStatus: 'ACTIVE' | 'LOCKED_HOLD' | 'ZERO_BALANCE'
  balance: number
  lockedBalance: number
  availableBalance: number
  pendingWithdrawals: number
  initiatedPayouts: number
  currency: string
  lastTransactionAt: string | null
}

export interface DriverWalletsResponse extends PaginatedResponse<DriverWalletBalanceRecord> {
  summary: {
    totalAvailableBalance: number
    totalBalance: number
    totalLockedBalance: number
    totalWallets: number
    activeWalletsWithBalance: number
  }
}

export interface ActionRequiredMetrics {
  failedTransactions: number
  openDisputes: number
  openChargebacks?: number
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
  pendingFeeRecoveries?: number
  activeWalletReservationsCount?: number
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

const getCommissions = async (params?: {
  page?: number
  limit?: number
  search?: string
  from?: string
  to?: string
}): Promise<CommissionLedgerResponse> => {
  const response = await api.get<CommissionLedgerResponse>(API_ENDPOINTS.finance.commissions, {
    params,
  })
  return response.data
}

const getGstRecords = async (params?: {
  page?: number
  limit?: number
  search?: string
  from?: string
  to?: string
  source?: 'all' | 'ledger' | 'unposted'
}): Promise<GstLedgerResponse> => {
  const response = await api.get<GstLedgerResponse>(API_ENDPOINTS.finance.gst, {
    params,
  })
  return response.data
}

const getDriverWallets = async (params?: {
  page?: number
  limit?: number
  search?: string
  status?: 'all' | 'active' | 'locked' | 'zero'
}): Promise<DriverWalletsResponse> => {
  const response = await api.get<DriverWalletsResponse>(API_ENDPOINTS.finance.driverWallets, {
    params,
  })
  return response.data
}

export const FinanceAnalyticsService = {
  getDashboardStats,
  getCommissions,
  getGstRecords,
  getDriverWallets,
}

export default FinanceAnalyticsService
