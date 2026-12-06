import '@/modules/dashboard/__tests__/dom-env'
import { describe, it, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { act, createElement, useState, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import type { InternalAxiosRequestConfig } from 'axios'
import { api } from '@/infrastructure/api'
import { ToastProvider } from '@/shared/context/toast'
import { useAuthStore, type User } from '@/store/auth.store'
import { PlatformPageActionsProvider } from '@/modules/platform/layout/platform-page-context'
import { platformChildRoutes } from '@/modules/platform/routes/routes'
import { FeatureFlagEditModal } from '../components/FeatureFlagEditModal'
import { PushIntegrationEditModal } from '../integrations/components/PushIntegrationEditModal'
import { EmailIntegrationEditModal } from '../integrations/components/EmailIntegrationEditModal'
import { OtpSettingsPage } from '../platform/pages/OtpSettingsPage'
import { OnboardingSettingsPage } from '../platform/pages/OnboardingSettingsPage'
import { FeatureFlagsPage } from '../platform/pages/FeatureFlagsPage'
import { MaintenanceSettingsPage } from '../platform/pages/MaintenanceSettingsPage'
import { MapSettingsPage } from '../map/pages/MapSettingsPage'
import { GeneralSettingsPage, resolveInitialGeneralSection } from '../platform/pages/GeneralSettingsPage'
import { RideSettingsPage } from '../platform/pages/RideSettingsPage'
import type {
  FeatureFlag,
  FeatureFlagStatus,
  GeneralSettings,
  MaintenanceSettings,
  MapSettingsView,
  OnboardingSettings,
  OtpSettings,
  UpdateGeneralSettingsBody,
} from '../types'

const settingsWriter: User = {
  id: 'u-settings-writer',
  name: 'Settings Writer',
  email: 'writer@zaroorat.test',
  role: 'admin',
  roles: ['admin'],
  permissions: ['settings:read', 'settings:write'],
}

const settingsReader: User = {
  ...settingsWriter,
  id: 'u-settings-reader',
  permissions: ['settings:read'],
}

const originalAdapter = api.defaults.adapter

const flush = () => act(async () => new Promise((r) => setTimeout(r, 0)))
const settle = async () => {
  for (let i = 0; i < 8; i++) await flush()
}

function setInputValue(input: HTMLInputElement, value: string) {
  const proto = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')
  proto?.set?.call(input, value)
  input.dispatchEvent(new window.Event('input', { bubbles: true }))
  input.dispatchEvent(new window.Event('change', { bubbles: true }))
}

function setSelectValue(select: HTMLSelectElement, value: string) {
  const proto = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value')
  proto?.set?.call(select, value)
  select.dispatchEvent(new window.Event('change', { bubbles: true }))
}

function jsonOk(config: InternalAxiosRequestConfig, data: unknown) {
  return Promise.resolve({
    data: { success: true, data },
    status: 200,
    statusText: 'OK',
    headers: {},
    config,
  })
}

const PageShell = ({ node }: { node: ReactNode }) => {
  const [headerActions, setHeaderActions] = useState<ReactNode>(null)
  return createElement(
    PlatformPageActionsProvider,
    { setActions: setHeaderActions, children: undefined },
    createElement('div', { 'data-testid': 'platform-header-actions' }, headerActions),
    node,
  )
}

function mountPage(node: ReactNode): {
  host: HTMLDivElement
  root: Root
  cleanup: () => Promise<void>
} {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)

  act(() => {
    root.render(
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(ToastProvider, null, createElement(PageShell, { node })),
      ),
    )
  })

  return {
    host,
    root,
    cleanup: async () => {
      await act(async () => {
        root.unmount()
      })
      queryClient.clear()
      host.remove()
    },
  }
}

const sampleOtp: OtpSettings = {
  enabled: { value: true, source: 'database' },
  codeLength: { value: 6, source: 'default' },
  ttlSeconds: { value: 300, source: 'default' },
  maxVerifyAttempts: { value: 5, source: 'default' },
  lockoutSeconds: { value: 900, source: 'default' },
  resendIntervalSeconds: { value: 60, source: 'default' },
}

