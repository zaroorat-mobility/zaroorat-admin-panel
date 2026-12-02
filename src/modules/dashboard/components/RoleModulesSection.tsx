import React from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  ArrowUpRight,
  Bell,
  Car,
  Compass,
  DollarSign,
  FileWarning,
  Gift,
  Globe2,
  Landmark,
  LifeBuoy,
  Navigation,
  RefreshCw,
  Settings,
  Shield,
  ShieldCheck,
  Tag,
  UserCheck,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { hasPermission, roleDisplayName } from '@/infrastructure/permissions'
import type { User } from '@/store/auth.store'

interface AccessibleModuleCard {
  id: string
  title: string
  description: string
  href: string
  permission: string
  domain: string
  icon: LucideIcon
}

const ROLE_MODULES: readonly AccessibleModuleCard[] = [
  {
    id: 'riders',
    title: 'Customer Directory',
    description: 'View rider profiles, ride history, and account standing.',
    href: '/riders',
    permission: 'riders:read',
    domain: 'Riders',
    icon: Users,
  },
  {
    id: 'driver-applications',
    title: 'Driver Applications',
    description: 'Review pending driver onboarding and verification queues.',
    href: '/driver-management/applications',
    permission: 'drivers:read',
    domain: 'Drivers',
    icon: UserCheck,
  },
  {
    id: 'drivers',
    title: 'Drivers Directory',
    description: 'Manage active driver accounts, compliance status, and profiles.',
    href: '/driver-management/drivers',
    permission: 'drivers:read',
    domain: 'Drivers',
    icon: Users,
  },
  {
    id: 'documents',
    title: 'Document Expiry & Compliance',
    description: 'Track expiring licenses, RC, insurance, and compliance renewals.',
    href: '/driver-management/documents',
    permission: 'documents:read',
    domain: 'Compliance',
    icon: FileWarning,
  },
  {
    id: 'vehicles',
    title: 'Vehicles & Fleet Services',
    description: 'Inspect vehicle registrations, inspections, and service categories.',
    href: '/vehicle-management/vehicles',
    permission: 'vehicles:read',
    domain: 'Fleet',
    icon: Car,
  },
  {
    id: 'ride-monitor',
    title: 'Ride Monitor & Dispatch',
    description: 'Track active rides, dispatch queues, and live trip status.',
    href: '/operations/ride-monitor',
    permission: 'operations:read',
    domain: 'Operations',
    icon: Navigation,
  },
  {
    id: 'complaints-safety',
    title: 'Complaints & Safety Center',
    description: 'Resolve rider/driver complaints and monitor SOS incidents.',
    href: '/operations/complaints',
    permission: 'operations:read',
    domain: 'Operations',
    icon: LifeBuoy,
  },
  {
    id: 'financial-dashboard',
    title: 'Financial Overview & Ledger',
    description: 'Inspect platform transactions, commission revenue, and reconciliation.',
    href: '/financial-operations/dashboard',
    permission: 'finance:read',
    domain: 'Finance',
    icon: DollarSign,
  },
  {
    id: 'payouts',
    title: 'Driver Payouts & Settlements',
    description: 'Review settlements, driver payouts, and disbursement batches.',
    href: '/financial-operations/payouts',
    permission: 'finance:read',
    domain: 'Finance',
    icon: Landmark,
  },
  {
    id: 'geography',
    title: 'Geographic Coverage',
    description: 'Configure cities, service zones, and surge coverage areas.',
    href: '/geographic-management',
    permission: 'geography:read',
    domain: 'Geography',
    icon: Globe2,
  },
  {
    id: 'pricing',
    title: 'Pricing & Fare Rules',
    description: 'Manage fare rules, surge pricing, GST, and cancellation policies.',
    href: '/pricing-management',
    permission: 'pricing:read',
    domain: 'Pricing',
    icon: Compass,
  },
  {
    id: 'promotions',
    title: 'Promotions & Campaigns',
    description: 'Manage promo codes, rider campaigns, and discount budgets.',
    href: '/promotions-management/promotions',
    permission: 'campaigns:read',
    domain: 'Growth',
    icon: Tag,
  },
  {
    id: 'referrals',
    title: 'Referral & Rewards',
    description: 'Review referral programs, reward payouts, and invite tracking.',
    href: '/referral-management/rider/programs',
    permission: 'referrals:read',
    domain: 'Growth',
    icon: Gift,
  },
  {
    id: 'communications',
    title: 'Communications & Push',
    description: 'Send broadcast notifications and inspect delivery logs.',
    href: '/communications/templates',
    permission: 'communications:read',
    domain: 'Communications',
    icon: Bell,
  },
  {
    id: 'audit',
    title: 'Audit Logs',
    description: 'Inspect admin actions, role updates, and system change history.',
    href: '/audit-log',
    permission: 'audit:read',
    domain: 'Governance',
    icon: ShieldCheck,
  },
  {
    id: 'settings',
    title: 'Platform Settings',
    description: 'Configure ride settings, integrations, and application defaults.',
    href: '/platform/settings/general',
    permission: 'settings:read',
    domain: 'Platform',
    icon: Settings,
  },
  {
    id: 'monitoring',
    title: 'System Monitoring',
    description: 'View service health, errors, alerts, and latency metrics.',
    href: '/platform/monitoring/health',
    permission: 'monitoring:read',
    domain: 'Platform',
    icon: Activity,
  },
  {
    id: 'security',
    title: 'Security & Sessions',
    description: 'Review active sessions, login history, and security policies.',
    href: '/platform/security/sessions',
    permission: 'security:read',
    domain: 'Platform',
    icon: Shield,
  },
  {
    id: 'jobs',
    title: 'Jobs & Queues',
    description: 'Inspect background job queues, retries, and worker health.',
    href: '/platform/jobs',
    permission: 'jobs:read',
    domain: 'Platform',
    icon: RefreshCw,
  },
  {
    id: 'admin-users',
    title: 'Admin Users & Access',
    description: 'Provision staff accounts and manage operator assignments.',
    href: '/access-control/users',
    permission: 'staff:write',
    domain: 'Access Control',
    icon: Users,
  },
  {
    id: 'rbac-roles',
    title: 'Roles & Permissions',
    description: 'Configure RBAC roles and module capability grants.',
    href: '/access-control/roles',
    permission: 'rbac:manage',
    domain: 'Access Control',
    icon: ShieldCheck,
  },
]

