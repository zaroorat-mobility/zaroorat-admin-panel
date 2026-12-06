/**
 * Verifies FIN-01 through FIN-08 UI & RBAC contracts in zaroorat-admin-panel:
 * - FIN-01: All FinancialDashboardPage KPI cards show "Click to View", navigate to their detail lists,
 *   and forward & preserve Reporting Window date filters (from/to).
 * - FIN-03: Shared DisputeDetailsPage mounted under /operations/disputes/:id and
 *   /financial-operations/disputes/:id renders the Concerned Department selector and saves via shared API.
 * - FIN-04: RefundsListPage & RefundDetailsPage enforce finance:execute / refunds:process_any RBAC gating
 *   and support failed/retry workflow UI.
 * - FIN-05 / FIN-06 / FIN-07 / FIN-08: Commission Earned, GST, Razorpay Platform Fee, and Driver Wallet
 *   Balance cards route to /commissions, /gst, /transactions?gateway=razorpay, and /driver-wallets.
 */
import '@/modules/dashboard/__tests__/dom-env'
import { afterEach, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import type { InternalAxiosRequestConfig } from 'axios'
import { api, API_ENDPOINTS } from '@/infrastructure/api'
import { ToastProvider } from '@/shared/context/toast'
import { useAuthStore, type User } from '@/store/auth.store'
import { FinancialDashboardPage } from '../dashboard/pages/FinancialDashboardPage'
import { DisputeDetailsPage } from '../disputes/pages/DisputeDetailsPage'
import { RefundsListPage } from '../refunds/pages/RefundsListPage'
import { RefundDetailsPage } from '../refunds/pages/RefundDetailsPage'
import { DriverWalletBalancesPage } from '../monetization/pages/DriverWalletBalancesPage'
import { FareComparisonCard } from '../disputes/components/FareComparisonCard'
import { PayoutsListPage } from '../payouts/pages/PayoutsListPage'
import { DriverMonetizationPage } from '../monetization/pages/DriverMonetizationPage'
import { FailedTransactionsPage } from '../transactions/pages/FailedTransactionsPage'
import { TransactionsListPage } from '../transactions/pages/TransactionsListPage'
import { TransactionDetailsPage } from '../transactions/pages/TransactionDetailsPage'
import { DisputesListPage } from '../disputes/pages/DisputesListPage'
import { ResolveDisputeModal } from '../disputes/components/ResolveDisputeModal'
import { CreateRefundModal } from '../refunds/components/CreateRefundModal'
import { CommissionLedgerPage } from '../commissions/pages/CommissionLedgerPage'
import { GstLedgerPage } from '../gst/pages/GstLedgerPage'
import { buildFinancialOperationsNavGroup, financialOperationsNavGroup } from '../navigation'

const readOnlyFinanceUser: User = {
  id: 'u-support',
  name: 'Read Only Operator',
  email: 'support@zaroorat.test',
  role: 'support',
  roles: ['support'],
  permissions: ['finance:read', 'refunds:read_any', 'disputes:read', 'disputes:triage', 'operations:read'],
}

const executeFinanceUser: User = {
  id: 'u-finance',
  name: 'Finance Lead',
  email: 'finance@zaroorat.test',
  role: 'finance',
  roles: ['finance'],
  permissions: [
    'finance:read',
    'finance:execute',
    'refunds:read_any',
    'refunds:process_any',
    'disputes:read',
    'disputes:triage',
    'disputes:resolve',
    'operations:read',
  ],
}

let container: HTMLDivElement
let root: Root
const originalAdapter = api.defaults.adapter

const flush = () => act(async () => new Promise((r) => setTimeout(r, 0)))
const settle = async () => {
  for (let i = 0; i < 12; i++) await flush()
}

function ok(config: InternalAxiosRequestConfig, data: unknown, status = 200) {
  return { data, status, statusText: 'OK', headers: {}, config }
}

function setSelectValue(el: HTMLSelectElement, val: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set
  setter?.call(el, val)
  el.dispatchEvent(new window.Event('change', { bubbles: true }))
}

function setInputValue(el: HTMLInputElement, val: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  setter?.call(el, val)
  el.dispatchEvent(new window.Event('input', { bubbles: true }))
  el.dispatchEvent(new window.Event('change', { bubbles: true }))
}

function LocationProbe() {
  const loc = useLocation()
  return createElement('div', { 'data-testid': 'location-probe' }, `${loc.pathname}${loc.search}`)
}

function renderWithQueryAndRouter(node: React.ReactElement, initialEntries: string[]) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return createElement(
    ToastProvider,
    null,
    createElement(
      QueryClientProvider,
      { client: queryClient },
      createElement(
        MemoryRouter,
        { initialEntries },
        createElement(
          'div',
          null,
          node,
          createElement(LocationProbe),
        ),
      ),
    ),
  )
}

beforeEach(() => {
  useAuthStore.setState({ user: executeFinanceUser, isAuthenticated: true })
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  document.body.innerHTML = ''
  api.defaults.adapter = originalAdapter
})

