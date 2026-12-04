/**
 * Covers VEH-01 Fleet Services requirements across Table View, Grid View,
 * Add/Edit Service Modal (Luggage Capacity, Description, Custom Categories),
 * Service Details Modal, Permission-based actions, and API Error Handling.
 */
import '../../dashboard/__tests__/dom-env'
import { describe, it, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import type { InternalAxiosRequestConfig } from 'axios'
import { api } from '@/infrastructure/api'
import { useAuthStore, type User } from '@/store/auth.store'
import { ToastProvider } from '@/shared/context/toast'
import { VehicleTypesListPage } from '../pages/services/VehicleTypesListPage'
import { VehicleTypeModal } from '../pages/services/VehicleTypeModal'
import {
  classifyVehicleService,
  formatCategoryLabel,
  formatMoneyAmount,
  normalizeCategoryKey,
  resolveBadge,
  type VehicleTypeItem,
} from '../pages/services/vehicleTypeHelpers'

const writeAdmin: User = {
  id: 'u-write',
  name: 'Fleet Writer',
  email: 'fleet-write@zaroorat.test',
  role: 'admin',
  roles: ['admin'],
  permissions: ['vehicles:read', 'vehicles:write'],
}

const readOnlyAdmin: User = {
  id: 'u-read',
  name: 'Fleet Viewer',
  email: 'fleet-read@zaroorat.test',
  role: 'admin',
  roles: ['admin'],
  permissions: ['vehicles:read'],
}

const sampleServices: VehicleTypeItem[] = [
  {
    id: 'vt-mini-ac',
    code: 'CAB_MINI_AC',
    name: 'Cab Mini AC',
    category: 'car',
    hasAc: true,
    badge: 'AC',
    description: 'Compact air-conditioned hatchback for city rides.',
    imageUrl: null,
    imageFileId: null,
    icon: 'car',
    passengerCapacity: 4,
    luggageCapacity: 2,
    displayOrder: 1,
    isActive: true,
    baseFare: 50,
    perKmRate: 14,
    perMinuteRate: 1.5,
    minimumFare: 70,
    waitingPerMin: 2,
    commissionRatePct: 18,
    taxRatePct: 5,
    pricingSummary: {
      cityCode: 'GLOBAL',
      currency: 'INR',
      baseFare: 50,
      minimumFare: 70,
      perKmRate: 14,
      perMinuteRate: 1.5,
      freeWaitingMin: 3,
      waitingPerMin: 2,
      bookingFee: 5,
      platformFeePct: 2,
      platformFeeFlat: null,
      commissionRatePct: 18,
      taxRatePct: 5,
      activeRulesCount: 2,
    },
    cancellationPolicies: [
      {
        id: 'cp-1',
        ruleName: 'Standard City Cancel',
        cityCode: 'SXR',
        cancelledBy: 'RIDER',
        freeCancelWindowSec: 180,
        feeType: 'FLAT',
        feeAmount: 30,
        maxFee: 50,
        driverCompensationType: 'FLAT',
        driverCompensationAmount: 20,
        driverPenaltyAmount: null,
      },
    ],
    serviceZones: [
      {
        id: 'zone-1',
        code: 'SXR_CORE',
        name: 'Srinagar Core',
        cityCode: 'SXR',
        cityName: 'Srinagar',
        zoneType: 'CITY',
        isActive: true,
      },
    ],
    vehicleStats: { total: 15, active: 12, verified: 12, pending: 3 },
    createdAt: '2026-10-01T08:00:00.000Z',
    updatedAt: '2026-12-01T09:00:00.000Z',
  },
  {
    id: 'vt-ev-shuttle',
    code: 'EV_SHUTTLE',
    name: 'Electric Shuttle',
    category: 'ev_van',
    hasAc: true,
    badge: 'EV',
    description: 'Zero-emission custom shuttle van.',
    imageUrl: null,
    imageFileId: null,
    icon: null,
    passengerCapacity: 8,
    luggageCapacity: 6,
    displayOrder: 2,
    isActive: false,
    baseFare: null,
    perKmRate: null,
    perMinuteRate: null,
    minimumFare: null,
    waitingPerMin: null,
    commissionRatePct: null,
    taxRatePct: null,
    pricingSummary: null,
    cancellationPolicies: [],
    serviceZones: [],
    vehicleStats: { total: 0, active: 0, verified: 0, pending: 0 },
    createdAt: '2026-10-02T08:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
  },
]

let container: HTMLDivElement
let root: Root
const originalAdapter = api.defaults.adapter

const flush = () => act(async () => new Promise((r) => setTimeout(r, 0)))
const settle = async () => {
  for (let i = 0; i < 10; i++) await flush()
}

function renderWithProviders(element: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return act(async () => {
    root.render(
      createElement(
        QueryClientProvider,
        { client },
        createElement(
          ToastProvider,
          null,
          createElement(MemoryRouter, null, element),
        ),
      ),
    )
  })
}

function setFormValue(
  el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement,
  value: string,
) {
  const proto =
    el instanceof HTMLTextAreaElement
      ? window.HTMLTextAreaElement.prototype
      : el instanceof HTMLSelectElement
        ? window.HTMLSelectElement.prototype
        : window.HTMLInputElement.prototype
  const descriptor = Object.getOwnPropertyDescriptor(proto, 'value')
  descriptor?.set?.call(el, value)
  el.dispatchEvent(new window.Event(el instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }))
  el.dispatchEvent(new window.Event('change', { bubbles: true }))
}

