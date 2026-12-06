import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { MonetizationOpsService } from '../services'

const QK = {
  wallets: (p?: Record<string, unknown>) => ['finance', 'commission-wallets', p ?? {}] as const,
  walletTxns: (driverId: string) => ['finance', 'commission-wallet-txns', driverId] as const,
  reservations: (driverId: string) => ['finance', 'commission-wallet-reservations', driverId] as const,
  rechargeOptions: () => ['finance', 'recharge-options'] as const,
  plans: () => ['finance', 'subscription-plans'] as const,
  subscriptions: (p?: Record<string, unknown>) => ['finance', 'driver-subscriptions', p ?? {}] as const,
  failures: (p?: Record<string, unknown>) => ['finance', 'settlement-failures', p ?? {}] as const,
}

export const useCommissionWallets = (params?: {
  search?: string
  status?: string
  page?: number
  limit?: number
}) =>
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

export const useDriverWalletReservations = (driverId: string) =>
  useQuery({
    queryKey: QK.reservations(driverId),
    queryFn: () => MonetizationOpsService.listDriverReservations(driverId),
    enabled: Boolean(driverId),
  })

export const useAdjustCommissionWallet = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      driverId,
      direction,
      amount,
      reason,
    }: {
      driverId: string
      direction: 'CREDIT' | 'DEBIT'
      amount: number
      reason: string
    }) => MonetizationOpsService.adjustCommissionWallet(driverId, { direction, amount, reason }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['finance'] }),
  })
}

export const useReleaseDriverReservation = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      driverId,
      rideId,
      reason,
    }: {
      driverId: string
      rideId: string
      reason: string
    }) => MonetizationOpsService.releaseDriverReservation(driverId, rideId, reason),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['finance'] }),
  })
}

export const useRechargeOptions = () =>
  useQuery({
    queryKey: QK.rechargeOptions(),
    queryFn: () => MonetizationOpsService.listRechargeOptions(),
  })

export const useCreateRechargeOption = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: { amount: number; label?: string | null; sortOrder?: number }) =>
      MonetizationOpsService.createRechargeOption(payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['finance'] }),
  })
}

export const useUpdateRechargeOption = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      id,
      ...payload
    }: {
      id: string
      amount?: number
      label?: string | null
      sortOrder?: number
    }) => MonetizationOpsService.updateRechargeOption(id, payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['finance'] }),
  })
}

export const useSetRechargeOptionStatus = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'ACTIVE' | 'INACTIVE' }) =>
      MonetizationOpsService.setRechargeOptionStatus(id, status),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['finance'] }),
  })
}

export const useSubscriptionPlans = () =>
  useQuery({
    queryKey: QK.plans(),
    queryFn: () => MonetizationOpsService.listSubscriptionPlans(),
  })

export const useCreateSubscriptionPlan = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: {
      name: string
      billingPeriod: 'DAILY' | 'WEEKLY' | 'MONTHLY'
      price: number
    }) => MonetizationOpsService.createSubscriptionPlan(payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['finance'] }),
  })
}

export const useUpdateSubscriptionPlan = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      id,
      ...payload
    }: {
      id: string
      name?: string
      billingPeriod?: 'DAILY' | 'WEEKLY' | 'MONTHLY'
      price?: number
    }) => MonetizationOpsService.updateSubscriptionPlan(id, payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['finance'] }),
  })
}

export const useSetSubscriptionPlanStatus = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'ACTIVE' | 'INACTIVE' }) =>
      MonetizationOpsService.setSubscriptionPlanStatus(id, status),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['finance'] }),
  })
}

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
