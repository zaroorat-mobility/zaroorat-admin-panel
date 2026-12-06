export interface BreadcrumbItem {
  label: string
  href?: string
  onClick?: () => void
}

const ROUTE_LABELS: Record<string, string> = {
  riders: 'Customers',
  'driver-management': 'Driver Management',
  'vehicle-management': 'Vehicle Management',
  'geographic-management': 'Geographic Management',
  'pricing-management': 'Pricing Management',
  'access-control': 'Access Control',
  'promotions-management': 'Promotions & Campaigns',
  'referral-management': 'Referral & Rewards',
  'financial-operations': 'Financial Operations',
  'failed-transactions': 'Failed Payments',
  payouts: 'Driver Payouts',
  monetization: 'Driver Wallets & Plans',
  'driver-statement': 'Driver Statement',
  'review-cases': 'Stuck / Mismatched Payments',
  'audit-logs': 'Audit & Monitoring',
  'service-zones': 'Service Zones',
  'surge-zones': 'Surge Zones',
  'fare-rules': 'Fare Rules',
  rentals: 'Rental Packages',
  outstation: 'Outstation Plans',
  'surge-rules': 'Surge Rules',
  'cancellation-rules': 'Cancellation Rules',
  'pricing-history': 'Pricing History',
  'delivery-history': 'Delivery History',
  'ride-monitor': 'Ride Monitor',
  'live-dashboard': 'Live Dashboard',
  'safety-center': 'Safety Center',
  'audit-log': 'Audit Log',
  'document-controller': 'Document Expiry',
  documents: 'Document Expiry',
}

const RECONCILIATION_TAB_LABELS: Record<string, string> = {
  checks: 'Transaction Checks',
  'review-cases': 'Stuck / Mismatched Payments',
  'system-health': 'Auto Checks & Ledger Health',
}

const AUDIT_TAB_LABELS: Record<string, string> = {
  history: 'Change History',
  'dead-letters': 'Failed Sync Event Retries',
}

const MONETIZATION_TAB_LABELS: Record<string, string> = {
  wallets: 'Prepaid Commission Wallets',
  recoveries: 'Pending Fee Recoveries',
  subscriptions: 'Subscriptions & Plans',
  'recharge-packs': 'Recharge Packs',
}

const NON_ROUTABLE_HREFS = new Set<string>(['/platform/settings'])

const formatSegmentLabel = (segment: string, prevSegment?: string): string => {
  if (segment === 'drivers' && prevSegment === 'settlements') {
    return 'Driver Ledger'
  }
  if (ROUTE_LABELS[segment]) {
    return ROUTE_LABELS[segment]
  }
  if (segment.length > 15) {
    return 'Details'
  }
  return segment
    .split('-')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}

export function buildBreadcrumbItems(pathname: string, search = ''): BreadcrumbItem[] {
  const pathnames = pathname.split('/').filter(Boolean)
  if (pathnames.length === 0) return []

  const items: BreadcrumbItem[] = [
    { label: 'Home', href: '/dashboard' },
    ...pathnames.map((value, index) => {
      const rawHref = `/${pathnames.slice(0, index + 1).join('/')}`
      const href = NON_ROUTABLE_HREFS.has(rawHref) ? undefined : rawHref
      const label = formatSegmentLabel(value, pathnames[index - 1])
      return { label, href }
    }),
  ]

  const params = new URLSearchParams(search)

  if (pathname === '/financial-operations/reconciliation') {
    const tab = params.get('tab') || 'checks'
    const tabLabel = RECONCILIATION_TAB_LABELS[tab]
    if (tabLabel) {
      items[items.length - 1] = {
        ...items[items.length - 1],
        href: '/financial-operations/reconciliation?tab=checks',
      }
      items.push({ label: tabLabel })
    }
  } else if (pathname === '/financial-operations/audit-logs') {
    const tab = params.get('tab') || 'history'
    const tabLabel = AUDIT_TAB_LABELS[tab]
    if (tabLabel) {
      items[items.length - 1] = {
        ...items[items.length - 1],
        href: '/financial-operations/audit-logs?tab=history',
      }
      items.push({ label: tabLabel })
    }
  } else if (pathname === '/financial-operations/monetization') {
    const tab = params.get('tab') || 'wallets'
    const tabLabel = MONETIZATION_TAB_LABELS[tab]
    if (tabLabel) {
      items[items.length - 1] = {
        ...items[items.length - 1],
        href: '/financial-operations/monetization?tab=wallets',
      }
      items.push({ label: tabLabel })
    }
  } else if (pathname === '/platform/settings/integrations/payment') {
    const section = params.get('section')
    if (section === 'configuration' || section === 'gateway') {
      items[items.length - 1] = {
        ...items[items.length - 1],
        href: '/platform/settings/integrations/payment?section=gateway',
      }
      items.push({
        label: section === 'configuration' ? 'Payment Configuration' : 'Gateway Integration',
      })
    }
  }

  return items
}
