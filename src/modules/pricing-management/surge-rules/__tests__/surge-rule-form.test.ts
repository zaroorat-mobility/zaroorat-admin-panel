/**
 * Tests the live SurgeRuleWizardForm single-page workflow: active vehicle catalog,
 * empty-array "all vehicles" encoding, 1.05x–3.0x bounds, schedule vs continuous modes,
 * and edit-mode contract without fabricated thresholds or version labels.
 */
import '../../../dashboard/__tests__/dom-env'
import { describe, it, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import type { InternalAxiosRequestConfig } from 'axios'
import { api, API_ENDPOINTS } from '@/infrastructure/api'
import {
  MULTIPLIER_PRESETS,
  SurgeRuleWizardForm,
  surgeMultiplierError,
  SURGE_PRESETS,
} from '../components/SurgeRuleWizardForm'
import type { SurgeRule } from '../types'

const originalAdapter = api.defaults.adapter
let container: HTMLDivElement
let root: Root
let submitted: Array<Record<string, unknown>>
const MINI = '22222222-2222-4222-8222-222222222222'
const XL = '33333333-3333-4333-8333-333333333333'

const flush = () => act(async () => new Promise((r) => setTimeout(r, 0)))
const settle = async () => {
  for (let i = 0; i < 8; i++) await flush()
}

const existing: SurgeRule = {
  id: 'w1',
  ruleName: 'Evening',
  cityCode: 'SGR',
  vehicleLabel: 'Mini AC',
  vehicleTypeIds: [MINI],
  zoneId: 'z1',
  zoneName: 'Lal Chowk',
  multiplier: 1.5,
  isPeakHourOnly: true,
  daysOfWeek: [1, 2, 3, 4, 5],
  peakHourStart: '18:00',
  peakHourEnd: '21:00',
  effectiveFrom: '2026-11-10',
  effectiveTo: '2026-11-20',
  status: 'active',
  createdAt: '2026-11-01T00:00:00.000Z',
  updatedAt: '2026-11-01T00:00:00.000Z',
}

async function render(initialValues?: SurgeRule) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  await act(async () =>
    root.render(
      createElement(
        QueryClientProvider,
        { client },
        createElement(
          MemoryRouter,
          null,
          createElement(SurgeRuleWizardForm, {
            ...(initialValues ? { initialValues } : {}),
            onSubmit: (data: Record<string, unknown>) => submitted.push(data),
          }),
        ),
      ),
    ),
  )
  await settle()
}

const text = () => container.textContent ?? ''

function setInputValue(el: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set
  setter?.call(el, value)
  el.dispatchEvent(new window.Event('input', { bubbles: true }))
  el.dispatchEvent(new window.Event('change', { bubbles: true }))
}

beforeEach(() => {
  submitted = []
  api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    const reply = (data: unknown) => ({ data, status: 200, statusText: 'OK', headers: {}, config })
    if (config.url === API_ENDPOINTS.surgeZones.list) {
      return reply([{ id: 'z1', cityCode: 'SGR', name: 'Lal Chowk', isActive: true, createdAt: '' }])
    }
    if (config.url === API_ENDPOINTS.geographic.cities) {
      return reply({
        data: [{ id: 'c1', code: 'SGR', name: 'Srinagar', stateId: null, isActive: true }],
      })
    }
    if (config.url === API_ENDPOINTS.geographic.city('c1')) {
      return reply({
        data: {
          id: 'c1',
          code: 'SGR',
          name: 'Srinagar',
          center: null,
          boundary: null,
          maxSurgeMultiplier: 2.5,
        },
      })
    }
    if (config.url === API_ENDPOINTS.vehicleTypes.list) {
      return reply({
        data: [
          { id: MINI, code: 'CAB_MINI_AC', name: 'Mini', hasAc: true, isActive: true },
          { id: XL, code: 'CAB_XL_AC', name: 'XL', hasAc: true, isActive: true },
          { id: 'old', code: 'CAB_ECONOMY', name: 'Retired Cab', isActive: false },
        ],
      })
    }
    return reply({ data: [] })
  }
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
  api.defaults.adapter = originalAdapter
})

describe('surgeMultiplierError', () => {
  it('refuses anything that would not raise the fare or that passes the limit', () => {
    assert.ok(surgeMultiplierError(0.5))
    assert.ok(surgeMultiplierError(1))
    assert.ok(surgeMultiplierError(3.1))
  })

  it('accepts a real surge', () => {
    assert.equal(surgeMultiplierError(1.1), null)
    assert.equal(surgeMultiplierError(3), null)
  })

  it('never offers a preset that does nothing', () => {
    assert.ok(SURGE_PRESETS.every((m) => surgeMultiplierError(m) === null))
    assert.ok(MULTIPLIER_PRESETS.every((m) => surgeMultiplierError(m) === null))
  })
})

