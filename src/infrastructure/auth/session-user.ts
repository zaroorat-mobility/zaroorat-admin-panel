import type { AdminRole, User } from '@/store/auth.store'

export interface SessionUserInput {
  id: string
  roles: string[]
  permissions?: string[]
  email?: string | null
  phoneNumber?: string
  name?: string | null
}

export function mapRole(roles: string[]): AdminRole {
  if (roles.includes('system_admin')) return 'system_admin'
  if (roles.includes('admin')) return 'admin'
  if (roles.includes('support')) return 'support'
  if (roles.includes('finance')) return 'finance'
  const customStaff = roles.find((slug) => slug !== 'customer' && slug !== 'driver')
  return customStaff || 'admin'
}

export function toSessionUser(payload: SessionUserInput): User {
  return {
    id: payload.id,
    name: payload.name?.trim() || payload.email || payload.phoneNumber || 'Staff',
    email: payload.email || payload.phoneNumber || '',
    role: mapRole(payload.roles),
    roles: payload.roles,
    permissions: payload.permissions ?? [],
  }
}
