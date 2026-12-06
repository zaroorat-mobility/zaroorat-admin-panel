import { useQuery } from '@tanstack/react-query'
import type { QueryParams } from '@/shared/types'
import { AuditLogService } from '../services'

export const useAuditLogs = (params?: QueryParams, options?: { enabled?: boolean }) => {
  return useQuery({
    queryKey: ['audit-log', 'list', params],
    queryFn: () => AuditLogService.getAuditLogs(params),
    enabled: options?.enabled ?? true,
  })
}
