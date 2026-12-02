import '../../dashboard/__tests__/dom-env'
import { describe, it, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import React, { act, createElement, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import type { InternalAxiosRequestConfig } from 'axios'
import { api } from '@/infrastructure/api'
import { useAuthStore, type User } from '@/store/auth.store'
import { ToastProvider } from '@/shared/context/toast'
import { CustomerLtvCard } from '../components/CustomerLtvCard'
import { CustomersOverviewPage } from '../pages/CustomersOverviewPage'
import { DeletionRequestsPage } from '../pages/DeletionRequestsPage'
import { RidersListPage } from '../pages/RidersListPage'
import { RiderDetailsPage } from '../pages/RiderDetailsPage'
import type {
  CustomerLtvMetric,
  RiderDeletionRequestsResponse,
  RiderDetails,
  RiderEntity,
  RiderOverviewDto,
} from '../types'

const opsAdmin: User = {
  id: 'u-ops-admin',
  name: 'Operations Admin',
  email: 'ops@zaroorat.test',
  role: 'admin',
  roles: ['admin'],
  permissions: ['riders:read', 'riders:write'],
}

const supportAgent: User = {
  id: 'u-support',
  name: 'Support Agent',
  email: 'support@zaroorat.test',
  role: 'support',
  roles: ['support'],
  permissions: ['riders:read'],
}

const RIDER_ROWS: RiderEntity[] = [
  {
    id: 'rid-active-1',
    riderId: 'CUST-ACTIVE01',
    fullName: 'Sana Mir',
    mobileNumber: '+919900000001',
    email: 'sana@zaroorat.test',
    riderStatus: 'active',
    ratingAvg: 4.9,
    totalRides: 5,
    walletBalance: 120,
    ltv: {
      totalGmv: 1500,
      commission: 180,
      gst: 45,
      completedRides: 5,
      currency: 'INR',
      reportingTimeZone: 'Asia/Kolkata',
    },
    joinedAt: '2026-10-05T06:00:00.000Z',
    createdAt: '2026-10-05T06:00:00.000Z',
    updatedAt: '2026-10-05T06:00:00.000Z',
    emergencyContacts: [],
  },
  {
    id: 'rid-susp-2',
    riderId: 'CUST-SUSP0002',
    fullName: 'Zaid Khan',
    mobileNumber: '+919900000002',
    riderStatus: 'suspended',
    ratingAvg: 4.2,
    totalRides: 2,
    walletBalance: 0,
    ltv: {
      totalGmv: 600,
      commission: 60,
      gst: 15,
      completedRides: 2,
      currency: 'INR',
      reportingTimeZone: 'Asia/Kolkata',
    },
    joinedAt: '2026-10-20T06:00:00.000Z',
    createdAt: '2026-10-20T06:00:00.000Z',
    updatedAt: '2026-10-20T06:00:00.000Z',
    emergencyContacts: [],
  },
]

function buildRiderDetail(overrides?: Partial<RiderDetails>): RiderDetails {
  return {
    ...RIDER_ROWS[0],
    cancelRate: 0,
    noShowCount: 0,
    isPhoneVerified: true,
    isEmailVerified: true,
    hasRidePin: true,
    ridePinVersion: 1,
    languageCode: 'en',
    referralsCount: 0,
    stats: {
      totalRides: 5,
      completedRides: 5,
      cancelledByCustomer: 0,
      cancelledByDriver: 0,
      totalSpent: 1500,
      cancelRate: 0,
      noShowCount: 0,
    },
    ratingBreakdown: { avgRating: 4.9, totalRatings: 3, star5: 3, star4: 0, star3: 0, star2: 0, star1: 0 },
    devices: [],
    savedPlaces: [],
    emergencyContactsList: [],
    supportTickets: [],
    reviews: [],
    ledger: [],
    rideHistory: [],
    timeline: [],
    auditLogs: [],
    ...overrides,
  }
}

const flush = (ms = 0) => act(async () => new Promise((r) => setTimeout(r, ms)))

interface RecordedRequest {
  method: string
  url: string
  params?: Record<string, unknown>
  data?: unknown
}

const originalAdapter = api.defaults.adapter
let requests: RecordedRequest[] = []
let container: HTMLDivElement
let root: Root
let currentLocation = '/'

const LocationTracker: React.FC = () => {
  const location = useLocation()
  currentLocation = location.pathname
  return null
}

async function settle() {
  for (let i = 0; i < 10; i++) {
    await flush(10)
  }
}

function renderWithRouter(initialEntry: string, element: React.ReactElement) {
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
        { initialEntries: [initialEntry] },
        createElement(LocationTracker),
        element,
      ),
    ),
  )
}

