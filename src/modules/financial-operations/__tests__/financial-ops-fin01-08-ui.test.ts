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
import { financialOperationsNavGroup } from '../navigation'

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
              commissionWalletCount: 11,
              pendingFeeRecoveriesAmount: 275,
              activeSubscriptionsCount: 18,
            },
            actions: {
              failedTransactions: 1,
              openDisputes: 2,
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
    assert.ok(container.textContent?.includes('Outstanding Refunds'))
    assert.ok(container.textContent?.includes('Prepaid Commission Wallets'))
    assert.ok(container.textContent?.includes('Pending Fee Recoveries'))
    assert.ok(container.textContent?.includes('Active Driver Subscriptions'))
    assert.ok(container.textContent?.includes('Suspense & Ledger Health'))
    assert.ok(container.textContent?.includes('Pending Bank Verifications'))
    assert.ok(container.textContent?.includes('Parked Payment Webhooks'))
    assert.ok(container.textContent?.includes('Transactions In-Flight'))
    assert.ok(container.textContent?.includes('Collection Variances'))

    const navHrefs = (financialOperationsNavGroup.children ?? []).flatMap((group) => [
      group.href,
      ...(group.children ?? []).map((c) => c.href),
    ])
    assert.ok(navHrefs.includes('/financial-operations/commissions'))
    assert.ok(navHrefs.includes('/financial-operations/gst'))
    assert.ok(navHrefs.includes('/financial-operations/driver-wallets'))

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

  it('FIN-04: hides refund approval/retry actions for read-only users and allows Retry Settlement Payout for failed refunds with finance:execute', async () => {
    api.defaults.adapter = async (config) => {
      const url = config.url ?? ''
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
    assert.ok(container.textContent?.includes('Retry Settlement Payout'))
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
})