function getAllPortalAndContainerText(): string {
  return document.body.textContent ?? ''
}

function findButtonByText(text: string): HTMLButtonElement | undefined {
  return Array.from(document.body.querySelectorAll('button')).find((b) =>
    (b.textContent ?? '').includes(text),
  )
}

function installOkResponse(
  config: InternalAxiosRequestConfig,
  data: unknown,
  status = 200,
) {
  return {
    data,
    status,
    statusText: status === 201 ? 'Created' : 'OK',
    headers: {},
    config,
  }
}

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
  api.defaults.adapter = originalAdapter
})

describe('VEH-01 Frontend Helpers', () => {
  it('preserves custom categories without forcing them to Cab / Car', () => {
    assert.equal(normalizeCategoryKey(' EV_VAN '), 'ev_van')
    assert.equal(formatCategoryLabel('ev_van'), 'Ev Van')
    assert.equal(formatCategoryLabel('car'), 'Cab / Car')
    assert.equal(formatCategoryLabel('bike'), 'Bike')
    assert.equal(formatCategoryLabel('auto'), 'Auto')
    assert.equal(classifyVehicleService(sampleServices[1]!), 'other')
    assert.equal(resolveBadge(sampleServices[1]!), 'EV')
    assert.equal(formatMoneyAmount(50, 'INR'), '₹50')
    assert.equal(formatMoneyAmount(null, 'INR'), '—')
  })
})