const sampleOnboarding: OnboardingSettings = {
  driverRequiredDocuments: { value: ['LICENSE', 'AADHAAR'], source: 'database' },
  vehicleRequiredDocuments: { value: ['RC', 'INSURANCE'], source: 'database' },
  driverDocExpiryWarningDays: { value: 30, source: 'default' },
  requireApprovedDocuments: { value: true, source: 'default' },
  applicationIdPrefix: { value: 'ZRT', source: 'default' },
  applicationIdFormat: { value: 'DATE_SEQUENCE', source: 'default' },
  applicationIdSeparator: { value: '-', source: 'default' },
  applicationIdSequenceDigits: { value: 5, source: 'default' },
  applicationIdSample: { value: 'ZRT-20261203-00001', source: 'default' },
}

const sampleFlags: FeatureFlag[] = [
  {
    id: 'ff-1',
    key: 'pricing.snapshot_read',
    name: 'Surge Pricing',
    description: 'Dynamic pricing multiplier engine',
    status: 'ON',
    rolloutPercentage: 100,
    isActive: true,
  },
]

const sampleMaintenance: MaintenanceSettings = {
  enabled: false,
  message: 'Scheduled maintenance',
  allowAdminAccess: true,
  activeWindow: null,
  scheduled: [],
}

const sampleGeneral: GeneralSettings = {
  platformName: { value: 'Zaroorat', source: 'database' },
  customerAppName: { value: 'Zaroorat Mobility', source: 'database' },
  driverAppName: { value: 'Zaroorat Partner', source: 'database' },
  logoUrl: { value: '', source: 'default' },
  customerLogoUrl: { value: '', source: 'default' },
  driverLogoUrl: { value: '', source: 'default' },
  supportPhone: { value: '+91 1122334455', source: 'database' },
  supportEmail: { value: 'help@zaroorat.test', source: 'database' },
  defaultLanguage: { value: 'en', source: 'database' },
  timezone: { value: 'Asia/Kolkata', source: 'database' },
  currency: { value: 'INR', source: 'database' },
}

const sampleMap: MapSettingsView = {
  primaryProvider: 'google',
  version: 3,
  providers: {
    google: {
      enabled: true,
      configured: true,
      clientSdkConfigured: true,
      baseUrl: 'https://maps.googleapis.com/maps/api',
      capabilities: ['geocoding', 'directions'],
    },
  },
}

