/**
 * Verifies persisted/customizable Customer ID settings (SuperAdmin RBAC & preview)
 * and dedicated Customer Profile PDF export.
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
import { formatCustomerIdPreview } from '@/modules/platform/system-settings/components/OnboardingFlowPreview'
import { OnboardingSettingsPage } from '@/modules/platform/system-settings/platform/pages/OnboardingSettingsPage'
import { buildCustomerProfilePdfModel, exportCustomerProfilePdf } from '../utils/customerProfilePdf'
import type { RiderDetails } from '../types'

const superAdmin: User = {
  id: 'u-sa',
  name: 'Super Admin',
  email: 'superadmin@zaroorat.test',
  role: 'system_admin',
  roles: ['system_admin'],
  permissions: [],
}

const operator: User = {
  id: 'u-ops',
  name: 'Settings Operator',
  email: 'ops@zaroorat.test',
  role: 'admin',
  roles: ['admin'],
  permissions: ['platform:settings:read', 'platform:settings:write'],
}

let container: HTMLDivElement
let root: Root
const originalAdapter = api.defaults.adapter

const flush = () => act(async () => new Promise((r) => setTimeout(r, 0)))
const settle = async () => {
  for (let i = 0; i < 10; i++) await flush()
}

beforeEach(() => {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
  api.defaults.adapter = originalAdapter
})

describe('Customer ID Settings (SuperAdmin RBAC & Preview)', () => {
  it('formats live Customer ID previews across formats', () => {
    assert.equal(
      formatCustomerIdPreview({
        customerIdPrefix: 'cust',
        customerIdFormat: 'PADDED_SEQUENCE',
        customerIdSeparator: '-',
        customerIdSequenceDigits: 5,
      }),
      'CUST-00001',
    )
  })

  it('displays Customer ID Format row and enforces SuperAdmin-only editing', async () => {
    api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      const ok = (data: unknown) => ({ data, status: 200, statusText: 'OK', headers: {}, config })
      if (config.url === '/admin/settings/onboarding') {
        return ok({
          data: {
            driverRequiredDocuments: { value: ['driving_license'], source: 'default' },
            vehicleRequiredDocuments: { value: ['rc'], source: 'default' },
            driverDocExpiryWarningDays: { value: 30, source: 'default' },
            requireApprovedDocuments: { value: false, source: 'default' },
            applicationIdPrefix: { value: 'DRV', source: 'default' },
            applicationIdFormat: { value: 'TIMESTAMP_RANDOM', source: 'default' },
            applicationIdSeparator: { value: '_', source: 'default' },
            applicationIdSequenceDigits: { value: 5, source: 'default' },
            applicationIdSample: { value: 'DRV_MWWCX0JP_A1B2', source: 'default' },
            customerIdPrefix: { value: 'CUST', source: 'default' },
            customerIdFormat: { value: 'TIMESTAMP_RANDOM', source: 'default' },
            customerIdSeparator: { value: '-', source: 'default' },
            customerIdSequenceDigits: { value: 5, source: 'default' },
            customerIdSample: { value: 'CUST-MWWCX0JP-A1B2', source: 'default' },
          },
        })
      }
      if (config.url === '/admin/settings/general') {
        return ok({ data: { platformName: { value: 'Zaroorat', source: 'default' } } })
      }
      return ok({ data: {} })
    }

    useAuthStore.setState({ user: operator, token: 'tok', isAuthenticated: true })
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(ToastProvider, null, createElement(MemoryRouter, null, createElement(OnboardingSettingsPage))),
        ),
      )
    })
    await settle()

    const text = container.textContent ?? ''
    assert.ok(text.includes('Customer ID Format (SuperAdmin)'))
    assert.ok(text.includes('CUST-MWWCX0JP-A1B2'))
    const locked = [...container.querySelectorAll('button')].filter(
      (b) => b.textContent?.trim() === 'SuperAdmin Only',
    )
    assert.equal(locked.length, 2, 'both Driver Application ID and Customer ID locked for non-SuperAdmin')

    await act(async () => root.unmount())
    root = createRoot(container)
    useAuthStore.setState({ user: superAdmin, token: 'tok', isAuthenticated: true })
    const saClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client: saClient },
          createElement(ToastProvider, null, createElement(MemoryRouter, null, createElement(OnboardingSettingsPage))),
        ),
      )
    })
    await settle()

    assert.equal(
      [...container.querySelectorAll('button')].filter((b) =>
        b.textContent?.includes('SuperAdmin Only'),
      ).length,
      0,
      'SuperAdmin unlocks both Driver and Customer ID settings',
    )
  })
})

describe('Customer Profile Dedicated PDF Exporter', () => {
  it('builds structured customer PDF model and generates PDF without UI chrome', () => {
    const rider: RiderDetails = {
      id: 'user-1',
      riderId: 'CUST-20261202-00001',
      fullName: 'Sana Mir',
      mobileNumber: '+919900008877',
      email: 'sana@zaroorat.test',
      riderStatus: 'active',
      ratingAvg: 4.95,
      totalRides: 14,
      walletBalance: 320,
      ltv: {
        totalGmv: 4500,
        commission: 675,
        gst: 121.5,
        completedRides: 12,
      },
      joinedAt: '2026-10-01T00:00:00.000Z',
      emergencyContacts: [{ name: 'Tariq Mir', phone: '+919800001122' }],
      cancelRate: 0,
      noShowCount: 0,
      ledger: [],
      rideHistory: [],
      timeline: [],
      auditLogs: [],
      createdAt: '2026-10-01T00:00:00.000Z',
      updatedAt: '2026-10-01T00:00:00.000Z',
    }

    const model = buildCustomerProfilePdfModel(rider)
    assert.equal(model.fileName, 'Zaroorat_Customer_Profile_CUST-20261202-00001.pdf')
    assert.ok(model.identityRows.some(([k, v]) => k === 'Customer ID' && v === 'CUST-20261202-00001'))
    assert.ok(model.financialRows.some(([k, v]) => k === 'Customer Lifetime GMV' && v.includes('4,500.00')))

    const res = exportCustomerProfilePdf(rider, { download: false })
    assert.equal(res.fileName, 'Zaroorat_Customer_Profile_CUST-20261202-00001.pdf')
  })
})
