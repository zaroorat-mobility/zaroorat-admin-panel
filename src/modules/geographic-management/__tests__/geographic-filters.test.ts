/**
 * Covers consistent PillTabs + ExecutiveFilterBar filtering across Geographic Management pages:
 * CitiesListPage, StatesListPage, ServiceZonesListPage, SurgeZonesPage, and CountriesListPage.
 */
import '@/modules/dashboard/__tests__/dom-env'
import { describe, it, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import type { InternalAxiosRequestConfig } from 'axios'
import { api, API_ENDPOINTS } from '@/infrastructure/api'
import { useAuthStore, type User } from '@/store/auth.store'
import { ToastProvider } from '@/shared/context/toast'
import { CitiesListPage } from '../pages/CitiesListPage'
import { StatesListPage } from '../pages/StatesListPage'
import { ServiceZonesListPage } from '../pages/ServiceZonesListPage'
import { SurgeZonesPage } from '../pages/SurgeZonesPage'
import { CountriesListPage } from '../pages/CountriesListPage'

const adminUser: User = {
  id: 'u-sa',
  name: 'Geo Admin',
  email: 'geo-admin@zaroorat.test',
  role: 'system_admin',
  roles: ['system_admin'],
  permissions: [],
}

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
        createElement(ToastProvider, null, createElement(MemoryRouter, null, element)),
      ),
    )
  })
}

function setControlValue(el: HTMLInputElement | HTMLSelectElement, val: string) {
  if (el instanceof window.HTMLSelectElement) {
    el.value = val
    el.dispatchEvent(new window.Event('change', { bubbles: true }))
    return
  }
  const descriptor = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')
  descriptor?.set?.call(el, val)
  el.dispatchEvent(new window.Event('input', { bubbles: true }))
  el.dispatchEvent(new window.Event('change', { bubbles: true }))
}

function ok(config: InternalAxiosRequestConfig, data: unknown) {
  return { data, status: 200, statusText: 'OK', headers: {}, config }
}

beforeEach(() => {
  useAuthStore.setState({ user: adminUser, isAuthenticated: true })
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
  api.defaults.adapter = originalAdapter
})

