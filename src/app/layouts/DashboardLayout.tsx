import React, { useEffect } from 'react'
import { Outlet, Navigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useAuthStore } from '@/store/auth.store'
import { useThemeStore } from '@/store/theme.store'
import { hasPermission, roleDisplayName } from '@/infrastructure/permissions'
import { onUserAccessChanged } from '@/infrastructure/auth/session-refresh'
import { useDashboardRealtime } from '@/modules/dashboard/realtime'
import { useToast } from '@/shared/context/toast'
import { Sidebar } from './Sidebar'
import { Header } from './Header'

export const DashboardLayout: React.FC = () => {
  const { isAuthenticated, user } = useAuthStore()
  const { theme } = useThemeStore()
  const queryClient = useQueryClient()
  const { info } = useToast()

  // Real-time socket connection maintained across all authenticated admin pages
  // so access/role updates arrive instantaneously for any staff role, while
  // dashboard metric rooms subscribe strictly when the user holds room permissions.
  const canSubscribeDashboard =
    hasPermission(user, 'operations:read') ||
    hasPermission(user, 'drivers:read') ||
    hasPermission(user, 'drivers:write') ||
    hasPermission(user, 'finance:read')

  useDashboardRealtime(isAuthenticated, { subscribeDashboard: canSubscribeDashboard })

  useEffect(() => {
    return onUserAccessChanged(({ previousUser, nextUser }) => {
      void queryClient.invalidateQueries()
      const roleChanged = previousUser.role !== nextUser.role
      const nextLabel = roleDisplayName(nextUser.role)
      info(
        roleChanged ? 'Role Updated' : 'Permissions Updated',
        roleChanged
          ? `Your active role is now ${nextLabel}. Navigation and dashboard views have been updated.`
          : `Access permissions for ${nextLabel} have been updated.`,
      )
    })
  }, [queryClient, info])

  // Sync theme class on mount and state changes
  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark')
    } else {
      document.documentElement.classList.remove('dark')
    }
  }, [theme])

  // Protect layout from unauthorized entry
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Sidebar Navigation */}
      <Sidebar />

      {/* Main Panel content wrapper */}
      <div className="flex flex-col flex-1 overflow-hidden min-w-0">
        {/* Global sticky Header bar */}
        <Header />

        {/* Scrollable route page container */}
        <main className="flex-1 overflow-y-auto bg-background relative">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
export default DashboardLayout
