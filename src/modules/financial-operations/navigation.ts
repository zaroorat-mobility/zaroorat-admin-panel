import type { ElementType } from 'react'
import {
  Activity,
  AlertTriangle,
  CreditCard,
  DollarSign,
  FileText,
  History,
  Landmark,
  LayoutDashboard,
  Package,
  Percent,
  Receipt,
  RefreshCw,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Wallet,
} from 'lucide-react'
import { hasPermission } from '@/infrastructure/permissions'
import type { User } from '@/store/auth.store'

export const SHOW_LEGACY_PAYOUT_SURFACES =
  (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_ENABLE_LEGACY_PAYOUTS ===
  'true'

const isLegacyPayoutsEnabled = () => SHOW_LEGACY_PAYOUT_SURFACES

export interface SidebarNavItem {
  icon: ElementType
  label: string
  href: string
  permission?: string
  badge?: string | number
  badgeVariant?: 'danger' | 'warning' | 'info'
  children?: SidebarNavItem[]
  matchActive?: (pathname: string, search: string) => boolean
}

const getQueryParam = (search: string, key: string): string | null =>
  new URLSearchParams(search).get(key)

export const FINANCIAL_OPERATIONS_GROUP_IDS = [
  'financial-operations',
  'financial-operations-transactions',
  'financial-operations-driver-finance',
  'financial-operations-reconciliation',
  'financial-operations-refunds-disputes',
  'financial-operations-audit-monitoring',
] as const

export function buildFinancialOperationsNavGroup(
  includeLegacy = isLegacyPayoutsEnabled(),
): SidebarNavItem {
  const driverFinanceChildren: SidebarNavItem[] = [
    {
      href: '/financial-operations/monetization?tab=wallets',
      label: 'Prepaid Commission Wallets',
      icon: Wallet,
      matchActive: (pathname, search) => {
        if (pathname !== '/financial-operations/monetization') return false
        const tab = getQueryParam(search, 'tab')
        return !tab || tab === 'wallets'
      },
    },
    {
      href: '/financial-operations/monetization?tab=recoveries',
      label: 'Pending Fee Recoveries',
      icon: AlertTriangle,
      matchActive: (pathname, search) =>
        pathname === '/financial-operations/monetization' &&
        getQueryParam(search, 'tab') === 'recoveries',
    },
    {
      href: '/financial-operations/monetization?tab=subscriptions',
      label: 'Subscriptions & Plans',
      icon: CreditCard,
      matchActive: (pathname, search) =>
        pathname === '/financial-operations/monetization' &&
        getQueryParam(search, 'tab') === 'subscriptions',
    },
    {
      href: '/financial-operations/monetization?tab=recharge-packs',
      label: 'Recharge Packs',
      icon: Package,
      matchActive: (pathname, search) =>
        pathname === '/financial-operations/monetization' &&
        getQueryParam(search, 'tab') === 'recharge-packs',
    },
    {
      href: '/financial-operations/driver-statement',
      label: 'Driver Statement',
      icon: FileText,
      matchActive: (pathname) =>
        pathname === '/financial-operations/driver-statement' ||
        pathname.startsWith('/financial-operations/driver-statement/') ||
        pathname === '/financial-operations/settlements/drivers' ||
        pathname.startsWith('/financial-operations/settlements/drivers/'),
    },
  ]

  if (includeLegacy) {
    driverFinanceChildren.push(
      {
        href: '/financial-operations/settlements',
        label: 'Settlements',
        icon: Landmark,
        matchActive: (pathname) =>
          pathname === '/financial-operations/settlements' ||
          (pathname.startsWith('/financial-operations/settlements/') &&
            !pathname.startsWith('/financial-operations/settlements/drivers')),
      },
      {
        href: '/financial-operations/payouts',
        label: 'Driver Payouts',
        icon: CreditCard,
        matchActive: (pathname) =>
          pathname === '/financial-operations/payouts' ||
          pathname.startsWith('/financial-operations/payouts/'),
      },
      {
        href: '/financial-operations/driver-wallets',
        label: 'Driver Earnings Wallets',
        icon: Wallet,
        matchActive: (pathname) =>
          pathname === '/financial-operations/driver-wallets' ||
          pathname.startsWith('/financial-operations/driver-wallets/'),
      },
    )
  }

  return {
  label: 'Financial Operations',
  href: 'financial-operations',
  icon: DollarSign,
  permission: 'finance:read',
  children: [
    // 1. Overview
    {
      href: '/financial-operations/dashboard',
      label: 'Overview',
      icon: LayoutDashboard,
      permission: 'finance:read',
      matchActive: (pathname) =>
        pathname === '/financial-operations' || pathname === '/financial-operations/dashboard',
    },
    // 2. Transactions
    {
      label: 'Transactions',
      href: 'financial-operations-transactions',
      icon: CreditCard,
      permission: 'finance:read',
      children: [
        {
          href: '/financial-operations/transactions',
          label: 'All Transactions',
          icon: FileText,
          matchActive: (pathname) =>
            pathname === '/financial-operations/transactions' ||
            pathname.startsWith('/financial-operations/transactions/'),
        },
        {
          href: '/financial-operations/failed-transactions',
          label: 'Failed Payments',
          icon: AlertTriangle,
          matchActive: (pathname) =>
            pathname === '/financial-operations/failed-transactions' ||
            pathname.startsWith('/financial-operations/failed-transactions/'),
        },
        {
          href: '/financial-operations/commissions',
          label: 'Commission Ledger',
          icon: Percent,
          matchActive: (pathname) =>
            pathname === '/financial-operations/commissions' ||
            pathname.startsWith('/financial-operations/commissions/'),
        },
        {
          href: '/financial-operations/gst',
          label: 'GST & Tax Ledger',
          icon: Receipt,
          matchActive: (pathname) =>
            pathname === '/financial-operations/gst' ||
            pathname.startsWith('/financial-operations/gst/'),
        },
      ],
    },
    // 3. Driver Finance
    {
      label: 'Driver Finance',
      href: 'financial-operations-driver-finance',
      icon: Landmark,
      permission: 'finance:read',
      children: driverFinanceChildren,
    },
    // 4. Reconciliation
    {
      label: 'Reconciliation',
      href: 'financial-operations-reconciliation',
      icon: Activity,
      permission: 'finance:read',
      children: [
        {
          href: '/financial-operations/reconciliation?tab=checks',
          label: 'Transaction Checks',
          icon: Scale,
          matchActive: (pathname, search) => {
            if (pathname !== '/financial-operations/reconciliation') return false
            const tab = getQueryParam(search, 'tab')
            return !tab || tab === 'checks'
          },
        },
        {
          href: '/financial-operations/reconciliation?tab=review-cases',
          label: 'Stuck / Mismatched Payments',
          icon: AlertTriangle,
          matchActive: (pathname, search) =>
            pathname === '/financial-operations/review-cases' ||
            (pathname === '/financial-operations/reconciliation' &&
              getQueryParam(search, 'tab') === 'review-cases'),
        },
        {
          href: '/financial-operations/reconciliation?tab=system-health',
          label: 'Auto Checks & Ledger Health',
          icon: ShieldCheck,
          matchActive: (pathname, search) =>
            pathname === '/financial-operations/reconciliation' &&
            getQueryParam(search, 'tab') === 'system-health',
        },
      ],
    },
    // 5. Refunds & Disputes
    {
      label: 'Refunds & Disputes',
      href: 'financial-operations-refunds-disputes',
      icon: RefreshCw,
      permission: 'finance:read',
      children: [
        {
          href: '/financial-operations/refunds',
          label: 'Refunds',
          icon: RefreshCw,
          matchActive: (pathname) =>
            pathname === '/financial-operations/refunds' ||
            pathname.startsWith('/financial-operations/refunds/'),
        },
        {
          href: '/financial-operations/disputes',
          label: 'Disputes & Chargebacks',
          icon: ShieldAlert,
          matchActive: (pathname) =>
            pathname === '/financial-operations/disputes' ||
            pathname.startsWith('/financial-operations/disputes/'),
        },
      ],
    },
    // 6. Audit & Monitoring
    {
      label: 'Audit & Monitoring',
      href: 'financial-operations-audit-monitoring',
      icon: History,
      permission: 'finance:read',
      children: [
        {
          href: '/financial-operations/audit-logs?tab=history',
          label: 'Change History',
          icon: History,
          permission: 'finance:read',
          matchActive: (pathname, search) => {
            if (pathname !== '/financial-operations/audit-logs') return false
            const tab = getQueryParam(search, 'tab')
            return !tab || tab === 'history'
          },
        },
        {
          href: '/financial-operations/audit-logs?tab=dead-letters',
          label: 'Failed Sync Event Retries',
          icon: AlertTriangle,
          permission: 'operations:read',
          matchActive: (pathname, search) =>
            pathname === '/financial-operations/audit-logs' &&
            getQueryParam(search, 'tab') === 'dead-letters',
        },
      ],
    },
  ],
  }
}

export const financialOperationsNavGroup: SidebarNavItem = buildFinancialOperationsNavGroup()

const basePathOf = (href: string): string => href.split('?')[0] ?? href

export function isNavItemActive(
  item: SidebarNavItem,
  pathname: string,
  search = '',
  siblings?: SidebarNavItem[],
): boolean {
  if (item.matchActive) return item.matchActive(pathname, search)
  const href = basePathOf(item.href)
  if (href === '/dashboard') return pathname === '/dashboard'
  if (pathname === href) return true
  if (href.startsWith('/') && pathname.startsWith(`${href}/`)) {
    if (siblings) {
      const hasMoreSpecificSibling = siblings.some((s) => {
        if (s === item) return false
        if (s.matchActive?.(pathname, search)) return true
        const siblingHref = basePathOf(s.href)
        return (
          pathname === siblingHref ||
          (siblingHref.startsWith(`${href}/`) && pathname.startsWith(siblingHref))
        )
      })
      if (hasMoreSpecificSibling) return false
    }
    return true
  }
  return false
}

export function hasActiveNavChild(
  item: SidebarNavItem,
  pathname: string,
  search = '',
): boolean {
  if (!item.children?.length) return false
  return item.children.some(
    (child) =>
      isNavItemActive(child, pathname, search, item.children) ||
      hasActiveNavChild(child, pathname, search),
  )
}

export function filterVisibleNavItems(
  items: SidebarNavItem[],
  user: User | null,
  inheritedPermission?: string,
): SidebarNavItem[] {
  return items
    .map((item): SidebarNavItem | null => {
      const required = item.permission ?? inheritedPermission
      if (required && !hasPermission(user, required)) {
        return null
      }
      if (!Array.isArray(item.children)) {
        return item
      }
      if (item.children.length === 0) {
        return null
      }
      const fallbackChildPermission =
        item.children.find((child) => child.permission)?.permission ?? required
      const visibleChildren = filterVisibleNavItems(
        item.children,
        user,
        item.permission ?? fallbackChildPermission,
      )
      if (visibleChildren.length === 0) {
        return null
      }
      return { ...item, children: visibleChildren }
    })
    .filter((item): item is SidebarNavItem => item !== null)
}

export function collectActiveGroupIds(
  items: SidebarNavItem[],
  pathname: string,
  search = '',
): string[] {
  const ids: string[] = []
  for (const item of items) {
    if (!item.children?.length) continue
    if (hasActiveNavChild(item, pathname, search)) {
      ids.push(item.href, ...collectActiveGroupIds(item.children, pathname, search))
    }
  }
  return ids
}
