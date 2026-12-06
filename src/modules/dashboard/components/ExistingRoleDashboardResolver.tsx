import React, { Suspense, lazy, useMemo, useState } from 'react'
import {
  Activity,
  Bell,
  Car,
  Compass,
  FileWarning,
  Gift,
  Globe2,
  Landmark,
  LifeBuoy,
  RefreshCw,
  Settings,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Tag,
  UserCheck,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { hasPermission, roleDisplayName } from '@/infrastructure/permissions'
import { PillTabs, type ExecutiveTabItem } from '@/shared/components/executive/ExecutiveTabs'
import type { User } from '@/store/auth.store'
import { KpiSkeletonGrid } from './DashboardSkeletons'
import { RoleModulesSection } from './RoleModulesSection'

const DriverManagementOverviewPage = lazy(
  () => import('@/modules/driver-management/pages/overview/DriverManagementOverviewPage'),
)
const DocumentControllerPage = lazy(
  () => import('@/modules/document-controller/pages/DocumentControllerPage'),
)
const VehiclesListPage = lazy(
  () => import('@/modules/driver-management/pages/vehicles/VehiclesListPage'),
)
const FinancialDashboardPage = lazy(
  () => import('@/modules/financial-operations/dashboard/pages/FinancialDashboardPage'),
)
const PricingDashboardPage = lazy(
  () => import('@/modules/pricing-management/dashboard/pages/PricingDashboardPage'),
)
const GeographicDashboardPage = lazy(
  () => import('@/modules/geographic-management/pages/GeographicDashboardPage'),
)
const ComplaintsListPage = lazy(
  () => import('@/modules/operations/complaints/pages/ComplaintsListPage'),
)
const SafetyCenterPage = lazy(
  () => import('@/modules/operations/safety-center/pages/SafetyCenterPage'),
)
const RidersListPage = lazy(() => import('@/modules/riders/pages/RidersListPage'))
const PromoReportsPage = lazy(
  () => import('@/modules/promotions-management/reports/pages/PromoReportsPage'),
)
const ProgramsListPage = lazy(
  () => import('@/modules/referral-management/programs/pages/ProgramsListPage'),
)
const DeliveryHistoryPage = lazy(
  () => import('@/modules/communications/pages/DeliveryHistoryPage'),
)
const HealthPage = lazy(() => import('@/modules/platform/monitoring/pages/HealthPage'))
const QueuesOverviewPage = lazy(() => import('@/modules/platform/jobs/pages/QueuesOverviewPage'))
const IntegrationsOverviewPage = lazy(
  () => import('@/modules/platform/system-settings/integrations/pages/IntegrationsOverviewPage'),
)
const SessionsPage = lazy(() => import('@/modules/platform/security/pages/SessionsPage'))
const AuditLogPage = lazy(() => import('@/modules/audit-log/pages/AuditLogPage'))
const UsersListPage = lazy(() => import('@/modules/users/pages/UsersListPage'))
const RoleAccessPage = lazy(() => import('@/modules/users/pages/RoleAccessPage'))

export type ExistingDashboardKey =
  | 'drivers'
  | 'documents'
  | 'vehicles'
  | 'finance'
  | 'pricing'
  | 'geography'
  | 'support'
  | 'safety'
  | 'riders'
  | 'campaigns'
  | 'referrals'
  | 'communications'
  | 'monitoring'
  | 'jobs'
  | 'settings'
  | 'security'
  | 'audit'
  | 'staff'
  | 'rbac'

interface DashboardEntrySpec {
  id: ExistingDashboardKey
  label: string
  icon: LucideIcon
  needsPageWrapper?: boolean
  render: () => React.ReactNode
}

const LoadingFallback: React.FC = () => (
  <div data-testid="role-dashboard-loading">
    <PageWrapper className="max-w-[1720px] w-full">
      <KpiSkeletonGrid count={4} columns="grid-cols-1 sm:grid-cols-2 lg:grid-cols-4" />
    </PageWrapper>
  </div>
)

export function getGrantedExistingDashboards(user: User | null): DashboardEntrySpec[] {
  const entries: DashboardEntrySpec[] = []

  if (hasPermission(user, 'drivers:read')) {
    entries.push({
      id: 'drivers',
      label: 'Driver Overview',
      icon: UserCheck,
      render: () => <DriverManagementOverviewPage />,
    })
  } else if (hasPermission(user, 'documents:read')) {
    entries.push({
      id: 'documents',
      label: 'Document Compliance',
      icon: FileWarning,
      render: () => <DocumentControllerPage />,
    })
  }

  if (hasPermission(user, 'vehicles:read') && !hasPermission(user, 'drivers:read')) {
    entries.push({
      id: 'vehicles',
      label: 'Vehicles & Fleet',
      icon: Car,
      render: () => <VehiclesListPage />,
    })
  }

  if (hasPermission(user, 'pricing:read')) {
    entries.push({
      id: 'pricing',
      label: 'Pricing Dashboard',
      icon: Compass,
      render: () => <PricingDashboardPage />,
    })
  }

  if (hasPermission(user, 'geography:read')) {
    entries.push({
      id: 'geography',
      label: 'Geographic Coverage',
      icon: Globe2,
      render: () => <GeographicDashboardPage />,
    })
  }

  if (hasPermission(user, 'support:read')) {
    entries.push({
      id: 'support',
      label: 'Support & Complaints',
      icon: LifeBuoy,
      render: () => <ComplaintsListPage />,
    })
  }

  if (hasPermission(user, 'safety:read')) {
    entries.push({
      id: 'safety',
      label: 'Safety Center',
      icon: ShieldAlert,
      render: () => <SafetyCenterPage />,
    })
  }

  if (hasPermission(user, 'riders:read')) {
    entries.push({
      id: 'riders',
      label: 'Customers',
      icon: Users,
      render: () => <RidersListPage />,
    })
  }

  if (hasPermission(user, 'campaigns:read')) {
    entries.push({
      id: 'campaigns',
      label: 'Promotions',
      icon: Tag,
      render: () => <PromoReportsPage />,
    })
  }

  if (hasPermission(user, 'referrals:read')) {
    entries.push({
      id: 'referrals',
      label: 'Referral Programs',
      icon: Gift,
      render: () => <ProgramsListPage />,
    })
  }

  if (hasPermission(user, 'communications:read')) {
    entries.push({
      id: 'communications',
      label: 'Communications',
      icon: Bell,
      render: () => <DeliveryHistoryPage />,
    })
  }

  if (hasPermission(user, 'monitoring:read')) {
    entries.push({
      id: 'monitoring',
      label: 'System Health',
      icon: Activity,
      needsPageWrapper: true,
      render: () => <HealthPage />,
    })
  }

  if (hasPermission(user, 'jobs:read')) {
    entries.push({
      id: 'jobs',
      label: 'Background Queues',
      icon: RefreshCw,
      needsPageWrapper: true,
      render: () => <QueuesOverviewPage />,
    })
  }

  if (hasPermission(user, 'settings:read')) {
    entries.push({
      id: 'settings',
      label: 'Integrations & Settings',
      icon: Settings,
      needsPageWrapper: true,
      render: () => <IntegrationsOverviewPage />,
    })
  }

  if (hasPermission(user, 'security:read')) {
    entries.push({
      id: 'security',
      label: 'Security & Sessions',
      icon: Shield,
      needsPageWrapper: true,
      render: () => <SessionsPage />,
    })
  }

  if (hasPermission(user, 'audit:read')) {
    entries.push({
      id: 'audit',
      label: 'Audit Logs',
      icon: ShieldCheck,
      render: () => <AuditLogPage />,
    })
  }

  if (hasPermission(user, 'staff:write')) {
    entries.push({
      id: 'staff',
      label: 'Admin Users',
      icon: Users,
      render: () => <UsersListPage />,
    })
  }

  if (hasPermission(user, 'rbac:manage')) {
    entries.push({
      id: 'rbac',
      label: 'Roles & Permissions',
      icon: ShieldCheck,
      render: () => <RoleAccessPage />,
    })
  }

  return entries
}

export const LazyFinancialOperationsDashboard: React.FC = () => (
  <Suspense fallback={<LoadingFallback />}>
    <FinancialDashboardPage />
  </Suspense>
)

interface ExistingRoleDashboardResolverProps {
  user: User | null
}

export const ExistingRoleDashboardResolver: React.FC<ExistingRoleDashboardResolverProps> = ({
  user,
}) => {
  const entries = useMemo(() => getGrantedExistingDashboards(user), [user])
  const [selectedId, setSelectedId] = useState<ExistingDashboardKey | null>(null)

  const activeEntry = useMemo(() => {
    if (entries.length === 0) return null
    if (selectedId) {
      const match = entries.find((item) => item.id === selectedId)
      if (match) return match
    }
    return entries[0]
  }, [entries, selectedId])

  if (!activeEntry) {
    return (
      <PageWrapper className="max-w-[1720px] w-full">
        <RoleModulesSection user={user} />
      </PageWrapper>
    )
  }

  const tabs: ExecutiveTabItem[] = entries.map((entry) => ({
    id: entry.id,
    label: entry.label,
    icon: entry.icon,
  }))

  const renderedPage = activeEntry.needsPageWrapper ? (
    <PageWrapper className="max-w-[1720px] w-full">{activeEntry.render()}</PageWrapper>
  ) : (
    activeEntry.render()
  )

  return (
    <div>
      {entries.length > 1 && (
        <div className="px-4 sm:px-6 pt-4 max-w-screen-2xl mx-auto">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-1 border-b border-slate-200/80 dark:border-slate-800">
            <PillTabs
              tabs={tabs}
              activeTab={activeEntry.id}
              onChange={(id) => setSelectedId(id as ExistingDashboardKey)}
              className="pb-3"
            />
            {user?.role && (
              <span className="mb-3 inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200 border border-slate-200/80 dark:border-slate-700">
                {roleDisplayName(user.role)}
              </span>
            )}
          </div>
        </div>
      )}

      <Suspense fallback={<LoadingFallback />}>{renderedPage}</Suspense>
    </div>
  )
}

export const FinanceOperationsTabIcon = Landmark

export default ExistingRoleDashboardResolver
