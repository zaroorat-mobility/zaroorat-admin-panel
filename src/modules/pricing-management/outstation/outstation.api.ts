import { api, API_ENDPOINTS } from '@/infrastructure/api'
import type {
  CreateOutstationPlanInput,
  OutstationPlanDto,
  OutstationPlanListResult,
  UpdateOutstationPlanInput,
} from './types'

function sanitizePlanPayload<T extends Record<string, unknown>>(raw: T): T {
  const payload: Record<string, unknown> = { ...raw }
  if (typeof payload.code === 'string') {
    payload.code = payload.code.trim().toUpperCase()
  }
  if (typeof payload.name === 'string') {
    payload.name = payload.name.trim()
  }
  if (typeof payload.originCityCode === 'string') {
    payload.originCityCode = payload.originCityCode.trim().toUpperCase() || 'GLOBAL'
  }
  if ('description' in payload && typeof payload.description === 'string') {
    payload.description = payload.description.trim() || null
  }
  if ('destinationCityName' in payload && typeof payload.destinationCityName === 'string') {
    payload.destinationCityName = payload.destinationCityName.trim() || null
  }
  if ('statePermitNote' in payload && typeof payload.statePermitNote === 'string') {
    payload.statePermitNote = payload.statePermitNote.trim() || null
  }
  if ('serviceZoneId' in payload && !payload.serviceZoneId) {
    payload.serviceZoneId = null
  }
  return payload as T
}

export const getOutstationPlans = async (params?: {
  originCityCode?: string
  vehicleTypeId?: string
  status?: 'all' | 'active' | 'inactive'
  search?: string
}): Promise<OutstationPlanListResult> => {
  const response = await api.get<{ data: OutstationPlanListResult }>(
    API_ENDPOINTS.outstation.plans,
    { params },
  )
  return response.data.data
}

export const createOutstationPlan = async (
  input: CreateOutstationPlanInput,
): Promise<OutstationPlanDto> => {
  const response = await api.post<{ data: OutstationPlanDto }>(
    API_ENDPOINTS.outstation.plans,
    sanitizePlanPayload(input as unknown as Record<string, unknown>),
  )
  return response.data.data
}

export const updateOutstationPlan = async (
  id: string,
  updates: UpdateOutstationPlanInput,
): Promise<OutstationPlanDto> => {
  const response = await api.patch<{ data: OutstationPlanDto }>(
    API_ENDPOINTS.outstation.planDetail(id),
    sanitizePlanPayload(updates as unknown as Record<string, unknown>),
  )
  return response.data.data
}

export const deleteOutstationPlan = async (id: string): Promise<void> => {
  await api.delete(API_ENDPOINTS.outstation.planDetail(id))
}
