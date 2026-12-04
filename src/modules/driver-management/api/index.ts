import { api, API_ENDPOINTS } from '@/infrastructure/api'
import type { QueryParams, PaginatedResponse } from '@/shared/types'
import type {
  DriverEntity,
  DriverDetails,
  DriverApplicationEntity,
  DriverApplicationDetails,
  DriverListResponse,
  OverviewDateFilterParams,
  VehicleEntity,
  ExpiryAlertsSummary,
} from '../types'

export const getDrivers = async (params?: QueryParams): Promise<DriverListResponse> => {
  const response = await api.get<DriverListResponse>(API_ENDPOINTS.drivers.list, {
    params,
  })
  return response.data
}

export const getDriverById = async (id: string): Promise<DriverDetails> => {
  const response = await api.get<{ data: DriverDetails }>(API_ENDPOINTS.drivers.detail(id))
  return response.data.data
}

export const updateDriver = async (
  id: string,
  data: Record<string, unknown>,
): Promise<DriverDetails> => {
  const response = await api.patch<{ data: DriverDetails }>(API_ENDPOINTS.drivers.detail(id), data)
  return response.data.data
}

export const suspendDriver = async (id: string, notes?: string): Promise<DriverDetails> => {
  const response = await api.post<{ data: DriverDetails }>(API_ENDPOINTS.drivers.suspend(id), {
    ...(notes ? { notes } : {}),
  })
  return response.data.data
}

export const blockDriver = async (id: string, notes?: string): Promise<DriverDetails> => {
  const response = await api.post<{ data: DriverDetails }>(API_ENDPOINTS.drivers.block(id), {
    ...(notes ? { notes } : {}),
  })
  return response.data.data
}

export const activateDriver = async (id: string, notes?: string): Promise<DriverDetails> => {
  const response = await api.post<{ data: DriverDetails }>(API_ENDPOINTS.drivers.activate(id), {
    ...(notes ? { notes } : {}),
  })
  return response.data.data
}

export const topUpDriverWallet = async (
  id: string,
  amount: number,
  notes?: string,
): Promise<DriverDetails> => {
  const response = await api.post<{ data: DriverDetails }>(API_ENDPOINTS.drivers.topUpWallet(id), {
    amount,
    ...(notes ? { notes } : {}),
  })
  return response.data.data
}

export const getApplications = async (
  params?: QueryParams,
): Promise<PaginatedResponse<DriverApplicationEntity>> => {
  const response = await api.get<PaginatedResponse<DriverApplicationEntity>>(
    API_ENDPOINTS.applications.list,
    { params },
  )
  return response.data
}

export const getApplicationById = async (id: string): Promise<DriverApplicationDetails> => {
  const response = await api.get<{ data: DriverApplicationDetails }>(
    API_ENDPOINTS.applications.detail(id),
  )
  return response.data.data
}

export const createApplication = async (
  data: Record<string, unknown>,
): Promise<DriverApplicationDetails> => {
  const response = await api.post<{ data: DriverApplicationDetails }>(
    API_ENDPOINTS.applications.create,
    data,
  )
  return response.data.data
}

export const approveApplication = async (
  id: string,
  notes?: string,
): Promise<DriverApplicationDetails> => {
  const response = await api.post<{ data: DriverApplicationDetails }>(
    API_ENDPOINTS.applications.approve(id),
    { ...(notes ? { notes } : {}) },
  )
  return response.data.data
}

export const rejectApplication = async (
  id: string,
  notes?: string,
): Promise<DriverApplicationDetails> => {
  const response = await api.post<{ data: DriverApplicationDetails }>(
    API_ENDPOINTS.applications.reject(id),
    { ...(notes ? { notes } : {}) },
  )
  return response.data.data
}

export const requestApplicationResubmission = async (
  id: string,
  notes?: string,
): Promise<DriverApplicationDetails> => {
  const response = await api.post<{ data: DriverApplicationDetails }>(
    API_ENDPOINTS.applications.requestResubmission(id),
    { ...(notes ? { notes } : {}) },
  )
  return response.data.data
}

