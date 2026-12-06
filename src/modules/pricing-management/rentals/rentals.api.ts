import { api, API_ENDPOINTS } from '@/infrastructure/api'
import type {
  CreateRentalFareInput,
  CreateRentalPackageInput,
  RentalFareDto,
  RentalPackageDto,
  RentalPackageListResult,
  UpdateRentalFareInput,
  UpdateRentalPackageInput,
} from './types'

export const getRentalPackages = async (params?: {
  cityCode?: string
  status?: 'all' | 'active' | 'inactive'
  search?: string
}): Promise<RentalPackageListResult> => {
  const response = await api.get<{ data: RentalPackageListResult }>(
    API_ENDPOINTS.rentals.packages,
    { params },
  )
  return response.data.data
}

export const createRentalPackage = async (
  input: CreateRentalPackageInput,
): Promise<RentalPackageDto> => {
  const response = await api.post<{ data: RentalPackageDto }>(
    API_ENDPOINTS.rentals.packages,
    {
      ...input,
      code: input.code.trim().toUpperCase(),
      name: input.name.trim(),
      cityCode: input.cityCode.trim().toUpperCase() || 'GLOBAL',
      description: input.description?.trim() ? input.description.trim() : null,
    },
  )
  return response.data.data
}

export const updateRentalPackage = async (
  id: string,
  updates: UpdateRentalPackageInput,
): Promise<RentalPackageDto> => {
  const payload: Record<string, unknown> = { ...updates }
  if (typeof payload.code === 'string') payload.code = payload.code.trim().toUpperCase()
  if (typeof payload.name === 'string') payload.name = payload.name.trim()
  if (typeof payload.cityCode === 'string') {
    payload.cityCode = payload.cityCode.trim().toUpperCase() || 'GLOBAL'
  }
  if ('description' in payload && typeof payload.description === 'string') {
    payload.description = payload.description.trim() || null
  }
  const response = await api.patch<{ data: RentalPackageDto }>(
    API_ENDPOINTS.rentals.packageDetail(id),
    payload,
  )
  return response.data.data
}

export const deleteRentalPackage = async (id: string): Promise<void> => {
  await api.delete(API_ENDPOINTS.rentals.packageDetail(id))
}

export const createRentalFare = async (
  input: CreateRentalFareInput,
): Promise<RentalFareDto> => {
  const response = await api.post<{ data: RentalFareDto }>(
    API_ENDPOINTS.rentals.fares,
    {
      ...input,
      cityCode: input.cityCode.trim().toUpperCase() || 'GLOBAL',
      serviceZoneId: input.serviceZoneId ? input.serviceZoneId : null,
    },
  )
  return response.data.data
}

export const updateRentalFare = async (
  id: string,
  updates: UpdateRentalFareInput,
): Promise<RentalFareDto> => {
  const payload: Record<string, unknown> = { ...updates }
  if (typeof payload.cityCode === 'string') {
    payload.cityCode = payload.cityCode.trim().toUpperCase() || 'GLOBAL'
  }
  if ('serviceZoneId' in payload && !payload.serviceZoneId) {
    payload.serviceZoneId = null
  }
  const response = await api.patch<{ data: RentalFareDto }>(
    API_ENDPOINTS.rentals.fareDetail(id),
    payload,
  )
  return response.data.data
}

export const deleteRentalFare = async (id: string): Promise<void> => {
  await api.delete(API_ENDPOINTS.rentals.fareDetail(id))
}
