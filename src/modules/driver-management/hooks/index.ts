import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import DriverManagementService from '../services'
import type { QueryParams } from '@/shared/types'

const QK = {
  applications: (params?: QueryParams) => ['driver-management', 'applications', 'list', params],
  application: (id: string) => ['driver-management', 'applications', 'detail', id],
  drivers: (params?: QueryParams) => ['driver-management', 'drivers', 'list', params],
  driver: (id: string) => ['driver-management', 'drivers', 'detail', id],
  vehicles: (params?: QueryParams) => ['driver-management', 'vehicles', 'list', params],
  vehicle: (id: string) => ['driver-management', 'vehicles', 'detail', id],
  expiryAlerts: () => ['driver-management', 'expiry-alerts'],
}

// ─── Expiry Alerts Hook ────────────────────────────────────────────────────

export const useExpiryAlerts = (options?: { enabled?: boolean }) => {
  return useQuery({
    queryKey: QK.expiryAlerts(),
    queryFn: () => DriverManagementService.getExpiryAlerts(),
    enabled: options?.enabled ?? true,
  })
}

// ─── Applications Hooks ────────────────────────────────────────────────────

export const useApplicationStats = (options?: { enabled?: boolean }) => {
  return useQuery({
    queryKey: ['driver-management', 'applications', 'stats'],
    queryFn: () => DriverManagementService.getApplicationStats(),
    enabled: options?.enabled ?? true,
  })
}

export const useApplications = (params?: QueryParams, options?: { enabled?: boolean }) => {
  return useQuery({
    queryKey: QK.applications(params),
    queryFn: () => DriverManagementService.getApplications(params),
    enabled: options?.enabled ?? true,
  })
}

export const useApplication = (id: string) => {
  return useQuery({
    queryKey: QK.application(id),
    queryFn: () => DriverManagementService.getApplicationById(id),
    enabled: !!id,
    refetchInterval: 3_000,
  })
}

export const useCreateApplication = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: any) => DriverManagementService.createApplication(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['driver-management', 'applications'] })
      qc.invalidateQueries({ queryKey: ['driver-management', 'drivers'] })
      qc.invalidateQueries({ queryKey: ['driver-management', 'vehicles'] })
    },
  })
}

export const useUpdateApplication = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) =>
      DriverManagementService.updateApplication(id, data),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: ['driver-management', 'applications'] })
      qc.invalidateQueries({ queryKey: QK.application(id) })
    },
  })
}

export const useDeleteApplication = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => DriverManagementService.deleteApplication(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['driver-management', 'applications'] })
    },
  })
}

export const useApproveApplication = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, notes }: { id: string; notes?: string }) =>
      DriverManagementService.approveApplication(id, notes),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: ['driver-management', 'applications'] })
      qc.invalidateQueries({ queryKey: QK.application(id) })
      qc.invalidateQueries({ queryKey: ['driver-management', 'drivers'] })
      qc.invalidateQueries({ queryKey: ['driver-management', 'vehicles'] })
    },
  })
}

export const useRejectApplication = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, notes }: { id: string; notes?: string }) =>
      DriverManagementService.rejectApplication(id, notes),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: ['driver-management', 'applications'] })
      qc.invalidateQueries({ queryKey: QK.application(id) })
    },
  })
}

export const useRequestResubmission = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, notes }: { id: string; notes?: string }) =>
      DriverManagementService.requestResubmission(id, notes),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: ['driver-management', 'applications'] })
      qc.invalidateQueries({ queryKey: QK.application(id) })
    },
  })
}

export const useVerifyApplicationDocument = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      applicationId,
      documentId,
      status,
      comment,
    }: {
      applicationId: string
      documentId: string
      status: 'approved' | 'rejected' | 'pending' | 'reupload_requested'
      comment?: string
    }) =>
      DriverManagementService.verifyApplicationDocument(
        applicationId,
        documentId,
        status,
        comment,
      ),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: QK.application(data.id) })
    },
  })
}

export const useVerifyDriverBankAccount = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ driverId, accountId }: { driverId: string; accountId: string }) =>
      DriverManagementService.verifyDriverBankAccount(driverId, accountId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['driver-management', 'applications'] })
      qc.invalidateQueries({ queryKey: ['driver-management', 'drivers'] })
    },
  })
}

export const useRejectDriverBankAccount = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      driverId,
      accountId,
      reason,
    }: {
      driverId: string
      accountId: string
      reason: string
    }) => DriverManagementService.rejectDriverBankAccount(driverId, accountId, reason),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['driver-management', 'applications'] })
      qc.invalidateQueries({ queryKey: ['driver-management', 'drivers'] })
    },
  })
}

