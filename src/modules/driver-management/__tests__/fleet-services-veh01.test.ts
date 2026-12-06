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
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import type { InternalAxiosRequestConfig } from 'axios'
import { api } from '@/infrastructure/api'
import { useAuthStore, type User } from '@/store/auth.store'
import { ToastProvider } from '@/shared/context/toast'
import { VehicleTypesListPage } from '../pages/services/VehicleTypesListPage'
import { VehicleTypeModal } from '../pages/services/VehicleTypeModal'
import { trimImageRgbaBuffer } from '@/shared/services/image-trim-core'
import {
  ACCEPTED_VECTOR_OR_RASTER_IMAGE_TYPES,
  validateImageAssetFile,
  isSvgImageFile,
} from '@/shared/services/image-upload.service'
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

  it('allows PNG, JPG, WebP, and SVG uploads on both Vehicle Image and Map Icon inputs', async () => {
    const svgFile = new File(['<svg></svg>'], 'auto-icon.svg', { type: 'image/svg+xml' })
    const pngFile = new File(['png'], 'auto-icon.png', { type: 'image/png' })
    const invalidFile = new File(['txt'], 'notes.txt', { type: 'text/plain' })

    assert.equal(isSvgImageFile(svgFile), true)
    assert.equal(validateImageAssetFile(svgFile), null)
    assert.equal(validateImageAssetFile(pngFile), null)
    assert.match(validateImageAssetFile(invalidFile) ?? '', /PNG, WebP, JPEG, or SVG/)

    await renderWithProviders(
      createElement(VehicleTypeModal, {
        isOpen: true,
        onClose: () => undefined,
        onSuccess: () => undefined,
        vehicleType: null,
        servicesCount: sampleServices.length,
        existingCodes: [],
      }),
    )
    await settle()

    const fileInputs = Array.from(
      document.body.querySelectorAll('input[type="file"]'),
    ) as HTMLInputElement[]
    assert.equal(fileInputs.length, 2)
    for (const input of fileInputs) {
      assert.equal(input.getAttribute('accept'), ACCEPTED_VECTOR_OR_RASTER_IMAGE_TYPES)
    }
    assert.ok(document.body.textContent?.includes('PNG, JPG, WebP, or SVG'))

    // Verify padding & edge-white matte trim preserves enclosed artwork whites
    const w = 6
    const h = 6
    const pixels = new Uint8ClampedArray(w * h * 4)
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4
        pixels[idx] = 255
        pixels[idx + 1] = 255
        pixels[idx + 2] = 255
        pixels[idx + 3] = 255
      }
    }
    // 3x3 ring of dark pixels (x=2..4, y=2..4) with a pure white pixel inside at (3,3)
    for (let y = 2; y <= 4; y++) {
      for (let x = 2; x <= 4; x++) {
        if (x === 3 && y === 3) continue
        const idx = (y * w + x) * 4
        pixels[idx] = 31
        pixels[idx + 1] = 43
        pixels[idx + 2] = 109
        pixels[idx + 3] = 255
      }
    }
    const trimmed = trimImageRgbaBuffer(pixels, w, h)
    assert.equal(trimmed.clearedWhiteMatte, true)
    assert.equal(trimmed.cropX, 2)
    assert.equal(trimmed.cropY, 2)
    assert.equal(trimmed.cropWidth, 3)
    assert.equal(trimmed.cropHeight, 3)
    assert.equal(pixels[(3 * w + 3) * 4 + 3], 255)
    assert.equal(pixels[3], 0)
  })

  it('strips chroma-neutral off-white JPEG borders while preserving colored backgrounds', () => {
    const w = 5
    const h = 5

    // Case 1: Compressed off-white JPEG border (232,232,234) around dark icon
    const offWhitePixels = new Uint8ClampedArray(w * h * 4)
    for (let i = 0; i < w * h; i++) {
      const o = i * 4
      offWhitePixels[o] = 232
      offWhitePixels[o + 1] = 232
      offWhitePixels[o + 2] = 234
      offWhitePixels[o + 3] = 255
    }
    for (let y = 1; y <= 3; y++) {
      for (let x = 1; x <= 3; x++) {
        const o = (y * w + x) * 4
        offWhitePixels[o] = 20
        offWhitePixels[o + 1] = 35
        offWhitePixels[o + 2] = 95
        offWhitePixels[o + 3] = 255
      }
    }
    const offWhiteResult = trimImageRgbaBuffer(offWhitePixels, w, h)
    assert.equal(offWhiteResult.clearedWhiteMatte, true)
    assert.equal(offWhiteResult.cropX, 1)
    assert.equal(offWhiteResult.cropY, 1)
    assert.equal(offWhiteResult.cropWidth, 3)
    assert.equal(offWhiteResult.cropHeight, 3)
    assert.equal(offWhitePixels[3], 0)

    // Case 2: Distinct pastel tinted background (205,230,255) must remain intact
    const pastelPixels = new Uint8ClampedArray(w * h * 4)
    for (let i = 0; i < w * h; i++) {
      const o = i * 4
      pastelPixels[o] = 205
      pastelPixels[o + 1] = 230
      pastelPixels[o + 2] = 255
      pastelPixels[o + 3] = 255
    }
    const centerIdx = (2 * w + 2) * 4
    pastelPixels[centerIdx] = 31
    pastelPixels[centerIdx + 1] = 43
    pastelPixels[centerIdx + 2] = 109
    pastelPixels[centerIdx + 3] = 255

    const pastelResult = trimImageRgbaBuffer(pastelPixels, w, h)
    assert.equal(pastelResult.clearedWhiteMatte, false)
    assert.equal(pastelResult.cropWidth, w)
    assert.equal(pastelResult.cropHeight, h)
    assert.equal(pastelPixels[3], 255)

    // Case 3: Cool-white studio matte (236,240,252) with 1px semi-transparent outer edge (alpha 140)
    const cw = 7
    const ch = 7
    const studioPixels = new Uint8ClampedArray(cw * ch * 4)
    for (let y = 0; y < ch; y++) {
      for (let x = 0; x < cw; x++) {
        const o = (y * cw + x) * 4
        const isEdge = x === 0 || y === 0 || x === cw - 1 || y === ch - 1
        studioPixels[o] = 236
        studioPixels[o + 1] = 240
        studioPixels[o + 2] = 252
        studioPixels[o + 3] = isEdge ? 140 : 255
      }
    }
    for (let y = 2; y <= 4; y++) {
      for (let x = 2; x <= 4; x++) {
        const o = (y * cw + x) * 4
        studioPixels[o] = 31
        studioPixels[o + 1] = 43
        studioPixels[o + 2] = 109
        studioPixels[o + 3] = 255
      }
    }
    const studioResult = trimImageRgbaBuffer(studioPixels, cw, ch)
    assert.equal(studioResult.clearedWhiteMatte, true)
    assert.equal(studioResult.cropX, 2)
    assert.equal(studioResult.cropY, 2)
    assert.equal(studioResult.cropWidth, 3)
    assert.equal(studioResult.cropHeight, 3)
    assert.equal(studioPixels[3], 0)

    // Case 4: Already-transparent PNG with transparent outer corners and white car roof inside
    const alreadyTransparent = new Uint8ClampedArray(w * h * 4)
    for (const [px, py, r, g, b] of [
      [2, 1, 255, 255, 255], // white roof peak
      [1, 2, 255, 255, 255], // white left body
      [2, 2, 31, 43, 109],   // navy cabin
      [3, 2, 255, 255, 255], // white right body
      [2, 3, 31, 43, 109],   // navy chassis
    ] as const) {
      const o = (py * w + px) * 4
      alreadyTransparent[o] = r
      alreadyTransparent[o + 1] = g
      alreadyTransparent[o + 2] = b
      alreadyTransparent[o + 3] = 255
    }
    const transparentResult = trimImageRgbaBuffer(alreadyTransparent, w, h)
    assert.equal(transparentResult.clearedWhiteMatte, false)
    assert.equal(alreadyTransparent[(1 * w + 2) * 4 + 3], 255)
  })

  it('unifies Home Ride Tiles inside Fleet Services with single-source Auto/Bike sync and permission gating', async () => {
    const servicesWithAuto: VehicleTypeItem[] = [
      ...sampleServices,
      {
        id: 'vt-auto-1',
        code: 'AUTO',
        name: 'Auto',
        category: 'auto',
        hasAc: false,
        badge: null,
        description: 'Three-wheeler auto',
        imageUrl: 'https://cdn.example.invalid/fleet-auto.png',
        imageFileId: 'auto-file-1',
        icon: 'auto',
        passengerCapacity: 3,
        luggageCapacity: 1,
        displayOrder: 3,
        isActive: true,
        baseFare: 30,
        perKmRate: 9,
        perMinuteRate: 1,
        minimumFare: 35,
        waitingPerMin: 1,
        commissionRatePct: 15,
        taxRatePct: 5,
        pricingSummary: null,
        cancellationPolicies: [],
        serviceZones: [],
        vehicleStats: { total: 4, active: 4, verified: 4, pending: 0 },
        createdAt: '2026-10-02T08:00:00.000Z',
        updatedAt: '2026-12-01T10:00:00.000Z',
      },
    ]

    api.defaults.adapter = (config) => {
      const url = config.url ?? ''
      if (url.includes('vehicle-types')) {
        return Promise.resolve(installOkResponse(config, servicesWithAuto))
      }
      if (url.includes('/settings/general')) {
        return Promise.resolve(
          installOkResponse(config, {
            success: true,
            data: {
              platformName: { value: 'Zaroorat', source: 'database' },
              customerAppName: { value: 'Zaroorat', source: 'database' },
              driverAppName: { value: 'Zaroorat Partner', source: 'database' },
              defaultLanguage: { value: 'en', source: 'default' },
              timezone: { value: 'Asia/Kolkata', source: 'default' },
              currency: { value: 'INR', source: 'default' },
              supportPhone: { value: '', source: 'default' },
              supportEmail: { value: '', source: 'default' },
              logoUrl: { value: '', source: 'default' },
              customerLogoUrl: { value: '', source: 'default' },
              driverLogoUrl: { value: '', source: 'default' },
              homeRideTiles: {
                value: [
                  { key: 'auto', label: '', iconUrl: '', enabled: true, displayOrder: 1 },
                  { key: 'bike', label: '', iconUrl: '', enabled: true, displayOrder: 2 },
                  { key: 'car', label: 'Car', iconUrl: 'https://cdn.example.invalid/car.png', enabled: true, displayOrder: 3 },
                  { key: 'outstation', label: '', iconUrl: '', enabled: true, displayOrder: 4 },
                  { key: 'rentals', label: '', iconUrl: '', enabled: true, displayOrder: 5 },
                  { key: 'scheduled', label: '', iconUrl: '', enabled: true, displayOrder: 6 },
                ],
                source: 'database',
              },
            },
          }),
        )
      }
      return Promise.resolve(installOkResponse(config, {}))
    }

    // Without settings:read -> Home Ride Tiles tab is hidden
    useAuthStore.setState({ user: writeAdmin })
    await renderWithProviders(createElement(VehicleTypesListPage))
    await settle()
    assert.equal(findButtonByText('Home Ride Tiles'), undefined)

    await act(async () => {
      root.render(null)
    })

    // With settings:read & settings:write -> renders in-place with single-source sync (no "(Auto)" suffix)
    useAuthStore.setState({
      user: {
        ...writeAdmin,
        permissions: ['vehicles:read', 'vehicles:write', 'settings:read', 'settings:write'],
      },
    })

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(
            ToastProvider,
            null,
            createElement(
              MemoryRouter,
              { key: 'settings-read-router', initialEntries: ['/vehicle-management/services'] },
              createElement(
                Routes,
                null,
                createElement(Route, {
                  path: '/vehicle-management/services',
                  element: createElement(VehicleTypesListPage),
                }),
              ),
            ),
          ),
        ),
      )
    })
    await settle()

    const tilesBtn = findButtonByText('Home Ride Tiles')
    assert.ok(tilesBtn, 'Expected Home Ride Tiles switcher button for users with settings:read')
    await act(async () => {
      tilesBtn.click()
    })
    await settle()

    const pageText = getAllPortalAndContainerText()
    assert.ok(pageText.includes('Synced from Fleet'), 'Expected Auto row to show Synced from Fleet')
    assert.ok(pageText.includes('Category Group'), 'Expected Car row to show Category Group')
    assert.ok(pageText.includes('Trip Mode'), 'Expected mode rows to show Trip Mode')
    assert.equal(pageText.includes('Bike (Auto)'), false)
    assert.equal(pageText.includes('Outstation (Auto)'), false)

    // Configure Grid modal hides duplicate Name/Upload fields on Auto and links directly to Edit in Fleet
    const configureBtn = findButtonByText('Configure Grid')
    assert.ok(configureBtn, 'Expected Configure Grid button')
    await act(async () => {
      configureBtn.click()
    })
    await settle()

    assert.equal(document.body.querySelector('input[name="home-tile-label-auto"]'), null)
    assert.ok(document.body.querySelector('input[name="home-tile-label-car"]'))
    assert.ok(findButtonByText('Edit in Fleet'), 'Expected Edit in Fleet shortcut for synced Auto tile')
  })

  it('keeps Upload mode for S3-backed images with imageFileId and surfaces missing-image state when URL is null', async () => {
    await renderWithProviders(
      createElement(VehicleTypeModal, {
        isOpen: true,
        onClose: () => undefined,
        onSuccess: () => undefined,
        servicesCount: sampleServices.length,
        existingCodes: ['AUTO'],
        vehicleType: {
          id: 'vt-auto',
          code: 'AUTO',
          name: 'Auto',
          category: 'auto',
          hasAc: false,
          badge: '',
          description: '',
          imageFileId: '11111111-1111-4111-8111-111111111111',
          imageUrl:
            'https://zaroorat-bucket-india-2026-918897410838-ap-south-1-an.s3.ap-south-1.amazonaws.com/vi/2026/12/05/auto.png?X-Amz-Signature=abc123',
          icon: 'https://zaroorat-bucket-india-2026-918897410838-ap-south-1-an.s3.ap-south-1.amazonaws.com/vi/2026/12/05/auto-top.png?X-Amz-Signature=def456',
          passengerCapacity: 3,
          luggageCapacity: 1,
          displayOrder: 1,
          isActive: true,
        },
      }),
    )
    await settle()

    const s3ModalText = getAllPortalAndContainerText()
    assert.ok(s3ModalText.includes('Image attached'))
    assert.ok(s3ModalText.includes('Custom marker active'))
    assert.equal(
      document.body.querySelector('input[placeholder*="https://images.your-cdn.com"]'),
      null,
      'S3-uploaded Service Image should stay in Upload mode, not expose raw S3 presigned URL input',
    )

    // Missing-image recovery when an unmigrated local imageFileId resolves to null URL
    await renderWithProviders(
      createElement(VehicleTypeModal, {
        isOpen: true,
        onClose: () => undefined,
        onSuccess: () => undefined,
        servicesCount: sampleServices.length,
        existingCodes: ['AUTO'],
        vehicleType: {
          id: 'vt-auto',
          code: 'AUTO',
          name: 'Auto',
          category: 'auto',
          hasAc: false,
          badge: '',
          description: '',
          imageFileId: '22222222-2222-4222-8222-222222222222',
          imageUrl: '',
          icon: '',
          passengerCapacity: 3,
          luggageCapacity: 1,
          displayOrder: 1,
          isActive: true,
        },
      }),
    )
    await settle()

    const missingModalText = getAllPortalAndContainerText()
    assert.ok(missingModalText.includes('Image missing in bucket — re-upload'))
    assert.equal(missingModalText.includes('Image attached'), false)
  })

  it('auto-clears stale Home tile override when a single-SKU Bike/Auto image is saved in Fleet Services', async () => {
    const bikeService: VehicleTypeItem = {
      id: 'vt-bike-1',
      code: 'BIKE',
      name: 'Bike',
      category: 'bike',
      hasAc: false,
      badge: null,
      description: 'Quick bike ride',
      imageUrl: null,
      imageFileId: null,
      icon: 'bike',
      passengerCapacity: 1,
      luggageCapacity: 0,
      displayOrder: 1,
      isActive: true,
      baseFare: 20,
      perKmRate: 6,
      perMinuteRate: 1,
      minimumFare: 25,
      waitingPerMin: 1,
      commissionRatePct: 15,
      taxRatePct: 5,
      pricingSummary: null,
      cancellationPolicies: [],
      serviceZones: [],
      vehicleStats: { total: 2, active: 2, verified: 2, pending: 0 },
    }

    const updatedSettingsBodies: Array<Record<string, unknown>> = []
    api.defaults.adapter = async (config) => {
      const url = config.url ?? ''
      const method = (config.method ?? 'get').toLowerCase()
      if (url.includes('vehicle-types') && method === 'get') {
        return installOkResponse(config, [bikeService])
      }
      if (url.includes('vehicle-types/vt-bike-1') && method === 'put') {
        return installOkResponse(config, {
          data: { ...bikeService, imageUrl: 'https://cdn.example.invalid/fleet-bike.png' },
        })
      }
      if (url.includes('/settings/general') && method === 'get') {
        return installOkResponse(config, {
          success: true,
          data: {
            platformName: { value: 'Zaroorat', source: 'database' },
            customerAppName: { value: 'Zaroorat', source: 'database' },
            driverAppName: { value: 'Zaroorat Partner', source: 'database' },
            defaultLanguage: { value: 'en', source: 'default' },
            timezone: { value: 'Asia/Kolkata', source: 'default' },
            currency: { value: 'INR', source: 'default' },
            supportPhone: { value: '', source: 'default' },
            supportEmail: { value: '', source: 'default' },
            logoUrl: { value: '', source: 'default' },
            customerLogoUrl: { value: '', source: 'default' },
            driverLogoUrl: { value: '', source: 'default' },
            homeRideTiles: {
              value: [
                { key: 'auto', label: '', iconUrl: '', enabled: true, displayOrder: 1 },
                {
                  key: 'bike',
                  label: '',
                  iconUrl: 'https://cdn.example.invalid/legacy-home-bike.png',
                  enabled: true,
                  displayOrder: 2,
                },
                { key: 'car', label: 'Car', iconUrl: '', enabled: true, displayOrder: 3 },
                { key: 'outstation', label: '', iconUrl: '', enabled: true, displayOrder: 4 },
                { key: 'rentals', label: '', iconUrl: '', enabled: true, displayOrder: 5 },
                { key: 'scheduled', label: '', iconUrl: '', enabled: true, displayOrder: 6 },
              ],
              source: 'database',
            },
          },
        })
      }
      if (url.includes('/settings/general') && method === 'put') {
        const body =
          typeof config.data === 'string'
            ? (JSON.parse(config.data) as Record<string, unknown>)
            : ((config.data as Record<string, unknown>) ?? {})
        updatedSettingsBodies.push(body)
        return installOkResponse(config, { success: true, data: {} })
      }
      return installOkResponse(config, {})
    }

    useAuthStore.setState({
      user: {
        ...writeAdmin,
        permissions: ['vehicles:read', 'vehicles:write', 'settings:read', 'settings:write'],
      },
      isAuthenticated: true,
    })

    await renderWithProviders(createElement(VehicleTypesListPage))
    await settle()

    const editBtn = findButtonByText('Edit')
    assert.ok(editBtn)
    await act(async () => editBtn.click())
    await settle()

    const urlBtn = findButtonByText('URL')
    assert.ok(urlBtn)
    await act(async () => urlBtn.click())
    await settle()

    const urlInput = document.body.querySelector(
      'input[placeholder*="cab-mini.png"]',
    ) as HTMLInputElement | null
    assert.ok(urlInput)
    await act(async () => {
      setFormValue(urlInput, 'https://cdn.example.invalid/fleet-bike.png')
    })
    await settle()

    const saveBtn = findButtonByText('Save Changes')
    assert.ok(saveBtn)
    await act(async () => saveBtn.click())
    await settle()

    const confirmBtns = Array.from(document.body.querySelectorAll('button')).filter((b) =>
      (b.textContent ?? '').includes('Save Changes'),
    )
    await act(async () => confirmBtns[confirmBtns.length - 1]!.click())
    await settle()

    assert.equal(updatedSettingsBodies.length, 1)
    const tiles = updatedSettingsBodies[0]?.homeRideTiles as Array<{ key: string; iconUrl: string; label: string }>
    const bikeTile = tiles.find((t) => t.key === 'bike')
    assert.equal(bikeTile?.iconUrl, '')
    assert.equal(bikeTile?.label, '')
  })

  it('provides Quick Templates for Rentals, Outstation, and Scheduled fleet tiers in Add New Fleet Service', async () => {
    useAuthStore.setState({ user: writeAdmin, isAuthenticated: true })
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

    const presetSelect = document.body.querySelector('#starter-preset-select') as HTMLSelectElement | null
    assert.ok(presetSelect, 'Expected starter preset dropdown')
    const optionValues = Array.from(presetSelect.options).map((o) => o.value)
    assert.ok(optionValues.includes('rental_city_cab_ac'))
    assert.ok(optionValues.includes('outstation_sedan_ac'))
    assert.ok(optionValues.includes('outstation_suv_ac'))
    assert.ok(optionValues.includes('scheduled_executive_ac'))

    await act(async () => {
      setFormValue(presetSelect, 'outstation_suv_ac')
    })
    await settle()

    const nameInput = document.body.querySelector('#service-display-name') as HTMLInputElement | null
    const descInput = document.body.querySelector('#service-description-input') as HTMLTextAreaElement | null
    assert.equal(nameInput?.value, 'Outstation SUV')
    assert.ok((descInput?.value ?? '').includes('Outstation'))
  })

  it('reflects newly added active custom category Fleet services dynamically in Admin Home Ride Tiles', async () => {
    const servicesWithActiveCustom: VehicleTypeItem[] = [
      ...sampleServices,
      {
        id: 'vt-cargo-active',
        code: 'CARGO_VAN',
        name: 'Cargo Van',
        category: 'cargo_van',
        hasAc: false,
        badge: 'CARGO',
        description: 'City cargo delivery van',
        imageUrl: 'https://cdn.example.invalid/cargo-van.png',
        imageFileId: 'cargo-file-1',
        icon: 'car',
        passengerCapacity: 2,
        luggageCapacity: 10,
        displayOrder: 4,
        isActive: true,
        baseFare: 120,
        perKmRate: 18,
        perMinuteRate: 2,
        minimumFare: 150,
        waitingPerMin: 2,
        commissionRatePct: 15,
        taxRatePct: 5,
        pricingSummary: null,
        cancellationPolicies: [],
        serviceZones: [],
        vehicleStats: { total: 1, active: 1, verified: 1, pending: 0 },
      },
    ]

    api.defaults.adapter = (config) => {
      const url = config.url ?? ''
      if (url.includes('vehicle-types')) {
        return Promise.resolve(installOkResponse(config, servicesWithActiveCustom))
      }
      if (url.includes('/settings/general')) {
        return Promise.resolve(
          installOkResponse(config, {
            success: true,
            data: {
              platformName: { value: 'Zaroorat', source: 'database' },
              customerAppName: { value: 'Zaroorat', source: 'database' },
              driverAppName: { value: 'Zaroorat Partner', source: 'database' },
              defaultLanguage: { value: 'en', source: 'default' },
              timezone: { value: 'Asia/Kolkata', source: 'default' },
              currency: { value: 'INR', source: 'default' },
              supportPhone: { value: '', source: 'default' },
              supportEmail: { value: '', source: 'default' },
              logoUrl: { value: '', source: 'default' },
              customerLogoUrl: { value: '', source: 'default' },
              driverLogoUrl: { value: '', source: 'default' },
              homeRideTiles: { value: [], source: 'default' },
            },
          }),
        )
      }
      return Promise.resolve(installOkResponse(config, {}))
    }

    useAuthStore.setState({
      user: {
        ...writeAdmin,
        permissions: ['vehicles:read', 'vehicles:write', 'settings:read', 'settings:write'],
      },
      isAuthenticated: true,
    })

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(
            ToastProvider,
            null,
            createElement(
              MemoryRouter,
              { initialEntries: ['/vehicle-management/services?tab=home_tiles'] },
              createElement(VehicleTypesListPage),
            ),
          ),
        ),
      )
    })
    await settle()

    const pageText = getAllPortalAndContainerText()
    assert.ok(pageText.includes('Cargo Van'), 'Expected custom active service Cargo Van in Home Ride Tiles')
    assert.ok(pageText.includes('Synced from Fleet'))
  })
})
