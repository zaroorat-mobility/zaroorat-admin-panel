import { useQuery } from '@tanstack/react-query'
import type { QueryParams } from '@/shared/types'
import {
  TransactionLedgerService,
  FinanceAnalyticsService,
  ReconciliationService,
  GatewayMetricsService,
  FinanceAuditService
} from '../../services'

const QK = {
  transactions: (p?: QueryParams) => ['finance', 'transactions', p || {}] as const,
  transaction: (id: string) => ['finance', 'transaction', id] as const,
  dashboardStats: (p?: { from?: string; to?: string }) =>
    ['finance', 'dashboard-stats', p || {}] as const,
  commissions: (p?: { page?: number; limit?: number; search?: string; from?: string; to?: string }) =>
    ['finance', 'commissions', p || {}] as const,
  gst: (p?: {
    page?: number
    limit?: number
    search?: string
    from?: string
    to?: string
    source?: 'all' | 'ledger' | 'unposted'
  }) => ['finance', 'gst', p || {}] as const,
  driverWallets: (p?: {
    page?: number
    limit?: number
    search?: string
    status?: 'all' | 'active' | 'locked' | 'zero'
  }) => ['finance', 'driver-wallets', p || {}] as const,
  reconciliation: (p?: QueryParams) => ['finance', 'reconciliation', p || {}] as const,
  failedMetrics: () => ['finance', 'failed-metrics'] as const,
  auditLogs: (p?: QueryParams) => ['finance', 'audit-logs', p || {}] as const,
}

export const useTransactions = (params?: QueryParams) =>
  useQuery({
    queryKey: QK.transactions(params),
    queryFn: () => TransactionLedgerService.getTransactions(params)
  })

export const useTransaction = (id: string) =>
  useQuery({
    queryKey: QK.transaction(id),
    queryFn: () => TransactionLedgerService.getTransactionById(id),
    enabled: !!id
  })

export const useDashboardStats = (params?: { from?: string; to?: string }) =>
  useQuery({
    queryKey: QK.dashboardStats(params),
    queryFn: () => FinanceAnalyticsService.getDashboardStats(params),
  })

export const useFinanceCommissions = (params?: {
  page?: number
  limit?: number
  search?: string
  from?: string
  to?: string
}) =>
  useQuery({
    queryKey: QK.commissions(params),
    queryFn: () => FinanceAnalyticsService.getCommissions(params),
  })

export const useFinanceGst = (params?: {
  page?: number
  limit?: number
  search?: string
  from?: string
  to?: string
  source?: 'all' | 'ledger' | 'unposted'
}) =>
  useQuery({
    queryKey: QK.gst(params),
    queryFn: () => FinanceAnalyticsService.getGstRecords(params),
  })

export const useDriverWalletBalances = (params?: {
  page?: number
  limit?: number
  search?: string
  status?: 'all' | 'active' | 'locked' | 'zero'
}) =>
  useQuery({
    queryKey: QK.driverWallets(params),
    queryFn: () => FinanceAnalyticsService.getDriverWallets(params),
  })

export const useReconciliation = (params?: QueryParams) =>
  useQuery({
    queryKey: QK.reconciliation(params),
    queryFn: () => ReconciliationService.getReconciliationRecords(params)
  })

export const useFailedMetrics = () =>
  useQuery({
    queryKey: QK.failedMetrics(),
    queryFn: () => GatewayMetricsService.getFailedTransactionsMetrics()
  })

export const useFinanceAuditLogs = (params?: QueryParams) =>
  useQuery({
    queryKey: QK.auditLogs(params),
    queryFn: () => FinanceAuditService.getFinanceAuditLogs(params)
  })