describe('VEH-01 Frontend UI: Table, Grid, Details Modal, Permissions & Error Handling', () => {
  it('renders Table and Grid views with luggage, descriptions, pricing summary, custom categories, consistent Active/Inactive labels, and View Details drawer', async () => {
    useAuthStore.setState({ user: writeAdmin, isAuthenticated: true })
    const calls: string[] = []

    api.defaults.adapter = async (config) => {
      calls.push(`${config.method?.toUpperCase()} ${config.url}`)
      if (config.url?.includes('/admin/vehicle-types')) {
        return installOkResponse(config, { data: sampleServices })
      }
      return installOkResponse(config, { data: [] })
    }

    await renderWithProviders(createElement(VehicleTypesListPage))
    await settle()

    assert.ok(calls.some((c) => c === 'GET /admin/vehicle-types'))
    assert.ok(!calls.some((c) => c === 'GET /vehicle-types'))

    const tableText = container.textContent ?? ''
    assert.match(tableText, /Cab Mini AC/)
    assert.match(tableText, /Compact air-conditioned hatchback/)
    assert.match(tableText, /2 bags/)
    assert.match(tableText, /Base ₹50/)
    assert.match(tableText, /₹14\/km/)
    assert.match(tableText, /Electric Shuttle/)
    assert.match(tableText, /Zero-emission custom shuttle van/)
    assert.match(tableText, /6 bags/)
    assert.match(tableText, /Ev Van/)
    assert.match(tableText, /Not configured/)
    assert.match(tableText, /Active/)
    assert.match(tableText, /Inactive/)

    // Switch to Grid View
    const gridBtn = findButtonByText('Grid')
    assert.ok(gridBtn, 'Expected Grid toggle button')
    await act(async () => gridBtn.click())
    await settle()

    const gridText = container.textContent ?? ''
    assert.match(gridText, /6 bags/)
    assert.match(gridText, /Zero-emission custom shuttle van/)
    assert.match(gridText, /Ev Van/)
    assert.match(gridText, /Inactive/)

    // Open Service Details modal via Details button in Grid View
    const detailButtons = Array.from(container.querySelectorAll('button')).filter(
      (b) => (b.textContent ?? '').trim() === 'Details',
    )
    assert.ok(detailButtons.length >= 2, 'Expected Details buttons for services')
    await act(async () => detailButtons[0]!.click())
    await settle()

    const modalText = getAllPortalAndContainerText()
    assert.match(modalText, /Basic Information/)
    assert.match(modalText, /Pricing Summary/)
    assert.match(modalText, /Operational Information/)
    assert.match(modalText, /System Information/)
    assert.match(modalText, /CAB_MINI_AC/)
    assert.match(modalText, /₹1\.50 \/ min|₹1\.5 \/ min/)
    assert.match(modalText, /18% \(rule override\)/)
    assert.match(modalText, /5%/)
    assert.match(modalText, /Srinagar — Srinagar Core \(SXR_CORE\)/)
    assert.match(modalText, /Standard City Cancel/)

    // Open Details for service with null pricing
    const closeBtn = findButtonByText('Close')
    assert.ok(closeBtn)
    await act(async () => closeBtn.click())
    await settle()

    await act(async () => detailButtons[1]!.click())
    await settle()

    const missingPricingText = getAllPortalAndContainerText()
    assert.match(missingPricingText, /No active pricing rule is currently configured/)
  })

  it('hides management actions for read-only vehicles:read user while retaining Table, Grid, and View Details', async () => {
    useAuthStore.setState({ user: readOnlyAdmin, isAuthenticated: true })

    api.defaults.adapter = async (config) => {
      if (config.url?.includes('/admin/vehicle-types')) {
        return installOkResponse(config, { data: sampleServices })
      }
      return installOkResponse(config, { data: [] })
    }

    await renderWithProviders(createElement(VehicleTypesListPage))
    await settle()

    assert.equal(findButtonByText('Add New Service'), undefined)
    assert.equal(
      Array.from(container.querySelectorAll('button')).filter((b) =>
        (b.textContent ?? '').includes('Edit'),
      ).length,
      0,
    )
    assert.equal(container.querySelector('button[aria-label^="Delete "]'), null)
    assert.equal(container.querySelector('button[aria-label^="Activate "]'), null)
    assert.equal(container.querySelector('button[aria-label^="Deactivate "]'), null)
    assert.equal(container.querySelector('button[aria-label^="Move "]'), null)
    assert.ok(
      Array.from(container.querySelectorAll('button')).some(
        (b) => (b.textContent ?? '').trim() === 'View',
      ),
    )
  })

  it('does NOT silently fall back to public /vehicle-types on admin error and shows Retry button', async () => {
    useAuthStore.setState({ user: writeAdmin, isAuthenticated: true })
    const calls: string[] = []
    let failNext = true

    api.defaults.adapter = async (config) => {
      calls.push(`${config.method?.toUpperCase()} ${config.url}`)
      if (config.url?.includes('/admin/vehicle-types') && failNext) {
        const err = new Error('Admin endpoint unavailable') as Error & {
          response?: { status: number; data: { message: string } }
        }
        err.response = {
          status: 500,
          data: { message: 'Internal Server Error loading fleet catalog' },
        }
        throw err
      }
      if (config.url?.includes('/admin/vehicle-types')) {
        return installOkResponse(config, { data: sampleServices })
      }
      return installOkResponse(config, { data: [] })
    }

    await renderWithProviders(createElement(VehicleTypesListPage))
    await settle()

    assert.ok(!calls.some((c) => c === 'GET /vehicle-types'))
    assert.match(
      container.textContent ?? '',
      /Internal Server Error loading fleet catalog|Admin endpoint unavailable/,
    )

    const retryBtn = findButtonByText('Retry')
    assert.ok(retryBtn, 'Expected Retry button in error banner')
    failNext = false
    await act(async () => retryBtn.click())
    await settle()

    assert.match(container.textContent ?? '', /Cab Mini AC/)
    assert.match(container.textContent ?? '', /Electric Shuttle/)
  })
})

