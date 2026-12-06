import { api, API_ENDPOINTS } from '@/infrastructure/api'
import type { QueryParams, PaginatedResponse } from '@/shared/types'
import type { UserEntity, UserDetails, StaffInviteNotificationSummary } from '../types'
import type { UserFormData, UserEditFormData } from '../schemas'

function splitName(name: string): { firstName: string; lastName: string } {
  const trimmed = name.trim()
  const space = trimmed.indexOf(' ')
  if (space === -1) return { firstName: trimmed, lastName: '' }
  return { firstName: trimmed.slice(0, space), lastName: trimmed.slice(space + 1).trim() }
}

export const getUsers = async (params?: QueryParams): Promise<PaginatedResponse<UserEntity>> => {
  const response = await api.get<PaginatedResponse<UserEntity>>(API_ENDPOINTS.users.list, { params })
  return response.data
}

export const getUserById = async (id: string): Promise<UserDetails> => {
  const response = await api.get<{ data: UserDetails }>(API_ENDPOINTS.users.detail(id))
  return response.data.data
}

export const createUser = async (data: UserFormData): Promise<UserEntity> => {
  const { firstName, lastName } = splitName(data.name)
  const payload: Record<string, string> = {
    firstName,
    lastName,
    email: data.email.trim(),
    phoneNumber: data.phone.trim(),
    role: data.role.trim(),
  }
  if (data.password && data.password.trim().length > 0) {
    payload.password = data.password
  }

  const response = await api.post<{
    data: UserEntity
    notification?: StaffInviteNotificationSummary
  }>(API_ENDPOINTS.users.create, payload)

  return {
    ...response.data.data,
    ...(response.data.notification ? { notification: response.data.notification } : {}),
  }
}

export const updateUser = async (id: string, data: UserEditFormData): Promise<UserEntity> => {
  const { firstName, lastName } = splitName(data.name)
  const payload: Record<string, string> = {
    firstName,
    lastName,
    email: data.email.trim(),
    phoneNumber: data.phone.trim(),
    role: data.role.trim(),
  }
  if (data.password && data.password.length > 0) {
    payload.password = data.password
  }

  const response = await api.patch<{ data: UserEntity }>(API_ENDPOINTS.users.update(id), payload)
  return response.data.data
}

export const deleteUser = async (id: string): Promise<void> => {
  await api.delete(API_ENDPOINTS.users.delete(id))
}

export const resendUserInvite = async (id: string): Promise<StaffInviteNotificationSummary> => {
  const response = await api.post<{ data: StaffInviteNotificationSummary }>(
    API_ENDPOINTS.users.resendInvite(id),
  )
  return response.data.data
}

export interface RbacPermission {
  code: string
  resource: string
  action: string
  description: string | null
  locked: boolean
}

export interface RbacRole {
  slug: string
  name: string
  description: string | null
  isSystem: boolean
  editable: boolean
  assignedUsersCount?: number
  permissionCodes: string[]
}

export interface DeleteRbacRoleResult {
  deletedSlug: string
  reassignedUsersCount: number
  reassignedToSlug: string | null
}

export const getAssignableRoles = async (): Promise<RbacRole[]> => {
  const response = await api.get<{ data: RbacRole[] }>(API_ENDPOINTS.users.roles)
  return response.data.data
}

export const getRbacPermissions = async (): Promise<RbacPermission[]> => {
  const response = await api.get<{ data: RbacPermission[] }>(API_ENDPOINTS.rbac.permissions)
  return response.data.data
}

export const getRbacRoles = async (): Promise<RbacRole[]> => {
  const response = await api.get<{ data: RbacRole[] }>(API_ENDPOINTS.rbac.roles)
  return response.data.data
}

export const putRbacRolePermissions = async (
  slug: string,
  permissionCodes: string[],
): Promise<RbacRole> => {
  const response = await api.put<{ data: RbacRole }>(API_ENDPOINTS.rbac.rolePermissions(slug), {
    permissionCodes,
  })
  return response.data.data
}

export const createRbacRole = async (input: {
  name: string
  description?: string
  permissionCodes?: string[]
}): Promise<RbacRole> => {
  const response = await api.post<{ data: RbacRole }>(API_ENDPOINTS.rbac.roles, input)
  return response.data.data
}

export const deleteRbacRole = async (
  slug: string,
  reassignToSlug?: string,
): Promise<DeleteRbacRoleResult> => {
  const response = await api.delete<{ data: DeleteRbacRoleResult }>(
    API_ENDPOINTS.rbac.deleteRole(slug),
    {
      data: reassignToSlug ? { reassignToSlug } : {},
    },
  )
  return response.data.data
}
