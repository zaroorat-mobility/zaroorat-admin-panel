import * as api from '../api'
import type { QueryParams } from '@/shared/types'
import type { RiderDeletionRequestsQuery, RiderDetailQueryParams } from '../types'

export const RiderManagementService = {
  getOverview: (params?: RiderDetailQueryParams) => api.getRidersOverview(params),
  getDeletionRequests: (params?: RiderDeletionRequestsQuery) => api.getRiderDeletionRequests(params),
  getRiders: (params?: QueryParams) => api.getRiders(params),
  getRiderById: (id: string, params?: RiderDetailQueryParams) => api.getRiderById(id, params),
  suspendRider: (id: string, notes?: string) => api.suspendRider(id, notes),
  blockRider: (id: string, notes?: string) => api.blockRider(id, notes),
  activateRider: (id: string, notes?: string) => api.activateRider(id, notes),
}

export default RiderManagementService