describe('VEH-01 Frontend Modal: Add / Edit Service preserves custom categories, description & luggage', () => {
  it('preserves existing custom service fields when editing without resetting to Cab Mini and submits edited description & luggageCapacity', async () => {
    useAuthStore.setState({ user: writeAdmin, isAuthenticated: true })
    const requests: Array<{ method: string; url: string; body: Record<string, unknown> }> = []

    api.defaults.adapter = async (config) => {
      const body =
        typeof config.data === 'string'
          ? (JSON.parse(config.data) as Record<string, unknown>)
          : ((config.data as Record<string, unknown>) ?? {})
      requests.push({
        method: config.method?.toUpperCase() ?? '',
        url: config.url ?? '',
        body,
      })
      return installOkResponse(config, { data: sampleServices[1] })
    }

    await renderWithProviders(
      createElement(VehicleTypeModal, {
        isOpen: true,
        onClose: () => undefined,
        onSuccess: () => undefined,
        vehicleType: sampleServices[1]!,
        servicesCount: sampleServices.length,
        existingCodes: sampleServices.map((s) => s.code),
      }),
    )
    await settle()

    const inputs = Array.from(document.body.querySelectorAll('input'))
    const nameInput = inputs.find((i) => i.placeholder.includes('Cab Mini'))
    const customCatInput = inputs.find((i) => i.getAttribute('aria-label') === 'Custom category key')
    const luggageInput = inputs.find(
      (i) => i.type === 'number' && Number(i.max) === 50 && i.value === '6',
    )
    const descTextarea = document.body.querySelector('textarea')

    assert.ok(nameInput, 'Expected Service Name input')
    assert.equal(nameInput.value, 'Electric Shuttle')
    assert.ok(customCatInput, 'Expected custom category input populated with ev_van')
    assert.equal(customCatInput.value, 'ev_van')
    assert.ok(luggageInput, 'Expected editable luggageCapacity input with value 6')
    assert.ok(descTextarea, 'Expected description textarea')
    assert.equal(descTextarea.value, 'Zero-emission custom shuttle van.')

    await act(async () => {
      setFormValue(descTextarea, 'Updated shuttle description.')
      setFormValue(luggageInput, '9')
    })
    await settle()

    const saveBtn = findButtonByText('Save Changes')
    assert.ok(saveBtn)
    await act(async () => saveBtn.click())
    await settle()

    // Confirm modal appears — click its Save Changes confirmation button
    const confirmBtns = Array.from(document.body.querySelectorAll('button')).filter(
      (b) => (b.textContent ?? '').trim() === 'Save Changes',
    )
    assert.ok(confirmBtns.length >= 2)
    await act(async () => confirmBtns[confirmBtns.length - 1]!.click())
    await settle()

    const putReq = requests.find((r) => r.method === 'PUT')
    assert.ok(putReq, 'Expected PUT /admin/vehicle-types/:id request')
    assert.equal(putReq.body.name, 'Electric Shuttle')
    assert.equal(putReq.body.category, 'ev_van')
    assert.equal(putReq.body.passengerCapacity, 8)
    assert.equal(putReq.body.luggageCapacity, 9)
    assert.equal(putReq.body.description, 'Updated shuttle description.')
  })

  it('creates a new custom category service with custom luggage capacity without preset restrictions', async () => {
    useAuthStore.setState({ user: writeAdmin, isAuthenticated: true })
    const requests: Array<{ method: string; url: string; body: Record<string, unknown> }> = []

    api.defaults.adapter = async (config) => {
      const body =
        typeof config.data === 'string'
          ? (JSON.parse(config.data) as Record<string, unknown>)
          : ((config.data as Record<string, unknown>) ?? {})
      requests.push({
        method: config.method?.toUpperCase() ?? '',
        url: config.url ?? '',
        body,
      })
      return installOkResponse(config, { data: sampleServices[0] }, 201)
    }

    await renderWithProviders(
      createElement(VehicleTypeModal, {
        isOpen: true,
        onClose: () => undefined,
        onSuccess: () => undefined,
        vehicleType: null,
        servicesCount: sampleServices.length,
        existingCodes: sampleServices.map((s) => s.code),
      }),
    )
    await settle()

    const selects = Array.from(document.body.querySelectorAll('select'))
    // 2nd select is Category dropdown (1st is Optional Starter Preset)
    const categorySelect = selects.find((s) =>
      Array.from(s.options).some((o) => o.value === '__custom__'),
    )
    assert.ok(categorySelect)

    await act(async () => {
      setFormValue(categorySelect, '__custom__')
    })
    await settle()

    const inputs = Array.from(document.body.querySelectorAll('input'))
    const nameInput = inputs.find((i) => i.placeholder.includes('Cab Mini'))!
    const customCatInput = inputs.find(
      (i) => i.getAttribute('aria-label') === 'Custom category key',
    )!
    const descTextarea = document.body.querySelector('textarea')!
    const incLuggage = document.body.querySelector(
      'button[aria-label="Increase luggage capacity"]',
    ) as HTMLButtonElement

    await act(async () => {
      setFormValue(nameInput, 'Cargo Tempo')
      setFormValue(customCatInput, 'cargo_tempo')
      setFormValue(descTextarea, 'Light commercial luggage tempo.')
      incLuggage.click() // 2 -> 3
    })
    await settle()

    const createBtn = findButtonByText('Create Service')
    assert.ok(createBtn)
    await act(async () => createBtn.click())
    await settle()

    const confirmBtns = Array.from(document.body.querySelectorAll('button')).filter(
      (b) => (b.textContent ?? '').trim() === 'Create Service',
    )
    await act(async () => confirmBtns[confirmBtns.length - 1]!.click())
    await settle()

    const postReq = requests.find((r) => r.method === 'POST')
    assert.ok(postReq, 'Expected POST /admin/vehicle-types request')
    assert.equal(postReq.body.name, 'Cargo Tempo')
    assert.equal(postReq.body.category, 'cargo_tempo')
    assert.equal(postReq.body.luggageCapacity, 3)
    assert.equal(postReq.body.description, 'Light commercial luggage tempo.')
  })
})
