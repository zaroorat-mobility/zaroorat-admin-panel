import React from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuthStore, type User } from '@/store/auth.store'
import { checkRole, checkPermission } from '@/infrastructure/permissions'

interface GuardProps {
  children: React.ReactNode
}

/**
 * Route protection wrapper requiring active session authentication
 */
export const AuthGuard: React.FC<GuardProps> = ({ children }) => {
  const { isAuthenticated } = useAuthStore()
  const location = useLocation()

  if (!isAuthenticated) {
    // Redirect to login but save the current state for backward navigation
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  return <>{children}</>
}

/**
 * Guest-only page guard (e.g. login, forgot password) redirecting logged-in admins to home
 */
export const GuestGuard: React.FC<GuardProps> = ({ children }) => {
  const { isAuthenticated } = useAuthStore()
  const location = useLocation()
  const from = (location.state as { from?: { pathname?: string; search?: string } } | null)?.from
  const redirectTarget =
    from?.pathname && from.pathname !== '/login'
      ? `${from.pathname}${from.search ?? ''}`
      : '/dashboard'

  if (isAuthenticated) {
    return <Navigate to={redirectTarget} replace />
  }

  return <>{children}</>
}

interface RoleGuardProps extends GuardProps {
  allowedRoles?: User['role'][]
  requiredPermission?: string
  fallbackPath?: string
}

/**
 * Permission/role guard. Missing permission is treated as forbidden, not a crash.
 */
export const RoleGuard: React.FC<RoleGuardProps> = ({
  children,
  allowedRoles,
  requiredPermission,
  fallbackPath = '/forbidden',
}) => {
  const { isAuthenticated, user } = useAuthStore()
  const location = useLocation()

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  if (!user) {
    return (
      <div className="flex min-h-[240px] items-center justify-center p-6 text-xs text-slate-500 dark:text-slate-400">
        Verifying session…
      </div>
    )
  }

  if (allowedRoles && !checkRole(user, allowedRoles)) {
    return (
      <Navigate
        to={fallbackPath}
        state={{ from: location, allowedRoles, requiredPermission }}
        replace
      />
    )
  }

  if (requiredPermission && !checkPermission(user, requiredPermission)) {
    return (
      <Navigate
        to={fallbackPath}
        state={{ from: location, allowedRoles, requiredPermission }}
        replace
      />
    )
  }

  return <>{children}</>
}

export const RequirePermission = RoleGuard
