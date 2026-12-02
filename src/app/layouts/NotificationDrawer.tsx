import React from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle,
  Bell,
  CheckCheck,
  Clock,
  ExternalLink,
  RefreshCw,
  ShieldAlert,
  X,
} from 'lucide-react'
import { api, API_ENDPOINTS } from '@/infrastructure/api'
import { hasPermission } from '@/infrastructure/permissions'
import { useAuthStore } from '@/store/auth.store'
import { useTranslation } from '@/store/i18n.store'
import { cn } from '@/shared/utils'

export interface InboxNotificationItem {
  id: string
  eventKey: string | null
  category: string
  priority: string
  title: string | null
  body: string | null
  data: Record<string, unknown> | null
  referenceType: string | null
  referenceId: string | null
  createdAt: string
  readAt: string | null
  unread: boolean
}

export interface LiveOpsAlertItem {
  id: string
  type: 'LONG_WAIT' | 'SEARCHING_DELAY' | 'NO_DRIVERS' | 'CANCELLATION_SPIKE'
  severity: 'LOW' | 'MEDIUM' | 'HIGH'
  title: string
  message: string
  entityId?: string
  entityType?: 'ride' | 'driver' | 'request'
  timestamp: string
}

export const notificationKeys = {
  all: ['notifications'] as const,
  unreadCount: () => [...notificationKeys.all, 'unread-count'] as const,
  inbox: () => [...notificationKeys.all, 'inbox'] as const,
  opsAlerts: () => [...notificationKeys.all, 'ops-alerts'] as const,
}

export function useNotificationSummary() {
  const { isAuthenticated, user } = useAuthStore()
  const canReadOps = hasPermission(user, 'operations:read')

  const unreadQuery = useQuery({
    queryKey: notificationKeys.unreadCount(),
    queryFn: async (): Promise<number> => {
      const res = await api.get<{ data: { unreadCount: number } }>(
        API_ENDPOINTS.notifications.unreadCount,
      )
      return res.data.data?.unreadCount ?? 0
    },
    enabled: isAuthenticated && Boolean(user),
    staleTime: 30_000,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
  })

  const opsAlertsQuery = useQuery({
    queryKey: notificationKeys.opsAlerts(),
    queryFn: async (): Promise<LiveOpsAlertItem[]> => {
      const res = await api.get<{ data: LiveOpsAlertItem[] }>(API_ENDPOINTS.operations.liveAlerts)
      return Array.isArray(res.data.data) ? res.data.data : []
    },
    enabled: isAuthenticated && canReadOps,
    staleTime: 30_000,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
  })

  const inboxUnread = unreadQuery.data ?? 0
  const alertsCount = canReadOps ? (opsAlertsQuery.data?.length ?? 0) : 0

  return {
    inboxUnread,
    alertsCount,
    totalBadgeCount: inboxUnread + alertsCount,
    opsAlerts: opsAlertsQuery.data ?? [],
    isLoadingOpsAlerts: opsAlertsQuery.isLoading,
    refetchAll: () => Promise.all([unreadQuery.refetch(), canReadOps ? opsAlertsQuery.refetch() : Promise.resolve()]),
  }
}

function resolveNotificationTarget(item: InboxNotificationItem): string {
  const refType = (item.referenceType ?? '').toLowerCase()
  const refId = item.referenceId
  if (refType.includes('ride') && refId) return `/operations/rides/${refId}`
  if (refType.includes('ride')) return '/operations/ride-monitor'
  if (refType.includes('application') && refId) return `/driver-management/applications/${refId}`
  if (refType.includes('driver') && refId) return `/driver-management/drivers/${refId}`
  if (refType.includes('driver')) return '/driver-management/drivers'
  if (refType.includes('payment') || refType.includes('settlement') || refType.includes('refund')) {
    return '/financial-operations'
  }
  return '/dashboard'
}

function resolveAlertTarget(alert: LiveOpsAlertItem): string {
  if (alert.entityType === 'ride' && alert.entityId) return `/operations/rides/${alert.entityId}`
  if (alert.entityType === 'request') return '/operations/dispatch'
  if (alert.entityType === 'driver' && alert.entityId) return `/driver-management/drivers/${alert.entityId}`
  return '/operations/live-dashboard'
}

function formatRelativeTime(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 1000))
  if (diffSec < 60) return 'Just now'
  const min = Math.floor(diffSec / 60)
  if (min < 60) return `${min}m ago`
  const hr = Math.floor(min / 60)
  if (hr < 24) return `${hr}h ago`
  return `${Math.floor(hr / 24)}d ago`
}

interface NotificationDrawerProps {
  isOpen: boolean
  onClose: () => void
  opsAlerts: LiveOpsAlertItem[]
  onRefreshSummary: () => void
}

