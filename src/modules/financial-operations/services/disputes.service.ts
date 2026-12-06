import { api, API_ENDPOINTS } from '@/infrastructure/api'
import type { QueryParams, PaginatedResponse } from '@/shared/types'
import type {
  PaymentDispute,
  GatewayChargeback,
  DisputeDepartment,
  DisputeStatus,
  DisputeResolutionType,
} from '../types'

const getDisputes = async (params?: QueryParams): Promise<PaginatedResponse<PaymentDispute>> => {
  const response = await api.get<PaginatedResponse<PaymentDispute>>(API_ENDPOINTS.finance.disputes, {
    params,
  })
  return response.data
}

const getDisputeById = async (id: string): Promise<PaymentDispute> => {
  const response = await api.get<{ data: PaymentDispute }>(API_ENDPOINTS.finance.dispute(id))
  return response.data.data
}

const createDispute = async (
  data: Omit<PaymentDispute, 'id' | 'createdAt' | 'updatedAt' | 'version' | 'timeline'>,
): Promise<PaymentDispute> => {
  const response = await api.post<{ data: PaymentDispute }>(API_ENDPOINTS.finance.disputes, {
    rideId: data.rideId,
    complaintId: data.complaintId,
    type: data.type,
    riderId: data.riderId,
    riderName: data.riderName,
    driverId: data.driverId,
    driverName: data.driverName,
    amount: data.amount,
    requestedAmount: data.requestedAmount,
    reason: data.reason,
    ...(data.concernedDepartment ? { concernedDepartment: data.concernedDepartment } : {}),
  })
  return response.data.data
}

const assignDispute = async (
  id: string,
  agentName: string,
  concernedDepartment?: DisputeDepartment,
): Promise<PaymentDispute> => {
  const response = await api.post<{ data: PaymentDispute }>(API_ENDPOINTS.finance.disputeAssign(id), {
    agentName,
    ...(concernedDepartment ? { concernedDepartment } : {}),
  })
  return response.data.data
}

const assignDepartment = async (
  id: string,
  concernedDepartment: DisputeDepartment,
  notes?: string,
): Promise<PaymentDispute> => {
  const response = await api.post<{ data: PaymentDispute }>(
    API_ENDPOINTS.finance.disputeDepartment(id),
    { concernedDepartment, ...(notes ? { notes } : {}) },
  )
  return response.data.data
}

const updateDisputeStatus = async (
  id: string,
  status: DisputeStatus,
  notes?: string,
): Promise<PaymentDispute> => {
  const response = await api.post<{ data: PaymentDispute }>(
    API_ENDPOINTS.finance.disputeStatus(id),
    { status, notes },
  )
  return response.data.data
}

const resolveDispute = async (
  id: string,
  resolutionType: DisputeResolutionType,
  notes: string,
  adjustmentAmount?: number,
): Promise<PaymentDispute> => {
  const response = await api.post<{ data: PaymentDispute }>(
    API_ENDPOINTS.finance.disputeResolve(id),
    {
      resolutionType,
      resolutionNotes: notes,
      adjustmentAmount,
    },
  )
  return response.data.data
}

const closeDispute = async (id: string, notes?: string): Promise<PaymentDispute> => {
  const response = await api.post<{ data: PaymentDispute }>(API_ENDPOINTS.finance.disputeClose(id), {
    notes,
  })
  return response.data.data
}

const getChargebacks = async (params?: QueryParams): Promise<PaginatedResponse<GatewayChargeback>> => {
  const response = await api.get<PaginatedResponse<GatewayChargeback>>(
    API_ENDPOINTS.finance.chargebacks,
    { params },
  )
  return response.data
}

export const FinancialService = {
  getDisputes,
  getChargebacks,
  getDisputeById,
  createDispute,
  assignDispute,
  assignDepartment,
  updateDisputeStatus,
  resolveDispute,
  closeDispute,
}

export default FinancialService
