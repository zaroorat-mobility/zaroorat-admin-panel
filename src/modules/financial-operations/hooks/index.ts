import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import type { QueryParams } from '@/shared/types'
import { FinancialService } from '../services'
import type {
  DisputeDepartment,
  DisputeStatus,
  DisputeResolutionType,
  PaymentDispute,
} from '../types'

const QK = {
  disputes: (params?: QueryParams) => ['financial', 'disputes', params || {}] as const,
  dispute: (id: string) => ['financial', 'dispute', id] as const,
  chargebacks: (params?: QueryParams) => ['financial', 'chargebacks', params || {}] as const,
}

export const useDisputes = (params?: QueryParams) => {
  return useQuery({
    queryKey: QK.disputes(params),
    queryFn: () => FinancialService.getDisputes(params)
  })
}

export const useChargebacks = (params?: QueryParams, enabled = true) => {
  return useQuery({
    queryKey: QK.chargebacks(params),
    queryFn: () => FinancialService.getChargebacks(params),
    enabled,
  })
}

export const useDispute = (id: string) => {
  return useQuery({
    queryKey: QK.dispute(id),
    queryFn: () => FinancialService.getDisputeById(id),
    enabled: !!id
  })
}

export const useCreateDispute = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: Omit<PaymentDispute, 'id' | 'createdAt' | 'updatedAt' | 'version' | 'timeline'>) =>
      FinancialService.createDispute(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['financial'] })
      queryClient.invalidateQueries({ queryKey: ['operations', 'complaint-disputes'] })
    }
  })
}

export const useAssignDispute = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      id,
      agentName,
      concernedDepartment,
    }: {
      id: string
      agentName: string
      concernedDepartment?: DisputeDepartment
    }) => FinancialService.assignDispute(id, agentName, concernedDepartment),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['financial'] })
      queryClient.invalidateQueries({ queryKey: ['operations', 'complaint-disputes'] })
    }
  })
}

export const useAssignDisputeDepartment = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      id,
      concernedDepartment,
      notes,
    }: {
      id: string
      concernedDepartment: DisputeDepartment
      notes?: string
    }) => FinancialService.assignDepartment(id, concernedDepartment, notes),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['financial'] })
      queryClient.invalidateQueries({ queryKey: ['operations', 'complaint-disputes'] })
    },
  })
}

export const useUpdateDisputeStatus = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, status, notes }: { id: string; status: DisputeStatus; notes?: string }) =>
      FinancialService.updateDisputeStatus(id, status, notes),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['financial'] })
      queryClient.invalidateQueries({ queryKey: ['operations', 'complaint-disputes'] })
    }
  })
}

export const useResolveDispute = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      id,
      resolutionType,
      notes,
      adjustmentAmount
    }: {
      id: string
      resolutionType: DisputeResolutionType
      notes: string
      adjustmentAmount?: number
    }) => FinancialService.resolveDispute(id, resolutionType, notes, adjustmentAmount),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['financial'] })
      queryClient.invalidateQueries({ queryKey: ['operations', 'complaint-disputes'] })
    }
  })
}

export const useCloseDispute = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, notes }: { id: string; notes?: string }) =>
      FinancialService.closeDispute(id, notes),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['financial'] })
      queryClient.invalidateQueries({ queryKey: ['operations', 'complaint-disputes'] })
    }
  })
}