export const verifyApplicationDocument = async (
  applicationId: string,
  documentId: string,
  status: 'approved' | 'rejected' | 'pending' | 'reupload_requested',
  comment?: string,
): Promise<DriverApplicationDetails> => {
  if (status === 'pending') {
    return getApplicationById(applicationId)
  }
  const apiStatus = status === 'approved' ? 'VERIFIED' : 'REJECTED'
  const response = await api.post<{ data: DriverApplicationDetails }>(
    API_ENDPOINTS.applications.documentReview(applicationId, documentId),
    {
      status: apiStatus,
      ...(comment || apiStatus === 'REJECTED'
        ? { rejectionReason: comment || 'Document rejected' }
        : {}),
    },
  )
  return response.data.data
}

export const getVehicles = async (
  params?: QueryParams,
): Promise<PaginatedResponse<VehicleEntity>> => {
  const response = await api.get<PaginatedResponse<VehicleEntity>>(API_ENDPOINTS.vehicles.list, {
    params,
  })
  return response.data
}

export const getVehicleById = async (
  id: string,
): Promise<VehicleEntity & { vehicle: NonNullable<DriverDetails['vehicle']>; driver: DriverEntity }> => {
  const response = await api.get<{
    data: VehicleEntity & {
      vehicle: NonNullable<DriverDetails['vehicle']>
      driver: DriverEntity
    }
  }>(API_ENDPOINTS.vehicles.detail(id))
  return response.data.data
}

export const flagVehicleForRenewal = async (
  id: string,
  notes?: string,
): Promise<VehicleEntity & { vehicle: NonNullable<DriverDetails['vehicle']>; driver: DriverEntity }> => {
  const response = await api.post<{
    data: VehicleEntity & {
      vehicle: NonNullable<DriverDetails['vehicle']>
      driver: DriverEntity
    }
  }>(API_ENDPOINTS.vehicles.flagRenewal(id), {
    ...(notes ? { notes } : {}),
  })
  return response.data.data
}

export interface RecentRejectionMeta {
  driverId: string
  driverCode: string
  driverName: string
  reason: string | null
  reviewerId: string | null
  reviewerName: string | null
  timestamp: string | null
}

export interface ApplicationStats {
  total: number
  approved: number
  rejected: number
  pendingReview: number
  /// Sent back to the driver for corrections, awaiting their re-upload.
  resubmissionRequired?: number
  underReview: number
  suspended: number
  blocked: number
  recentRejections: RecentRejectionMeta[]
}

export const getApplicationStats = async (
  params?: OverviewDateFilterParams,
): Promise<ApplicationStats> => {
  const response = await api.get<{ data: ApplicationStats }>(API_ENDPOINTS.applications.stats, {
    params,
  })
  return response.data.data
}

export const getExpiryAlerts = async (): Promise<ExpiryAlertsSummary> => {
  const response = await api.get<{ data: ExpiryAlertsSummary }>(API_ENDPOINTS.drivers.expiryAlerts)
  return response.data.data
}

export const verifyDriverBankAccount = async (
  driverId: string,
  accountId: string,
): Promise<any> => {
  const response = await api.post<{ data: any }>(
    `/admin/drivers/${driverId}/bank-accounts/${accountId}/verify`,
  )
  return response.data.data
}

export const rejectDriverBankAccount = async (
  driverId: string,
  accountId: string,
  reason: string,
): Promise<any> => {
  const response = await api.post<{ data: any }>(
    `/admin/drivers/${driverId}/bank-accounts/${accountId}/reject`,
    { reason },
  )
  return response.data.data
}

export const enableDriverBankPayouts = async (
  driverId: string,
  accountId: string,
): Promise<any> => {
  const response = await api.post<{ data: any }>(
    `/admin/drivers/${driverId}/bank-accounts/${accountId}/enable-payouts`,
  )
  return response.data.data
}

export const disableDriverBankPayouts = async (
  driverId: string,
  accountId: string,
  reason: string,
): Promise<any> => {
  const response = await api.post<{ data: any }>(
    `/admin/drivers/${driverId}/bank-accounts/${accountId}/disable-payouts`,
    { reason },
  )
  return response.data.data
}

