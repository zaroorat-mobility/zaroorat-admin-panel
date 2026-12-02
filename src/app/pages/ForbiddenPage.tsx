import React, { useEffect, useRef } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { hasPermission, hasRole, roleDisplayName } from '@/infrastructure/permissions'
import { useAuthStore, type User } from '@/store/auth.store'

interface ForbiddenRouteState {
  from?: { pathname?: string; search?: string }
  requiredPermission?: string
  allowedRoles?: User['role'][]
}

export const ForbiddenPage: React.FC = () => {
  const location = useLocation()
  const navigate = useNavigate()
  const user = useAuthStore((state) => state.user)
  const routeState = (location.state as ForbiddenRouteState | null) ?? null
  const initialSignatureRef = useRef<string | null>(null)

  const currentSignature = user
    ? `${user.role}:${[...(user.permissions ?? [])].sort().join(',')}`
    : null

  if (initialSignatureRef.current === null && currentSignature !== null) {
    initialSignatureRef.current = currentSignature
  }

  useEffect(() => {
    if (!user || !currentSignature) return

    const canAccessSource =
      Boolean(routeState?.from?.pathname) &&
      routeState?.from?.pathname !== '/forbidden' &&
      (!routeState?.requiredPermission || hasPermission(user, routeState.requiredPermission)) &&
      (!routeState?.allowedRoles || hasRole(user, routeState.allowedRoles))

    if (canAccessSource && routeState?.from?.pathname) {
      navigate(`${routeState.from.pathname}${routeState.from.search ?? ''}`, { replace: true })
      return
    }

    if (initialSignatureRef.current && currentSignature !== initialSignatureRef.current) {
      navigate('/dashboard', { replace: true })
    }
  }, [user, currentSignature, routeState, navigate])

  return (
    <PageWrapper>
      <div className="max-w-lg mt-16 space-y-3 text-left">
        <h1 className="text-xl font-semibold text-foreground">You do not have access to this area</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          {user?.role ? `Your current role (${roleDisplayName(user.role)}) ` : 'Your role '}
          is missing the permission this page needs. Ask a system admin to grant it from Roles &
          Permissions.
        </p>
        <Link to="/dashboard" className="inline-block text-sm font-semibold text-[#1F2B6D] dark:text-blue-400">
          Back to dashboard
        </Link>
      </div>
    </PageWrapper>
  )
}

export default ForbiddenPage
