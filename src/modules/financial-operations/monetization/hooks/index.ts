import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { MonetizationOpsService } from '../services'

const QK = {
  wallets: (p?: Record<string, unknown>) => ['finance', 'commission-wallets', p ?? {}] as const,
  walletTxns: (driverId: string) => ['finance', 'commission-wallet-txns', driverId] as const,
  plans: () => ['finance', 'subscription-plans'] as const,
  subscriptions: (p?: Record<string, unknown>) => ['finance', 'driver-subscriptions', p ?? {}] as const,
  failures: (p?: Record<string, unknown>) => ['finance', 'settlement-failures', p ?? {}] as const,
}

export const useCommissionWallets = (params?: { search?: string; page?: number; limit?: number }) =>
  useQuery({
    queryKey: QK.wallets(params),
    queryFn: () => MonetizationOpsService.listCommissionWallets(params),
  })

export const useCommissionWalletTxns = (driverId: string) =>
  useQuery({
    queryKey: QK.walletTxns(driverId),
    queryFn: () => MonetizationOpsService.listCommissionWalletTransactions(driverId),
    enabled: Boolean(driverId),
  })

export const useSubscriptionPlans = () =>
  useQuery({
    queryKey: QK.plans(),
    queryFn: () => MonetizationOpsService.listSubscriptionPlans(),
  })

export const useDriverSubscriptions = (params?: { status?: string; page?: number; limit?: number }) =>
  useQuery({
    queryKey: QK.subscriptions(params),
    queryFn: () => MonetizationOpsService.listDriverSubscriptions(params),
  })

export const useSettlementFailures = (params?: { status?: string; page?: number; limit?: number }) =>
  useQuery({
    queryKey: QK.failures(params),
    queryFn: () => MonetizationOpsService.listSettlementFailures(params),
  })

export const useRecoverSettlementFailure = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => MonetizationOpsService.recoverSettlementFailure(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['finance'] }),
  })
}

export const useWaiveSettlementFailure = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      MonetizationOpsService.waiveSettlementFailure(id, reason),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['finance'] }),
  })
}
