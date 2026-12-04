/**
 * Regression suite for Coverage Map loading hang & Google Maps initialization:
 * 1. useCityZonesWithBoundaries resets boundary loading state when switching to an empty city (e.g. GLOBAL)
 * 2. GeographicDashboardPage skips GLOBAL placeholder on initial load, centers on active operating city,
 *    renders polygons on a single Google Map instance under StrictMode, and supports ALL cities cleanly
 * 3. useGoogleMapsKey does not stall isResolving when useMapClientConfig is disabled for restricted roles
 */
import '@/modules/dashboard/__tests__/dom-env'
import { describe, it, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { act, createElement, StrictMode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import type { InternalAxiosRequestConfig } from 'axios'
import { api, API_ENDPOINTS } from '@/infrastructure/api'
import { useAuthStore, type User } from '@/store/auth.store'
import { ToastProvider } from '@/shared/context/toast'
import { useGoogleMapsKey } from '@/shared/hooks/useGoogleMapsKey'
import { useCityZonesWithBoundaries } from '../hooks/useCityZonesWithBoundaries'
import { GeographicDashboardPage } from '../pages/GeographicDashboardPage'

const CITY_BOUNDARY = [
  [
    [74.7, 34.0],
    [74.9, 34.0],
    [74.9, 34.2],
    [74.7, 34.2],
    [74.7, 34.0],
  ],
]

const ZONE_BOUNDARY = [
  [
    [74.78, 34.05],
    [74.82, 34.05],
    [74.82, 34.11],
    [74.78, 34.11],
    [74.78, 34.05],
  ],
]

const superAdmin: User = {
  id: 'u-sa',
  name: 'System Admin',
  email: 'sa@zaroorat.test',
  role: 'system_admin',
  roles: ['system_admin'],
  permissions: [],
}

const geoOnlyAdmin: User = {
  id: 'u-geo',
  name: 'Geo Analyst',
  email: 'geo@zaroorat.test',
  role: 'admin',
  roles: ['admin'],
  permissions: ['geography:read'],
}

let maps: FakeMap[]
let polygons: FakePolygon[]
let markers: FakeMarker[]

class FakeMap {
  center: unknown
  zoom: number | undefined
  constructor(_el: unknown, opts: { center?: unknown; zoom?: number }) {
    this.center = opts.center
    this.zoom = opts.zoom
    maps.push(this)
  }
  addListener() {}
  setMapTypeId() {}
  fitBounds() {}
  setCenter(c: unknown) {
    this.center = c
  }
  setZoom(z: number) {
    this.zoom = z
  }
}

class FakePolygon {
  map: unknown
  constructor(opts: { map: unknown }) {
    this.map = opts.map
    polygons.push(this)
  }
  addListener() {}
  setMap(m: unknown) {
    this.map = m
  }
}

class FakeMarker {
  map: unknown
  constructor(opts: { map: unknown }) {
    this.map = opts.map
    markers.push(this)
  }
  addListener() {}
  setMap(m: unknown) {
    this.map = m
  }
}

const originalAdapter = api.defaults.adapter
const originalGoogle = (window as unknown as { google?: unknown }).google
let container: HTMLDivElement
let root: Root

const flush = () => act(async () => new Promise((r) => setTimeout(r, 0)))
const settle = async () => {
  for (let i = 0; i < 12; i++) await flush()
}

beforeEach(() => {
  maps = []
  polygons = []
  markers = []
  const fakeGoogle = {
    maps: {
      importLibrary: async () => ({}),
      Map: FakeMap,
      Polygon: FakePolygon,
      Marker: FakeMarker,
      LatLngBounds: class {
        extend() {}
      },
      SymbolPath: { CIRCLE: 0 },
      MapTypeId: {
        ROADMAP: 'roadmap',
        SATELLITE: 'satellite',
        TERRAIN: 'terrain',
        HYBRID: 'hybrid',
      },
    },
  }
  ;(window as unknown as { google: unknown }).google = fakeGoogle
  ;(globalThis as unknown as { google: unknown }).google = fakeGoogle
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
  api.defaults.adapter = originalAdapter
  ;(window as unknown as { google?: unknown }).google = originalGoogle
  ;(globalThis as unknown as { google?: unknown }).google = originalGoogle
})

describe('Geographic Coverage Map & Zone Loading', () => {
  it('clears isLoading cleanly when switching from zones to an empty city like GLOBAL', async () => {
    useAuthStore.setState({ user: superAdmin, isAuthenticated: true })
    let resolveZoneDetail!: (v: unknown) => void

    api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      const url = config.url ?? ''
      const cityCode = (config.params as { cityCode?: string } | undefined)?.cityCode
      if (url === API_ENDPOINTS.geographic.serviceZones && !cityCode) {
        return {
          data: {
            data: [
              {
                id: 'z-1',
                code: 'SXR_SZ_01',
                name: 'Srinagar Core',
                zoneType: 'SERVICE',
                cityCode: 'SXR',
                cityId: 'c-sxr',
                isActive: true,
                allowsPickup: true,
                allowsDropoff: true,
                fareRuleCount: 1,
              },
            ],
          },
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        }
      }
      if (url === API_ENDPOINTS.geographic.serviceZones && cityCode === 'GLOBAL') {
        return {
          data: { data: [] },
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        }
      }
      if (url === API_ENDPOINTS.geographic.serviceZone('z-1')) {
        return await new Promise((resolve) => {
          resolveZoneDetail = resolve
        }).then((detail) => ({
          data: { data: detail },
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        }))
      }
      return { data: { data: [] }, status: 200, statusText: 'OK', headers: {}, config }
    }

    function HookProbe({ cityCode }: { cityCode?: string }) {
      const { zones, isLoading } = useCityZonesWithBoundaries(cityCode)
      return createElement('div', {
        'data-loading': String(isLoading),
        'data-count': String(zones.length),
      })
    }

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    await act(async () =>
      root.render(createElement(QueryClientProvider, { client }, createElement(HookProbe, {}))),
    )
    await settle()

    // While all-cities boundary fetch is still in flight, switch to GLOBAL (0 zones)
    const probeBefore = container.firstElementChild as HTMLElement
    assert.equal(probeBefore.dataset.loading, 'true')

    await act(async () =>
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(HookProbe, { cityCode: 'GLOBAL' }),
        ),
      ),
    )
    await settle()

    const probeAfter = container.firstElementChild as HTMLElement
    assert.equal(probeAfter.dataset.loading, 'false', 'isLoading must not lock true on empty city')
    assert.equal(probeAfter.dataset.count, '0')

    // Cleanly settle dangling promise if created
    resolveZoneDetail?.({ id: 'z-1', boundary: ZONE_BOUNDARY })
  })

  it('auto-selects active operating city instead of GLOBAL, renders one StrictMode map with polygons, and clears loader when switching to GLOBAL', async () => {
    useAuthStore.setState({ user: superAdmin, isAuthenticated: true })

    api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      const url = config.url ?? ''
      const cityCode = (config.params as { cityCode?: string } | undefined)?.cityCode
      if (url === API_ENDPOINTS.settings.mapsClientConfig) {
        return {
          data: { data: { providers: { google: { clientSdkKey: 'test-key' } } } },
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        }
      }
      if (url === API_ENDPOINTS.geographic.cities) {
        return {
          data: {
            data: [
              {
                id: 'c-global',
                code: 'GLOBAL',
                name: 'All cities (global)',
                state: null,
                stateId: null,
                country: 'IN',
                isActive: true,
                hasBoundary: false,
                zoneCount: 0,
              },
              {
                id: 'c-sxr',
                code: 'SXR',
                name: 'Srinagar',
                state: 'Jammu & Kashmir',
                stateId: 'st-jk',
                country: 'IN',
                isActive: true,
                hasBoundary: true,
                zoneCount: 1,
              },
            ],
          },
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        }
      }
      if (url === API_ENDPOINTS.geographic.city('c-sxr')) {
        return {
          data: {
            data: {
              id: 'c-sxr',
              code: 'SXR',
              name: 'Srinagar',
              state: 'Jammu & Kashmir',
              stateId: 'st-jk',
              country: 'IN',
              isActive: true,
              hasBoundary: true,
              zoneCount: 1,
              timezone: 'Asia/Kolkata',
              currency: 'INR',
              launchedAt: null,
              center: { lat: 34.0837, lng: 74.7973 },
              boundary: CITY_BOUNDARY,
            },
          },
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        }
      }
      if (url === API_ENDPOINTS.geographic.serviceZones) {
        const zones =
          cityCode === 'GLOBAL'
            ? []
            : [
                {
                  id: 'z-sxr-1',
                  code: 'SXR_SZ_01',
                  name: 'Srinagar Core',
                  zoneType: 'SERVICE',
                  cityCode: 'SXR',
                  cityId: 'c-sxr',
                  isActive: true,
                  allowsPickup: true,
                  allowsDropoff: true,
                  fareRuleCount: 1,
                },
              ]
        return { data: { data: zones }, status: 200, statusText: 'OK', headers: {}, config }
      }
      if (url === API_ENDPOINTS.geographic.serviceZone('z-sxr-1')) {
        return {
          data: {
            data: {
              id: 'z-sxr-1',
              code: 'SXR_SZ_01',
              name: 'Srinagar Core',
              zoneType: 'SERVICE',
              cityCode: 'SXR',
              cityId: 'c-sxr',
              isActive: true,
              allowsPickup: true,
              allowsDropoff: true,
              fareRuleCount: 1,
              boundary: ZONE_BOUNDARY,
              vehicleTypeIds: [],
              vehicleTypeCodes: [],
            },
          },
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        }
      }
      return { data: { data: [] }, status: 200, statusText: 'OK', headers: {}, config }
    }

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    client.setQueryData(['settings', 'maps', 'client-config'], {
      providers: { google: { clientSdkKey: 'test-key' } },
    })

    await act(async () =>
      root.render(
        createElement(
          StrictMode,
          null,
          createElement(
            QueryClientProvider,
            { client },
            createElement(
              ToastProvider,
              null,
              createElement(MemoryRouter, null, createElement(GeographicDashboardPage)),
            ),
          ),
        ),
      ),
    )
    await settle()

    const citySelect = container.querySelector('select') as HTMLSelectElement
    assert.ok(citySelect)
    assert.equal(citySelect.value, 'SXR', 'Should skip GLOBAL and select operating city SXR')
    assert.doesNotMatch(container.textContent ?? '', /Loading zone boundaries/)
    assert.equal(maps.length, 1, `Expected 1 Google Map instance under StrictMode, got ${maps.length}`)
    assert.ok(
      polygons.filter((p) => p.map === maps[0]).length >= 2,
      'Both Srinagar boundary and zone polygon must render on the visible map',
    )
    assert.ok(markers.filter((m) => m.map === maps[0]).length >= 1)

    // Switch city dropdown to GLOBAL (0 zones) and ensure loading does NOT lock
    await act(async () => {
      const desc = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value')
      desc?.set?.call(citySelect, 'GLOBAL')
      citySelect.dispatchEvent(new window.Event('change', { bubbles: true }))
    })
    await settle()

    assert.doesNotMatch(container.textContent ?? '', /Loading zone boundaries/)
    assert.match(container.textContent ?? '', /No zones found for this city/)
  })

  it('does not stall useGoogleMapsKey when user lacks settings:read and operations:read', async () => {
    useAuthStore.setState({ user: geoOnlyAdmin, isAuthenticated: true })

    function KeyProbe() {
      const { isResolving } = useGoogleMapsKey()
      return createElement('div', { 'data-resolving': String(isResolving) })
    }

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    await act(async () =>
      root.render(createElement(QueryClientProvider, { client }, createElement(KeyProbe))),
    )
    await settle()

    const el = container.firstElementChild as HTMLElement
    assert.equal(el.dataset.resolving, 'false')
  })
})