interface RoleModulesSectionProps {
  user: User | null
  compact?: boolean
}

export const RoleModulesSection: React.FC<RoleModulesSectionProps> = ({ user, compact = false }) => {
  const accessible = ROLE_MODULES.filter((mod) => hasPermission(user, mod.permission))
  const roleLabel = user?.role ? roleDisplayName(user.role) : 'Staff Operator'
  const scopeCount = Array.isArray(user?.permissions) ? user.permissions.length : 0

  if (compact && accessible.length > 0) {
    return (
      <section
        aria-label="Your Accessible Modules"
        className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3.5 shadow-sm text-left"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-[#1F2B6D] dark:text-white">
              Quick Access
            </span>
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#1F2B6D]/10 text-[#1F2B6D] dark:bg-blue-500/15 dark:text-blue-300">
              {accessible.length} module{accessible.length === 1 ? '' : 's'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 flex-1">
            {accessible.map((mod) => {
              const Icon = mod.icon
              return (
                <Link
                  key={mod.id}
                  to={mod.href}
                  className="group inline-flex items-center gap-2 rounded-lg border border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 hover:bg-white dark:hover:bg-slate-800 hover:border-[#1F2B6D]/40 dark:hover:border-blue-500/40 px-3 py-1.5 transition-all"
                >
                  <span className="w-5 h-5 rounded-md bg-[#1F2B6D] text-white flex items-center justify-center shrink-0">
                    <Icon className="w-3 h-3" />
                  </span>
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 group-hover:text-[#1F2B6D] dark:group-hover:text-blue-300 transition-colors">
                    {mod.title}
                  </span>
                  <ArrowUpRight className="w-3 h-3 text-slate-400 group-hover:text-[#1F2B6D] dark:group-hover:text-blue-400 transition-colors" />
                </Link>
              )
            })}
          </div>
        </div>
      </section>
    )
  }

  return (
    <section
      aria-label="Your Accessible Modules"
      className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm text-left space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              {compact ? 'Available Modules for Your Role' : `${roleLabel} Workspace`}
            </h2>
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#1F2B6D]/10 text-[#1F2B6D] dark:bg-blue-500/15 dark:text-blue-300">
              {roleLabel}
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {accessible.length > 0
              ? `Showing ${accessible.length} module${accessible.length === 1 ? '' : 's'} unlocked by your current role (${scopeCount} active permission${scopeCount === 1 ? '' : 's'}).`
              : 'No workspace modules are currently enabled for this role.'}
          </p>
        </div>
      </div>

      {accessible.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 p-6 text-center">
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            No module permissions assigned yet
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Ask your Super Admin to enable permissions for {roleLabel} in Access Control.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
          {accessible.map((mod) => {
            const Icon = mod.icon
            return (
              <Link
                key={mod.id}
                to={mod.href}
                className="group rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 hover:bg-white dark:hover:bg-slate-800 hover:border-[#1F2B6D]/40 dark:hover:border-blue-500/40 p-4 transition-all flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="p-2 rounded-lg bg-[#1F2B6D] text-white shadow-2xs">
                    <Icon className="w-4 h-4" />
                  </div>
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {mod.domain}
                    <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#1F2B6D] dark:group-hover:text-blue-400 transition-colors" />
                  </span>
                </div>
                <div>
                  <h3 className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-[#1F2B6D] dark:group-hover:text-blue-300 transition-colors">
                    {mod.title}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                    {mod.description}
                  </p>
                </div>
              </Link>
            )
          })}
        </div>
      )}
    </section>
  )
}