export const NotificationDrawer: React.FC<NotificationDrawerProps> = ({
  isOpen,
  onClose,
  opsAlerts,
  onRefreshSummary,
}) => {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  const { isAuthenticated, user } = useAuthStore()

  const inboxQuery = useQuery({
    queryKey: notificationKeys.inbox(),
    queryFn: async (): Promise<InboxNotificationItem[]> => {
      const res = await api.get<{ data: { items: InboxNotificationItem[] } }>(
        API_ENDPOINTS.notifications.list,
        { params: { limit: 25 } },
      )
      return res.data.data?.items ?? []
    },
    enabled: isOpen && isAuthenticated && Boolean(user),
    staleTime: 15_000,
  })

  const markReadMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.post(API_ENDPOINTS.notifications.markRead(id), {})
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: notificationKeys.all })
      onRefreshSummary()
    },
  })

  const markAllReadMutation = useMutation({
    mutationFn: async () => {
      await api.post(API_ENDPOINTS.notifications.markAllRead, {})
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: notificationKeys.all })
      onRefreshSummary()
    },
  })

  if (!isOpen) return null

  const items = inboxQuery.data ?? []
  const hasUnread = items.some((i) => i.unread)

  const handleOpenInboxItem = (item: InboxNotificationItem) => {
    if (item.unread) {
      markReadMutation.mutate(item.id)
    }
    const target = resolveNotificationTarget(item)
    onClose()
    navigate(target)
  }

  const handleOpenAlert = (alert: LiveOpsAlertItem) => {
    const target = resolveAlertTarget(alert)
    onClose()
    navigate(target)
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-slate-900/35 dark:bg-black/55 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        role="dialog"
        aria-label={t('notifications.title')}
        className="relative z-10 w-full max-w-md h-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col"
      >
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#1F2B6D] text-white flex items-center justify-center shadow-xs">
              <Bell className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                {t('notifications.title')}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {items.filter((i) => i.unread).length} unread · {opsAlerts.length} alerts
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {hasUnread && (
              <button
                type="button"
                onClick={() => markAllReadMutation.mutate()}
                disabled={markAllReadMutation.isPending}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-[#1F2B6D] dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition-colors cursor-pointer disabled:opacity-50"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                {t('notifications.markAllRead')}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                void inboxQuery.refetch()
                onRefreshSummary()
              }}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Refresh notifications"
            >
              <RefreshCw className={cn('w-4 h-4', inboxQuery.isFetching && 'animate-spin')} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Close notifications panel"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          {opsAlerts.length > 0 && (
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {t('notifications.opsAlerts')}
                </h3>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900">
                  {opsAlerts.length}
                </span>
              </div>
              <div className="space-y-2">
                {opsAlerts.map((alert) => {
                  const high = alert.severity === 'HIGH'
                  return (
                    <button
                      key={alert.id}
                      type="button"
                      onClick={() => handleOpenAlert(alert)}
                      className={cn(
                        'w-full text-left p-3 rounded-xl border transition-all cursor-pointer flex items-start gap-3',
                        high
                          ? 'bg-rose-50/70 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900/70 hover:bg-rose-50 dark:hover:bg-rose-950/35'
                          : 'bg-amber-50/60 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900/70 hover:bg-amber-50 dark:hover:bg-amber-950/35',
                      )}
                    >
                      <div
                        className={cn(
                          'w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 text-white mt-0.5',
                          high ? 'bg-rose-600' : 'bg-amber-500',
                        )}
                      >
                        {high ? <ShieldAlert className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {alert.title}
                          </span>
                          <span className="text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-1 flex-shrink-0">
                            <Clock className="w-3 h-3" />
                            {formatRelativeTime(alert.timestamp)}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                          {alert.message}
                        </p>
                      </div>
                      <ExternalLink className="w-3.5 h-3.5 text-slate-400 flex-shrink-0 mt-1" />
                    </button>
                  )
                })}
              </div>
            </section>
          )}

          <section className="space-y-2.5">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {t('notifications.inbox')}
            </h3>

            {inboxQuery.isLoading ? (
              <div className="space-y-2.5">
                {[1, 2, 3].map((k) => (
                  <div
                    key={k}
                    className="h-16 rounded-xl bg-slate-100 dark:bg-slate-800/60 animate-pulse"
                  />
                ))}
              </div>
            ) : inboxQuery.isError ? (
              <div className="p-4 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/50 dark:bg-rose-950/20 text-center space-y-2">
                <p className="text-xs font-medium text-rose-700 dark:text-rose-300">
                  {t('notifications.error')}
                </p>
                <button
                  type="button"
                  onClick={() => void inboxQuery.refetch()}
                  className="text-xs font-bold text-[#1F2B6D] dark:text-indigo-300 underline cursor-pointer"
                >
                  {t('notifications.retry')}
                </button>
              </div>
            ) : items.length === 0 ? (
              <div className="p-6 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-center">
                <Bell className="w-6 h-6 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {opsAlerts.length === 0 ? t('notifications.empty') : 'No personal inbox messages.'}
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {items.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleOpenInboxItem(item)}
                    className={cn(
                      'w-full text-left p-3 rounded-xl border transition-all cursor-pointer flex items-start gap-3',
                      item.unread
                        ? 'bg-[#1F2B6D]/[0.04] dark:bg-indigo-950/30 border-[#1F2B6D]/25 dark:border-indigo-700/60 hover:bg-[#1F2B6D]/[0.08]'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60',
                    )}
                  >
                    <span
                      className={cn(
                        'w-2 h-2 rounded-full mt-1.5 flex-shrink-0',
                        item.unread ? 'bg-[#1F2B6D] dark:bg-indigo-400' : 'bg-slate-300 dark:bg-slate-600',
                      )}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {item.title || item.category}
                        </span>
                        <span className="text-[10px] text-slate-500 dark:text-slate-400 flex-shrink-0">
                          {formatRelativeTime(item.createdAt)}
                        </span>
                      </div>
                      {item.body && (
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 line-clamp-2">
                          {item.body}
                        </p>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      </aside>
    </div>
  )
}

export default NotificationDrawer
