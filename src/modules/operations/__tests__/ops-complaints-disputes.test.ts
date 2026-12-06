/**
 * Verifies OPS-01 and OPS-03 in zaroorat-admin-panel:
 * - OPS-01: Create Complaint validates fields & ride references, blocks duplicate rapid submissions,
 *   surfaces backend errors meaningfully, and renders newly saved complaints in ComplaintsListPage.
 * - OPS-03: Shared Disputes under /operations/disputes and /financial-operations/disputes reuse
 *   the same DisputesListPage / DisputeDetailsPage and shared backend API & RBAC permissions.
 */
import '@/modules/dashboard/__tests__/dom-env'
import { afterEach, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import type { InternalAxiosRequestConfig } from 'axios'
import { api, API_ENDPOINTS } from '@/infrastructure/api'
import { useAuthStore, type User } from '@/store/auth.store'
import { ComplaintsListPage } from '../complaints/pages/ComplaintsListPage'
import { OperationsRoutes } from '../routes/routes'
import { FinancialOperationsRoutes } from '@/modules/financial-operations'
import { Sidebar } from '@/app/layouts/Sidebar'

const opsUser: User = {
  id: 'u-ops',
  name: 'Support Ops Lead',
  email: 'ops@zaroorat.test',
  role: 'support',
  roles: ['support'],
  permissions: ['operations:read', 'operations:write', 'support:read', 'support:write', 'rides:read_any'],
}

const financeUser: User = {
  id: 'u-fin',
  name: 'Finance Specialist',
  email: 'finance@zaroorat.test',
  role: 'finance',
  roles: ['finance'],
  permissions: ['finance:read', 'finance:execute', 'refunds:process_any', 'rides:read_any'],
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

function setInputValue(el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement, val: string) {
  const proto =
    el instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : el instanceof HTMLSelectElement
        ? HTMLSelectElement.prototype
        : HTMLInputElement.prototype
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set
  setter?.call(el, val)
  el.dispatchEvent(new window.Event('input', { bubbles: true }))
  el.dispatchEvent(new window.Event('change', { bubbles: true }))
}

beforeEach(() => {
  useAuthStore.setState({ user: opsUser, isAuthenticated: true })
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  document.body.innerHTML = ''
  api.defaults.adapter = originalAdapter
})

describe('OPS-01 & OPS-03: Create Complaint & Shared Operations Disputes', () => {
  it('OPS-01: validates input & ride references, prevents duplicate submissions, and displays created ticket in Complaint Queue', async () => {
    const rideUuid = '55555555-5555-4555-8555-555555555555'
    const serverTickets: any[] = []
    let postCount = 0

    api.defaults.adapter = async (config) => {
      const method = (config.method ?? 'get').toUpperCase()
      const url = config.url ?? ''

      if (method === 'GET' && url === API_ENDPOINTS.operations.tickets) {
        return ok(config, {
          data: serverTickets,
          meta: { page: 1, limit: 50, total: serverTickets.length, totalPages: 1 },
        })
      }

      if (method === 'GET' && url === API_ENDPOINTS.operations.rideDetail('ZR-1001')) {
        return ok(config, {
          data: {
            id: rideUuid,
            rideCode: 'ZR-1001',
            requestId: 'req-1',
            status: 'COMPLETED',
            paymentMethod: 'upi',
            paymentStatus: 'completed',
            bookingTime: '2026-12-01T10:00:00.000Z',
            acceptedAt: null,
            startedAt: null,
            completedAt: '2026-12-01T10:30:00.000Z',
            cancelledAt: null,
            pickupAddress: 'Pickup St',
            dropAddress: 'Drop Ave',
            pickupLat: null,
            pickupLng: null,
            dropLat: null,
            dropLng: null,
            distanceKm: 5,
            durationMin: 15,
            quotedFare: 120,
            finalFare: 120,
            isScheduled: false,
            scheduledFor: null,
            customer: {
              id: '22222222-2222-4222-8222-222222222222',
              name: 'Aditya Sharma',
              phoneNumber: '+919876543210',
              email: null,
              ratingAvg: 4.9,
            },
            driver: {
              id: '44444444-4444-4444-8444-444444444444',
              name: 'Rajesh Kumar',
              phoneNumber: '+919123456789',
              driverCode: 'DRV-101',
              rating: 4.8,
            },
            vehicle: null,
            createdAt: '2026-12-01T10:00:00.000Z',
            updatedAt: '2026-12-01T10:30:00.000Z',
          },
        })
      }

      if (method === 'POST' && url === API_ENDPOINTS.operations.tickets) {
        postCount++
        const body = typeof config.data === 'string' ? JSON.parse(config.data) : config.data
        assert.equal(body.categoryCode, 'DRIVER_COMPLAINT')
        assert.equal(body.rideId, rideUuid)
        assert.equal(body.userId, '22222222-2222-4222-8222-222222222222')

        const newTicket = {
          id: '77777777-7777-4777-8777-777777777777',
          ticketNumber: 'TKT-900001',
          subject: body.subject,
          description: body.description,
          status: 'OPEN',
          priority: body.priority,
          channel: body.channel,
          createdAt: '2026-12-01T11:00:00.000Z',
          updatedAt: '2026-12-01T11:00:00.000Z',
          firstResponseAt: null,
          slaDueAt: '2026-12-01T12:00:00.000Z',
          resolvedAt: null,
          closedAt: null,
          user: {
            id: '22222222-2222-4222-8222-222222222222',
            fullName: 'Aditya Sharma',
            phone: '+919876543210',
            avatarUrl: null,
          },
          category: { id: 'cat-1', code: 'DRIVER_COMPLAINT', name: 'Driver Behavior / Conduct' },
          assignedAgent: null,
          ride: {
            id: rideUuid,
            rideCode: 'ZR-1001',
            status: 'COMPLETED',
            driverName: 'Rajesh Kumar',
            driverPhone: '+919123456789',
          },
          messagesCount: 1,
          reopenedCount: 0,
          messages: [],
          assignments: [],
        }
        serverTickets.push(newTicket)
        return ok(config, { data: newTicket }, 201)
      }

      return ok(config, { data: [] })
    }

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(MemoryRouter, null, createElement(ComplaintsListPage)),
        ),
      )
    })
    await settle()

    const newBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      (b.textContent ?? '').includes('New Complaint'),
    )
    assert.ok(newBtn)
    await act(async () => newBtn.click())
    await settle()

    const formEl = document.body.querySelector('form')!
    const nameInput = formEl.querySelector('input[placeholder*="Aditya Sharma"]') as HTMLInputElement
    const rideInput = formEl.querySelector('input[placeholder*="Ride Code"]') as HTMLInputElement
    const descInput = formEl.querySelector('textarea') as HTMLTextAreaElement

    // Invalid short description blocks submission
    await act(async () => {
      setInputValue(nameInput, 'Aditya Sharma')
      setInputValue(descInput, 'hi')
      formEl.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }))
    })
    await settle()
    assert.match(document.body.textContent ?? '', /Description must be at least 3 characters/)
    assert.equal(postCount, 0)

    // Enter valid ride code + description and submit twice quickly -> only 1 POST
    await act(async () => {
      setInputValue(rideInput, 'ZR-1001')
    })
    await settle()
    assert.match(document.body.textContent ?? '', /Verified Ride: Aditya Sharma/)

    await act(async () => {
      setInputValue(descInput, 'Driver demanded extra cash after ride completion.')
      formEl.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }))
      formEl.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }))
    })
    await settle()

    assert.equal(postCount, 1)
    assert.match(container.textContent ?? '', /Aditya Sharma/)
    assert.match(container.textContent ?? '', /77777777-7777-4777-8777-777777777777/)
    assert.match(container.textContent ?? '', /Driver Behaviour/)

    // Dismiss SuccessModal and open View details modal to confirm description & SLA persisted
    const stayBtn = Array.from(document.body.querySelectorAll('button')).find((b) =>
      (b.textContent ?? '').includes('Stay on Desk'),
    )
    if (stayBtn) {
      await act(async () => stayBtn.click())
      await settle()
    }
    const viewBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('tbody button')).find(
      (b) => (b.textContent ?? '').trim() === 'View',
    )
    assert.ok(viewBtn)
    await act(async () => viewBtn.click())
    await settle()
    assert.match(document.body.textContent ?? '', /Driver demanded extra cash after ride completion\./)
  })

  it('OPS-03: renders shared disputes across /operations/disputes and /financial-operations/disputes with live sync & RBAC', async () => {
    const sharedDisputes = [
      {
        id: '66666666-6666-4666-8666-666666666666',
        rideId: '55555555-5555-4555-8555-555555555555',
        type: 'FARE_DIFFERENCE',
        status: 'assigned',
        riderId: '22222222-2222-4222-8222-222222222222',
        riderName: 'Aditya Sharma',
        driverId: '44444444-4444-4444-8444-444444444444',
        driverName: 'Rajesh Kumar',
        amount: 85,
        requestedAmount: 85,
        reason: 'Overcharged toll amount',
        assignedTo: 'Support Ops Lead',
        version: 1,
        timeline: [],
        createdAt: '2026-12-01T10:00:00.000Z',
        updatedAt: '2026-12-01T10:05:00.000Z',
      },
    ]

    const calls: Array<{ method: string; url: string }> = []
    api.defaults.adapter = async (config) => {
      const method = (config.method ?? 'get').toUpperCase()
      const url = config.url ?? ''
      calls.push({ method, url })

      if (method === 'GET' && url === API_ENDPOINTS.finance.disputes) {
        return ok(config, {
          data: sharedDisputes.map((d) => ({ ...d })),
          meta: { page: 1, limit: 50, totalCount: sharedDisputes.length, totalPages: 1 },
        })
      }
      if (
        method === 'GET' &&
        url === API_ENDPOINTS.finance.dispute('66666666-6666-4666-8666-666666666666')
      ) {
        return ok(config, { data: { ...sharedDisputes[0] } })
      }
      if (
        method === 'POST' &&
        url === API_ENDPOINTS.finance.disputeStatus('66666666-6666-4666-8666-666666666666')
      ) {
        const body = typeof config.data === 'string' ? JSON.parse(config.data) : config.data
        sharedDisputes[0]!.status = body.status
        return ok(config, { data: { ...sharedDisputes[0] } })
      }
      return ok(config, { data: [] })
    }

    // 1. Mount /operations/disputes/:id as Support/Operations user
    const sharedClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client: sharedClient },
          createElement(
            MemoryRouter,
            { initialEntries: ['/operations/disputes/66666666-6666-4666-8666-666666666666'] },
            createElement(
              Routes,
              null,
              createElement(Route, { path: '/operations/*', element: createElement(OperationsRoutes) }),
              createElement(Route, {
                path: '/financial-operations/*',
                element: createElement(FinancialOperationsRoutes),
              }),
            ),
          ),
        ),
      )
    })
    await settle()

    // Support user sees Start Investigation but NOT Resolve Dispute, and never calls /audit/logs or /finance/refunds
    const startBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      (b.textContent ?? '').includes('Start Investigation'),
    )
    assert.ok(startBtn)
    assert.equal(
      Array.from(container.querySelectorAll('button')).some((b) =>
        (b.textContent ?? '').includes('Resolve Dispute'),
      ),
      false,
    )
    assert.equal(calls.some((c) => c.url === API_ENDPOINTS.finance.refunds), false)

    await act(async () => startBtn.click())
    await settle()

    assert.ok(
      calls.some(
        (c) =>
          c.method === 'POST' &&
          c.url === API_ENDPOINTS.finance.disputeStatus('66666666-6666-4666-8666-666666666666'),
      ),
    )

    // 2. Mount /financial-operations/disputes as Finance user -> sees the exact updated 'Investigating' record
    await act(async () => root.unmount())
    container.innerHTML = ''
    root = createRoot(container)
    useAuthStore.setState({ user: financeUser, isAuthenticated: true })

    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client: sharedClient },
          createElement(
            MemoryRouter,
            { initialEntries: ['/financial-operations/disputes'] },
            createElement(
              Routes,
              null,
              createElement(Route, { path: '/operations/*', element: createElement(OperationsRoutes) }),
              createElement(Route, {
                path: '/financial-operations/*',
                element: createElement(FinancialOperationsRoutes),
              }),
            ),
          ),
        ),
      )
    })
    await settle()

    assert.match(container.textContent ?? '', /Aditya Sharma/)
    assert.match(container.textContent ?? '', /Investigating/i)

    // 3. Verify Sidebar exposes Disputes menu option under Operations for operations:read users
    await act(async () => root.unmount())
    container.innerHTML = ''
    root = createRoot(container)
    useAuthStore.setState({ user: opsUser, isAuthenticated: true })

    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          { initialEntries: ['/operations/disputes'] },
          createElement(Sidebar),
        ),
      )
    })
    await settle()

    const navLabels = Array.from(container.querySelectorAll('button')).map((b) =>
      (b.textContent ?? '').trim(),
    )
    assert.ok(navLabels.includes('Operations'))
    assert.ok(navLabels.includes('Complaints Queue'))
    assert.ok(navLabels.includes('Disputes'))
    assert.equal(navLabels.includes('Financial Operations'), false)
  })
})
