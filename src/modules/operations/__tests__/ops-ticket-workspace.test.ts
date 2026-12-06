import '@/modules/dashboard/__tests__/dom-env'
import { afterEach, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import type { InternalAxiosRequestConfig } from 'axios'
import { api } from '@/infrastructure/api'
import { useAuthStore, type User } from '@/store/auth.store'
import { mapBackendTicketToUiComplaint } from '../mappers'
import { ComplaintDetailsPage } from '../complaints/pages/ComplaintDetailsPage'

const opsUser: User = {
  id: 'u-admin-1',
  name: 'Operations Admin',
  email: 'ops@zaroorat.test',
  role: 'support',
  roles: ['support'],
  permissions: ['operations:read', 'operations:write', 'support:read', 'support:write'],
}

const originalAdapter = api.defaults.adapter
let container: HTMLDivElement
let root: Root

const flush = () => act(async () => new Promise((r) => setTimeout(r, 0)))
const settle = async () => {
  for (let i = 0; i < 12; i++) await flush()
}

function ok(config: InternalAxiosRequestConfig, data: unknown, status = 200) {
  return { data, status, statusText: 'OK', headers: {}, config }
}

function makeBackendTicket(overrides: Record<string, unknown> = {}) {
  return {
    id: '01a245f2-474a-709a-8a9b-601d97072bb9',
    ticketNumber: 'TKT-726924',
    userId: 'u-rider-1',
    userType: 'RIDER',
    categoryId: 'cat-1',
    rideId: 'ride-uuid-1',
    subject: 'Driver behaviour',
    description: 'Ggg',
    status: 'OPEN',
    priority: 'NORMAL',
    channel: 'IN_APP',
    slaDueAt: '2026-12-06T12:00:00.000Z',
    resolvedAt: null,
    resolutionNotes: null,
    createdAt: '2026-12-05T11:23:55.000Z',
    updatedAt: '2026-12-05T11:40:21.000Z',
    user: {
      id: 'u-rider-1',
      fullName: 'Mir Aali',
      phone: '+919876543210',
      avatarUrl: null,
    },
    category: {
      id: 'cat-1',
      code: 'DRIVER_BEHAVIOUR',
      name: 'Driver Behaviour',
      defaultPriority: 'NORMAL',
    },
    ride: {
      id: 'ride-uuid-1',
      rideCode: 'ZRT-9901',
      status: 'COMPLETED',
      driverName: 'Ramesh Patil',
      driverPhone: '+919800001122',
    },
    assignedAgent: null,
    messagesCount: 3,
    messages: [
      {
        id: 'm-1',
        authorType: 'CUSTOMER',
        authorId: 'u-rider-1',
        body: 'Ggg',
        isInternal: false,
        attachments: [],
        createdAt: '2026-12-05T11:23:55.500Z',
      },
      {
        id: 'm-2',
        authorType: 'CUSTOMER',
        authorId: 'u-rider-1',
        body: 'Yes we help',
        isInternal: false,
        attachments: [],
        createdAt: '2026-12-05T11:33:51.000Z',
      },
      {
        id: 'm-3',
        authorType: 'AGENT',
        authorId: 'u-admin-1',
        body: 'Internal check with driver team',
        isInternal: true,
        attachments: [],
        createdAt: '2026-12-05T11:36:00.000Z',
      },
    ],
    assignments: [],
    ...overrides,
  }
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

describe('Support Ticket Investigation Workspace', () => {
  it('maps ticketNumber, WAITING_CUSTOMER, phone, rideCode, and deduplicates initial message from timeline', () => {
    const mapped = mapBackendTicketToUiComplaint(
      makeBackendTicket({ status: 'WAITING_CUSTOMER' }) as never,
    )

    assert.equal(mapped.ticketNumber, 'TKT-726924')
    assert.equal(mapped.subject, 'Driver behaviour')
    assert.equal(mapped.status, 'waiting_customer')
    assert.equal(mapped.userPhoneNumber, '+919876543210')
    assert.equal(mapped.rideCode, 'ZRT-9901')
    assert.equal(mapped.messages?.length, 3)

    // Initial "Ggg" message is shown once in Ticket Created timeline item and NOT repeated in Reply timeline items.
    const gggTimelineEntries = mapped.timeline.filter((ev) => ev.notes === 'Ggg')
    assert.equal(gggTimelineEntries.length, 1)
    assert.equal(gggTimelineEntries[0]?.action, 'Ticket Created')
  })

  it('renders unified conversation chat, deduplicates initial message, assigns agent, and sends replies without SuccessModal', async () => {
    let ticketState = makeBackendTicket()
    const postedMessages: Array<{ body: string; isInternal: boolean }> = []
    let assignedAgentId: string | null = null

    api.defaults.adapter = async (config) => {
      const url = config.url || ''
      const method = (config.method || 'get').toLowerCase()

      if (url.includes('/tickets/agents') && method === 'get') {
        return ok(config, {
          success: true,
          data: [
            {
              id: 'agent-1',
              userId: 'u-agent-1',
              displayName: 'Bilal Support Specialist',
              status: 'AVAILABLE',
              activeTickets: 2,
            },
          ],
        })
      }

      if (url.includes('/tickets/01a245f2-474a-709a-8a9b-601d97072bb9/assign') && method === 'post') {
        const payload = JSON.parse(String(config.data || '{}'))
        assignedAgentId = payload.agentId
        ticketState = makeBackendTicket({
          status: 'IN_PROGRESS',
          assignedAgent: {
            id: payload.agentId,
            displayName: 'Bilal Support Specialist',
            status: 'AVAILABLE',
          },
        })
        return ok(config, { success: true, data: ticketState })
      }

      if (url.includes('/tickets/01a245f2-474a-709a-8a9b-601d97072bb9/messages') && method === 'post') {
        const payload = JSON.parse(String(config.data || '{}'))
        postedMessages.push({ body: payload.body, isInternal: Boolean(payload.isInternal) })
        const nextStatus = payload.isInternal ? ticketState.status : 'WAITING_CUSTOMER'
        ticketState = makeBackendTicket({
          status: nextStatus,
          messages: [
            ...ticketState.messages,
            {
              id: `m-${ticketState.messages.length + 1}`,
              authorType: 'AGENT',
              authorId: 'u-admin-1',
              body: payload.body,
              isInternal: Boolean(payload.isInternal),
              attachments: [],
              createdAt: '2026-12-05T11:45:00.000Z',
            },
          ],
        })
        return ok(config, { success: true, data: ticketState }, 201)
      }

      if (url.includes('/tickets/01a245f2-474a-709a-8a9b-601d97072bb9') && method === 'get') {
        return ok(config, { success: true, data: ticketState })
      }

      if (url.includes('/rides/ride-uuid-1') && method === 'get') {
        return ok(config, {
          success: true,
          data: {
            id: 'ride-uuid-1',
            rideCode: 'ZRT-9901',
            status: 'COMPLETED',
            pickupLocation: { address: 'FC Road, Pune' },
            dropLocation: { address: 'Kothrud, Pune' },
            finalFare: 240,
            paymentMethod: 'UPI',
            paymentStatus: 'COMPLETED',
            vehicleType: { name: 'Mini', code: 'MINI' },
            rider: { id: 'u-rider-1', fullName: 'Mir Aali', phoneNumber: '+919876543210' },
            driver: { id: 'd-1', fullName: 'Ramesh Patil', phoneNumber: '+919800001122' },
            createdAt: '2026-12-05T10:00:00.000Z',
          },
        })
      }

      if (url.includes('/disputes') && method === 'get') {
        return ok(config, { success: true, data: [], meta: { total: 0 } })
      }

      return ok(config, { success: true, data: {} })
    }

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })

    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client: queryClient },
          createElement(
            MemoryRouter,
            { initialEntries: ['/operations/complaints/01a245f2-474a-709a-8a9b-601d97072bb9'] },
            createElement(
              Routes,
              null,
              createElement(Route, {
                path: '/operations/complaints/:id',
                element: createElement(ComplaintDetailsPage),
              }),
            ),
          ),
        ),
      )
    })
    await settle()

    const htmlText = container.textContent || ''
    assert.match(htmlText, /TKT-726924 · Driver behaviour/)
    assert.match(htmlText, /\+919876543210/)
    assert.match(htmlText, /ZRT-9901/)
    assert.match(htmlText, /INTERNAL NOTE · Hidden from Customer/)

    const chatScrollBox = container.querySelector('.overflow-y-auto.overscroll-contain')
    assert.ok(chatScrollBox, 'Conversation must have a dedicated internal scroll container')
    assert.ok(chatScrollBox.className.includes('min-h-0'))
    assert.ok(container.innerHTML.includes('w-fit'), 'Chat bubbles should hug text width cleanly')

    // Assign specialist via dropdown
    const agentSelect = container.querySelector('select[aria-label="Assign Specialist"]') as HTMLSelectElement
    assert.ok(agentSelect)
    const descriptor = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')
    await act(async () => {
      descriptor?.set?.call(agentSelect, 'Bilal Support Specialist')
      agentSelect.dispatchEvent(new window.Event('change', { bubbles: true }))
    })
    await settle()
    assert.equal(assignedAgentId, 'agent-1')

    // Send a public reply
    const textarea = container.querySelector('textarea') as HTMLTextAreaElement
    const textareaSetter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set
    const sendBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      (b.textContent || '').includes('Send Reply'),
    )
    assert.ok(textarea)
    assert.ok(sendBtn)

    await act(async () => {
      textareaSetter?.call(textarea, 'We have resolved this for you.')
      textarea.dispatchEvent(new window.Event('input', { bubbles: true }))
    })
    await act(async () => {
      sendBtn.click()
    })
    await settle()

    assert.equal(postedMessages.length, 1)
    assert.deepEqual(postedMessages[0], {
      body: 'We have resolved this for you.',
      isInternal: false,
    })
    // Ensure blocking SuccessModal does NOT interrupt chat replies
    assert.doesNotMatch(container.textContent || '', /Correspondence Posted/i)
    // Status updates to Awaiting Customer badge
    assert.match(container.textContent || '', /Awaiting Customer/)

    queryClient.clear()
  })
})
