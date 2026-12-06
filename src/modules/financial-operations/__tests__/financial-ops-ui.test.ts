import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { api, API_ENDPOINTS } from '@/infrastructure/api'
import { permissionCategory } from '@/infrastructure/permissions'
import { ReconciliationService } from '../services/reconciliation.service'
import { PayoutOpsService } from '../payouts/services'
import { MonetizationOpsService } from '../monetization/services'
import {
  buildFinancialOperationsNavGroup,
  collectActiveGroupIds,
  financialOperationsNavGroup,
  filterVisibleNavItems,
  hasActiveNavChild,
  isNavItemActive,
  type SidebarNavItem,
} from '../navigation'
import { buildBreadcrumbItems } from '@/app/layouts/breadcrumbs.utils'
import type { User } from '@/store/auth.store'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

function collectLeaves(items: SidebarNavItem[]): SidebarNavItem[] {
  return items.flatMap((item) => (item.children?.length ? collectLeaves(item.children) : [item]))
}

describe('Financial Operations UI Contracts & Wiring', () => {
  it('exposes complete P0 review, lookup, payout, monetization, and dead-letter endpoints', () => {
    assert.equal(API_ENDPOINTS.finance.payouts, '/admin/payments/payouts')
    assert.equal(API_ENDPOINTS.finance.payoutConfirm('p1'), '/admin/payments/payouts/p1/confirm')
    assert.equal(API_ENDPOINTS.finance.payoutBatchConfirm, '/admin/payments/payouts/batch-confirm')
    assert.equal(API_ENDPOINTS.finance.paymentReviewCases, '/admin/finance/payment-review-cases')
    assert.equal(API_ENDPOINTS.finance.paymentLookup, '/admin/finance/payments/lookup')
    assert.equal(API_ENDPOINTS.finance.reconciliationRuns, '/admin/finance/payments/reconciliation-runs')
    assert.equal(API_ENDPOINTS.finance.commissionWallets, '/admin/finance/commission-wallets')
    assert.equal(
      API_ENDPOINTS.finance.commissionWalletAdjust('drv-1'),
      '/admin/finance/commission-wallets/drv-1/adjust',
    )
    assert.equal(
      API_ENDPOINTS.finance.commissionWalletReservations('drv-1'),
      '/admin/finance/commission-wallets/drv-1/reservations',
    )
    assert.equal(API_ENDPOINTS.finance.rechargeOptions, '/admin/finance/recharge-options')
    assert.equal(API_ENDPOINTS.finance.driverSummary('drv-1'), '/admin/finance/drivers/drv-1/summary')
    assert.equal(API_ENDPOINTS.finance.chargebacks, '/admin/finance/chargebacks')
    assert.equal(API_ENDPOINTS.finance.outboxDeadLetters, '/admin/payments/outbox/dead-letters')
  })

  it('sends an Idempotency-Key header when adjusting a commission wallet', async () => {
    const origPost = api.post
    let capturedHeaders: Record<string, unknown> | undefined
    ;(api as { post: typeof api.post }).post = (async (
      _url: string,
      _body?: unknown,
      config?: { headers?: Record<string, unknown> },
    ) => {
      capturedHeaders = config?.headers
      return { data: { data: { balance: 500 } } }
    }) as typeof api.post

    try {
      await MonetizationOpsService.adjustCommissionWallet('drv-1', {
        direction: 'CREDIT',
        amount: 250,
        reason: 'Support goodwill credit',
      })
      assert.equal(typeof capturedHeaders?.['Idempotency-Key'], 'string')
      assert.ok(String(capturedHeaders?.['Idempotency-Key']).length > 0)
    } finally {
      ;(api as { post: typeof api.post }).post = origPost
    }
  })

  it('groups bank_accounts permissions under Financial Operations', () => {
    assert.equal(permissionCategory('bank_accounts:verify'), 'Financial Operations')
  })

  it('does not hide non-ride transactions by defaulting type in ReconciliationService', async () => {
    const origGet = api.get
    let capturedParams: Record<string, unknown> | undefined
    ;(api as { get: typeof api.get }).get = (async (_url: string, config?: { params?: Record<string, unknown> }) => {
      capturedParams = config?.params
      return { data: { data: [], meta: { totalCount: 0 } } }
    }) as typeof api.get

    try {
      await ReconciliationService.getReconciliationRecords({ gateway: 'razorpay' })
      assert.equal(capturedParams?.type, undefined)
      assert.equal(capturedParams?.paymentGateway, 'razorpay')
    } finally {
      ;(api as { get: typeof api.get }).get = origGet
    }
  })

  it('sends an Idempotency-Key header when initiating payouts', async () => {
    const origPost = api.post
    let capturedHeaders: Record<string, unknown> | undefined
    ;(api as { post: typeof api.post }).post = (async (_url: string, _body?: unknown, config?: { headers?: Record<string, unknown> }) => {
      capturedHeaders = config?.headers
      return { data: { data: { id: 'p1', status: 'INITIATED' } } }
    }) as typeof api.post

    try {
      await PayoutOpsService.executePayout({
        driverId: '11111111-1111-1111-1111-111111111111',
        settlementId: '22222222-2222-2222-2222-222222222222',
        bankAccountId: '33333333-3333-3333-3333-333333333333',
        amount: 500,
      })
      assert.equal(typeof capturedHeaders?.['Idempotency-Key'], 'string')
      assert.ok(String(capturedHeaders?.['Idempotency-Key']).length > 0)
    } finally {
      ;(api as { post: typeof api.post }).post = origPost
    }
  })

  it('consolidates Financial Operations sidebar into the exact six sections with nested groups (payment settings lives under Platform Integrations)', () => {
    const sections = financialOperationsNavGroup.children ?? []
    assert.deepEqual(
      sections.map((s) => s.label),
      [
        'Overview',
        'Transactions',
        'Driver Finance',
        'Reconciliation',
        'Refunds & Disputes',
        'Audit & Monitoring',
      ],
    )

    assert.deepEqual(
      sections[1]?.children?.map((c) => c.label),
      ['All Transactions', 'Failed Payments', 'Commission Ledger', 'GST & Tax Ledger'],
    )
    assert.deepEqual(
      sections[2]?.children?.map((c) => c.label),
      [
        'Prepaid Commission Wallets',
        'Pending Fee Recoveries',
        'Subscriptions & Plans',
        'Recharge Packs',
        'Driver Statement',
      ],
    )
    const legacySections = buildFinancialOperationsNavGroup(true).children ?? []
    assert.deepEqual(
      legacySections[2]?.children?.map((c) => c.label),
      [
        'Prepaid Commission Wallets',
        'Pending Fee Recoveries',
        'Subscriptions & Plans',
        'Recharge Packs',
        'Driver Statement',
        'Settlements',
        'Driver Payouts',
        'Driver Earnings Wallets',
      ],
    )
    assert.deepEqual(
      sections[3]?.children?.map((c) => c.label),
      ['Transaction Checks', 'Stuck / Mismatched Payments', 'Auto Checks & Ledger Health'],
    )
    assert.deepEqual(
      sections[4]?.children?.map((c) => c.label),
      ['Refunds', 'Disputes & Chargebacks'],
    )
    assert.deepEqual(
      sections[5]?.children?.map((c) => c.label),
      ['Change History', 'Failed Sync Event Retries'],
    )
  })

  it('highlights exactly one leaf item and its ancestor groups across direct, deep, and query-param URLs', () => {
    const leaves = collectLeaves([financialOperationsNavGroup])
    const cases: Array<{ pathname: string; search?: string; expectedLabel: string; ancestorIds: string[] }> = [
      {
        pathname: '/financial-operations',
        expectedLabel: 'Overview',
        ancestorIds: ['financial-operations'],
      },
      {
        pathname: '/financial-operations/dashboard',
        expectedLabel: 'Overview',
        ancestorIds: ['financial-operations'],
      },
      {
        pathname: '/financial-operations/transactions/txn-123',
        expectedLabel: 'All Transactions',
        ancestorIds: ['financial-operations', 'financial-operations-transactions'],
      },
      {
        pathname: '/financial-operations/failed-transactions',
        expectedLabel: 'Failed Payments',
        ancestorIds: ['financial-operations', 'financial-operations-transactions'],
      },
      {
        pathname: '/financial-operations/commissions',
        expectedLabel: 'Commission Ledger',
        ancestorIds: ['financial-operations', 'financial-operations-transactions'],
      },
      {
        pathname: '/financial-operations/gst',
        expectedLabel: 'GST & Tax Ledger',
        ancestorIds: ['financial-operations', 'financial-operations-transactions'],
      },
      {
        pathname: '/financial-operations/monetization',
        search: '',
        expectedLabel: 'Prepaid Commission Wallets',
        ancestorIds: ['financial-operations', 'financial-operations-driver-finance'],
      },
      {
        pathname: '/financial-operations/monetization',
        search: '?tab=recoveries',
        expectedLabel: 'Pending Fee Recoveries',
        ancestorIds: ['financial-operations', 'financial-operations-driver-finance'],
      },
      {
        pathname: '/financial-operations/monetization',
        search: '?tab=subscriptions',
        expectedLabel: 'Subscriptions & Plans',
        ancestorIds: ['financial-operations', 'financial-operations-driver-finance'],
      },
      {
        pathname: '/financial-operations/monetization',
        search: '?tab=recharge-packs',
        expectedLabel: 'Recharge Packs',
        ancestorIds: ['financial-operations', 'financial-operations-driver-finance'],
      },
      {
        pathname: '/financial-operations/driver-statement',
        expectedLabel: 'Driver Statement',
        ancestorIds: ['financial-operations', 'financial-operations-driver-finance'],
      },
      {
        pathname: '/financial-operations/driver-statement/drv-42',
        expectedLabel: 'Driver Statement',
        ancestorIds: ['financial-operations', 'financial-operations-driver-finance'],
      },
      {
        pathname: '/financial-operations/reconciliation',
        search: '',
        expectedLabel: 'Transaction Checks',
        ancestorIds: ['financial-operations', 'financial-operations-reconciliation'],
      },
      {
        pathname: '/financial-operations/reconciliation',
        search: '?tab=review-cases',
        expectedLabel: 'Stuck / Mismatched Payments',
        ancestorIds: ['financial-operations', 'financial-operations-reconciliation'],
      },
      {
        pathname: '/financial-operations/review-cases',
        expectedLabel: 'Stuck / Mismatched Payments',
        ancestorIds: ['financial-operations', 'financial-operations-reconciliation'],
      },
      {
        pathname: '/financial-operations/reconciliation',
        search: '?tab=system-health',
        expectedLabel: 'Auto Checks & Ledger Health',
        ancestorIds: ['financial-operations', 'financial-operations-reconciliation'],
      },
      {
        pathname: '/financial-operations/refunds/ref-1/review',
        expectedLabel: 'Refunds',
        ancestorIds: ['financial-operations', 'financial-operations-refunds-disputes'],
      },
      {
        pathname: '/financial-operations/disputes/dsp-1',
        expectedLabel: 'Disputes & Chargebacks',
        ancestorIds: ['financial-operations', 'financial-operations-refunds-disputes'],
      },
      {
        pathname: '/financial-operations/audit-logs',
        search: '',
        expectedLabel: 'Change History',
        ancestorIds: ['financial-operations', 'financial-operations-audit-monitoring'],
      },
      {
        pathname: '/financial-operations/audit-logs',
        search: '?tab=dead-letters',
        expectedLabel: 'Failed Sync Event Retries',
        ancestorIds: ['financial-operations', 'financial-operations-audit-monitoring'],
      },
    ]

    for (const c of cases) {
      const search = c.search ?? ''
      const activeLabels = leaves
        .filter((leaf) => isNavItemActive(leaf, c.pathname, search, leaves))
        .map((leaf) => leaf.label)
      assert.deepEqual(
        activeLabels,
        [c.expectedLabel],
        `${c.pathname}${search} matched ${JSON.stringify(activeLabels)}`,
      )
      assert.equal(hasActiveNavChild(financialOperationsNavGroup, c.pathname, search), true)
      assert.deepEqual(
        collectActiveGroupIds([financialOperationsNavGroup], c.pathname, search),
        c.ancestorIds,
      )
    }

    const legacyGroup = buildFinancialOperationsNavGroup(true)
    const legacyLeaves = collectLeaves([legacyGroup])
    assert.deepEqual(
      legacyLeaves
        .filter((leaf) => isNavItemActive(leaf, '/financial-operations/payouts', '', legacyLeaves))
        .map((l) => l.label),
      ['Driver Payouts'],
    )
    assert.deepEqual(
      legacyLeaves
        .filter((leaf) =>
          isNavItemActive(leaf, '/financial-operations/driver-wallets', '', legacyLeaves),
        )
        .map((l) => l.label),
      ['Driver Earnings Wallets'],
    )

    assert.equal(
      hasActiveNavChild(financialOperationsNavGroup, '/platform/settings/integrations/payment', ''),
      false,
    )
  })

  it('enforces role-based visibility for finance, admin, support, and unauthenticated users', () => {
    const financeOnlyUser: User = {
      id: 'u-fin',
      name: 'Finance Operator',
      email: 'finance@zaroorat.test',
      role: 'finance',
      roles: ['finance'],
      permissions: ['finance:read', 'finance:execute', 'payouts:execute', 'refunds:process_any', 'bank_accounts:verify'],
    }
    const adminUser: User = {
      id: 'u-adm',
      name: 'Ops Admin',
      email: 'admin@zaroorat.test',
      role: 'admin',
      roles: ['admin'],
      permissions: ['finance:read', 'finance:execute', 'operations:read', 'operations:write', 'settings:read', 'settings:write'],
    }
    const supportUser: User = {
      id: 'u-sup',
      name: 'Support',
      email: 'support@zaroorat.test',
      role: 'support',
      roles: ['support'],
      permissions: ['operations:read', 'support:read'],
    }

    const finVisible = filterVisibleNavItems([financialOperationsNavGroup], financeOnlyUser)
    assert.equal(finVisible.length, 1)
    assert.deepEqual(
      finVisible[0]?.children?.map((s) => s.label),
      [
        'Overview',
        'Transactions',
        'Driver Finance',
        'Reconciliation',
        'Refunds & Disputes',
        'Audit & Monitoring',
      ],
    )
    const finAuditChildren = finVisible[0]?.children?.find((s) => s.label === 'Audit & Monitoring')?.children
    assert.deepEqual(finAuditChildren?.map((c) => c.label), ['Change History'])

    const adminVisible = filterVisibleNavItems([financialOperationsNavGroup], adminUser)
    assert.equal(adminVisible[0]?.children?.length, 6)
    const adminAuditChildren = adminVisible[0]?.children?.find((s) => s.label === 'Audit & Monitoring')?.children
    assert.deepEqual(adminAuditChildren?.map((c) => c.label), ['Change History', 'Failed Sync Event Retries'])

    assert.deepEqual(filterVisibleNavItems([financialOperationsNavGroup], supportUser), [])
    assert.deepEqual(filterVisibleNavItems([financialOperationsNavGroup], null), [])
  })

  it('preserves existing routes without deleting or duplicating settlement/finance routes', () => {
    const routesSrc = fs.readFileSync(path.resolve(__dirname, '../routes/routes.tsx'), 'utf-8')
    for (const expected of [
      'path="dashboard"',
      'path="transactions/*"',
      'path="failed-transactions"',
      'path="reconciliation"',
      'path="review-cases"',
      'path="payouts"',
      'path="monetization"',
      'path="driver-statement"',
      'path="driver-statement/:driverId"',
      'path="disputes"',
      'path="refunds/*"',
      'path="audit-logs"',
      'path="settlements/*"',
    ]) {
      assert.ok(routesSrc.includes(expected), `Missing preserved route: ${expected}`)
    }

    const settlementRoutesSrc = fs.readFileSync(
      path.resolve(__dirname, '../settlements/routes/routes.tsx'),
      'utf-8',
    )
    const driversIdx = settlementRoutesSrc.indexOf('path="drivers"')
    const dynamicIdx = settlementRoutesSrc.indexOf('path=":id"')
    assert.ok(driversIdx !== -1 && dynamicIdx !== -1 && driversIdx < dynamicIdx)
  })

  it('builds accurate breadcrumbs without broken failed-transactions truncation or driver-management regression', () => {
    const failedCrumbs = buildBreadcrumbItems('/financial-operations/failed-transactions')
    assert.deepEqual(
      failedCrumbs.map((c) => c.label),
      ['Home', 'Financial Operations', 'Failed Payments'],
    )

    const recoReviewCrumbs = buildBreadcrumbItems('/financial-operations/reconciliation', '?tab=review-cases')
    assert.deepEqual(
      recoReviewCrumbs.map((c) => c.label),
      ['Home', 'Financial Operations', 'Reconciliation', 'Stuck / Mismatched Payments'],
    )

    const auditDeadLetterCrumbs = buildBreadcrumbItems('/financial-operations/audit-logs', '?tab=dead-letters')
    assert.deepEqual(
      auditDeadLetterCrumbs.map((c) => c.label),
      ['Home', 'Financial Operations', 'Audit & Monitoring', 'Failed Sync Event Retries'],
    )

    const statementCrumbs = buildBreadcrumbItems('/financial-operations/driver-statement/drv-1')
    assert.deepEqual(
      statementCrumbs.map((c) => c.label),
      ['Home', 'Financial Operations', 'Driver Statement', 'Drv 1'],
    )

    const driverLedgerCrumbs = buildBreadcrumbItems('/financial-operations/settlements/drivers/drv-1')
    assert.deepEqual(
      driverLedgerCrumbs.map((c) => c.label),
      ['Home', 'Financial Operations', 'Settlements', 'Driver Ledger', 'Drv 1'],
    )
    assert.equal(driverLedgerCrumbs[3]?.href, '/financial-operations/settlements/drivers')

    const paymentSettingsCrumbs = buildBreadcrumbItems(
      '/platform/settings/integrations/payment',
      '?section=configuration',
    )
    assert.equal(paymentSettingsCrumbs[2]?.label, 'Settings')
    assert.equal(paymentSettingsCrumbs[2]?.href, undefined)
    assert.equal(paymentSettingsCrumbs.at(-1)?.label, 'Payment Configuration')

    const unrelatedDriverCrumbs = buildBreadcrumbItems('/driver-management/drivers')
    assert.deepEqual(
      unrelatedDriverCrumbs.map((c) => c.label),
      ['Home', 'Driver Management', 'Drivers'],
    )
  })
})