export const useEnableDriverBankPayouts = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ driverId, accountId }: { driverId: string; accountId: string }) =>
      DriverManagementService.enableDriverBankPayouts(driverId, accountId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['driver-management', 'applications'] })
      qc.invalidateQueries({ queryKey: ['driver-management', 'drivers'] })
    },
  })
}

export const useDisableDriverBankPayouts = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      driverId,
      accountId,
      reason,
    }: {
      driverId: string
      accountId: string
      reason: string
    }) => DriverManagementService.disableDriverBankPayouts(driverId, accountId, reason),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['driver-management', 'applications'] })
      qc.invalidateQueries({ queryKey: ['driver-management', 'drivers'] })
    },
  })
}

// ─── Drivers Hooks ─────────────────────────────────────────────────────────

export const useDrivers = (params?: QueryParams, options?: { enabled?: boolean }) => {
  return useQuery({
    queryKey: QK.drivers(params),
    queryFn: () => DriverManagementService.getDrivers(params),
    enabled: options?.enabled ?? true,
  })
}

export const useDriver = (id: string) => {
  return useQuery({
    queryKey: QK.driver(id),
    queryFn: () => DriverManagementService.getDriverById(id),
    enabled: !!id,
    refetchInterval: 3_000,
  })
}

export const useSuspendDriver = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, notes }: { id: string; notes?: string }) =>
      DriverManagementService.suspendDriver(id, notes),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: ['driver-management', 'drivers'] })
      qc.invalidateQueries({ queryKey: QK.driver(id) })
    },
  })
}

export const useBlockDriver = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, notes }: { id: string; notes?: string }) =>
      DriverManagementService.blockDriver(id, notes),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: ['driver-management', 'drivers'] })
      qc.invalidateQueries({ queryKey: QK.driver(id) })
    },
  })
}

export const useActivateDriver = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, notes }: { id: string; notes?: string }) =>
      DriverManagementService.activateDriver(id, notes),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: ['driver-management', 'drivers'] })
      qc.invalidateQueries({ queryKey: QK.driver(id) })
    },
  })
}

export const useTopUpDriverWallet = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, amount, notes }: { id: string; amount: number; notes?: string }) =>
      DriverManagementService.topUpDriverWallet(id, amount, notes),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: ['driver-management', 'drivers'] })
      qc.invalidateQueries({ queryKey: QK.driver(id) })
    },
  })
}

export const useUpdateDriver = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Record<string, unknown> }) =>
      DriverManagementService.updateDriver(id, data),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: ['driver-management', 'drivers'] })
      qc.invalidateQueries({ queryKey: QK.driver(id) })
      qc.invalidateQueries({ queryKey: ['driver-management', 'applications'] })
      qc.invalidateQueries({ queryKey: QK.application(id) })
    },
  })
}

export const useUpdateDriverBillingMode = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      id,
      billingMode,
      subscriptionType,
      notes,
    }: {
      id: string
      billingMode: 'free' | 'commission' | 'subscription'
      subscriptionType?: 'monthly' | 'weekly' | 'daily'
      notes?: string
    }) => DriverManagementService.updateDriverBillingMode(id, billingMode, subscriptionType, notes),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: ['driver-management', 'drivers'] })
      qc.invalidateQueries({ queryKey: QK.driver(id) })
    },
  })
}

export const useAddDriverTimelineNote = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, notes }: { id: string; notes: string }) =>
      DriverManagementService.addDriverTimelineNote(id, notes),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: QK.driver(id) })
    },
  })
}

// ─── Vehicles Hooks ────────────────────────────────────────────────────────

export const useVehicles = (params?: QueryParams, options?: { enabled?: boolean }) => {
  return useQuery({
    queryKey: QK.vehicles(params),
    queryFn: () => DriverManagementService.getVehicles(params),
    enabled: options?.enabled ?? true,
  })
}

export const useVehicle = (id: string) => {
  return useQuery({
    queryKey: QK.vehicle(id),
    queryFn: () => DriverManagementService.getVehicleById(id),
    enabled: !!id,
  })
}

export const useFlagVehicleForRenewal = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, notes }: { id: string; notes?: string }) =>
      DriverManagementService.flagVehicleForRenewal(id, notes),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['driver-management', 'vehicles'] })
      qc.invalidateQueries({ queryKey: QK.vehicle(data.id) })
      if (data.driverId) {
        qc.invalidateQueries({ queryKey: QK.driver(data.driverId) })
      }
    },
  })
}