describe('Platform Settings real-data fixes & RBAC parity', () => {
  beforeEach(() => {
    useAuthStore.setState({ user: settingsWriter, token: 'test-token', isAuthenticated: true })
  })

  afterEach(() => {
    api.defaults.adapter = originalAdapter
    document.body.innerHTML = ''
  })

  it('enables write controls on Otp, Onboarding, FeatureFlags, and Maintenance pages for settings:write', async () => {
    api.defaults.adapter = (config) => {
      const url = config.url ?? ''
      if (url.includes('/settings/otp')) return jsonOk(config, sampleOtp)
      if (url.includes('/settings/onboarding')) return jsonOk(config, sampleOnboarding)
      if (url.includes('/settings/feature-flags')) return jsonOk(config, sampleFlags)
      if (url.includes('/settings/maintenance')) return jsonOk(config, sampleMaintenance)
      if (url.includes('/settings/general')) return jsonOk(config, sampleGeneral)
      return jsonOk(config, {})
    }

    for (const [label, node] of [
      ['OtpSettingsPage', createElement(OtpSettingsPage)],
      ['OnboardingSettingsPage', createElement(OnboardingSettingsPage)],
      ['FeatureFlagsPage', createElement(FeatureFlagsPage)],
      ['MaintenanceSettingsPage', createElement(MaintenanceSettingsPage)],
    ] as const) {
      const mounted = mountPage(node)
      await settle()
      const enabledBtns = Array.from(mounted.host.querySelectorAll('button')).filter(
        (b) =>
          !b.disabled &&
          /Edit|Schedule Maintenance|Configure/i.test(b.textContent ?? ''),
      )
      assert.ok(enabledBtns.length > 0, `${label} should expose enabled write button for settings:write`)
      await mounted.cleanup()
    }

    // Read-only user with only settings:read should have Edit action disabled on OtpSettingsPage
    useAuthStore.setState({ user: settingsReader })
    const readOnlyMount = mountPage(createElement(OtpSettingsPage))
    await settle()
    const readOnlyHeaderBtn = readOnlyMount.host.querySelector(
      '[data-testid="platform-header-actions"] button',
    ) as HTMLButtonElement | null
    assert.ok(readOnlyHeaderBtn?.disabled, 'Expected Edit button disabled for settings:read user')
    await readOnlyMount.cleanup()
  })

  it('FeatureFlagEditModal supports OFF, PARTIAL with rolloutPercentage, and ON submission', async () => {
    let submitted: { key: string; status: FeatureFlagStatus; rollout: number } | null = null

    const Harness = () => {
      const [open, setOpen] = useState(true)
      return createElement(FeatureFlagEditModal, {
        isOpen: open,
        draft: {
          key: 'feature.surge.enabled',
          status: 'ON',
          rolloutPercentage: 100,
          isActive: true,
        },
        meta: sampleFlags[0]!,
        prerequisites: [],
        dependents: [],
        onClose: () => setOpen(false),
        onSubmit: (key, status, rollout) => {
          submitted = { key, status, rollout }
        },
      })
    }

    const mounted = mountPage(createElement(Harness))
    await settle()

    const partialBtn = Array.from(document.body.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'PARTIAL',
    )
    assert.ok(partialBtn, 'Expected PARTIAL status button')
    act(() => {
      partialBtn.click()
    })
    await settle()

    const pctInput = document.body.querySelector('#feature-flag-rollout-input') as HTMLInputElement | null
    assert.ok(pctInput, 'Expected rollout percentage input when PARTIAL selected')
    act(() => {
      setInputValue(pctInput, '42')
    })
    await settle()

    const applyBtn = Array.from(document.body.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Apply',
    )
    assert.ok(applyBtn, 'Expected Apply button')
    act(() => {
      applyBtn.click()
    })
    await settle()

    const confirmBtn = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Stage Partial Rollout'),
    )
    assert.ok(confirmBtn, 'Expected Stage Partial Rollout confirmation button')
    act(() => {
      confirmBtn.click()
    })
    await settle()

    assert.deepEqual(submitted, {
      key: 'feature.surge.enabled',
      status: 'PARTIAL',
      rollout: 42,
    })
    await mounted.cleanup()
  })

  it('PushIntegrationEditModal and EmailIntegrationEditModal support live and mock providers honestly', async () => {
    let pushSaved: string | null = null
    const pushMount = mountPage(
      createElement(PushIntegrationEditModal, {
        isOpen: true,
        section: 'provider',
        values: { provider: 'fcm', fcmServerKey: '' },
        fcmConfigured: false,
        onClose: () => {},
        onSubmit: async (vals) => {
          pushSaved = vals.provider
        },
      }),
    )
    await settle()

    const pushSelect = document.body.querySelector('select') as HTMLSelectElement | null
    assert.ok(pushSelect, 'Expected push provider select')
    const pushOptions = Array.from(pushSelect.options).map((o) => o.value)
    assert.deepEqual(pushOptions, ['fcm', 'mock'])
    act(() => {
      setSelectValue(pushSelect, 'mock')
    })
    await settle()

    const pushSave = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Save Changes'),
    )
    act(() => {
      pushSave?.click()
    })
    await settle()
    const pushConfirm = Array.from(document.body.querySelectorAll('button')).filter((b) =>
      b.textContent?.includes('Save Changes'),
    )
    act(() => {
      pushConfirm[pushConfirm.length - 1]?.click()
    })
    await settle()
    assert.equal(pushSaved, 'mock')
    await pushMount.cleanup()

    let emailSaved: string | null = null
    const emailMount = mountPage(
      createElement(EmailIntegrationEditModal, {
        isOpen: true,
        section: 'relay',
        values: {
          provider: 'mock',
          host: 'smtp.example.com',
          port: 587,
          user: 'relay',
          password: '',
          fromAddress: 'noreply@zaroorat.test',
        },
        smtpConfigured: true,
        onClose: () => {},
        onSubmit: async (vals) => {
          emailSaved = vals.provider
        },
      }),
    )
    await settle()
    const emailSelect = document.body.querySelector('select') as HTMLSelectElement | null
    assert.ok(emailSelect, 'Expected email provider select')
    assert.equal(emailSelect.value, 'mock', 'Should preserve mock instead of coercing to smtp')
    act(() => {
      setSelectValue(emailSelect, 'smtp')
    })
    await settle()
    const emailSave = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Save Changes'),
    )
    act(() => {
      emailSave?.click()
    })
    await settle()
    const emailConfirms = Array.from(document.body.querySelectorAll('button')).filter((b) =>
      b.textContent?.includes('Save Changes'),
    )
    act(() => {
      emailConfirms[emailConfirms.length - 1]?.click()
    })
    await settle()
    assert.equal(emailSaved, 'smtp')
    await emailMount.cleanup()
  })

  it('MapSettingsPage displays live API capabilities and clientSdkConfigured status', async () => {
    api.defaults.adapter = (config) => {
      const url = config.url ?? ''
      if (url.includes('/settings/maps')) return jsonOk(config, sampleMap)
      if (url.includes('/cities')) return jsonOk(config, [])
      return jsonOk(config, {})
    }

    const mounted = mountPage(createElement(MapSettingsPage))
    await settle()

    assert.ok((mounted.host.textContent ?? '').includes('Configured'), 'Expected Configured badge for clientSdkConfigured')

    const capNavBtn = Array.from(mounted.host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Capabilities & Policy'),
    )
    assert.ok(capNavBtn, 'Expected Capabilities & Policy rail button')
    act(() => {
      capNavBtn.click()
    })
    await settle()

    const text = (mounted.host.textContent ?? '').toLowerCase()
    assert.ok(text.includes('geocoding'), 'Expected live capability geocoding from API')
    assert.ok(text.includes('directions'), 'Expected live capability directions from API')
    assert.ok(!text.includes('distance matrix') && !text.includes('distance_matrix'), 'Should not render capabilities missing from API response')

    await mounted.cleanup()
  })

  it('GeneralSettingsPage renders Platform & Regional defaults and saves edits via PUT /settings/general', async () => {
    const savedBodies: UpdateGeneralSettingsBody[] = []
    let current = { ...sampleGeneral }
    api.defaults.adapter = (config) => {
      const url = config.url ?? ''
      if (url.includes('/settings/general') && config.method?.toLowerCase() === 'put') {
        const body = JSON.parse(config.data as string) as UpdateGeneralSettingsBody
        savedBodies.push(body)
        current = {
          ...current,
          ...(body.platformName ? { platformName: { value: body.platformName, source: 'database' } } : {}),
          ...(body.currency ? { currency: { value: body.currency, source: 'database' } } : {}),
        }
        return jsonOk(config, current)
      }
      if (url.includes('/settings/general')) return jsonOk(config, current)
      if (url.includes('/settings/integrations/payment')) return jsonOk(config, { defaultCurrency: 'INR' })
      return jsonOk(config, {})
    }

    const mounted = mountPage(createElement(GeneralSettingsPage))
    await settle()

    const regionalNavBtn = Array.from(mounted.host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Platform & Regional'),
    )
    assert.ok(regionalNavBtn, 'Expected Platform & Regional section rail button')
    act(() => {
      regionalNavBtn.click()
    })
    await settle()

    const editBtn = Array.from(mounted.host.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Edit Platform Defaults'),
    )
    assert.ok(editBtn, 'Expected Edit Platform Defaults action button')
    act(() => {
      editBtn.click()
    })
    await settle()

    const currencyInput = Array.from(document.body.querySelectorAll('input')).find(
      (i) => i.placeholder?.includes('INR') || i.value === 'INR',
    )
    assert.ok(currencyInput, 'Expected currency input inside GeneralPlatformModal')
    act(() => {
      setInputValue(currencyInput, 'USD')
    })
    await settle()

    const saveBtn = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Save Changes'),
    )
    act(() => {
      saveBtn?.click()
    })
    await settle()
    const confirmBtns = Array.from(document.body.querySelectorAll('button')).filter((b) =>
      b.textContent?.includes('Save Changes'),
    )
    act(() => {
      confirmBtns[confirmBtns.length - 1]?.click()
    })
    await settle()

    assert.equal(savedBodies.length, 1)
    assert.equal(savedBodies[0]?.currency, 'USD')
    await mounted.cleanup()
  })

  it('keeps GeneralSettingsPage focused on platform branding/support/regional and redirects legacy ?section=home_tiles to Fleet Services', async () => {
    assert.equal(resolveInitialGeneralSection('?section=home_tiles'), 'brand')
    assert.equal(resolveInitialGeneralSection('?section=regional'), 'regional')
    assert.equal(resolveInitialGeneralSection('?section=unknown'), 'brand')
    assert.equal(resolveInitialGeneralSection(''), 'brand')

    api.defaults.adapter = (config) => {
      const url = config.url ?? ''
      if (url.includes('/settings/general')) return jsonOk(config, sampleGeneral)
      if (url.includes('/settings/integrations/payment')) return jsonOk(config, { defaultCurrency: 'INR' })
      return jsonOk(config, {})
    }

    useAuthStore.setState({ user: settingsReader })

    const mounted = mountPage(createElement(GeneralSettingsPage))
    await settle()
    const generalText = mounted.host.textContent ?? ''
    assert.ok(generalText.includes('Brand & Identity'))
    assert.ok(!generalText.includes('Default vector / fleet icon'))
    assert.ok(!generalText.includes('Home "Book a ride" Tiles'))
    await mounted.cleanup()

    const TargetProbe = () => {
      const loc = useLocation()
      return createElement('div', { 'data-testid': 'redirect-target' }, `${loc.pathname}${loc.search}`)
    }

    const redirectMount = mountPage(
      createElement(
        MemoryRouter,
        { initialEntries: ['/platform/settings/general?section=home_tiles'] },
        createElement(
          Routes,
          null,
          createElement(Route, { path: '/platform/*' }, platformChildRoutes),
          createElement(Route, {
            path: '/vehicle-management/services',
            element: createElement(TargetProbe),
          }),
        ),
      ),
    )
    await settle()
    const target = redirectMount.host.querySelector('[data-testid="redirect-target"]')
    assert.equal(target?.textContent, '/vehicle-management/services?tab=home_tiles')
    await redirectMount.cleanup()
  })

  it('renders Min Scheduled Lead Time and Max Advance Booking Window on RideSettingsPage', async () => {
    api.defaults.adapter = (config) => {
      const url = config.url ?? ''
      if (url.includes('/settings/ride')) {
        return jsonOk(config, {
          requestExpiryMinutes: { value: 5, source: 'default' },
          dispatchTimeoutSeconds: { value: 10, source: 'default' },
          dispatchBatchSize: { value: 3, source: 'default' },
          searchRadiusMeters: { value: 3000, source: 'default' },
          maxSearchRadiusMeters: { value: 10000, source: 'default' },
          cancellationGraceMinutes: { value: 2, source: 'default' },
          defaultCancellationFee: { value: 50, source: 'default' },
          scheduledMinLeadMinutes: { value: 45, source: 'database' },
          scheduledMaxAdvanceDays: { value: 14, source: 'database' },
        })
      }
      if (url.includes('/settings/integrations/payment')) return jsonOk(config, { defaultCurrency: 'INR' })
      return jsonOk(config, {})
    }

    const mounted = mountPage(createElement(RideSettingsPage))
    await settle()
    const text = mounted.host.textContent ?? ''
    assert.ok(text.includes('Min Scheduled Lead Time'), `Unexpected rendered text: ${text.slice(0, 400)}`)
    assert.ok(text.includes('45 min'))
    assert.ok(text.includes('Max Advance Booking Window'))
    assert.ok(text.includes('14 days'))
    await mounted.cleanup()
  })
})