describe('SurgeRuleWizardForm', () => {
  const button = (label: string) => {
    const found = [...container.querySelectorAll('button')].find((b) =>
      b.textContent?.includes(label),
    )
    assert.ok(found, `button "${label}"`)
    return found
  }
  const click = async (label: string) => {
    await act(async () => button(label).click())
    await settle()
  }

  async function fillBasicCityAndZone() {
    const name = container.querySelector<HTMLInputElement>('input[placeholder*="Evening"]')
    assert.ok(name, 'rule name input')
    await act(async () => {
      setInputValue(name, 'Evening')
    })

    const citySelect = [...container.querySelectorAll('select')].find((s) =>
      [...s.options].some((o) => o.value === 'SGR'),
    )
    assert.ok(citySelect, 'city select')
    await act(async () => {
      citySelect.value = 'SGR'
      citySelect.dispatchEvent(new window.Event('change', { bubbles: true }))
    })
    await settle()

    const zoneSelect = [...container.querySelectorAll('select')].find((s) =>
      [...s.options].some((o) => o.value === 'z1'),
    )
    assert.ok(zoneSelect, 'surge zone select')
    await act(async () => {
      zoneSelect.value = 'z1'
      zoneSelect.dispatchEvent(new window.Event('change', { bubbles: true }))
    })
    await settle()
  }

  async function fillPeakScheduleAndMultiplier() {
    await click('1.5x')
    await click('All Days')
    const times = [...container.querySelectorAll<HTMLInputElement>('input[type="time"]')]
    assert.ok(times.length >= 2, 'schedule time inputs')
    await act(async () => {
      setInputValue(times[0], '18:00')
      setInputValue(times[1], '21:00')
    })
    await settle()
  }

  async function submitForm() {
    await act(async () => {
      button(text().includes('Update Surge Rule') ? 'Update Surge Rule' : 'Create Surge Rule').click()
    })
    await settle()
  }

  it('selecting all active vehicles sends an empty vehicleTypeIds list', async () => {
    await render()
    await fillBasicCityAndZone()
    await click('Select All')
    await fillPeakScheduleAndMultiplier()
    await submitForm()

    assert.equal(submitted.length, 1)
    assert.deepEqual(submitted[0].vehicleTypeIds, [])
    assert.equal(submitted[0].vehicleLabel, 'All vehicles')
  })

  it('shows active vehicles only, excludes retired vehicles, and sends chosen vehicle IDs', async () => {
    await render()
    assert.ok(text().includes('Mini (AC)'))
    assert.ok(text().includes('XL (AC)'))
    assert.ok(!text().includes('Retired Cab'), 'inactive vehicle type must not appear')

    await fillBasicCityAndZone()
    await click('Mini (AC)')
    await fillPeakScheduleAndMultiplier()
    await submitForm()

    assert.equal(submitted.length, 1)
    assert.deepEqual(submitted[0].vehicleTypeIds, [MINI])
  })

  it('blocks submission when no vehicle type is selected', async () => {
    await render()
    await fillBasicCityAndZone()
    await fillPeakScheduleAndMultiplier()
    await submitForm()

    assert.equal(submitted.length, 0)
    assert.ok(text().includes('Please select at least one vehicle type.'))
  })

  it('supports switching between Scheduled and Continuous modes without threshold sliders', async () => {
    await render()
    assert.ok(!text().includes('Demand'))
    assert.ok(!text().includes('Threshold'))
    assert.ok(text().includes('Daily Peak Hours'))

    await click('Continuous / Event Window')
    assert.ok(text().includes('Event Hours'))
  })

  it('offers no 0.5x or 1.0x multiplier preset button', async () => {
    await render()
    const presetLabels = [...container.querySelectorAll('button')].map((b) => b.textContent?.trim())
    assert.ok(!presetLabels.includes('0.5x'))
    assert.ok(!presetLabels.includes('1.0x'))
    assert.ok(presetLabels.includes('1.2x'))
    assert.ok(presetLabels.includes('2.0x'))
  })

  it('requires rule name and city before submitting', async () => {
    await render()
    await submitForm()

    assert.equal(submitted.length, 0)
    assert.ok(text().includes('Rule name is required.'))
    assert.ok(text().includes('City is required.'))
  })

  it('renders edit mode without version badges and shows Update Surge Rule', async () => {
    await render(existing)
    assert.ok(text().includes('Lal Chowk'))
    assert.ok(text().includes('Update Surge Rule'))
    assert.ok(!text().includes('Version'))
    assert.ok(!text().includes('V2'))
  })
})