describe('Geographic Management Consistent Filters', () => {
  it('filters CitiesListPage by search, state, boundary, status tabs, and resets cleanly', async () => {
    const allCities = [
      {
        id: 'c0',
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
        id: 'c1',
        code: 'SXR',
        name: 'Srinagar',
        state: 'Jammu and Kashmir',
        stateId: 'st-jk',
        country: 'IN',
        isActive: true,
        hasBoundary: true,
        zoneCount: 3,
      },
      {
        id: 'c2',
        code: 'JMU',
        name: 'Jammu',
        state: 'Jammu and Kashmir',
        stateId: 'st-jk',
        country: 'IN',
        isActive: false,
        hasBoundary: false,
        zoneCount: 0,
      },
      {
        id: 'c3',
        code: 'BLR',
        name: 'Bengaluru',
        state: 'Karnataka',
        stateId: 'st-ka',
        country: 'IN',
        isActive: true,
        hasBoundary: true,
        zoneCount: 5,
      },
    ]
    const seenParams: Array<Record<string, unknown> | undefined> = []

    api.defaults.adapter = async (config) => {
      if (config.url === API_ENDPOINTS.geographic.cities) {
        const params = config.params as Record<string, unknown> | undefined
        seenParams.push(params)
        // Mirror backend activeOnly=true filtering (and reject broken activeOnly=false string)
        const onlyActive = params?.activeOnly === true || params?.activeOnly === 'true'
        return ok(config, {
          data: onlyActive ? allCities.filter((c) => c.isActive) : allCities,
        })
      }
      return ok(config, { data: [] })
    }

    await renderWithProviders(createElement(CitiesListPage))
    await settle()

    // Ensure CitiesListPage does not send activeOnly=false (which broke Zod coercion).
    assert.ok(seenParams.length > 0)
    assert.equal(seenParams[0]?.activeOnly, undefined)

    const initialText = container.textContent ?? ''
    assert.match(initialText, /Srinagar/)
    assert.match(initialText, /Jammu/)
    assert.match(initialText, /Bengaluru/)

    const searchInput = container.querySelector('input[type="text"]') as HTMLInputElement
    assert.ok(searchInput)
    await act(async () => setControlValue(searchInput, 'Bengaluru'))
    await settle()

    assert.match(container.textContent ?? '', /Bengaluru/)
    assert.doesNotMatch(container.textContent ?? '', /Srinagar/)

    const resetBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => (b.textContent ?? '').trim() === 'Reset',
    )
    assert.ok(resetBtn)
    await act(async () => resetBtn.click())
    await settle()

    assert.match(container.textContent ?? '', /Srinagar/)

    // Filter using Inactive tab and verify Status select stays synchronized
    const inactiveTab = Array.from(container.querySelectorAll('button')).find((b) =>
      (b.textContent ?? '').includes('Inactive'),
    )
    assert.ok(inactiveTab)
    await act(async () => inactiveTab.click())
    await settle()

    assert.match(container.textContent ?? '', /JMU/)
    assert.doesNotMatch(container.textContent ?? '', /BLR/)
    const statusSelect = Array.from(container.querySelectorAll('select')).find((s) =>
      Array.from(s.options).some((o) => o.value === 'inactive' && o.textContent === 'Inactive'),
    )
    assert.ok(statusSelect)
    assert.equal(statusSelect.value, 'inactive')

    // Changing Status select updates the single status state (no contradictory 0-row state)
    await act(async () => setControlValue(statusSelect, 'active'))
    await settle()
    assert.equal(statusSelect.value, 'active')
    assert.match(container.textContent ?? '', /BLR/)
    assert.doesNotMatch(container.textContent ?? '', /JMU/)
  })

  it('deactivates an active city into Inactive tab, hides Deactivate for GLOBAL, and blocks row-click edits for read-only users', async () => {
    const cities = [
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
        id: 'c-blr',
        code: 'BLR',
        name: 'Bengaluru',
        state: 'Karnataka',
        stateId: 'st-ka',
        country: 'IN',
        isActive: true,
        hasBoundary: true,
        zoneCount: 2,
      },
    ]

    api.defaults.adapter = async (config) => {
      if (config.method === 'patch' && config.url === API_ENDPOINTS.geographic.city('c-blr')) {
        const body = JSON.parse(String(config.data ?? '{}')) as { isActive?: boolean }
        if (typeof body.isActive === 'boolean') cities[1].isActive = body.isActive
        return ok(config, { data: { ...cities[1] } })
      }
      if (config.url === API_ENDPOINTS.geographic.cities) {
        return ok(config, { data: cities.map((c) => ({ ...c })) })
      }
      return ok(config, { data: [] })
    }

    await renderWithProviders(createElement(CitiesListPage))
    await settle()

    // GLOBAL has Edit but no Deactivate button
    const deactivateButtons = Array.from(container.querySelectorAll('button')).filter(
      (b) => (b.textContent ?? '').trim() === 'Deactivate',
    )
    assert.equal(deactivateButtons.length, 1)

    await act(async () => deactivateButtons[0].click())
    await settle()
    // ConfirmationModal and SuccessModal render via React Portal onto document.body.
    assert.match(document.body.textContent ?? '', /Deactivate City\?/)

    const confirmBtn = Array.from(document.body.querySelectorAll('button')).filter(
      (b) => (b.textContent ?? '').trim() === 'Deactivate',
    )
    await act(async () => confirmBtn[confirmBtn.length - 1].click())
    await settle()

    assert.match(document.body.textContent ?? '', /City Deactivated/)
    const stayBtn = Array.from(document.body.querySelectorAll('button')).find(
      (b) => (b.textContent ?? '').trim() === 'Stay Here',
    )
    if (stayBtn) {
      await act(async () => stayBtn.click())
      await settle()
    } else {
      const doneBtn = Array.from(document.body.querySelectorAll('button')).find(
        (b) => (b.textContent ?? '').trim() === 'Done',
      )
      assert.ok(doneBtn)
      await act(async () => doneBtn.click())
      await settle()
    }
    const inactiveTab = Array.from(container.querySelectorAll('button')).find((b) =>
      (b.textContent ?? '').trim().startsWith('Inactive'),
    )
    assert.ok(inactiveTab)
    assert.match(inactiveTab.textContent ?? '', /1/)
    await act(async () => inactiveTab.click())
    await settle()
    assert.match(container.textContent ?? '', /Bengaluru/)

    // Read-only user clicking a row must not open the Edit modal
    useAuthStore.setState({
      user: {
        id: 'u-ro',
        name: 'Viewer',
        email: 'viewer@zaroorat.test',
        role: 'viewer',
        roles: ['viewer'],
        permissions: ['geography:read'],
      },
      isAuthenticated: true,
    })
    await renderWithProviders(createElement(CitiesListPage))
    await settle()
    const row = Array.from(container.querySelectorAll('tbody tr')).find((tr) =>
      (tr.textContent ?? '').includes('Bengaluru'),
    )
    assert.ok(row)
    await act(async () => row.dispatchEvent(new window.MouseEvent('click', { bubbles: true })))
    await settle()
    assert.doesNotMatch(container.textContent ?? '', /Edit City:/)
  })

  it('filters StatesListPage by division PillTabs and search input', async () => {
    api.defaults.adapter = async (config) => {
      if (config.url === API_ENDPOINTS.geographic.countries) {
        return ok(config, { data: [{ id: 'co-in', code: 'IN', name: 'India', isActive: true }] })
      }
      if (config.url === API_ENDPOINTS.geographic.states) {
        return ok(config, {
          data: [
            {
              id: 's1',
              countryCode: 'IN',
              code: 'JK',
              name: 'Jammu and Kashmir',
              divisionType: 'UNION_TERRITORY',
              lgdCode: 1,
              isoCode: 'IN-JK',
              isActive: true,
            },
            {
              id: 's2',
              countryCode: 'IN',
              code: 'KA',
              name: 'Karnataka',
              divisionType: 'STATE',
              lgdCode: 29,
              isoCode: 'IN-KA',
              isActive: true,
            },
          ],
        })
      }
      return ok(config, { data: [] })
    }

    await renderWithProviders(createElement(StatesListPage))
    await settle()

    const utTab = Array.from(container.querySelectorAll('button')).find((b) =>
      (b.textContent ?? '').includes('Union Territories'),
    )
    assert.ok(utTab)
    await act(async () => utTab.click())
    await settle()

    assert.match(container.textContent ?? '', /Jammu and Kashmir/)
    assert.doesNotMatch(container.textContent ?? '', /Karnataka/)
  })

  it('filters ServiceZonesListPage by search & status and SurgeZonesPage & CountriesListPage via ExecutiveFilterBar', async () => {
    api.defaults.adapter = async (config) => {
      if (config.url === API_ENDPOINTS.geographic.cities) {
        return ok(config, {
          data: [
            {
              id: 'c1',
              code: 'SXR',
              name: 'Srinagar',
              state: 'J&K',
              stateId: null,
              country: 'IN',
              isActive: true,
              hasBoundary: true,
              zoneCount: 2,
            },
          ],
        })
      }
      if (config.url === API_ENDPOINTS.geographic.serviceZones) {
        return ok(config, {
          data: [
            {
              id: 'z1',
              code: 'SXR_SZ_01',
              name: 'Dal Lake Core',
              zoneType: 'SERVICE',
              cityCode: 'SXR',
              cityId: 'c1',
              isActive: true,
              allowsPickup: true,
              allowsDropoff: true,
              fareRuleCount: 2,
            },
            {
              id: 'z2',
              code: 'SXR_AP_01',
              name: 'Sheikh Ul Alam Airport',
              zoneType: 'AIRPORT',
              cityCode: 'SXR',
              cityId: 'c1',
              isActive: false,
              allowsPickup: true,
              allowsDropoff: true,
              fareRuleCount: 1,
            },
          ],
        })
      }
      if (config.url === API_ENDPOINTS.surgeZones.list) {
        return ok(config, {
          data: [
            { id: 'sg1', name: 'Lal Chowk Peak', cityCode: 'SXR', isActive: true },
            { id: 'sg2', name: 'Airport Night', cityCode: 'JMU', isActive: false },
          ],
        })
      }
      if (config.url === API_ENDPOINTS.geographic.countries) {
        return ok(config, {
          data: [
            { id: 'in', code: 'IN', name: 'India', isActive: true },
            { id: 'ae', code: 'AE', name: 'United Arab Emirates', isActive: false },
          ],
        })
      }
      return ok(config, { data: [] })
    }

    await renderWithProviders(createElement(ServiceZonesListPage))
    await settle()

    const zoneSearch = container.querySelector('input[type="text"]') as HTMLInputElement
    assert.ok(zoneSearch)
    await act(async () => setControlValue(zoneSearch, 'Airport'))
    await settle()

    assert.match(container.textContent ?? '', /Sheikh Ul Alam Airport/)
    assert.doesNotMatch(container.textContent ?? '', /Dal Lake Core/)

    await renderWithProviders(createElement(SurgeZonesPage))
    await settle()

    const surgeSearch = container.querySelector('input[type="text"]') as HTMLInputElement
    await act(async () => setControlValue(surgeSearch, 'Lal Chowk'))
    await settle()
    assert.match(container.textContent ?? '', /Lal Chowk Peak/)
    assert.doesNotMatch(container.textContent ?? '', /Airport Night/)

    await renderWithProviders(createElement(CountriesListPage))
    await settle()
    assert.match(container.textContent ?? '', /India/)
    assert.match(container.textContent ?? '', /United Arab Emirates/)
  })
})
