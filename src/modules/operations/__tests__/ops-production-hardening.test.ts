/**
 * Regression suite for Operations production hardening:
 * - No hardcoded fake baseFare ('50'), fake otp ('----'), or fake SOS driver/plate/city fallbacks
 * - OperationsService propagates backend API errors instead of swallowing into empty localStorage mocks
 * - isStraightLinePath accurately detects 2-point / collinear estimates vs turned road routes
 * - RideDetailsPage reads backend latitude/longitude for live driver GPS & links /riders/:id and /operations/disputes/:id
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
import { useAuthStore, type User } from '@/store/auth.store'
import { isStraightLinePath } from '@/shared/utils/polyline'
import { mapBackendRideToUiRide, mapBackendIncidentToUiSosAlert } from '../mappers'
import { OperationsService } from '../services'
import { RideDetailsPage } from '../ride-monitor/pages/RideDetailsPage'
import { RideMonitorPage } from '../ride-monitor/pages/RideMonitorPage'

const opsUser: User = {
  id: 'u-ops',
  name: 'Operations Lead',
  email: 'ops@zaroorat.test',
  role: 'support',
  roles: ['support'],
  permissions: ['operations:read', 'operations:write', 'support:read', 'support:write', 'rides:read_any'],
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

describe('Operations Production Hardening', () => {
  it('isStraightLinePath distinguishes collinear straight lines from road polylines', () => {
    assert.equal(isStraightLinePath([]), true)
    assert.equal(
      isStraightLinePath([
        { lat: 18.53, lng: 73.84 },
        { lat: 18.56, lng: 73.91 },
      ]),
      true,
    )
    assert.equal(
      isStraightLinePath([
        { lat: 18.5, lng: 73.8 },
        { lat: 18.52, lng: 73.84 },
        { lat: 18.54, lng: 73.88 },
      ]),
      true,
    )
    assert.equal(
      isStraightLinePath([
        { lat: 18.5, lng: 73.8 },
        { lat: 18.535, lng: 73.81 },
        { lat: 18.54, lng: 73.88 },
      ]),
      false,
    )
  })

  it('mappers contain no fake fallback defaults for baseFare, otp, plate, city, or driverId', () => {
    const ride = mapBackendRideToUiRide({
      id: 'ride-1',
      rideCode: 'ZR-100',
      requestId: 'req-1',
      status: 'PAYMENT_PENDING',
      paymentMethod: 'upi',
      paymentStatus: 'pending',
      bookingTime: '2026-12-01T10:00:00.000Z',
      acceptedAt: null,
      startedAt: null,
      completedAt: null,
      cancelledAt: null,
      pickupAddress: 'Pickup',
      dropAddress: 'Drop',
      pickupLat: 18.53,
      pickupLng: 73.84,
      dropLat: 18.56,
      dropLng: 73.91,
      distanceKm: 4.5,
      durationMin: 15,
      quotedFare: 120,
      finalFare: null,
      isScheduled: false,
      scheduledFor: null,
      customer: { id: 'c1', name: 'Customer A', phoneNumber: '+919800000001', email: null, ratingAvg: null },
      driver: null,
      vehicle: null,
      createdAt: '2026-12-01T10:00:00.000Z',
      updatedAt: '2026-12-01T10:05:00.000Z',
    })

    assert.equal(ride.status, 'PAYMENT_PENDING')
    assert.equal(ride.baseFare, 0)
    assert.equal(ride.otp, '')

    const sos = mapBackendIncidentToUiSosAlert({
      id: 'inc-1',
      incidentNumber: 'SOS-123456',
      type: 'SOS',
      severity: 'CRITICAL',
      status: 'ACKNOWLEDGED',
      description: 'Emergency',
      latitude: null,
      longitude: null,
      locationAddress: null,
      acknowledgedAt: '2026-12-01T10:01:00.000Z',
      resolvedAt: null,
      resolutionType: null,
      resolutionNotes: null,
      evidenceFileIds: [],
      createdAt: '2026-12-01T10:00:00.000Z',
      updatedAt: '2026-12-01T10:01:00.000Z',
      reporter: { id: 'u-rep', fullName: 'Reporter A', phone: '+919800000002', avatarUrl: null },
      subject: null,
      ride: null,
      eventsCount: 1,
    })

    assert.equal(sos.driverId, '')
    assert.equal(sos.vehiclePlate, '')
    assert.equal(sos.location, 'Location unavailable')
    assert.equal(sos.acknowledgedBy, undefined)
  })

  it('OperationsService surfaces backend API errors instead of falling back to mock arrays', async () => {
    api.defaults.adapter = async (config) => {
      const err = new Error('Request failed') as Error & { response?: unknown }
      err.response = {
        status: 503,
        data: { error: { message: 'Service temporarily unavailable' } },
        config,
      }
      throw err
    }

    await assert.rejects(() => OperationsService.getComplaints(), /Service temporarily unavailable/)
    await assert.rejects(() => OperationsService.getSOSAlerts(), /Service temporarily unavailable/)
    await assert.rejects(() => OperationsService.acknowledgeSOS('inc-1', 'notes'), /Service temporarily unavailable/)
    await assert.rejects(() => OperationsService.resolveComplaint('tkt-1', 'done'), /Service temporarily unavailable/)
  })

  it('RideDetailsPage reads backend latitude/longitude for live GPS, gates refunds without finance:read, and routes to /riders/:id', async () => {
    const rideUuid = '55555555-5555-4555-8555-555555555555'
    let refundsCalled = false

    api.defaults.adapter = async (config) => {
      const url = config.url ?? ''

      if (url === API_ENDPOINTS.finance.refunds) {
        refundsCalled = true
      }
      if (url === API_ENDPOINTS.operations.rideDetail(rideUuid)) {
        return ok(config, {
          data: {
            id: rideUuid,
            rideCode: 'ZR-LIVE-1',
            requestId: 'req-1',
            status: 'IN_PROGRESS',
            paymentMethod: 'upi',
            paymentStatus: 'pending',
            bookingTime: '2026-12-01T10:00:00.000Z',
            acceptedAt: '2026-12-01T10:01:00.000Z',
            startedAt: '2026-12-01T10:03:00.000Z',
            completedAt: null,
            cancelledAt: null,
            pickupAddress: 'MG Road',
            dropAddress: 'Railway Station',
            pickupLat: 18.53,
            pickupLng: 73.84,
            dropLat: 18.56,
            dropLng: 73.91,
            distanceKm: 5.2,
            durationMin: 18,
            quotedFare: 140,
            finalFare: null,
            isScheduled: false,
            scheduledFor: null,
            waitTimeMin: 0,
            customer: { id: 'cust-99', name: 'Amina Khan', phoneNumber: '+919876500001', email: null, ratingAvg: 4.9 },
            driver: { id: 'drv-88', name: 'Bilal Ahmad', phoneNumber: '+919876500002', driverCode: 'DRV-88', rating: 4.8 },
            vehicle: null,
            fareBreakdown: null,
            promosApplied: [],
            cancellation: null,
            receipt: null,
            payments: [],
            ratings: [],
            disputes: [],
            stops: [],
            timeline: [],
            createdAt: '2026-12-01T10:00:00.000Z',
            updatedAt: '2026-12-01T10:03:00.000Z',
          },
        })
      }
      if (url === API_ENDPOINTS.operations.rideDriverLocation(rideUuid)) {
        return ok(config, {
          data: {
            latitude: 18.541,
            longitude: 73.872,
            heading: 90,
            bearing: 90,
            speedKmh: 34,
            recordedAt: '2026-12-01T10:04:00.000Z',
            isLive: true,
          },
        })
      }
      if (url === API_ENDPOINTS.operations.rideRoute(rideUuid)) {
        return ok(config, {
          data: {
            path: [],
            provider: null,
            distanceMeters: null,
            durationSeconds: null,
            isStraightLineFallback: true,
            routingError: 'Map routing disabled',
          },
        })
      }
      if (url === API_ENDPOINTS.dashboard.mapConfig || url === API_ENDPOINTS.settings.mapsClientConfig) {
        return ok(config, { data: { providers: { google: { clientSdkKey: '' } } } })
      }
      if (url === API_ENDPOINTS.operations.rideNotes(rideUuid) || url === API_ENDPOINTS.operations.rideAudit(rideUuid)) {
        return ok(config, { data: [], meta: { page: 1, limit: 50, total: 0, totalPages: 1 } })
      }
      return ok(config, { data: [], meta: { page: 1, limit: 50, total: 0, totalPages: 1 } })
    }

    const LocationProbe = () => {
      const loc = useLocation()
      return createElement('div', { 'data-testid': 'location-probe' }, loc.pathname)
    }

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(
            MemoryRouter,
            { initialEntries: [`/operations/ride-monitor/${rideUuid}`] },
            createElement(
              Routes,
              null,
              createElement(Route, {
                path: '/operations/ride-monitor/:id',
                element: createElement(RideDetailsPage),
              }),
              createElement(Route, {
                path: '/riders/:id',
                element: createElement(LocationProbe),
              }),
            ),
          ),
        ),
      )
    })
    await settle()

    assert.equal(refundsCalled, false, 'Refunds endpoint must not be queried without finance:read')
    assert.match(container.textContent ?? '', /GPS Live/, 'Reads backend latitude/longitude for GPS Live indicator')
    assert.match(container.textContent ?? '', /Map routing disabled/, 'Surfaces routingError instead of silent straight line')

    const riderBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Amina Khan'),
    )
    assert.ok(riderBtn)
    await act(async () => {
      riderBtn.dispatchEvent(new window.MouseEvent('click', { bubbles: true }))
    })
    await settle()

    assert.equal(
      container.querySelector('[data-testid="location-probe"]')?.textContent,
      '/riders/cust-99',
    )
  })

  it('RideMonitorPage hides checkboxes when selectable=false, displays rideCode, and aligns PAYMENT_PENDING count', async () => {
    api.defaults.adapter = async (config) => {
      const url = config.url ?? ''
      if (url === API_ENDPOINTS.operations.rides) {
        return ok(config, {
          data: [
            {
              id: '11111111-1111-1111-1111-111111111111',
              rideCode: 'ZR-LIVE-1',
              requestId: 'req-live-1',
              status: 'PAYMENT_PENDING',
              customer: { id: 'cust-1', fullName: 'Asha Rider', phoneNumber: '+919900000001' },
              driver: { id: 'drv-1', fullName: 'Vikram Driver', phoneNumber: '+919900000002' },
              pickupAddress: 'MG Road',
              dropAddress: 'Airport',
              pickupLat: 18.52,
              pickupLng: 73.85,
              dropLat: 18.58,
              dropLng: 73.92,
              distanceKm: 12.4,
              durationMinutes: 28,
              finalFare: 280,
              createdAt: '2026-12-01T10:00:00.000Z',
            },
          ],
          meta: { page: 1, limit: 100, total: 1, totalPages: 1 },
        })
      }
      return ok(config, { data: [], meta: { page: 1, limit: 50, total: 0, totalPages: 1 } })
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
            { initialEntries: ['/operations/rides'] },
            createElement(
              Routes,
              null,
              createElement(Route, {
                path: '/operations/rides',
                element: createElement(RideMonitorPage),
              }),
            ),
          ),
        ),
      )
    })
    await settle()

    assert.equal(
      container.querySelectorAll('input[type="checkbox"]').length,
      0,
      'DataTable with selectable={false} must not render checkbox inputs',
    )
    assert.match(container.textContent ?? '', /ZR-LIVE-1/, 'Table should display human-readable rideCode')
    assert.doesNotMatch(
      container.textContent ?? '',
      /11111111-1111/,
      'Table should prefer rideCode over raw UUID prefix',
    )
    assert.match(
      container.textContent ?? '',
      /Live Rides1/i,
      'Live Rides KPI should include PAYMENT_PENDING rides just like the Live Rides tab',
    )
  })

  it('RideDetailsPage safely renders object author/actor in Operator Notes & Audit Logs and Drop Coordinates in Route & Telemetry', async () => {
    const rideUuid = '22222222-2222-2222-2222-222222222222'
    api.defaults.adapter = async (config) => {
      const url = config.url ?? ''
      if (url === API_ENDPOINTS.operations.rideDetail(rideUuid)) {
        return ok(config, {
          data: {
            id: rideUuid,
            rideCode: 'ZR-LIVE-1',
            requestId: 'req-live-2',
            status: 'IN_PROGRESS',
            paymentMethod: 'upi',
            paymentStatus: 'pending',
            bookingTime: '2026-12-01T10:00:00.000Z',
            acceptedAt: '2026-12-01T10:01:00.000Z',
            startedAt: '2026-12-01T10:02:00.000Z',
            completedAt: null,
            cancelledAt: null,
            customer: { id: 'cust-2', name: 'Meera Rider', phoneNumber: '+919900000010', email: null, ratingAvg: 4.9 },
            driver: { id: 'drv-2', name: 'Raju Driver', phoneNumber: '+919900000011', driverCode: 'DRV-2', rating: 4.8 },
            vehicle: {
              id: 'veh-2',
              plateNumber: 'MH12CD5678',
              make: 'Maruti',
              model: 'Dzire',
              color: 'White',
              vehicleType: { id: 'vt-1', name: 'Sedan', code: 'SEDAN' },
            },
            pickupAddress: 'Baner',
            dropAddress: 'Koregaon Park',
            pickupLat: 18.56,
            pickupLng: 73.78,
            dropLat: 18.536,
            dropLng: 73.894,
            distanceKm: 14.2,
            durationMin: 35,
            isScheduled: false,
            scheduledFor: null,
            waitTimeMin: 2,
            finalFare: 310,
            quotedFare: 295,
            fareBreakdown: {
              baseFare: 60,
              distanceFare: 180,
              timeFare: 40,
              waitingCharge: 15,
              surgeAmount: 0,
              taxAmount: 14.8,
              tollAmount: 0,
              platformFee: 0,
              discountAmount: 0,
              driverEarning: 248,
              platformCommission: 62,
            },
            promosApplied: [],
            cancellation: null,
            receipt: null,
            payments: [],
            ratings: [],
            disputes: [],
            stops: [],
            timeline: [],
            opsNotes: [],
            createdAt: '2026-12-01T10:00:00.000Z',
            updatedAt: '2026-12-01T10:02:00.000Z',
          },
        })
      }
      if (url === API_ENDPOINTS.operations.rideNotes(rideUuid)) {
        return ok(config, {
          data: [
            {
              id: 'note-1',
              rideId: rideUuid,
              note: 'Verified passenger pickup confirmation',
              createdAt: '2026-12-01T10:05:00.000Z',
              author: { id: 'adm-1', fullName: 'Priya Ops', phoneNumber: '+919800000001' },
            },
          ],
          meta: { page: 1, limit: 50, total: 1, totalPages: 1 },
        })
      }
      if (url === API_ENDPOINTS.operations.rideAudit(rideUuid)) {
        return ok(config, {
          data: [
            {
              id: 'audit-1',
              action: 'RIDE_STATUS_OVERRIDE',
              entityType: 'Ride',
              entityId: rideUuid,
              summary: 'Operator verified trip state',
              createdAt: '2026-12-01T10:06:00.000Z',
              actor: { id: 'adm-2', fullName: 'Karan Admin', phoneNumber: '+919800000002' },
            },
          ],
          meta: { page: 1, limit: 50, total: 1, totalPages: 1 },
        })
      }
      if (url === API_ENDPOINTS.dashboard.mapConfig || url === API_ENDPOINTS.settings.mapsClientConfig) {
        return ok(config, { data: { providers: { google: { clientSdkKey: '' } } } })
      }
      return ok(config, { data: [], meta: { page: 1, limit: 50, total: 0, totalPages: 1 } })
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
            { initialEntries: [`/operations/rides/${rideUuid}`] },
            createElement(
              Routes,
              null,
              createElement(Route, {
                path: '/operations/rides/:id',
                element: createElement(RideDetailsPage),
              }),
            ),
          ),
        ),
      )
    })
    await settle()

    assert.match(container.textContent ?? '', /ZR-LIVE-1/, 'Page header should show rideCode ZR-LIVE-1')

    const findTabButton = (label: string) =>
      Array.from(container.querySelectorAll('button')).find((b) =>
        (b.textContent ?? '').includes(label),
      )

    const notesBtn = findTabButton('Operator Notes')
    assert.ok(notesBtn, 'Operator Notes tab button must exist')
    await act(async () => {
      notesBtn.click()
    })
    await settle()
    assert.match(container.textContent ?? '', /Priya Ops/, 'Operator Notes renders author fullName string cleanly')
    assert.match(container.textContent ?? '', /Verified passenger pickup confirmation/)

    const auditBtn = findTabButton('Audit Logs')
    assert.ok(auditBtn, 'Audit Logs tab button must exist')
    await act(async () => {
      auditBtn.click()
    })
    await settle()
    assert.match(container.textContent ?? '', /Karan Admin/, 'Audit Logs renders actor fullName string cleanly')
    assert.match(container.textContent ?? '', /Operator verified trip state/, 'Audit Logs renders summary text')

    const telemetryBtn = findTabButton('Route & Telemetry')
    assert.ok(telemetryBtn, 'Route & Telemetry tab button must exist')
    await act(async () => {
      telemetryBtn.click()
    })
    await settle()
    assert.match(container.textContent ?? '', /Drop Coordinates/, 'Route & Telemetry shows Drop Coordinates')
    assert.match(container.textContent ?? '', /18\.53600, 73\.89400/)
  })
})
