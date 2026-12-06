import type { BaseEntity, QueryParams } from '@/shared/types'

export type AuditActionType =
  | 'CREATE'
  | 'UPDATE'
  | 'DELETE'
  | 'LOGIN'
  | 'LOGOUT'
  | 'EXPORT'
  | 'APPROVE'
  | 'REJECT'

export type AuditEntityCategory =
  | 'driver'
  | 'rider'
  | 'vehicle'
  | 'fare_config'
  | 'payment'
  | 'sos'
  | 'staff_user'

export interface AuditLogItem extends BaseEntity {
  timestamp: string
  actor: string
  actorId?: string
  action: AuditActionType | string
  entityId?: string
  entityType?: AuditEntityCategory | string
  notes?: string
  ipAddress?: string
  userAgent?: string
  metadata?: unknown
}

export interface AuditLogQueryParams extends QueryParams {
  entityType?: string
  action?: string
  startDate?: string
  endDate?: string
  search?: string
}
