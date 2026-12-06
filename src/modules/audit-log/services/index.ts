import { api, API_ENDPOINTS } from '@/infrastructure/api'
import type { PaginatedResponse, QueryParams } from '@/shared/types'
import type { AuditLogItem, AuditLogQueryParams } from '../types'

interface AuditLogApiItem {
  id: string
  actorId: string | null
  actorName: string | null
  action: string
  entityType: string | null
  entityId: string | null
  summary: string | null
  ipAddress?: string | null
  userAgent?: string | null
  metadata?: unknown
  createdAt: string
}

interface AuditLogApiResponse {
  data: AuditLogApiItem[]
  meta: {
    page: number
    limit: number
    total: number
  }
}

const VALID_AUDIT_ACTIONS = new Set([
  'CREATE',
  'UPDATE',
  'DELETE',
  'LOGIN',
  'LOGOUT',
  'EXPORT',
  'APPROVE',
  'REJECT',
])

function toBoundaryIso(dateStr: string | undefined, endOfDay: boolean): string | undefined {
  if (!dateStr?.trim()) return undefined
  const date = new Date(`${dateStr.trim()}T${endOfDay ? '23:59:59.999' : '00:00:00'}`)
  if (Number.isNaN(date.getTime())) return undefined
  return date.toISOString()
}

const mapAuditLogItem = (row: AuditLogApiItem): AuditLogItem => ({
  id: row.id,
  timestamp: row.createdAt,
  actor: row.actorName ?? row.actorId ?? 'System',
  actorId: row.actorId ?? undefined,
  action: row.action,
  entityId: row.entityId ?? undefined,
  entityType: (row.entityType as AuditLogItem['entityType']) ?? undefined,
  notes: row.summary ?? undefined,
  ipAddress: row.ipAddress ?? undefined,
  userAgent: row.userAgent ?? undefined,
  metadata: row.metadata ?? undefined,
  createdAt: row.createdAt,
  updatedAt: row.createdAt,
})

const getAuditLogs = async (
  params?: QueryParams | AuditLogQueryParams,
): Promise<PaginatedResponse<AuditLogItem>> => {
  const page = Math.max(1, Number(params?.page ?? 1))
  const limit = Math.min(100, Math.max(1, Number(params?.limit ?? 25)))
  const entityType = (params as AuditLogQueryParams | undefined)?.entityType
  const rawAction = (params as AuditLogQueryParams | undefined)?.action?.toUpperCase()
  const action = rawAction && VALID_AUDIT_ACTIONS.has(rawAction) ? rawAction : undefined
  const rawSearch = (params as AuditLogQueryParams | undefined)?.search?.trim()
  const search = rawSearch ? rawSearch.slice(0, 120) : undefined
  const from = toBoundaryIso((params as AuditLogQueryParams | undefined)?.startDate, false)
  const to = toBoundaryIso((params as AuditLogQueryParams | undefined)?.endDate, true)

  const response = await api.get<AuditLogApiResponse>(API_ENDPOINTS.audit.logs, {
    params: {
      page,
      limit,
      ...(entityType && entityType !== 'all' ? { entityType } : {}),
      ...(action ? { action } : {}),
      ...(search ? { search } : {}),
      ...(from ? { from } : {}),
      ...(to ? { to } : {}),
    },
  })

  const { data, meta } = response.data
  const totalPages = Math.max(1, Math.ceil(meta.total / Math.max(1, meta.limit)))

  return {
    data: data.map(mapAuditLogItem),
    meta: {
      currentPage: meta.page,
      totalPages,
      pageSize: meta.limit,
      totalCount: meta.total,
    },
  }
}

export const AuditLogService = {
  getAuditLogs,
}

export default AuditLogService