function click(el: Element | null) {
  assert.ok(el, 'Expected element to exist before clicking')
  act(() => {
    ;(el as HTMLElement).click()
  })
}

describe('Customer Management: CUST-01 LTV Switcher, CUST-02 Action Column, CUST-03 Dropdown', () => {
  beforeEach(() => {
    requests = []
    currentLocation = '/'
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    useAuthStore.setState({ user: opsAdmin, token: 'test-token', isAuthenticated: true })
  })

  afterEach(async () => {
    await act(async () => root.unmount())
    container.remove()
    api.defaults.adapter = originalAdapter
    document.body.innerHTML = ''
  })

  it('CUST-01 (unit states): renders Total GMV, Commission, GST separately with loading/empty/error/unavailable states', async () => {
    const Harness: React.FC<{
      initialLtv?: RiderDetails['ltv'] | null
      isLoading?: boolean
      isError?: boolean
      onRetry?: () => void
    }> = ({ initialLtv, isLoading, isError, onRetry }) => {
      const [metric, setMetric] = useState<CustomerLtvMetric>('gmv')
      return createElement(CustomerLtvCard, {
        ltv: initialLtv,
        selectedMetric: metric,
        onMetricChange: setMetric,
        isLoading,
        isError,
        onRetry,
      })
    }

    await act(async () => {
      root.render(
        createElement(Harness, {
          initialLtv: {
            totalGmv: 2400.5,
            commission: 288,
            gst: 54.25,
            completedRides: 8,
            currency: 'INR',
            reportingTimeZone: 'Asia/Kolkata',
          },
        }),
      )
    })

    const primaryValue = () =>
      container.querySelector('[data-testid="customer-ltv-primary-value"]')?.textContent ?? ''

    // Default Total GMV + direct-P2P disclosure
    assert.equal(primaryValue(), '₹ 2,400.50')
    assert.match(container.textContent ?? '', /it is not Zaroorat platform revenue/i)

    // Switch to Commission (separate from GST)
    click(container.querySelector('[data-testid="ltv-tab-commission"]'))
    assert.equal(primaryValue(), '₹ 288.00')
    assert.match(container.textContent ?? '', /excludes GST/i)

    // Switch to GST
    click(container.querySelector('[data-testid="ltv-tab-gst"]'))
    assert.equal(primaryValue(), '₹ 54.25')
    assert.match(container.textContent ?? '', /separately from platform commission/i)

    // Empty state (0 completed rides)
    await act(async () => {
      root.render(
        createElement(Harness, {
          initialLtv: {
            totalGmv: 0,
            commission: 0,
            gst: 0,
            completedRides: 0,
            currency: 'INR',
            reportingTimeZone: 'Asia/Kolkata',
          },
        }),
      )
    })
    assert.equal(primaryValue(), '₹ 0.00')
    assert.match(container.textContent ?? '', /No completed trips recorded in this period/i)

    // Loading state
    await act(async () => {
      root.render(createElement(Harness, { isLoading: true }))
    })
    assert.ok(container.querySelector('[data-testid="customer-ltv-loading"]'))

    // Error + retry state
    let retried = false
    await act(async () => {
      root.render(
        createElement(Harness, {
          isError: true,
          onRetry: () => {
            retried = true
          },
        }),
      )
    })
    assert.ok(container.querySelector('[data-testid="customer-ltv-error"]'))
    const retryBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Retry'),
    )
    click(retryBtn ?? null)
    assert.equal(retried, true)

    // Missing backend financial data -> unavailable state, never hardcoded numbers
    await act(async () => {
      root.render(createElement(Harness, { initialLtv: null }))
    })
    assert.ok(container.querySelector('[data-testid="customer-ltv-unavailable"]'))
  })

  it('CUST-01 (Customer Profile): fetches real backend LTV and respects preset & custom ride date filters', async () => {
    api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      const path = (config.url ?? '').split('?')[0].replace(/^\/api\/v1/, '')
      const params = config.params as Record<string, unknown> | undefined
      requests.push({ method: (config.method ?? 'get').toUpperCase(), url: path, params })

      const isFiltered = Boolean(params?.startDate || params?.endDate)
      const data = isFiltered
        ? buildRiderDetail({
            ltv: {
              totalGmv: 450,
              commission: 45,
              gst: 12,
              completedRides: 2,
              currency: 'INR',
              reportingTimeZone: 'Asia/Kolkata',
              startDate: String(params?.startDate ?? ''),
              endDate: String(params?.endDate ?? ''),
            },
          })
        : buildRiderDetail()

      return {
        data: { data },
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      }
    }

    await act(async () => {
      root.render(
        renderWithRouter(
          '/riders/rid-active-1',
          createElement(
            Routes,
            null,
            createElement(Route, { path: '/riders/:id', element: createElement(RiderDetailsPage) }),
          ),
        ),
      )
    })
    await settle()

    assert.equal(requests.length, 1)
    assert.equal(requests[0].url, '/admin/riders/rid-active-1')
    assert.equal(
      container.querySelector('[data-testid="customer-ltv-primary-value"]')?.textContent,
      '₹ 1,500.00',
    )

    // Switch to Commission then GST on Customer Profile
    click(container.querySelector('[data-testid="ltv-tab-commission"]'))
    assert.equal(
      container.querySelector('[data-testid="customer-ltv-primary-value"]')?.textContent,
      '₹ 180.00',
    )
    click(container.querySelector('[data-testid="ltv-tab-gst"]'))
    assert.equal(
      container.querySelector('[data-testid="customer-ltv-primary-value"]')?.textContent,
      '₹ 45.00',
    )

    // Open "All time" period menu -> choose "Last 7 days" -> refetches with IST startDate & endDate
    click(container.querySelector('[data-testid="ltv-period-trigger"]'))
    await flush(10)
    click(container.querySelector('[data-testid="ltv-preset-7d"]'))
    await settle()

    const filteredReq = requests.find((r) => Boolean(r.params?.startDate && r.params?.endDate))
    assert.ok(filteredReq, 'Expected GET /admin/riders/rid-active-1 with startDate & endDate')
    assert.equal(
      container.querySelector('[data-testid="customer-ltv-primary-value"]')?.textContent,
      '₹ 12.00',
    )

    // Switch to "Custom range" -> Reset Dates button clears filter and restores All-time value
    click(container.querySelector('[data-testid="ltv-period-trigger"]'))
    await flush(10)
    click(container.querySelector('[data-testid="ltv-preset-custom"]'))
    await flush(10)
    click(container.querySelector('[data-testid="ltv-date-reset"]'))
    await settle()
    assert.equal(
      container.querySelector('[data-testid="customer-ltv-primary-value"]')?.textContent,
      '₹ 45.00',
    )

    // Redundant Quick Actions / fake Verify Devices / misleading No PIN are removed
    assert.doesNotMatch(container.textContent ?? '', /Quick Actions/)
    assert.doesNotMatch(container.textContent ?? '', /Verify Devices/)
    assert.doesNotMatch(container.textContent ?? '', /\bNo PIN\b/)
    assert.equal(
      container.querySelector('[data-testid="security-safety-headline"]')?.textContent,
      'Verified',
    )

    // Read-only support agent (riders:read only) must not see Suspend / Block Account buttons anywhere
    await act(async () => {
      useAuthStore.setState({ user: supportAgent })
    })
    await flush(10)
    assert.doesNotMatch(container.textContent ?? '', /Suspend Account|Block Account|Activate Account/)
  })

  it('CUST-01 & CUST-02 & CUST-03 (Customer Directory): switches cohort LTV + table column and enforces RBAC action dropdown options', async () => {
    api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      const path = (config.url ?? '').split('?')[0].replace(/^\/api\/v1/, '')
      const method = (config.method ?? 'get').toUpperCase()
      requests.push({ method, url: path, params: config.params as Record<string, unknown>, data: config.data })

      if (path === '/admin/riders' && method === 'GET') {
        return {
          data: { data: RIDER_ROWS, meta: { currentPage: 1, totalPages: 1, pageSize: 100, totalCount: 2 } },
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        }
      }
      if (path.endsWith('/suspend') && method === 'POST') {
        return {
          data: { data: buildRiderDetail({ riderStatus: 'suspended' }) },
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        }
      }
      if (path.endsWith('/activate') && method === 'POST') {
        return {
          data: { data: buildRiderDetail({ riderStatus: 'active' }) },
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        }
      }
      return { data: {}, status: 404, statusText: 'Not Found', headers: {}, config }
    }

    // 1. Mount as Operations Admin (riders:read + riders:write)
    await act(async () => {
      root.render(
        renderWithRouter(
          '/riders',
          createElement(
            Routes,
            null,
            createElement(Route, { path: '/riders', element: createElement(RidersListPage) }),
            createElement(Route, { path: '/riders/:id', element: createElement('div', null, 'DETAIL_PAGE') }),
          ),
        ),
      )
    })
    await settle()

    // Cohort Total GMV = 1500 + 600 = 2100.00
    assert.equal(
      container.querySelector('[data-testid="customer-ltv-primary-value"]')?.textContent,
      '₹ 2,100.00',
    )
    click(container.querySelector('[data-testid="ltv-tab-commission"]'))
    assert.equal(
      container.querySelector('[data-testid="customer-ltv-primary-value"]')?.textContent,
      '₹ 240.00',
    )
    click(container.querySelector('[data-testid="ltv-tab-gst"]'))
    assert.equal(
      container.querySelector('[data-testid="customer-ltv-primary-value"]')?.textContent,
      '₹ 60.00',
    )

    // Filter by Search -> Cohort LTV updates dynamically to Zaid Khan only (GST = 15.00)
    const searchInput = container.querySelector('input[placeholder*="Search by customer"]') as HTMLInputElement
    assert.ok(searchInput)
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
      setter.call(searchInput, 'Zaid')
      searchInput.dispatchEvent(new window.Event('input', { bubbles: true }))
    })
    await settle()
    assert.equal(
      container.querySelector('[data-testid="customer-ltv-primary-value"]')?.textContent,
      '₹ 15.00',
    )

    // Open ActionDropdown for Zaid Khan (suspended) -> should have View Profile + Reactivate Account
    const menuTriggers = container.querySelectorAll('button[aria-haspopup="menu"]')
    assert.equal(menuTriggers.length, 1)
    click(menuTriggers[0])
    await flush(10)
    const suspendedMenuItems = Array.from(document.body.querySelectorAll('[role="menuitem"]')).map((m) =>
      m.textContent?.trim(),
    )
    assert.deepEqual(suspendedMenuItems, ['View Profile', 'Reactivate Account'])

    // Close open ActionDropdown via mousedown outside before clearing search
    await act(async () => {
      document.body.dispatchEvent(new window.MouseEvent('mousedown', { bubbles: true }))
    })
    await flush(10)

    // Clear search so Sana Mir (active) appears
    const resetBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Reset',
    )
    click(resetBtn ?? null)
    await settle()

    const triggersAll = container.querySelectorAll('button[aria-haspopup="menu"]')
    assert.equal(triggersAll.length, 2)
    click(triggersAll[0]) // Sana Mir (active)
    await flush(10)
    const activeMenuItems = Array.from(document.body.querySelectorAll('[role="menuitem"]')).map((m) =>
      m.textContent?.trim(),
    )
    assert.deepEqual(activeMenuItems, ['View Profile', 'Suspend Account', 'Block Account'])

    // Trigger Suspend Account -> confirm modal -> sends POST /admin/riders/rid-active-1/suspend
    const suspendItem = Array.from(document.body.querySelectorAll('[role="menuitem"]')).find((m) =>
      m.textContent?.includes('Suspend Account'),
    )
    click(suspendItem ?? null)
    await flush(10)
    const confirmBtn = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Confirm Action'),
    )
    click(confirmBtn ?? null)
    await settle()
    assert.ok(
      requests.some((r) => r.method === 'POST' && r.url === '/admin/riders/rid-active-1/suspend'),
      'Expected POST /admin/riders/rid-active-1/suspend on confirm',
    )
    const closeSuccessBtn = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Back to Customers'),
    )
    if (closeSuccessBtn) click(closeSuccessBtn)
    await flush(10)

    // 2. Switch user to Support (riders:read only) -> only View Profile in dropdown, Manage still navigates
    useAuthStore.setState({ user: supportAgent })
    await flush(10)
    const supportTriggers = container.querySelectorAll('button[aria-haspopup="menu"]')
    click(supportTriggers[0])
    await flush(10)
    const supportMenuItems = Array.from(document.body.querySelectorAll('[role="menuitem"]')).map((m) =>
      m.textContent?.trim(),
    )
    assert.deepEqual(supportMenuItems, ['View Profile'])

    // Clicking Manage navigates to /riders/:id
    const manageBtns = Array.from(container.querySelectorAll('button')).filter((b) =>
      b.textContent?.includes('Manage'),
    )
    assert.equal(manageBtns.length, 2)
    click(manageBtns[0])
    await settle()
    assert.equal(currentLocation, '/riders/rid-active-1')
  })

  it('CustomersOverviewPage: renders real counts, cohort LTV switcher, recent signups, and upcoming deletions', async () => {
    const mockOverview: RiderOverviewDto = {
      counts: {
        totalCustomers: 42,
        activeCustomers: 38,
        suspendedCustomers: 3,
        blockedCustomers: 1,
        phoneVerifiedCustomers: 40,
        customersWithRides: 29,
        repeatCustomers: 18,
        pendingDeletionRequests: 2,
      },
      ltv: {
        totalGmv: 125000,
        commission: 15000,
        gst: 2700,
        completedRides: 320,
        currency: 'INR',
        reportingTimeZone: 'Asia/Kolkata',
      },
      recentCustomers: [RIDER_ROWS[0]],
      upcomingDeletions: [
        {
          id: 'del-up-1',
          userId: 'rid-susp-2',
          riderId: 'CUST-SUSP02',
          fullName: 'Zaid Khan',
          mobileNumber: '+919900000002',
          email: 'zaid@zaroorat.test',
          riderStatus: 'suspended',
          status: 'PENDING',
          requestedAt: '2026-11-25T10:00:00.000Z',
          scheduledFor: '2026-12-05T10:00:00.000Z',
        },
      ],
    }

    api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      const url = config.url ?? ''
      requests.push({ method: (config.method ?? 'get').toUpperCase(), url, params: config.params })
      if (url === '/admin/riders/overview') {
        return {
          data: { status: 'success', data: mockOverview },
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        }
      }
      if (url === '/admin/riders') {
        return {
          data: {
            status: 'success',
            data: RIDER_ROWS,
            meta: { currentPage: 1, totalPages: 1, pageSize: 100, totalCount: RIDER_ROWS.length },
          },
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        }
      }
      throw new Error(`Unexpected API URL in overview test: ${url}`)
    }

    await act(async () => {
      root.render(
        renderWithRouter(
          '/riders/overview',
          createElement(
            Routes,
            null,
            createElement(Route, { path: '/riders/overview', element: createElement(CustomersOverviewPage) }),
            createElement(Route, { path: '/riders', element: createElement(RidersListPage) }),
            createElement(Route, { path: '/riders/:id', element: createElement('div', null, 'Customer Detail Route') }),
          ),
        ),
      )
    })
    await settle()

    assert.match(container.textContent ?? '', /Customer Overview/)
    assert.match(container.textContent ?? '', /42/)
    assert.match(container.textContent ?? '', /Repeat Customers/)
    assert.match(container.textContent ?? '', /Completed Trips/)
    assert.match(container.textContent ?? '', /Customer Engagement Funnel/)
    assert.match(container.textContent ?? '', /Customer Ride Engagement/)
    assert.match(container.textContent ?? '', /Customer Account Status/)
    assert.match(container.textContent ?? '', /Customer Compliance Alerts/)
    assert.match(container.textContent ?? '', /Quick Actions/)
    assert.match(container.textContent ?? '', /Sana Mir/)
    assert.match(container.textContent ?? '', /Zaid Khan/)
    assert.equal(container.querySelectorAll('svg circle').length >= 6, true)
    assert.equal(
      container.querySelector('[data-testid="customer-ltv-primary-value"]')?.textContent,
      '₹ 1,25,000.00',
    )

    click(container.querySelector('[data-testid="ltv-tab-commission"]'))
    assert.equal(
      container.querySelector('[data-testid="customer-ltv-primary-value"]')?.textContent,
      '₹ 15,000.00',
    )

    click(container.querySelector('[data-testid="ltv-tab-gst"]'))
    assert.equal(
      container.querySelector('[data-testid="customer-ltv-primary-value"]')?.textContent,
      '₹ 2,700.00',
    )

    // Quick Action "Suspended List" navigates to /riders?status=suspended and filters Customers Directory
    const suspendedQuickBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Suspended List'),
    )
    click(suspendedQuickBtn ?? null)
    await settle()
    assert.equal(currentLocation, '/riders')
    assert.match(container.textContent ?? '', /Zaid Khan/)
    assert.doesNotMatch(container.textContent ?? '', /Sana Mir/)
  })

  it('DeletionRequestsPage: renders status counts, rows, and filters by PillTabs', async () => {
    const allItems: RiderDeletionRequestsResponse = {
      data: [
        {
          id: 'del-1',
          userId: 'rid-active-1',
          riderId: 'CUST-ACTIVE01',
          fullName: 'Sana Mir',
          mobileNumber: '+919900000001',
          riderStatus: 'active',
          status: 'PENDING',
          requestedAt: '2026-11-20T10:00:00.000Z',
          scheduledFor: '2026-12-20T10:00:00.000Z',
        },
        {
          id: 'del-2',
          userId: 'rid-erased-9',
          riderId: 'CUST-ERASED09',
          fullName: 'Erased Customer',
          mobileNumber: '+919900000009',
          riderStatus: 'blocked',
          status: 'ERASED',
          requestedAt: '2026-10-01T10:00:00.000Z',
          scheduledFor: '2026-10-31T10:00:00.000Z',
          erasedAt: '2026-10-31T10:05:00.000Z',
        },
      ],
      meta: { currentPage: 1, totalPages: 1, pageSize: 20, totalCount: 2 },
      counts: { all: 2, pending: 1, erased: 1, cancelled: 0 },
    }

    api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      const url = config.url ?? ''
      const params = (config.params ?? {}) as Record<string, unknown>
      requests.push({ method: (config.method ?? 'get').toUpperCase(), url, params })
      if (url === '/admin/riders/deletion-requests') {
        const filtered =
          params.status && params.status !== 'all'
            ? allItems.data.filter((r) => r.status === params.status)
            : allItems.data
        return {
          data: {
            status: 'success',
            data: filtered,
            meta: { ...allItems.meta, totalCount: filtered.length },
            counts: allItems.counts,
          },
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        }
      }
      throw new Error(`Unexpected API URL in deletion requests test: ${url}`)
    }

    await act(async () => {
      root.render(
        renderWithRouter(
          '/riders/deletion-requests',
          createElement(
            Routes,
            null,
            createElement(Route, { path: '/riders/deletion-requests', element: createElement(DeletionRequestsPage) }),
            createElement(Route, { path: '/riders/:id', element: createElement('div', null, 'Customer Detail Route') }),
          ),
        ),
      )
    })
    await settle()

    assert.match(container.textContent ?? '', /Account Deletion Requests/)
    assert.match(container.textContent ?? '', /Sana Mir/)
    assert.match(container.textContent ?? '', /Erased Customer/)

    const pendingTab = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Pending'),
    )
    click(pendingTab ?? null)
    await settle()

    assert.ok(
      requests.some((r) => r.url === '/admin/riders/deletion-requests' && r.params?.status === 'PENDING'),
      'Expected GET /admin/riders/deletion-requests with status=PENDING after clicking Pending tab',
    )
    assert.doesNotMatch(container.textContent ?? '', /Erased Customer/)
  })

  it('RiderDetailsPage Wallet & Referrals tab: renders wallet balance, referral code, P2P disclosure, and ledger', async () => {
    const mockDetail = buildRiderDetail({
      walletBalance: 450.5,
      referralCode: 'ZRR-SANA01',
      referralsCount: 4,
      ledger: [
        {
          id: 'led-1',
          date: '2026-11-10T09:00:00.000Z',
          type: 'TOPUP',
          amount: 500,
          balanceAfter: 500,
        },
        {
          id: 'led-2',
          date: '2026-11-11T09:00:00.000Z',
          type: 'CASHBACK',
          amount: 50,
          balanceAfter: 450.5,
          rideId: 'ride-77',
        },
      ],
    })

    api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      const url = config.url ?? ''
      requests.push({ method: (config.method ?? 'get').toUpperCase(), url, params: config.params })
      if (url === '/admin/riders/rid-active-1') {
        return {
          data: { status: 'success', data: mockDetail },
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        }
      }
      throw new Error(`Unexpected API URL in wallet tab test: ${url}`)
    }

    await act(async () => {
      root.render(
        renderWithRouter(
          '/riders/rid-active-1',
          createElement(
            Routes,
            null,
            createElement(Route, { path: '/riders/:id', element: createElement(RiderDetailsPage) }),
          ),
        ),
      )
    })
    await settle()

    const walletTab = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Wallet & Referrals'),
    )
    assert.ok(walletTab, 'Expected Wallet & Referrals tab button to be rendered')
    click(walletTab ?? null)
    await flush(10)

    assert.match(container.textContent ?? '', /₹ 450\.50/)
    assert.match(container.textContent ?? '', /ZRR-SANA01/)
    assert.match(container.textContent ?? '', /Successful Referrals/)
    assert.match(container.textContent ?? '', /Customers pay ride fares directly to drivers/i)
    assert.match(container.textContent ?? '', /TOPUP/)
    assert.match(container.textContent ?? '', /CASHBACK/)
    assert.match(container.textContent ?? '', /#ride-77/)
  })

  it('Audit fixes: renders exact deletion status, No login recorded, no synthetic timeline, and unavailable error states', async () => {
    const partialDetail = buildRiderDetail({
      lastActiveAt: undefined,
      languageCode: undefined,
      hasRidePin: true,
      isPhoneVerified: true,
      timeline: [],
      deletionRequest: {
        status: 'CANCELLED',
        requestedAt: '2026-11-01T10:00:00.000Z',
        scheduledFor: '2026-12-01T10:00:00.000Z',
      },
    })

    api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      const url = config.url ?? ''
      requests.push({ method: (config.method ?? 'get').toUpperCase(), url, params: config.params })
      if (url === '/admin/riders/rid-active-1') {
        return {
          data: { status: 'success', data: partialDetail },
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        }
      }
      if (url === '/admin/riders/overview') {
        throw Object.assign(new Error('Overview outage'), { response: { status: 500 } })
      }
      if (url === '/admin/riders') {
        return {
          data: {
            status: 'success',
            data: [RIDER_ROWS[0]],
            meta: { currentPage: 1, totalPages: 6, pageSize: 25, totalCount: 150 },
            counts: { all: 150, active: 140, suspended: 7, blocked: 3 },
            cohortLtv: {
              totalGmv: 985000,
              commission: 98500,
              gst: 17730,
              completedRides: 1240,
              currency: 'INR',
              reportingTimeZone: 'Asia/Kolkata',
            },
          },
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        }
      }
      throw new Error(`Unexpected API URL in audit fix test: ${url}`)
    }

    // 1. RiderDetailsPage checks
    await act(async () => {
      root.render(
        renderWithRouter(
          '/riders/rid-active-1',
          createElement(Routes, null, createElement(Route, { path: '/riders/:id', element: createElement(RiderDetailsPage) })),
        ),
      )
    })
    await settle()

    assert.match(container.textContent ?? '', /No login recorded/)
    assert.doesNotMatch(container.textContent ?? '', /Pending \(CANCELLED\)/)
    assert.match(container.textContent ?? '', /Cancelled/)
    assert.doesNotMatch(container.textContent ?? '', /English \(EN\)/)
    assert.match(container.textContent ?? '', /No recent activity events recorded/)
    assert.doesNotMatch(container.textContent ?? '', /Phone verified/)

    // 2. CustomersOverviewPage outage -> shows Unavailable & '—', never '0'
    await act(async () => root.unmount())
    root = createRoot(container)
    await act(async () => {
      root.render(
        renderWithRouter(
          '/riders/overview',
          createElement(Routes, null, createElement(Route, { path: '/riders/overview', element: createElement(CustomersOverviewPage) })),
        ),
      )
    })
    await settle()

    assert.ok(container.querySelector('[data-testid="customers-overview-error"]'))
    assert.match(container.textContent ?? '', /Unavailable/)

    // 3. RidersListPage multi-page server counts + cohortLtv + pagination
    await act(async () => root.unmount())
    root = createRoot(container)
    await act(async () => {
      root.render(
        renderWithRouter(
          '/riders',
          createElement(Routes, null, createElement(Route, { path: '/riders', element: createElement(RidersListPage) })),
        ),
      )
    })
    await settle()

    assert.match(container.textContent ?? '', /150/)
    assert.match(container.textContent ?? '', /140/)
    assert.equal(
      container.querySelector('[data-testid="customer-ltv-primary-value"]')?.textContent,
      '₹ 9,85,000.00',
    )
    assert.match(container.textContent ?? '', /Next/)
  })
})
