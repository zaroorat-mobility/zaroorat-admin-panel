import '@/modules/dashboard/__tests__/dom-env'
import assert from 'node:assert/strict'
import { afterEach, beforeEach, describe, it } from 'node:test'
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import type { InternalAxiosRequestConfig } from 'axios'
import { api, API_ENDPOINTS } from '@/infrastructure/api'
import { ToastProvider } from '@/shared/context/toast'
import { useAuthStore, type User } from '@/store/auth.store'
import { OutstationPlansPage } from '../outstation/OutstationPlansPage'
import { estimateOutstationPreviewFare, formatOutstationModes } from '../outstation/types'

const pricingAdmin: User = {
  id: 'u-pricing',
  name: 'Pricing Admin',
  email: 'pricing-admin@zaroorat.test',
  role: 'system_admin',
  roles: ['system_admin'],
  permissions: ['pricing:read', 'pricing:write'],
}

function ok(config: InternalAxiosRequestConfig, data: unknown) {
  return { data, status: 200, statusText: 'OK', headers: {}, config }
}

describe('Admin Outstation Intercity Plans helpers & Executive UI', () => {
  let container: HTMLDivElement
  let root: Root
  const originalAdapter = api.defaults.adapter

  beforeEach(() => {
    useAuthStore.setState({ user: pricingAdmin, isAuthenticated: true })
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(async () => {
    await act(async () => root.unmount())
    container.remove()
    api.defaults.adapter = originalAdapter
  })

  it('formats enabled trip mode summaries cleanly', () => {
    assert.equal(
      formatOutstationModes({ oneWayEnabled: true, roundTripEnabled: true }),
      'One-Way & Round-Trip',
    )
    assert.equal(
      formatOutstationModes({ oneWayEnabled: true, roundTripEnabled: false }),
      'One-Way Only',
    )
    assert.equal(
      formatOutstationModes({ oneWayEnabled: false, roundTripEnabled: true }),
      'Round-Trip Only',
    )
    assert.equal(
      formatOutstationModes({ oneWayEnabled: false, roundTripEnabled: false }),
      'Disabled',
    )
  })

  it('estimates one-way and multi-day round-trip fares accurately', () => {
    const oneWay = estimateOutstationPreviewFare({
      tripMode: 'ONE_WAY',
      oneWayDistanceKm: 120,
      billingDays: 1,
      minOneWayKm: 100,
      oneWayBaseFare: 300,
      oneWayPerKmRate: 15,
      oneWayReturnFactor: 1.5,
      oneWayDriverAllowance: 250,
      minDailyKm: 250,
      roundTripPerKmRate: 14,
      driverAllowancePerDay: 300,
      nightHaltAllowance: 250,
    })
    assert.equal(oneWay, 300 + 120 * 15 * 1.5 + 250)

    const roundTrip2Days = estimateOutstationPreviewFare({
      tripMode: 'ROUND_TRIP',
      oneWayDistanceKm: 180,
      billingDays: 2,
      minOneWayKm: 100,
      oneWayBaseFare: 300,
      oneWayPerKmRate: 15,
      oneWayReturnFactor: 1.5,
      oneWayDriverAllowance: 250,
      minDailyKm: 250,
      roundTripPerKmRate: 14,
      driverAllowancePerDay: 300,
      nightHaltAllowance: 250,
    })
    assert.equal(roundTrip2Days, 500 * 14 + 2 * 300 + 1 * 250)
  })

  it('wires outstation routes, endpoints, and OutstationPlansPage module cleanly', async () => {
    const [{ PricingManagementRoutes }] = await Promise.all([import('../routes/routes')])

    assert.equal(API_ENDPOINTS.outstation.plans, '/admin/outstation/plans')
    assert.equal(
      API_ENDPOINTS.outstation.planDetail('plan-1'),
      '/admin/outstation/plans/plan-1',
    )
    assert.equal(typeof PricingManagementRoutes, 'function')
    assert.equal(typeof OutstationPlansPage, 'function')
  })

  it('renders OutstationPlansPage with Executive header, 6 navy KPI cards, PillTabs, ExecutiveFilterBar, and DataTable', async () => {
    api.defaults.adapter = async (config) => {
      const url = config.url ?? ''
      if (url.includes('/admin/cities')) {
        return ok(config, { data: [{ code: 'SGR', name: 'Srinagar' }] })
      }
      if (url.includes('/vehicle-types')) {
        return ok(config, {
          data: [{ id: 'vt-sedan', code: 'CAB_SEDAN', name: 'Cab Sedan', category: 'car', isActive: true }],
        })
      }
      if (url.includes(API_ENDPOINTS.outstation.plans)) {
        return ok(config, {
          data: {
            plans: [
              {
                id: 'plan-1',
                code: 'OUT_SEDAN_SGR',
                name: 'Srinagar Intercity Sedan',
                description: 'Standard intercity corridor plan',
                originCityCode: 'SGR',
                serviceZoneId: null,
                serviceZoneName: null,
                destinationCityName: 'Gulmarg',
                vehicleTypeId: 'vt-sedan',
                vehicleTypeCode: 'CAB_SEDAN',
                vehicleTypeName: 'Cab Sedan',
                vehicleCategory: 'car',
                currency: 'INR',
                displayOrder: 10,
                oneWayEnabled: true,
                roundTripEnabled: true,
                minTripDistanceKm: 30,
                minOneWayKm: 100,
                oneWayBaseFare: 399,
                oneWayPerKmRate: 15,
                oneWayReturnFactor: 1.35,
                oneWayDriverAllowance: 300,
                minDailyKm: 250,
                roundTripPerKmRate: 14,
                driverAllowancePerDay: 350,
                nightHaltAllowance: 300,
                freeWaitingMinutes: 15,
                waitingChargePerMinute: 2,
                bookingFee: 0,
                platformFeePct: 0,
                platformFeeFlat: null,
                taxRatePct: null,
                commissionRatePct: null,
                tollIncluded: false,
                statePermitNote: 'Tolls extra',
                isActive: true,
                createdAt: '2026-12-01T00:00:00Z',
                updatedAt: '2026-12-01T00:00:00Z',
              },
            ],
            summary: { totalPlans: 1, activePlans: 1, citiesCount: 1, vehiclesCount: 1 },
          },
        })
      }
      return ok(config, { data: [] })
    }

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(ToastProvider, null, createElement(MemoryRouter, null, createElement(OutstationPlansPage))),
        ),
      )
    })
    for (let i = 0; i < 8; i++) {
      await act(async () => new Promise((r) => setTimeout(r, 0)))
    }

    const text = container.textContent ?? ''
    assert.ok(text.includes('Outstation Intercity Plans'))
    assert.ok(text.includes('All Plans'))
    assert.ok(text.includes('OUTSTATION RATE PLANS'))
    assert.ok(text.includes('Srinagar Intercity Sedan'))
    assert.ok(text.includes('Gulmarg'))

    const navyIconCircles = container.querySelectorAll('.rounded-full.bg-\\[\\#1F2B6D\\]')
    assert.equal(navyIconCircles.length, 6)

    assert.equal(container.querySelectorAll('table input[type="checkbox"]').length, 0)
    assert.equal(container.querySelectorAll('.lg\\:col-span-3.lg\\:col-span-2').length, 0)

    const planRow = container.querySelector('tbody tr')
    assert.ok(planRow instanceof HTMLElement, 'Outstation table row should be rendered')
    await act(async () => {
      planRow.click()
    })
    const modalText = document.body.textContent ?? ''
    assert.ok(modalText.includes('Live Route Tariff Simulator'))
    assert.ok(modalText.includes('One-Way'))
    assert.ok(modalText.includes('Round-Trip'))
    assert.ok(modalText.includes('Simulated Subtotal'))

    const roundTripBtn = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Round-Trip'),
    )
    assert.ok(roundTripBtn, 'Round-Trip toggle button should render inside details modal')
    await act(async () => {
      roundTripBtn.click()
    })
    assert.ok((document.body.textContent ?? '').includes('Billing Days'))
  })
})