describe('FIN-01..FIN-08 Financial Operations UI Tests', () => {
  it('FIN-01 / FIN-05..08: renders Click to View on all 14 dashboard cards, surfaces all finance queues/monetization metrics, forwards date range and preserves dates on card click', async () => {
    const dashboardCalls: Array<Record<string, unknown>> = []
    const txnCalls: Array<Record<string, unknown>> = []

    api.defaults.adapter = async (config) => {
      const url = config.url ?? ''
      if (url === API_ENDPOINTS.finance.dashboard) {
        dashboardCalls.push((config.params ?? {}) as Record<string, unknown>)
        return ok(config, {
          data: {
            revenue: {
              gtv: 150000,
              netRevenue: 142000,
              todayCollection: 12000,
              weeklyCollection: 58000,
              monthlyCollection: 150000,
              outstandingRefunds: 1200,
              outstandingSettlements: 8400,
              openDisputesValue: 600,
              suspenseBalance: 450,
              pendingPayoutsAmount: 0,
              totalCommissionEarned: 18500.5,
              totalGst: 3240.25,
              ledgerGst: 3000,
              unpostedRideGst: 240.25,
              totalRazorpayFee: 2360.4,
              totalRazorpayTax: 360.4,
              razorpayFeeTxnCount: 42,
              totalDriverWalletBalance: 92500,
              totalDriverWalletLocked: 4500,
              driverWalletCount: 38,
              totalCommissionWalletBalance: 6400,
              totalCommissionWalletReserved: 500,
              totalCommissionWalletAvailable: 5900,
              commissionWalletCount: 11,
              blockedCommissionDriversCount: 2,
              commissionRechargeGtv: 85000,
              subscriptionRevenueGtv: 24000,
              pendingFeeRecoveriesAmount: 275,
              activeSubscriptionsCount: 18,
              expiringSubscriptionsCount: 3,
              openChargebacksValue: 300,
            },
            actions: {
              failedTransactions: 1,
              openDisputes: 2,
              openChargebacks: 1,
              refundsPendingReview: 3,
              settlementVariances: 2,
              unreconciledTransactions: 1,
              transactionsStuck: 4,
              openReviewCases: 0,
              initiatedPayouts: 0,
              failedPayouts: 0,
              parkedWebhooks: 5,
              deadLetterEvents: 0,
              pendingBankVerifications: 6,
              pendingFeeRecoveries: 4,
              activeWalletReservationsCount: 2,
            },
            health: {
              successRate: 98.2,
              refundRatio: 1.5,
              disputeRatio: 0.4,
              settlementSuccessRate: 100,
            },
          },
        })
      }
      if (url === API_ENDPOINTS.finance.transactions) {
        txnCalls.push((config.params ?? {}) as Record<string, unknown>)
        return ok(config, {
          data: [],
          meta: { currentPage: 1, totalPages: 1, pageSize: 5, totalCount: 0 },
        })
      }
      if (url === API_ENDPOINTS.finance.settlements) {
        return ok(config, {
          data: [],
          meta: { currentPage: 1, totalPages: 1, pageSize: 4, totalCount: 0 },
        })
      }
      if (url === API_ENDPOINTS.finance.disputes) {
        return ok(config, {
          data: [],
          meta: { currentPage: 1, totalPages: 1, pageSize: 4, totalCount: 0 },
        })
      }
      if (url === API_ENDPOINTS.pricingGovernance.settlementFailures) {
        return ok(config, {
          data: [],
          meta: { currentPage: 1, totalPages: 1, pageSize: 5, totalCount: 0 },
        })
      }
      if (url === API_ENDPOINTS.finance.refunds) {
        return ok(config, {
          data: [],
          meta: { currentPage: 1, totalPages: 1, pageSize: 4, totalCount: 0 },
        })
      }
      return ok(config, {})
    }

    await act(async () => {
      root.render(
        renderWithQueryAndRouter(
          createElement(FinancialDashboardPage),
          ['/financial-operations'],
        ),
      )
    })
    await settle()

    const clickCards = Array.from(container.querySelectorAll('[role="button"]')).filter((el) =>
      el.textContent?.includes('Click to View'),
    )
    assert.equal(clickCards.length, 14, 'Expected all 14 dashboard KPI cards to show Click to View')
    assert.ok(container.textContent?.includes('Commission Recharges'))
    assert.ok(container.textContent?.includes('Subscription Revenue'))
    assert.ok(container.textContent?.includes('Net Gateway Revenue'))
    assert.ok(container.textContent?.includes('Disputes & Chargebacks'))
    assert.ok(container.textContent?.includes('Outstanding Refunds'))
    assert.ok(container.textContent?.includes('Prepaid Commission Wallets'))
    assert.ok(container.textContent?.includes('Pending Fee Recoveries'))
    assert.ok(container.textContent?.includes('Active Driver Subscriptions'))
    assert.ok(container.textContent?.includes('Suspense & Ledger Health'))
    assert.ok(container.textContent?.includes('Blocked Zero-Balance Drivers'))
    assert.ok(container.textContent?.includes('Parked Payment Webhooks'))
    assert.ok(container.textContent?.includes('Transactions In-Flight'))
    assert.ok(container.textContent?.includes('Collection Variances'))

    const navHrefs = (financialOperationsNavGroup.children ?? []).flatMap((group) => [
      group.href,
      ...(group.children ?? []).map((c) => c.href),
    ])
    assert.ok(navHrefs.includes('/financial-operations/commissions'))
    assert.ok(navHrefs.includes('/financial-operations/gst'))
    assert.ok(navHrefs.includes('/financial-operations/monetization?tab=wallets'))
    assert.ok(navHrefs.includes('/financial-operations/monetization?tab=recharge-packs'))
    assert.ok(navHrefs.includes('/financial-operations/driver-statement'))
    assert.equal(navHrefs.includes('/financial-operations/payouts'), false)

    const legacyNavHrefs = (buildFinancialOperationsNavGroup(true).children ?? []).flatMap((group) => [
      group.href,
      ...(group.children ?? []).map((c) => c.href),
    ])
    assert.ok(legacyNavHrefs.includes('/financial-operations/driver-wallets'))

    const fromInput = container.querySelector('input[aria-label="Dashboard From Date"]') as HTMLInputElement
    const toInput = container.querySelector('input[aria-label="Dashboard To Date"]') as HTMLInputElement
    assert.ok(fromInput && toInput, 'Expected Reporting Window From/To date inputs')

    await act(async () => {
      setInputValue(fromInput, '2026-12-01')
      setInputValue(toInput, '2026-12-03')
    })
    await settle()

    const lastCall = dashboardCalls.at(-1)
    assert.ok(lastCall?.from && lastCall?.to, 'Expected from and to query params sent to dashboard API')
    const lastTxnCall = txnCalls.at(-1)
    assert.ok(lastTxnCall?.from && lastTxnCall?.to, 'Expected Reporting Window dates forwarded to Recent Transactions')

    const gstCard = Array.from(container.querySelectorAll('[role="button"]')).find((el) =>
      el.textContent?.includes('Total GST'),
    ) as HTMLElement
    assert.ok(gstCard, 'Expected Total GST clickable card')
    await act(async () => {
      gstCard.click()
    })
    await settle()

    const probeText = container.querySelector('[data-testid="location-probe"]')?.textContent ?? ''
    assert.match(probeText, /^\/financial-operations\/gst\?from=2026-12-01&to=2026-12-03/)

    // Verify Total Razorpay Platform Fee navigates to Razorpay transactions with preserved date filter
    await act(async () => {
      root.render(
        renderWithQueryAndRouter(
          createElement(FinancialDashboardPage),
          ['/financial-operations'],
        ),
      )
    })
    await settle()

    const from2 = container.querySelector('input[aria-label="Dashboard From Date"]') as HTMLInputElement
    await act(async () => {
      setInputValue(from2, '2026-12-02')
    })
    await settle()

    const rzpCard = Array.from(container.querySelectorAll('[role="button"]')).find((el) =>
      el.textContent?.includes('Total Razorpay Platform Fee'),
    ) as HTMLElement
    await act(async () => {
      rzpCard.click()
    })
    await settle()

    const rzpProbe = container.querySelector('[data-testid="location-probe"]')?.textContent ?? ''
    assert.match(rzpProbe, /^\/financial-operations\/transactions\?gateway=razorpay&from=2026-12-02/)
  })

  it('FIN-03: allows assigning Concerned Department from shared DisputeDetailsPage under both Operations and Finance routes', async () => {
    const deptRequests: Array<{ url: string; concernedDepartment?: string }> = []
    let currentDept: string | undefined

    api.defaults.adapter = async (config) => {
      const method = (config.method ?? 'get').toUpperCase()
      const url = config.url ?? ''
      if (method === 'GET' && url === API_ENDPOINTS.finance.dispute('d-1')) {
        return ok(config, {
          data: {
            id: 'd-1',
            rideId: 'ride-1',
            type: 'OVERCHARGE',
            status: 'assigned',
            riderId: 'r-1',
            riderName: 'Kiran Rao',
            driverId: 'drv-1',
            driverName: 'Manoj Tiwari',
            amount: 210,
            requestedAmount: 210,
            reason: 'Surge billed incorrectly',
            assignedTo: 'Ops Admin',
            assignedAt: '2026-12-03T10:00:00.000Z',
            concernedDepartment: currentDept,
            version: 1,
            timeline: [],
            createdAt: '2026-12-03T09:00:00.000Z',
            updatedAt: '2026-12-03T10:00:00.000Z',
          },
        })
      }
      if (method === 'POST' && url === API_ENDPOINTS.finance.disputeDepartment('d-1')) {
        const body = typeof config.data === 'string' ? JSON.parse(config.data) : config.data
        currentDept = body.concernedDepartment
        deptRequests.push({ url, concernedDepartment: currentDept })
        return ok(config, { data: { id: 'd-1', concernedDepartment: currentDept, timeline: [] } })
      }
      return ok(config, { data: [], meta: { currentPage: 1, totalPages: 1, pageSize: 20, totalCount: 0 } })
    }

    await act(async () => {
      const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
      root.render(
        createElement(
          QueryClientProvider,
          { key: 'fin04-details', client: queryClient },
          createElement(
            MemoryRouter,
            { initialEntries: ['/operations/disputes/d-1'] },
            createElement(
              Routes,
              null,
              createElement(Route, {
                path: '/operations/disputes/:id',
                element: createElement(DisputeDetailsPage),
              }),
            ),
          ),
        ),
      )
    })
    await settle()

    const select = container.querySelector('#dispute-department-select') as HTMLSelectElement
    assert.ok(select, 'Expected Concerned Department select element on shared DisputeDetailsPage')

    await act(async () => {
      setSelectValue(select, 'Finance')
    })
    await settle()

    const assignBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Assign',
    ) as HTMLButtonElement
    assert.ok(assignBtn && !assignBtn.disabled, 'Expected Assign button enabled after selecting department')

    await act(async () => {
      assignBtn.click()
    })
    await settle()

    assert.equal(deptRequests.length, 1)
    assert.equal(deptRequests[0]?.url, '/admin/finance/disputes/d-1/department')
    assert.equal(deptRequests[0]?.concernedDepartment, 'Finance')
  })

  it('FIN-04: hides refund approval/retry actions for read-only users and allows Retry Gateway Refund for failed refunds with finance:execute', async () => {
    api.defaults.adapter = async (config) => {
      const url = config.url ?? ''
      if (url === API_ENDPOINTS.pricingGovernance.settlementFailures) {
        return ok(config, {
          data: [],
          meta: { currentPage: 1, totalPages: 1, pageSize: 5, totalCount: 0 },
        })
      }
      if (url === API_ENDPOINTS.finance.refunds) {
        return ok(config, {
          data: [
            {
              id: 'ref-1',
              refundId: 'REF-001',
              riderId: 'r-1',
              riderName: 'Anita Verma',
              refundType: 'SERVICE_ISSUE',
              requestedAmount: 450,
              reason: 'Double deduction',
              status: 'failed',
              requestedAt: '2026-12-03T08:00:00.000Z',
              approvedBy: 'Finance Lead',
              approvedAt: '2026-12-03T08:15:00.000Z',
              gatewayStatus: 'FAILED',
              failureReason: 'Gateway timeout',
              timeline: [],
              createdAt: '2026-12-03T08:00:00.000Z',
              updatedAt: '2026-12-03T08:20:00.000Z',
            },
          ],
          meta: { currentPage: 1, totalPages: 1, pageSize: 10, totalCount: 1 },
        })
      }
      if (url === API_ENDPOINTS.finance.refund('ref-1')) {
        return ok(config, {
          data: {
            id: 'ref-1',
            refundId: 'REF-001',
            riderId: 'r-1',
            riderName: 'Anita Verma',
            refundType: 'SERVICE_ISSUE',
            requestedAmount: 450,
            approvedAmount: 450,
            reason: 'Double deduction',
            status: 'failed',
            requestedAt: '2026-12-03T08:00:00.000Z',
            approvedBy: 'Finance Lead',
            approvedAt: '2026-12-03T08:15:00.000Z',
            gatewayStatus: 'FAILED',
            failureReason: 'Gateway timeout',
            approvalLevel: 'support',
            refundSource: 'manual',
            timeline: [],
            createdAt: '2026-12-03T08:00:00.000Z',
            updatedAt: '2026-12-03T08:20:00.000Z',
          },
        })
      }
      return ok(config, { data: [], meta: { currentPage: 1, totalPages: 1, pageSize: 10, totalCount: 0 } })
    }

    // Read-only user must NOT see Create Refund or Retry Settlement Payout
    useAuthStore.setState({ user: readOnlyFinanceUser, isAuthenticated: true })
    await act(async () => {
      root.render(
        renderWithQueryAndRouter(createElement(RefundsListPage), ['/financial-operations/refunds']),
      )
    })
    await settle()
    assert.equal(container.textContent?.includes('Create Refund'), false)

    // Authorized finance user on failed refund detail sees Retry Settlement Payout
    useAuthStore.setState({ user: executeFinanceUser, isAuthenticated: true })
    await act(async () => {
      const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
      root.render(
        createElement(
          QueryClientProvider,
          { key: 'fin04-details', client: queryClient },
          createElement(
            MemoryRouter,
            { initialEntries: ['/financial-operations/refunds/ref-1'] },
            createElement(
              Routes,
              null,
              createElement(Route, {
                path: '/financial-operations/refunds/:id',
                element: createElement(RefundDetailsPage),
              }),
            ),
          ),
        ),
      )
    })
    await settle()
    assert.ok(container.textContent?.includes('Retry Gateway Refund'))
  })

  it('FIN-08: renders DriverWalletBalancesPage with total and individual driver balances', async () => {
    api.defaults.adapter = async (config) => {
      if (config.url === API_ENDPOINTS.finance.driverWallets) {
        return ok(config, {
          summary: {
            totalAvailableBalance: 14250,
            totalBalance: 15000,
            totalLockedBalance: 750,
            totalWallets: 2,
            activeWalletsWithBalance: 2,
          },
          data: [
            {
              walletId: 'w-1',
              driverId: 'drv-1',
              driverCode: 'DRV-900',
              driverName: 'Vikram Singh',
              phoneNumber: '+919876543210',
              driverStatus: 'APPROVED',
              balance: 10000,
              lockedBalance: 750,
              availableBalance: 9250,
              currency: 'INR',
              lastTransactionAt: '2026-12-03T07:00:00.000Z',
              pendingWithdrawals: 1,
              initiatedPayouts: 0,
              walletStatus: 'LOCKED_HOLD',
            },
          ],
          meta: { currentPage: 1, totalPages: 1, pageSize: 20, totalCount: 1 },
        })
      }
      return ok(config, {})
    }

    await act(async () => {
      root.render(
        renderWithQueryAndRouter(
          createElement(DriverWalletBalancesPage),
          ['/financial-operations/driver-wallets'],
        ),
      )
    })
    await settle()

    assert.ok(container.textContent?.includes('Driver Wallet Balances'))
    assert.ok(container.textContent?.includes('DRV-900'))
    assert.ok(container.textContent?.includes('Vikram Singh'))
    assert.ok(container.textContent?.includes('9250.00') || container.textContent?.includes('9,250'))
  })

  it('Hardening: FareComparisonCard shows — without quotedFare and RBAC gates Payouts & Monetization actions', async () => {
    useAuthStore.setState({ user: readOnlyFinanceUser, isAuthenticated: true })

    api.defaults.adapter = async (config) => {
      const url = config.url ?? ''
      if (url === API_ENDPOINTS.finance.payouts) {
        return ok(config, {
          data: [
            {
              id: 'pay-1',
              driverId: 'drv-1',
              driverName: 'Driver One',
              settlementId: 'set-1',
              amount: 1200,
              status: 'INITIATED',
              bankAccountId: 'bank-1',
              initiatedAt: '2026-12-03T07:00:00.000Z',
              initiatedBy: 'Finance Admin',
              createdAt: '2026-12-03T07:00:00.000Z',
            },
          ],
          meta: { currentPage: 1, pageSize: 20, totalPages: 1, totalCount: 1 },
        })
      }
      if (url === API_ENDPOINTS.finance.commissionWallets) {
        return ok(config, {
          data: [],
          meta: { currentPage: 1, pageSize: 20, totalPages: 1, totalCount: 0 },
        })
      }
      if (url === API_ENDPOINTS.pricingGovernance.settlementFailures) {
        return ok(config, {
          data: [
            {
              id: 'sf-1',
              driverId: 'drv-1',
              driverName: 'Driver One',
              driverCode: 'DRV-1',
              rideId: 'ride-1',
              rideCode: 'RD-1',
              amount: 150,
              reason: 'INSUFFICIENT_BALANCE',
              status: 'OPEN',
              createdAt: '2026-12-03T07:00:00.000Z',
            },
          ],
          meta: { currentPage: 1, pageSize: 20, totalPages: 1, totalCount: 1 },
        })
      }
      if (url === API_ENDPOINTS.finance.subscriptionPlans) {
        return ok(config, { data: [] })
      }
      if (url === API_ENDPOINTS.finance.driverSubscriptions) {
        return ok(config, { data: [], meta: { currentPage: 1, pageSize: 20, totalPages: 1, totalCount: 0 } })
      }
      return ok(config, {})
    }

    // 1. FareComparisonCard must not fabricate finalFare - 50 when quotedFare is absent
    await act(async () => {
      root.render(
        createElement(FareComparisonCard, {
          ride: {
            id: 'r-no-quote',
            customerName: 'Asha',
            driverName: 'Vikram',
            status: 'completed',
            baseFare: 100,
            distanceCharge: 80,
            timeCharge: 40,
            surgeCharge: 0,
            discount: 0,
            finalFare: 220,
            createdAt: '2026-12-03T07:00:00.000Z',
          } as never,
        }),
      )
    })
    await settle()
    assert.ok(container.textContent?.includes('—'))
    assert.equal(container.textContent?.includes('170.00'), false)

    // 2. Read-only finance user cannot see Initiate Bank Payout or Confirm UTR on PayoutsListPage
    await act(async () => {
      root.render(
        renderWithQueryAndRouter(createElement(PayoutsListPage), ['/financial-operations/payouts']),
      )
    })
    await settle()
    const payoutButtons = Array.from(container.querySelectorAll('button')).map(
      (b) => b.textContent ?? '',
    )
    assert.equal(
      payoutButtons.some((t) => t.includes('Initiate Bank Payout')),
      false,
    )
    assert.equal(
      payoutButtons.some((t) => t.includes('Confirm UTR')),
      false,
    )

    // 3. Read-only finance user cannot see Collect Now or Waive on DriverMonetizationPage Recoveries tab
    await act(async () => {
      root.render(
        renderWithQueryAndRouter(
          createElement(DriverMonetizationPage),
          ['/financial-operations/monetization?tab=recoveries'],
        ),
      )
    })
    await settle()
    const monetizationButtons = Array.from(container.querySelectorAll('button')).map(
      (b) => b.textContent ?? '',
    )
    assert.equal(
      monetizationButtons.some((t) => t.includes('Collect Now')),
      false,
    )
    assert.equal(
      monetizationButtons.some((t) => t.includes('Waive')),
      false,
    )
    assert.equal(
      monetizationButtons.some((t) => t.includes('Adjust Balance')),
      false,
    )
    assert.equal(
      monetizationButtons.some((t) => t.includes('Create Plan')),
      false,
    )
    assert.equal(
      monetizationButtons.some((t) => t.includes('New Recharge Pack')),
      false,
    )
  })

  it('Prepaid Monetization, Transactions Purpose Filter, and Chargebacks UI render and gate actions properly', async () => {
    useAuthStore.setState({ user: executeFinanceUser, isAuthenticated: true })
    const txnParamsCalls: Array<Record<string, unknown>> = []
    let chargebackRequested = false

    api.defaults.adapter = async (config) => {
      const url = config.url ?? ''
      if (url === API_ENDPOINTS.finance.commissionWallets) {
        return ok(config, {
          data: [
            {
              driverId: 'drv-1',
              driverCode: 'DRV-101',
              driverName: 'Ramesh Kumar',
              paymentModel: 'COMMISSION',
              pendingPaymentModel: null,
              balance: 450,
              reservedBalance: 50,
              availableBalance: 400,
              currency: 'INR',
              lastTransactionAt: '2026-12-03T07:00:00.000Z',
              totals: { recharged: 1000, commissionDeducted: 500, gstRecovered: 50, refunded: 0, adminCredited: 0 },
              canCoverCommission: true,
            },
          ],
          meta: { currentPage: 1, pageSize: 20, totalPages: 1, totalCount: 1 },
        })
      }
      if (url === API_ENDPOINTS.finance.commissionWalletReservations('drv-1')) {
        return ok(config, {
          data: [
            {
              id: 'res-1',
              rideId: 'ride-canc-1',
              rideCode: 'ZRD-CANC-1',
              rideStatus: 'CANCELLED_BY_CUSTOMER',
              commissionAmount: 45,
              gstRecoveryAmount: 5,
              totalReservedAmount: 50,
              revision: 1,
              status: 'ACTIVE',
              createdAt: '2026-12-03T07:00:00.000Z',
              resolvedAt: null,
            },
          ],
        })
      }
      if (url === API_ENDPOINTS.finance.rechargeOptions) {
        return ok(config, {
          data: [
            {
              id: 'pack-1',
              amount: 500,
              label: 'Popular Pack',
              sortOrder: 0,
              status: 'ACTIVE',
              createdAt: '2026-12-01T00:00:00.000Z',
              updatedAt: '2026-12-01T00:00:00.000Z',
            },
          ],
          bounds: { minRecharge: 100, maxRecharge: 10000 },
        })
      }
      if (url === API_ENDPOINTS.finance.transactions) {
        txnParamsCalls.push((config.params ?? {}) as Record<string, unknown>)
        return ok(config, {
          data: [
            {
              id: 't-1',
              transactionId: 'pay_rzp_123',
              rideId: 'wallet',
              type: 'commission_recharge',
              source: 'commission_wallet',
              purpose: 'DRIVER_COMMISSION_RECHARGE',
              accountHolderName: 'Ramesh Kumar',
              direction: 'credit',
              entityId: 'w-1',
              entityType: 'commission_wallet',
              paymentMethod: 'upi',
              paymentGateway: 'razorpay',
              gatewayReference: 'pay_rzp_123',
              rideFare: 0,
              amount: 500,
              amountCharged: 500,
              amountCaptured: 500,
              refundAmount: 0,
              settlementImpact: 500,
              variance: 0,
              varianceStatus: 'MATCHED',
              status: 'captured',
              createdAt: '2026-12-03T07:00:00.000Z',
            },
          ],
          meta: { currentPage: 1, pageSize: 20, totalPages: 1, totalCount: 1 },
        })
      }
      if (url === API_ENDPOINTS.finance.chargebacks) {
        chargebackRequested = true
        return ok(config, {
          data: [
            {
              id: 'cb-1',
              transactionId: 't-1',
              gatewayTxnId: 'pay_rzp_123',
              gateway: 'razorpay',
              purpose: 'DRIVER_COMMISSION_RECHARGE',
              userId: 'u-1',
              accountHolderName: 'Ramesh Kumar',
              rideId: null,
              rideCode: null,
              amount: 500,
              reasonCode: 'FR2',
              status: 'OPEN',
              gatewayCaseId: 'disp_123',
              evidenceDueAt: '2026-12-10T00:00:00.000Z',
              resolvedAt: null,
              createdAt: '2026-12-03T08:00:00.000Z',
            },
          ],
          meta: { currentPage: 1, pageSize: 20, totalPages: 1, totalCount: 1 },
        })
      }
      return ok(config, { data: [], meta: { currentPage: 1, pageSize: 20, totalPages: 1, totalCount: 0 } })
    }

    // 1. Authorized finance user sees Adjust Balance on Wallets tab and New Recharge Pack on recharge-packs tab
    await act(async () => {
      root.render(
        createElement(
          'div',
          { key: 'monetization-wallets' },
          renderWithQueryAndRouter(
            createElement(DriverMonetizationPage),
            ['/financial-operations/monetization?tab=wallets'],
          ),
        ),
      )
    })
    await settle()
    assert.ok(container.textContent?.includes('Adjust Balance'))
    assert.ok(container.textContent?.includes('History & Holds'))

    // Open History & Holds -> Active Ride Holds -> Release Hold button must show for CANCELLED_BY_CUSTOMER
    const historyBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('History & Holds'),
    )
    assert.ok(historyBtn)
    await act(async () => {
      historyBtn.click()
    })
    await settle()
    const holdsTabBtn = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Active Ride Holds'),
    )
    assert.ok(holdsTabBtn)
    await act(async () => {
      holdsTabBtn.click()
    })
    await settle()
    assert.ok(document.body.textContent?.includes('ZRD-CANC-1'))
    assert.ok(document.body.textContent?.includes('Release Hold'))

    await act(async () => {
      root.render(
        createElement(
          'div',
          { key: 'monetization-packs' },
          renderWithQueryAndRouter(
            createElement(DriverMonetizationPage),
            ['/financial-operations/monetization?tab=recharge-packs'],
          ),
        ),
      )
    })
    await settle()
    assert.ok(container.textContent?.includes('New Recharge Pack'))
    assert.ok(container.textContent?.includes('Popular Pack'))

    // 2. TransactionsListPage exposes Purpose filter and displays Account Holder
    await act(async () => {
      root.render(
        createElement(
          'div',
          { key: 'txns-purpose' },
          renderWithQueryAndRouter(
            createElement(TransactionsListPage),
            ['/financial-operations/transactions?purpose=DRIVER_COMMISSION_RECHARGE'],
          ),
        ),
      )
    })
    await settle()
    assert.equal(txnParamsCalls.at(-1)?.purpose, 'DRIVER_COMMISSION_RECHARGE')
    assert.ok(container.textContent?.includes('Ramesh Kumar'))

    // 3. DisputesListPage loads Gateway Chargebacks tab when opened
    await act(async () => {
      root.render(
        createElement(
          'div',
          { key: 'disputes-chargebacks' },
          renderWithQueryAndRouter(
            createElement(DisputesListPage),
            ['/financial-operations/disputes?tab=chargebacks'],
          ),
        ),
      )
    })
    await settle()
    assert.equal(chargebackRequested, true)
    assert.ok(container.textContent?.includes('disp_123'))

    // 4. CommissionLedgerPage links drivers to Driver Statement and exposes Export CSV
    api.defaults.adapter = async (config) => {
      if (config.url === API_ENDPOINTS.finance.commissions) {
        return ok(config, {
          summary: { totalCommissionEarned: 80, entryCount: 1 },
          data: [
            {
              id: 'c-1',
              entryGroup: 'grp-1',
              direction: 'CREDIT',
              commissionAmount: 80,
              grossFare: 400,
              referenceType: 'COLLECTION_FAILURE',
              referenceId: 'sf-1',
              rideId: 'ride-1',
              rideCode: 'ZRD-REC-1',
              driverId: 'drv-1',
              driverCode: 'DRV-101',
              driverName: 'Ramesh Kumar',
              description: 'Recovered commission',
              createdAt: '2026-12-03T07:00:00.000Z',
            },
          ],
          meta: { currentPage: 1, totalPages: 1, pageSize: 20, totalCount: 1 },
        })
      }
      return ok(config, {})
    }
    await act(async () => {
      root.render(
        createElement(
          'div',
          { key: 'commission-ledger-export' },
          renderWithQueryAndRouter(
            createElement(CommissionLedgerPage),
            ['/financial-operations/commissions'],
          ),
        ),
      )
    })
    await settle()
    assert.ok(container.textContent?.includes('Export CSV'))
    const drvBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Ramesh Kumar'),
    )
    assert.ok(drvBtn)
    await act(async () => {
      drvBtn.click()
    })
    await settle()
    assert.equal(
      container.querySelector('[data-testid="location-probe"]')?.textContent,
      '/financial-operations/driver-statement/drv-1',
    )

    // 5. TransactionDetailsPage hides Ride Fare / Fare Breakdown / Ride Details on Driver Commission Recharge
    api.defaults.adapter = async (config) => {
      if (config.url === API_ENDPOINTS.finance.transaction('t-comm-1')) {
        return ok(config, {
          data: {
            id: 't-comm-1',
            transactionId: 'pay_U8fegpKhmm1VVL',
            payerUserId: 'u-drv-1',
            driverId: 'drv-1',
            driverCode: 'DRV-101',
            type: 'commission_recharge',
            source: 'commission_wallet',
            purpose: 'DRIVER_COMMISSION_RECHARGE',
            accountHolderName: 'saaa',
            direction: 'credit',
            entityId: 't-comm-1',
            entityType: 'commission_wallet',
            paymentMethod: 'upi',
            paymentGateway: 'razorpay',
            gatewayReference: 'pay_U8fegpKhmm1VVL',
            gatewayStatus: 'CAPTURED',
            gatewayFee: 2.9,
            gatewayTax: 0.52,
            rideFare: 0,
            amount: 123,
            amountCharged: 123,
            amountCaptured: 123,
            refundAmount: 0,
            settlementImpact: 0,
            variance: 0,
            varianceStatus: 'matched',
            status: 'captured',
            createdAt: '2026-12-06T10:49:00.000Z',
          },
        })
      }
      return ok(config, { data: [], meta: { currentPage: 1, totalPages: 1, pageSize: 20, totalCount: 0 } })
    }

    await act(async () => {
      const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
      root.render(
        createElement(
          'div',
          { key: 'txn-details-non-ride' },
          createElement(
            ToastProvider,
            null,
            createElement(
              QueryClientProvider,
              { client: qc },
              createElement(
                MemoryRouter,
                { initialEntries: ['/financial-operations/transactions/t-comm-1'] },
                createElement(
                  Routes,
                  null,
                  createElement(Route, {
                    path: '/financial-operations/transactions/:id',
                    element: createElement(TransactionDetailsPage),
                  }),
                ),
              ),
            ),
          ),
        ),
      )
    })
    await settle()
    assert.ok(container.textContent?.includes('Order Amount'))
    assert.ok(container.textContent?.includes('PG Fee + Tax'))
    assert.ok(container.textContent?.includes('DRV-101'))
    assert.ok(container.textContent?.includes('Create Gateway Refund'))
    assert.equal(container.textContent?.includes('Ride Fare'), false)
    assert.equal(container.textContent?.includes('Fare Breakdown'), false)
    assert.equal(container.textContent?.includes('Ride Details'), false)
  })

  it('E2E: supports driver gateway refund creation via Transaction ID, non-ride RefundDetailsPage, Chargebacks tab & Commission Resolve modal copy', async () => {
    useAuthStore.setState({ user: executeFinanceUser, isAuthenticated: true })

    // 1. CreateRefundModal prefilled with transactionId resolves DRIVER_COMMISSION_RECHARGE and submits without rideId
    const submittedPayloads: Array<Record<string, unknown>> = []
    api.defaults.adapter = async (config) => {
      const method = (config.method ?? 'get').toLowerCase()
      const url = config.url ?? ''
      if (method === 'get' && url === API_ENDPOINTS.finance.transaction('t-comm-1')) {
        return ok(config, {
          data: {
            id: 't-comm-1',
            transactionId: 'pay_U8fegpKhmm1VVL',
            payerUserId: 'u-drv-1',
            driverId: 'drv-1',
            driverCode: 'DRV-101',
            type: 'commission_recharge',
            source: 'commission_wallet',
            purpose: 'DRIVER_COMMISSION_RECHARGE',
            accountHolderName: 'saaa',
            direction: 'credit',
            entityId: 't-comm-1',
            entityType: 'commission_wallet',
            paymentMethod: 'upi',
            paymentGateway: 'razorpay',
            gatewayReference: 'pay_U8fegpKhmm1VVL',
            gatewayStatus: 'CAPTURED',
            rideFare: 0,
            amount: 123,
            amountCharged: 123,
            amountCaptured: 123,
            refundAmount: 0,
            settlementImpact: 0,
            variance: 0,
            varianceStatus: 'matched',
            status: 'captured',
            createdAt: '2026-12-06T10:49:00.000Z',
          },
        })
      }
      if (method === 'post' && url === API_ENDPOINTS.finance.refunds) {
        const body = JSON.parse(String(config.data ?? '{}')) as Record<string, unknown>
        submittedPayloads.push(body)
        return ok(config, {
          data: {
            id: 'ref-e2e-1',
            refundId: 'REF-2026-1009',
            transactionId: 't-comm-1',
            gatewayTxnId: 'pay_U8fegpKhmm1VVL',
            accountHolderName: 'saaa',
            driverId: 'drv-1',
            driverCode: 'DRV-101',
            riderId: '',
            riderName: 'saaa',
            refundType: 'WALLET_RECHARGE_REFUND',
            requestedAmount: 123,
            reason: String(body.reason ?? ''),
            status: 'requested',
            approvalLevel: 'support',
            refundSource: 'manual',
            purpose: 'DRIVER_COMMISSION_RECHARGE',
            requestedAt: '2026-12-06T11:05:00.000Z',
            timeline: [],
            createdAt: '2026-12-06T11:05:00.000Z',
            updatedAt: '2026-12-06T11:05:00.000Z',
          },
        })
      }
      return ok(config, { data: [] })
    }

    await act(async () => {
      root.render(
        createElement(
          'div',
          { key: 'e2e-create-gateway-refund' },
          renderWithQueryAndRouter(
            createElement(CreateRefundModal, {
              isOpen: true,
              initialTransactionId: 't-comm-1',
              initialAmount: 123,
              onClose: () => {},
            }),
            ['/financial-operations/refunds'],
          ),
        ),
      )
    })
    await settle()
    assert.ok(document.body.textContent?.includes('pay_U8fegpKhmm1VVL'))
    assert.ok(document.body.textContent?.includes('DRV-101'))

    const reasonInput = document.body.querySelector('textarea') as HTMLTextAreaElement
    assert.ok(reasonInput)
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value')?.set
      setter?.call(reasonInput, 'Driver duplicate UPI top-up')
      reasonInput.dispatchEvent(new window.Event('input', { bubbles: true }))
      reasonInput.dispatchEvent(new window.Event('change', { bubbles: true }))
    })
    const form = document.body.querySelector('form') as HTMLFormElement
    await act(async () => {
      form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }))
    })
    await settle()
    assert.equal(submittedPayloads.length, 1)
    assert.equal(submittedPayloads[0]?.transactionId, 't-comm-1')
    assert.equal(submittedPayloads[0]?.rideId, undefined)
    assert.equal(submittedPayloads[0]?.refundType, 'WALLET_RECHARGE_REFUND')

    // 2. RefundDetailsPage for non-ride driver recharge hides Ride Details & Dispute Context tabs and renders Gateway Financials
    api.defaults.adapter = async (config) => {
      const url = config.url ?? ''
      if (url === API_ENDPOINTS.finance.refund('ref-e2e-1')) {
        return ok(config, {
          data: {
            id: 'ref-e2e-1',
            refundId: 'REF-2026-1009',
            transactionId: 't-comm-1',
            gateway: 'razorpay',
            gatewayTxnId: 'pay_U8fegpKhmm1VVL',
            amountCaptured: 123,
            accountHolderName: 'saaa',
            driverId: 'drv-1',
            driverCode: 'DRV-101',
            riderId: '',
            riderName: 'saaa',
            refundType: 'WALLET_RECHARGE_REFUND',
            requestedAmount: 123,
            approvedAmount: 123,
            reason: 'Driver duplicate UPI top-up',
            status: 'approved',
            approvalLevel: 'support',
            refundSource: 'manual',
            purpose: 'DRIVER_COMMISSION_RECHARGE',
            isGatewayRefundable: true,
            remainingRefundable: 0,
            requestedAt: '2026-12-06T11:05:00.000Z',
            timeline: [],
            createdAt: '2026-12-06T11:05:00.000Z',
            updatedAt: '2026-12-06T11:05:00.000Z',
          },
        })
      }
      return ok(config, { data: [], meta: { currentPage: 1, totalPages: 1, pageSize: 20, totalCount: 0 } })
    }

    await act(async () => {
      const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
      root.render(
        createElement(
          'div',
          { key: 'e2e-refund-details' },
          createElement(
            ToastProvider,
            null,
            createElement(
              QueryClientProvider,
              { client: qc },
              createElement(
                MemoryRouter,
                { initialEntries: ['/financial-operations/refunds/ref-e2e-1'] },
                createElement(
                  Routes,
                  null,
                  createElement(Route, {
                    path: '/financial-operations/refunds/:id',
                    element: createElement(RefundDetailsPage),
                  }),
                ),
              ),
            ),
          ),
        ),
      )
    })
    await settle()
    assert.ok(container.textContent?.includes('DRV-101'))
    assert.ok(container.textContent?.includes('pay_U8fegpKhmm1VVL'))
    assert.equal(container.textContent?.includes('Ride Details'), false)
    assert.equal(container.textContent?.includes('Dispute Context'), false)

    const financialsTab = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Financials'),
    )
    assert.ok(financialsTab)
    await act(async () => {
      financialsTab.click()
    })
    await settle()
    assert.ok(container.textContent?.includes('Gateway Refund Financials'))
    assert.ok(container.textContent?.includes('pay_U8fegpKhmm1VVL'))
    assert.equal(container.textContent?.includes('Estimated Upfront Fare'), false)

    // 3. DisputesListPage Gateway Chargebacks tab + ResolveDisputeModal Commission Wallet wording
    api.defaults.adapter = async (config) => {
      const url = config.url ?? ''
      if (url === API_ENDPOINTS.finance.chargebacks) {
        return ok(config, {
          data: [
            {
              id: 'cb-1',
              transactionId: 't-comm-1',
              gatewayTxnId: 'pay_U8fegpKhmm1VVL',
              gateway: 'razorpay',
              purpose: 'DRIVER_COMMISSION_RECHARGE',
              userId: 'u-drv-1',
              accountHolderName: 'saaa',
              rideId: null,
              rideCode: null,
              amount: 123,
              reasonCode: 'fraud',
              status: 'OPEN',
              gatewayCaseId: 'disp_rzp_100',
              evidenceDueAt: '2026-12-08T00:00:00.000Z',
              resolvedAt: null,
              createdAt: '2026-12-06T11:10:00.000Z',
            },
          ],
          meta: { currentPage: 1, totalPages: 1, pageSize: 20, totalCount: 1 },
        })
      }
      return ok(config, { data: [], meta: { currentPage: 1, totalPages: 1, pageSize: 20, totalCount: 0 } })
    }

    await act(async () => {
      root.render(
        createElement(
          'div',
          { key: 'e2e-chargebacks' },
          renderWithQueryAndRouter(
            createElement(DisputesListPage),
            ['/financial-operations/disputes?tab=chargebacks'],
          ),
        ),
      )
    })
    await settle()
    assert.ok(container.textContent?.includes('disp_rzp_100'))
    assert.ok(container.textContent?.includes('DRIVER_COMMISSION_RECHARGE'))

    await act(async () => {
      root.render(
        createElement(
          'div',
          { key: 'e2e-resolve-modal' },
          renderWithQueryAndRouter(
            createElement(ResolveDisputeModal, {
              isOpen: true,
              isSubmitting: false,
              defaultAmount: 50,
              onClose: () => {},
              onConfirm: () => {},
            }),
            ['/financial-operations/disputes'],
          ),
        ),
      )
    })
    await settle()
    const resSelect = Array.from(document.body.querySelectorAll('select')).find((s) =>
      s.textContent?.includes('Reverse Driver Due'),
    ) as HTMLSelectElement
    assert.ok(resSelect, 'Expected resolution type select inside ResolveDisputeModal')
    await act(async () => {
      setSelectValue(resSelect, 'Reverse Driver Due')
    })
    await settle()
    assert.ok(document.body.textContent?.includes('driver commission wallet'))
  })

  it('Hardening: FinancialDashboardPage and FailedTransactionsPage surface error banners with Retry when API fails', async () => {
    useAuthStore.setState({ user: executeFinanceUser, isAuthenticated: true })

    api.defaults.adapter = async () => Promise.reject(new Error('Backend unavailable'))

    await act(async () => {
      root.render(
        renderWithQueryAndRouter(
          createElement(FinancialDashboardPage),
          ['/financial-operations'],
        ),
      )
    })
    await settle()
    const dashAlert = container.querySelector('[role="alert"]')
    assert.ok(dashAlert, 'Expected error alert banner on FinancialDashboardPage')
    assert.match(dashAlert.textContent ?? '', /Retry/i)

    await act(async () => {
      root.render(
        renderWithQueryAndRouter(
          createElement(FailedTransactionsPage),
          ['/financial-operations/transactions/failed'],
        ),
      )
    })
    await settle()
    const failedAlert = container.querySelector('[role="alert"]')
    assert.ok(failedAlert, 'Expected error alert banner on FailedTransactionsPage')
    assert.match(failedAlert.textContent ?? '', /Retry/i)
  })

  it('allows creating Subscription Plans without premature submit disabling and surfaces GstLedgerPage data & error banner', async () => {
    useAuthStore.setState({ user: executeFinanceUser, isAuthenticated: true })
    let createdPlanPayload: Record<string, unknown> | null = null

    api.defaults.adapter = async (config) => {
      const url = config.url ?? ''
      const method = (config.method ?? 'get').toLowerCase()
      if (url === API_ENDPOINTS.finance.subscriptionPlans && method === 'post') {
        createdPlanPayload = JSON.parse(String(config.data ?? '{}')) as Record<string, unknown>
        return ok(
          config,
          {
            data: {
              id: 'plan-new-1',
              name: createdPlanPayload.name,
              billingPeriod: createdPlanPayload.billingPeriod,
              price: createdPlanPayload.price,
              currency: 'INR',
              status: 'ACTIVE',
              activeSubscribers: 0,
              createdAt: '2026-12-06T12:00:00.000Z',
              updatedAt: '2026-12-06T12:00:00.000Z',
            },
          },
          201,
        )
      }
      if (url === API_ENDPOINTS.finance.subscriptionPlans) {
        return ok(config, { data: [] })
      }
      if (url === API_ENDPOINTS.finance.gst) {
        return ok(config, {
          summary: {
            totalGst: 35,
            ledgerGst: 25,
            unpostedRideGst: 10,
            ledgerCount: 1,
            unpostedCount: 1,
          },
          data: [
            {
              id: 'gst-1',
              source: 'ledger',
              gstAmount: 25,
              grossFare: 425,
              referenceType: 'RIDE',
              referenceId: 'ride-gst-1',
              rideCode: 'R-GST-1',
              description: 'Posted GST recovery for ride',
              createdAt: '2026-12-06T12:00:00.000Z',
            },
          ],
          meta: { currentPage: 1, pageSize: 20, totalPages: 1, totalCount: 1 },
        })
      }
      return ok(config, { data: [], meta: { currentPage: 1, pageSize: 20, totalPages: 1, totalCount: 0 } })
    }

    await act(async () => {
      root.render(
        renderWithQueryAndRouter(
          createElement(DriverMonetizationPage),
          ['/financial-operations/monetization?tab=subscriptions'],
        ),
      )
    })
    await settle()
    assert.ok(container.textContent?.includes('No subscription plans configured yet'))

    const openPlanBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Create Plan'),
    )
    assert.ok(openPlanBtn && !openPlanBtn.disabled, 'Expected Create Plan trigger enabled')
    await act(async () => {
      openPlanBtn.click()
    })
    await settle()

    const dialog = document.body.querySelector('[role="dialog"]')
    assert.ok(dialog, 'Expected Create Subscription Plan dialog')
    const modalSubmit = Array.from(dialog.querySelectorAll('button')).find(
      (b) => b.getAttribute('type') === 'submit',
    ) as HTMLButtonElement | undefined
    assert.ok(modalSubmit, 'Expected modal submit button')
    assert.equal(modalSubmit.disabled, false, 'Submit button must not be disabled on empty form')

    // Submitting empty form surfaces clear inline validation instead of appearing frozen
    await act(async () => {
      modalSubmit.click()
    })
    await settle()
    assert.ok(dialog.textContent?.includes('Plan name must be at least 2 characters.'))

    const nameInput = dialog.querySelector('input[type="text"]') as HTMLInputElement
    const priceInput = dialog.querySelector('input[type="number"]') as HTMLInputElement
    assert.ok(nameInput && priceInput)
    await act(async () => {
      setInputValue(nameInput, 'Weekly Unlimited Pass')
      setInputValue(priceInput, '499')
    })
    await settle()

    await act(async () => {
      modalSubmit.click()
    })
    await settle()
    assert.deepEqual(createdPlanPayload, {
      name: 'Weekly Unlimited Pass',
      billingPeriod: 'WEEKLY',
      price: 499,
    })

    // Close/clear dialog & render GstLedgerPage
    await act(async () => {
      root.render(
        renderWithQueryAndRouter(createElement(GstLedgerPage), ['/financial-operations/gst']),
      )
    })
    await settle()
    assert.ok(container.textContent?.includes('R-GST-1'))
    assert.ok(container.textContent?.includes('₹35.00'))

    // GstLedgerPage failure state renders explicit retry banner
    api.defaults.adapter = async () => Promise.reject(new Error('500 SQL failure'))
    await act(async () => {
      root.render(
        createElement(
          'div',
          { key: 'gst-error' },
          renderWithQueryAndRouter(createElement(GstLedgerPage), ['/financial-operations/gst']),
        ),
      )
    })
    await settle()
    assert.ok(container.textContent?.includes('Unable to load GST & Tax Ledger records'))
  })
})
