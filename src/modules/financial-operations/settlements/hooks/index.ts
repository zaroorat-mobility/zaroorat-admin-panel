import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import type { QueryParams } from '@/shared/types'
import { SettlementService } from '../services'
import type { SettlementStatus, DriverSettlement } from '../types'

const QK = {
  settlements: (p?: QueryParams) => ['financial', 'settlements', p || {}] as const,
  settlement: (id: string) => ['financial', 'settlement', id] as const,
  driverLedger: (driverId: string) => ['financial', 'driver-ledger', driverId] as const,
  driverSummary: (driverId: string) => ['financial', 'driver-summary', driverId] as const,
  searchDrivers: (query: string) => ['financial', 'search-drivers', query] as const,
  driverBreakdown: (driverId: string, start: string, end: string) => ['financial', 'driver-breakdown', driverId, start, end] as const
}

export const useSettlements = (params?: QueryParams, enabled = true) =>
  useQuery({
    queryKey: QK.settlements(params),
    queryFn: () => SettlementService.getSettlements(params),
    enabled,
  })

export const useSettlement = (id: string) =>
  useQuery({
    queryKey: QK.settlement(id),
    queryFn: () => SettlementService.getSettlementById(id),
    enabled: !!id
  })

export const useDriverLedger = (driverId: string) =>
  useQuery({
    queryKey: QK.driverLedger(driverId),
    queryFn: () => SettlementService.getDriverLedger(driverId),
    enabled: !!driverId
  })

export const useDriverSummary = (driverId: string) =>
  useQuery({
    queryKey: QK.driverSummary(driverId),
    queryFn: () => SettlementService.getDriverSummary(driverId),
    enabled: !!driverId,
  })

export const useSearchDrivers = (query: string) =>
  useQuery({
    queryKey: QK.searchDrivers(query),
    queryFn: () => SettlementService.searchDrivers(query),
    enabled: query.length >= 1
  })

export const useDriverBreakdown = (driverId: string, periodStart: string, periodEnd: string) =>
  useQuery({
    queryKey: QK.driverBreakdown(driverId, periodStart, periodEnd),
    queryFn: () => SettlementService.getDriverBreakdown(driverId, periodStart, periodEnd),
    enabled: !!driverId && !!periodStart && !!periodEnd
  })

export const useGenerateSettlement = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ periodStart, periodEnd, drivers }: {
      periodStart: string
      periodEnd: string
      drivers: DriverSettlement[]
    }) => SettlementService.generateSettlementBatch(periodStart, periodEnd, drivers),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['financial'] })
  })
}

export const useUpdateSettlementStatus = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: SettlementStatus }) =>
      SettlementService.updateSettlementStatus(id, status),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['financial'] })
  })
}

