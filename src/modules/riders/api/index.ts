import { api, API_ENDPOINTS } from '@/infrastructure/api'
import type { QueryParams } from '@/shared/types'
import type {
  RiderDetails,
  RiderDetailQueryParams,
  RiderDeletionRequestsQuery,
  RiderDeletionRequestsResponse,
  RiderListResponse,
  RiderOverviewDto,
} from '../types'

function sanitizeDateParams(params?: RiderDetailQueryParams) {
  if (!params || (!params.startDate && !params.endDate)) return undefined
  return {
    ...(params.startDate ? { startDate: params.startDate } : {}),
    ...(params.endDate ? { endDate: params.endDate } : {}),
  }
}

export const getRidersOverview = async (
  params?: RiderDetailQueryParams,
): Promise<RiderOverviewDto> => {
  const cleanedParams = sanitizeDateParams(params)
  const response = await api.get<{ data: RiderOverviewDto }>(
    API_ENDPOINTS.riders.overview,
    cleanedParams ? { params: cleanedParams } : undefined,
  )
  return response.data.data
}

export const getRiderDeletionRequests = async (
  params?: RiderDeletionRequestsQuery,
): Promise<RiderDeletionRequestsResponse> => {
  const response = await api.get<RiderDeletionRequestsResponse>(
    API_ENDPOINTS.riders.deletionRequests,
    params ? { params } : undefined,
  )
  return response.data
}

export const getRiders = async (params?: QueryParams): Promise<RiderListResponse> => {
  const response = await api.get<RiderListResponse>(API_ENDPOINTS.riders.list, {
    params,
  })
  return response.data
}

export const getRiderById = async (
  id: string,
  params?: RiderDetailQueryParams,
): Promise<RiderDetails> => {
  const cleanedParams = sanitizeDateParams(params)
  const response = await api.get<{ data: RiderDetails }>(
    API_ENDPOINTS.riders.detail(id),
    cleanedParams ? { params: cleanedParams } : undefined,
  )
  return response.data.data
}

export const suspendRider = async (id: string, notes?: string): Promise<RiderDetails> => {
  const response = await api.post<{ data: RiderDetails }>(API_ENDPOINTS.riders.suspend(id), {
    ...(notes ? { notes } : {}),
  })
  return response.data.data
}

export const blockRider = async (id: string, notes?: string): Promise<RiderDetails> => {
  const response = await api.post<{ data: RiderDetails }>(API_ENDPOINTS.riders.block(id), {
    ...(notes ? { notes } : {}),
  })
  return response.data.data
}

export const activateRider = async (id: string, notes?: string): Promise<RiderDetails> => {
  const response = await api.post<{ data: RiderDetails }>(API_ENDPOINTS.riders.activate(id), {
    ...(notes ? { notes } : {}),
  })
  return response.data.data
}
