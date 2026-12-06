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
import { RentalPackagesPage } from '../rentals/RentalPackagesPage'
import {
  buildClonedRentalFares,
  estimateRentalOveragePreview,
  formatRentalDuration,
} from '../rentals/types'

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

describe('Admin Rental Packages & Fares helpers & Executive UI', () => {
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

  it('formats rental durations consistently across minute and hour packages', () => {
    assert.equal(formatRentalDuration(60), '1 hr')
    assert.equal(formatRentalDuration(120), '2 hrs')
    assert.equal(formatRentalDuration(90), '1h 30m')
    assert.equal(formatRentalDuration(45), '45 min')
    assert.equal(formatRentalDuration(0), '0 min')
  })

  it('estimates rental overage charges and subtotal accurately', () => {
    const overage = estimateRentalOveragePreview({
      packageDurationMin: 120,
      packageIncludedKm: 20,
      packageBaseFare: 499,
      extraKmRate: 14,
      extraMinuteRate: 2,
      bookingFee: 20,
      simulatedMinutes: 155,
      simulatedKm: 28,
    })
    assert.deepEqual(overage, {
      extraKm: 8,
      extraMinutes: 35,
      extraKmCharge: 112,
      extraMinuteCharge: 70,
      estimatedSubtotal: 701,
    })

    const withinLimits = estimateRentalOveragePreview({
      packageDurationMin: 120,
      packageIncludedKm: 20,
      packageBaseFare: 499,
      extraKmRate: 14,
      extraMinuteRate: 2,
      simulatedMinutes: 90,
      simulatedKm: 15,
    })
    assert.deepEqual(withinLimits, {
      extraKm: 0,
      extraMinutes: 0,
      extraKmCharge: 0,
      extraMinuteCharge: 0,
      estimatedSubtotal: 499,
    })
  })

  it('clones unconfigured rental fares with optional base multiplier and skips duplicates', () => {
    const cloned = buildClonedRentalFares({
      targetPackageId: 'pkg-2',
      baseFareMultiplier: 1.5,
      existingTargetFares: [
        {
          id: 'existing-cab',
          packageId: 'pkg-2',
          packageCode: 'RENTAL_4H_40KM',
          packageName: '4 Hrs • 40 Km',
          vehicleTypeId: 'vt-cab',
          vehicleTypeCode: 'CAB_MINI',
          vehicleTypeName: 'Cab Mini',
          vehicleCategory: 'car',
          cityCode: 'SGR',
          serviceZoneId: null,
          serviceZoneName: null,
          currency: 'INR',
          packageBaseFare: 999,
          extraKmRate: 14,
          extraMinuteRate: 2,
          freeWaitingMinutes: 5,
          waitingChargePerMinute: 0,
          bookingFee: 0,
          platformFeePct: 0,
          platformFeeFlat: null,
          taxRatePct: null,
          commissionRatePct: null,
          isActive: true,
          createdAt: '2026-12-01T00:00:00Z',
          updatedAt: '2026-12-01T00:00:00Z',
        },
      ],
      sourceFares: [
        {
          id: 'fare-cab',
          packageId: 'pkg-1',
          packageCode: 'RENTAL_2H_20KM',
          packageName: '2 Hrs • 20 Km',
          vehicleTypeId: 'vt-cab',
          vehicleTypeCode: 'CAB_MINI',
          vehicleTypeName: 'Cab Mini',
          vehicleCategory: 'car',
          cityCode: 'SGR',
          serviceZoneId: null,
          serviceZoneName: null,
          currency: 'INR',
          packageBaseFare: 499,
          extraKmRate: 14,
          extraMinuteRate: 2,
          freeWaitingMinutes: 5,
          waitingChargePerMinute: 0,
          bookingFee: 0,
          platformFeePct: 0,
          platformFeeFlat: null,
          taxRatePct: null,
          commissionRatePct: null,
          isActive: true,
          createdAt: '2026-12-01T00:00:00Z',
          updatedAt: '2026-12-01T00:00:00Z',
        },
        {
          id: 'fare-auto',
          packageId: 'pkg-1',
          packageCode: 'RENTAL_2H_20KM',
          packageName: '2 Hrs • 20 Km',
          vehicleTypeId: 'vt-auto',
          vehicleTypeCode: 'AUTO',
          vehicleTypeName: 'Auto',
          vehicleCategory: 'auto',
          cityCode: 'SGR',
          serviceZoneId: null,
          serviceZoneName: null,
          currency: 'INR',
          packageBaseFare: 300,
          extraKmRate: 12,
          extraMinuteRate: 1,
          freeWaitingMinutes: 5,
          waitingChargePerMinute: 0,
          bookingFee: 10,
          platformFeePct: 5,
          platformFeeFlat: null,
          taxRatePct: null,
          commissionRatePct: null,
          isActive: true,
          createdAt: '2026-12-01T00:00:00Z',
          updatedAt: '2026-12-01T00:00:00Z',
        },
      ],
    })

    assert.equal(cloned.length, 1)
    assert.equal(cloned[0]?.packageId, 'pkg-2')
    assert.equal(cloned[0]?.vehicleTypeId, 'vt-auto')
    assert.equal(cloned[0]?.packageBaseFare, 450)
  })

  it('wires rental routes, endpoints, and RentalPackagesPage module cleanly', async () => {
    const [{ PricingManagementRoutes }] = await Promise.all([import('../routes/routes')])

    assert.equal(API_ENDPOINTS.rentals.packages, '/admin/rentals/packages')
    assert.equal(API_ENDPOINTS.rentals.packageDetail('pkg-1'), '/admin/rentals/packages/pkg-1')
    assert.equal(API_ENDPOINTS.rentals.fares, '/admin/rentals/fares')
    assert.equal(API_ENDPOINTS.rentals.fareDetail('fare-1'), '/admin/rentals/fares/fare-1')
    assert.equal(typeof PricingManagementRoutes, 'function')
    assert.equal(typeof RentalPackagesPage, 'function')
  })

  it('renders RentalPackagesPage with Executive header, 6 navy KPI cards, PillTabs, ExecutiveFilterBar, and DataTables', async () => {
    api.defaults.adapter = async (config) => {
      const url = config.url ?? ''
      if (url.includes('/admin/cities')) {
        return ok(config, { data: [{ code: 'SGR', name: 'Srinagar' }] })
      }
      if (url.includes('/vehicle-types')) {
        return ok(config, {
          data: [{ id: 'vt-cab', code: 'CAB_MINI', name: 'Cab Mini', category: 'car', isActive: true }],
        })
      }
      if (url.includes(API_ENDPOINTS.rentals.packages)) {
        return ok(config, {
          data: {
            packages: [
              {
                id: 'pkg-1',
                code: 'RENTAL_2H_20KM',
                name: '2 Hrs • 20 Km',
                description: 'City errands package',
                cityCode: 'SGR',
                durationMinutes: 120,
                includedKm: 20,
                displayOrder: 10,
                isActive: true,
                fareCount: 1,
                activeFareCount: 1,
                fares: [
                  {
                    id: 'fare-1',
                    packageId: 'pkg-1',
                    packageCode: 'RENTAL_2H_20KM',
                    packageName: '2 Hrs • 20 Km',
                    vehicleTypeId: 'vt-cab',
                    vehicleTypeCode: 'CAB_MINI',
                    vehicleTypeName: 'Cab Mini',
                    vehicleCategory: 'car',
                    cityCode: 'SGR',
                    serviceZoneId: null,
                    serviceZoneName: null,
                    currency: 'INR',
                    packageBaseFare: 499,
                    extraKmRate: 14,
                    extraMinuteRate: 2,
                    freeWaitingMinutes: 5,
                    waitingChargePerMinute: 0,
                    bookingFee: 0,
                    platformFeePct: 0,
                    platformFeeFlat: null,
                    taxRatePct: null,
                    commissionRatePct: null,
                    isActive: true,
                    createdAt: '2026-12-01T00:00:00Z',
                    updatedAt: '2026-12-01T00:00:00Z',
                  },
                ],
                createdAt: '2026-12-01T00:00:00Z',
                updatedAt: '2026-12-01T00:00:00Z',
              },
            ],
            summary: { totalPackages: 1, activePackages: 1, totalFares: 1, citiesCount: 1 },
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
          createElement(ToastProvider, null, createElement(MemoryRouter, null, createElement(RentalPackagesPage))),
        ),
      )
    })
    for (let i = 0; i < 8; i++) {
      await act(async () => new Promise((r) => setTimeout(r, 0)))
    }

    const text = container.textContent ?? ''
    assert.ok(text.includes('Rental Packages & Fares'))
    assert.ok(text.includes('All Fares'))
    assert.ok(text.includes('VEHICLE RENTAL FARES'))
    assert.ok(text.includes('2 Hrs • 20 Km'))
    assert.ok(text.includes('₹499'))
    assert.equal(container.querySelectorAll('table').length, 1)

    // Verify all 6 top KPI cards use unified #1F2B6D navy icon circles (zero rainbow bg circles)
    const navyIconCircles = container.querySelectorAll(
      '.w-\\[42px\\].h-\\[42px\\].rounded-full.bg-\\[\\#1F2B6D\\]',
    )
    assert.equal(navyIconCircles.length, 6)

    // Verify dead row checkboxes are disabled and Apply stays inline with Search (no conflicting col-span-3+col-span-2)
    assert.equal(container.querySelectorAll('table input[type="checkbox"]').length, 0)
    assert.equal(container.querySelectorAll('.lg\\:col-span-3.lg\\:col-span-2').length, 0)
    assert.ok(text.includes('1 vehicle category'))

    // Switch to Rental Packages tab and verify single-table invariant holds
    const packagesTabBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Rental Packages'),
    )
    assert.ok(packagesTabBtn, 'Rental Packages tab button should exist')
    await act(async () => {
      packagesTabBtn.click()
    })
    const packagesText = container.textContent ?? ''
    assert.equal(container.querySelectorAll('table').length, 1)
    assert.ok(packagesText.includes('RENTAL PACKAGES'))
    assert.ok(packagesText.includes('All Packages'))
    assert.ok(packagesText.includes('1/1 active'))
  })
})
