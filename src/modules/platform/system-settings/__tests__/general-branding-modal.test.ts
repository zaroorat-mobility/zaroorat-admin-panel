import '@/modules/dashboard/__tests__/dom-env'
import { describe, it, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { act, createElement, useState, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { InternalAxiosRequestConfig } from 'axios'
import { api } from '@/infrastructure/api'
import { ToastProvider } from '@/shared/context/toast'
import { useAuthStore, type User } from '@/store/auth.store'
import { PlatformPageActionsProvider } from '@/modules/platform/layout/platform-page-context'
import { generalBrandingSchema, generalSupportSchema } from '../schemas'
import {
  buildBrandingTableRows,
  buildGeneralBrandingUpdatePayload,
  buildGeneralSupportUpdatePayload,
  buildHomeRideTilesUpdatePayload,
  buildSupportTableRows,
  normalizeAdminHomeRideTiles,
} from '../services/general-branding.service'
import { GeneralBrandingModal } from '../components/GeneralBrandingModal'
import { GeneralSupportModal } from '../components/GeneralSupportModal'
import { HomeRideTilesModal } from '../components/HomeRideTilesModal'
import { GeneralSettingsPage } from '../platform/pages/GeneralSettingsPage'
import type { GeneralSettings } from '../types'

const adminUser: User = {
  id: 'u-admin',
  name: 'Settings Admin',
  email: 'admin@zaroorat.test',
  role: 'admin',
  roles: ['admin'],
  permissions: ['settings:read', 'settings:write'],
}

const readOnlyUser: User = {
  ...adminUser,
  id: 'u-viewer',
  permissions: ['settings:read'],
}

const originalAdapter = api.defaults.adapter

function makeGeneralSettings(overrides?: Partial<Record<keyof GeneralSettings, string>>): GeneralSettings {
  return {
    platformName: { value: overrides?.platformName ?? 'Zaroorat', source: 'database' },
    customerAppName: {
      value: overrides?.customerAppName ?? 'Zaroorat Mobility',
      source: overrides?.customerAppName ? 'database' : 'default',
    },
    driverAppName: {
      value: overrides?.driverAppName ?? 'Zaroorat Partner',
      source: overrides?.driverAppName ? 'database' : 'default',
    },
    logoUrl: { value: overrides?.logoUrl ?? '', source: 'default' },
    customerLogoUrl: {
      value: overrides?.customerLogoUrl ?? 'https://cdn.example.invalid/customer.png',
      source: overrides?.customerLogoUrl === '' ? 'default' : 'database',
    },
    driverLogoUrl: {
      value: overrides?.driverLogoUrl ?? '',
      source: overrides?.driverLogoUrl ? 'database' : 'default',
    },
    supportPhone: {
      value: overrides?.supportPhone ?? '+91 98765 43210',
      source: overrides?.supportPhone === '' ? 'default' : 'database',
    },
    supportEmail: {
      value: overrides?.supportEmail ?? 'support@zaroorat.test',
      source: overrides?.supportEmail === '' ? 'default' : 'database',
    },
    defaultLanguage: { value: 'en', source: 'default' },
    timezone: { value: 'Asia/Kolkata', source: 'default' },
    currency: { value: 'INR', source: 'default' },
  }
}

const flush = () => act(async () => new Promise((r) => setTimeout(r, 0)))
const settle = async () => {
  for (let i = 0; i < 8; i++) await flush()
}

function setInputValue(input: HTMLInputElement, value: string) {
  const descriptor = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')
  descriptor?.set?.call(input, value)
  input.dispatchEvent(new window.Event('input', { bubbles: true }))
  input.dispatchEvent(new window.Event('change', { bubbles: true }))
}

const PlatformTestShell = () => {
  const [actions, setActions] = useState<ReactNode>(null)
  return createElement(
    'div',
    null,
    createElement('div', { 'data-testid': 'platform-header-actions' }, actions),
    createElement(PlatformPageActionsProvider, {
      setActions,
      children: createElement(GeneralSettingsPage),
    }),
  )
}

let container: HTMLDivElement
let root: Root
let currentSettings: GeneralSettings
let putRequests: Array<{ url: string; body: Record<string, unknown> }>

describe('GeneralSettings branding & support schemas, modals, and DataTable page', () => {
  beforeEach(() => {
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    currentSettings = makeGeneralSettings()
    putRequests = []
    useAuthStore.setState({ user: adminUser, isAuthenticated: true })

    api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      const ok = (data: unknown) => ({ data, status: 200, statusText: 'OK', headers: {}, config })
      if (config.method === 'get' && config.url?.includes('/settings/general')) {
        return ok({ data: currentSettings })
      }
      if (config.method === 'get' && config.url?.includes('/settings/integrations/payment')) {
        return ok({
          data: {
            defaultCurrency: 'INR',
            version: 1,
            activeProvider: 'mock',
          },
        })
      }
      if (config.method === 'put' && config.url?.includes('/settings/general')) {
        const body = JSON.parse(String(config.data ?? '{}')) as Record<string, unknown>
        putRequests.push({ url: config.url ?? '', body })
        currentSettings = {
          ...currentSettings,
          ...(typeof body.platformName === 'string'
            ? { platformName: { value: body.platformName, source: 'database' } }
            : {}),
          ...(typeof body.customerAppName === 'string'
            ? { customerAppName: { value: body.customerAppName, source: 'database' } }
            : {}),
          ...(typeof body.driverAppName === 'string'
            ? { driverAppName: { value: body.driverAppName, source: 'database' } }
            : {}),
          ...(typeof body.customerLogoUrl === 'string'
            ? {
                customerLogoUrl: {
                  value: body.customerLogoUrl,
                  source: body.customerLogoUrl ? 'database' : 'default',
                },
              }
            : {}),
          ...(typeof body.driverLogoUrl === 'string'
            ? {
                driverLogoUrl: {
                  value: body.driverLogoUrl,
                  source: body.driverLogoUrl ? 'database' : 'default',
                },
              }
            : {}),
          ...(typeof body.supportPhone === 'string'
            ? {
                supportPhone: {
                  value: body.supportPhone,
                  source: body.supportPhone ? 'database' : 'default',
                },
              }
            : {}),
          ...(typeof body.supportEmail === 'string'
            ? {
                supportEmail: {
                  value: body.supportEmail,
                  source: body.supportEmail ? 'database' : 'default',
                },
              }
            : {}),
        }
        return ok({ data: currentSettings })
      }
      return ok({ data: {} })
    }
  })

  afterEach(async () => {
    api.defaults.adapter = originalAdapter
    await act(async () => {
      root.unmount()
    })
    container.remove()
  })

  it('validates branding and support schemas cleanly', () => {
    assert.equal(
      generalBrandingSchema.safeParse({
        customerAppName: '  Zaroorat Mobility  ',
        customerLogoUrl: 'https://cdn.example.invalid/logo.png',
        driverAppName: '  Zaroorat Partner  ',
        driverLogoUrl: '',
      }).success,
      true,
    )
    assert.equal(
      generalBrandingSchema.safeParse({
        customerAppName: '   ',
        customerLogoUrl: '',
        driverAppName: 'Zaroorat Partner',
        driverLogoUrl: '',
      }).success,
      false,
    )
    assert.equal(
      generalBrandingSchema.safeParse({
        customerAppName: 'Zaroorat Mobility',
        customerLogoUrl: 'javascript:alert(1)',
        driverAppName: 'Zaroorat Partner',
        driverLogoUrl: '',
      }).success,
      false,
    )

    assert.equal(
      generalSupportSchema.safeParse({
        supportPhone: '+91 98765 43210',
        supportEmail: 'help@zaroorat.com',
      }).success,
      true,
    )
    assert.equal(
      generalSupportSchema.safeParse({
        supportPhone: '',
        supportEmail: '',
      }).success,
      true,
    )
    assert.equal(
      generalSupportSchema.safeParse({
        supportPhone: '123456789012345678901',
        supportEmail: 'help@zaroorat.com',
      }).success,
      false,
    )
    assert.equal(
      generalSupportSchema.safeParse({
        supportPhone: '+91 98765 43210',
        supportEmail: 'not-an-email',
      }).success,
      false,
    )
  })

  it('builds branding and support rows and clean PUT payloads', () => {
    const sample = makeGeneralSettings({
      customerAppName: 'MetroGo Ride',
      driverAppName: 'MetroGo Partner',
    })
    const brandingRows = buildBrandingTableRows(sample)
    assert.equal(brandingRows.length, 2)
    assert.equal(brandingRows[0].displayName, 'MetroGo Ride')
    assert.equal(brandingRows[1].displayName, 'MetroGo Partner')

    const supportRows = buildSupportTableRows(sample)
    assert.equal(supportRows.length, 2)
    assert.equal(supportRows[0].id, 'phone')
    assert.equal(supportRows[0].value, '+91 98765 43210')
    assert.equal(supportRows[1].id, 'email')
    assert.equal(supportRows[1].value, 'support@zaroorat.test')

    assert.deepEqual(
      buildGeneralBrandingUpdatePayload({
        customerAppName: '  MetroGo Ride  ',
        customerLogoUrl: ' https://cdn.example.invalid/c.png ',
        driverAppName: '  MetroGo Partner  ',
        driverLogoUrl: ' https://cdn.example.invalid/d.png ',
      }),
      {
        customerAppName: 'MetroGo Ride',
        customerLogoUrl: 'https://cdn.example.invalid/c.png',
        driverAppName: 'MetroGo Partner',
        driverLogoUrl: 'https://cdn.example.invalid/d.png',
      },
    )

    assert.deepEqual(
      buildGeneralSupportUpdatePayload({
        supportPhone: ' +91 90000 11111 ',
        supportEmail: ' care@zaroorat.com ',
      }),
      {
        supportPhone: '+91 90000 11111',
        supportEmail: 'care@zaroorat.com',
      },
    )
  })

  it('renders custom Modal + Input + Button in GeneralBrandingModal and submits updated values', async () => {
    let submitted: unknown = null

    await act(async () => {
      root.render(
        createElement(
          ToastProvider,
          null,
          createElement(GeneralBrandingModal, {
            isOpen: true,
            initialValues: {
              customerAppName: 'Zaroorat Mobility',
              customerLogoUrl: 'https://cdn.example.invalid/customer.png',
              driverAppName: 'Zaroorat Partner',
              driverLogoUrl: '',
            },
            focusApp: 'driver',
            onClose: () => {},
            onSubmit: async (values) => {
              submitted = values
            },
          }),
        ),
      )
    })
    await settle()

    assert.ok(document.body.textContent?.includes('Edit Branding'))
    assert.ok(
      document.body.textContent?.includes(
        'Select an app below, set its display name, and upload its launcher logo.',
      ),
    )

    // Verify Driver App tab is auto-selected from focusApp="driver"
    const tabs = [...document.body.querySelectorAll('button[role="tab"]')]
    const customerTab = tabs.find((t) => t.textContent?.includes('Customer App')) as HTMLButtonElement
    const driverTab = tabs.find((t) => t.textContent?.includes('Driver App')) as HTMLButtonElement
    assert.ok(customerTab && driverTab)
    assert.equal(driverTab.getAttribute('aria-selected'), 'true')

    const driverNameInput = document.body.querySelector('input[name="driverAppName"]') as HTMLInputElement
    assert.ok(driverNameInput)
    assert.equal(driverNameInput.value, 'Zaroorat Partner')
    await act(async () => {
      setInputValue(driverNameInput, 'SwiftCab Partner')
    })
    await settle()

    // Switch to Customer App tab and update its independent app name
    await act(async () => {
      customerTab.click()
    })
    await settle()
    assert.equal(customerTab.getAttribute('aria-selected'), 'true')

    const customerNameInput = document.body.querySelector(
      'input[name="customerAppName"]',
    ) as HTMLInputElement
    assert.ok(customerNameInput)
    assert.equal(customerNameInput.value, 'Zaroorat Mobility')
    await act(async () => {
      setInputValue(customerNameInput, 'SwiftCab Mobility')
    })
    await settle()

    const saveBtn = [...document.body.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Save Changes'),
    ) as HTMLButtonElement | undefined
    assert.ok(saveBtn)
    await act(async () => {
      saveBtn.click()
    })
    await settle()

    const confirmSaveBtns = [...document.body.querySelectorAll('button')].filter((b) =>
      b.textContent?.includes('Save Changes'),
    ) as HTMLButtonElement[]
    const confirmSaveBtn = confirmSaveBtns[confirmSaveBtns.length - 1]
    assert.ok(confirmSaveBtn)
    await act(async () => {
      confirmSaveBtn.click()
    })
    await settle()

    assert.deepEqual(submitted, {
      customerAppName: 'SwiftCab Mobility',
      customerLogoUrl: 'https://cdn.example.invalid/customer.png',
      driverAppName: 'SwiftCab Partner',
      driverLogoUrl: '',
    })
  })

  it('renders GeneralSupportModal with live preview and submits updated support details', async () => {
    let submitted: unknown = null

    await act(async () => {
      root.render(
        createElement(
          ToastProvider,
          null,
          createElement(GeneralSupportModal, {
            isOpen: true,
            initialValues: {
              supportPhone: '+91 98765 43210',
              supportEmail: 'support@zaroorat.test',
            },
            focusChannel: 'email',
            onClose: () => {},
            onSubmit: async (values) => {
              submitted = values
            },
          }),
        ),
      )
    })
    await settle()

    assert.ok(document.body.textContent?.includes('Configure Support Channels'))
    assert.ok(
      document.body.textContent?.includes(
        'Set the phone number and email shown on Help screens and ride receipts in both apps.',
      ),
    )
    assert.ok(document.body.textContent?.includes('Hotline'))
    assert.ok(document.body.textContent?.includes('Email'))

    const phoneInput = document.body.querySelector('input[name="supportPhone"]') as HTMLInputElement
    const emailInput = document.body.querySelector('input[name="supportEmail"]') as HTMLInputElement
    assert.ok(phoneInput)
    assert.ok(emailInput)

    await act(async () => {
      setInputValue(phoneInput, '+91 88888 77777')
      setInputValue(emailInput, 'care@zaroorat.com')
    })
    await settle()

    const saveBtn = [...document.body.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Save Changes'),
    ) as HTMLButtonElement | undefined
    assert.ok(saveBtn)
    await act(async () => {
      saveBtn.click()
    })
    await settle()

    const confirmSaveBtns = [...document.body.querySelectorAll('button')].filter((b) =>
      b.textContent?.includes('Save Changes'),
    ) as HTMLButtonElement[]
    const confirmSaveBtn = confirmSaveBtns[confirmSaveBtns.length - 1]
    assert.ok(confirmSaveBtn)
    await act(async () => {
      confirmSaveBtn.click()
    })
    await settle()

    assert.deepEqual(submitted, {
      supportPhone: '+91 88888 77777',
      supportEmail: 'care@zaroorat.com',
    })
  })

  it('removes duplicated Regional & Locale tab and handles DataTable + Modal saves on both Brand and Support tabs', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })

    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client: queryClient },
          createElement(ToastProvider, null, createElement(PlatformTestShell)),
        ),
      )
    })
    await settle()

    // Duplicate Regional & Locale tab is removed
    assert.equal(container.textContent?.includes('Regional & Locale'), false)

    const headerActions = container.querySelector('[data-testid="platform-header-actions"]')
    assert.equal(headerActions?.textContent?.includes('Open Viewer'), false)
    assert.ok(headerActions?.textContent?.includes('Edit Branding'))

    // Brand table rows
    const brandRows = [...container.querySelectorAll('tbody tr')]
    assert.equal(brandRows.length, 2)
    assert.ok(container.textContent?.includes('Customer App'))
    assert.ok(container.textContent?.includes('Driver App'))

    // Edit Driver first, switch to Customer, and save via popup modal
    const configureBtn = [...(headerActions?.querySelectorAll('button') ?? [])].find((b) =>
      b.textContent?.includes('Edit Branding'),
    ) as HTMLButtonElement | undefined
    assert.ok(configureBtn)
    await act(async () => {
      configureBtn.click()
    })
    await settle()

    const tabs = [...document.body.querySelectorAll('button[role="tab"]')]
    const driverTab = tabs.find((t) => t.textContent?.includes('Driver App')) as HTMLButtonElement
    const customerTab = tabs.find((t) => t.textContent?.includes('Customer App')) as HTMLButtonElement
    assert.ok(driverTab && customerTab)

    await act(async () => {
      driverTab.click()
    })
    await settle()
    const driverNameInput = document.body.querySelector('input[name="driverAppName"]') as HTMLInputElement
    await act(async () => {
      setInputValue(driverNameInput, 'Zaroorat Partner')
    })
    await settle()

    await act(async () => {
      customerTab.click()
    })
    await settle()
    const customerNameInput = document.body.querySelector(
      'input[name="customerAppName"]',
    ) as HTMLInputElement
    await act(async () => {
      setInputValue(customerNameInput, 'Zaroorat Mobility')
    })
    await settle()

    const saveBrandBtn = [...document.body.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Save Changes'),
    ) as HTMLButtonElement | undefined
    assert.ok(saveBrandBtn)
    await act(async () => {
      saveBrandBtn.click()
    })
    await settle()

    const confirmBrandBtns = [...document.body.querySelectorAll('button')].filter((b) =>
      b.textContent?.includes('Save Changes'),
    ) as HTMLButtonElement[]
    const confirmBrandBtn = confirmBrandBtns[confirmBrandBtns.length - 1]
    assert.ok(confirmBrandBtn)
    await act(async () => {
      confirmBrandBtn.click()
    })
    await settle()

    assert.equal(putRequests.length, 1)
    assert.equal(putRequests[0].body.customerAppName, 'Zaroorat Mobility')
    assert.equal(putRequests[0].body.driverAppName, 'Zaroorat Partner')
    assert.ok(container.textContent?.includes('Zaroorat Mobility'))
    assert.ok(container.textContent?.includes('Zaroorat Partner'))

    // Switch to Contact & Support tab
    const supportNavBtn = [...container.querySelectorAll('aside button')].find((b) =>
      b.textContent?.includes('Contact & Support'),
    ) as HTMLButtonElement | undefined
    assert.ok(supportNavBtn)
    await act(async () => {
      supportNavBtn.click()
    })
    await settle()

    assert.ok(headerActions?.textContent?.includes('Edit Contact Info'))
    assert.equal(headerActions?.textContent?.includes('Open Support Preview'), false)
    assert.ok(container.textContent?.includes('Support Phone'))
    assert.ok(container.textContent?.includes('Support Email'))

    // Edit support via popup modal
    const configureSupportBtn = [...(headerActions?.querySelectorAll('button') ?? [])].find((b) =>
      b.textContent?.includes('Edit Contact Info'),
    ) as HTMLButtonElement | undefined
    assert.ok(configureSupportBtn)
    await act(async () => {
      configureSupportBtn.click()
    })
    await settle()

    const supportEmailInput = document.body.querySelector(
      'input[name="supportEmail"]',
    ) as HTMLInputElement
    await act(async () => {
      setInputValue(supportEmailInput, 'helpdesk@swiftcab.com')
    })
    await settle()

    const saveSupportBtn = [...document.body.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Save Changes'),
    ) as HTMLButtonElement | undefined
    assert.ok(saveSupportBtn)
    await act(async () => {
      saveSupportBtn.click()
    })
    await settle()

    const confirmSupportBtns = [...document.body.querySelectorAll('button')].filter((b) =>
      b.textContent?.includes('Save Changes'),
    ) as HTMLButtonElement[]
    const confirmSupportBtn = confirmSupportBtns[confirmSupportBtns.length - 1]
    assert.ok(confirmSupportBtn)
    await act(async () => {
      confirmSupportBtn.click()
    })
    await settle()

    assert.equal(putRequests.length, 2)
    assert.equal(putRequests[1].body.supportEmail, 'helpdesk@swiftcab.com')
    assert.ok(container.textContent?.includes('helpdesk@swiftcab.com'))

    queryClient.clear()
  })

  it('disables Configure and Edit actions for read-only users', async () => {
    useAuthStore.setState({ user: readOnlyUser, isAuthenticated: true })
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })

    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client: queryClient },
          createElement(ToastProvider, null, createElement(PlatformTestShell)),
        ),
      )
    })
    await settle()

    const headerActions = container.querySelector('[data-testid="platform-header-actions"]')
    const configureBtn = [...(headerActions?.querySelectorAll('button') ?? [])].find((b) =>
      b.textContent?.includes('Edit Branding'),
    ) as HTMLButtonElement | undefined
    assert.ok(configureBtn)
    assert.equal(configureBtn.disabled, true)

    const editBtns = [...container.querySelectorAll('tbody button')].filter((b) =>
      b.textContent?.includes('Edit'),
    ) as HTMLButtonElement[]
    assert.equal(editBtns.length, 2)
    assert.ok(editBtns.every((b) => b.disabled))

    queryClient.clear()
  })

  it('normalizes and saves dynamic Home Ride Tiles via HomeRideTilesModal cleanly', async () => {
    const normalized = normalizeAdminHomeRideTiles([
      { key: 'rentals', label: '  Hourly Cab  ', iconUrl: 'https://cdn.example.invalid/rentals.png', enabled: true, displayOrder: 1 },
      { key: 'outstation', label: 'Intercity', iconUrl: '', enabled: false, displayOrder: 2 },
    ])
    assert.equal(normalized.length, 6)
    assert.equal(normalized[0]?.key, 'rentals')
    assert.equal(normalized[0]?.label, 'Hourly Cab')
    assert.equal(normalized[1]?.enabled, false)

    const payload = buildHomeRideTilesUpdatePayload(normalized)
    assert.equal(payload.homeRideTiles?.length, 6)

    let submittedTiles: unknown = null
    await act(async () => {
      root.render(
        createElement(
          ToastProvider,
          null,
          createElement(HomeRideTilesModal, {
            isOpen: true,
            initialTiles: normalized,
            focusKey: 'auto',
            onClose: () => {},
            onSubmit: async (tiles) => {
              submittedTiles = tiles
            },
          }),
        ),
      )
    })
    await settle()

    assert.ok(document.body.textContent?.includes('Edit Home Ride Tiles'))
    const autoLabelInput = document.body.querySelector('input[name="home-tile-label-auto"]') as HTMLInputElement
    assert.ok(autoLabelInput)
    await act(async () => {
      setInputValue(autoLabelInput, 'TukTuk')
    })
    await settle()

    const saveChangesBtns = [...document.body.querySelectorAll('button')].filter((b) =>
      b.textContent?.includes('Save Changes'),
    ) as HTMLButtonElement[]
    const saveChangesBtn = saveChangesBtns[saveChangesBtns.length - 1]
    assert.ok(saveChangesBtn)
    await act(async () => {
      saveChangesBtn.click()
    })
    await settle()

    const publishBtn = [...document.body.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Save & Publish'),
    ) as HTMLButtonElement | undefined
    assert.ok(publishBtn)
    await act(async () => {
      publishBtn.click()
    })
    await settle()

    assert.ok(Array.isArray(submittedTiles))
    const autoTile = (submittedTiles as Array<{ key: string; label: string }>).find(
      (t) => t.key === 'auto',
    )
    assert.equal(autoTile?.label, 'TukTuk')
  })
})
