/**
 * Covers DRV-01, DRV-02, DRV-04, DRV-06, DRV-07, DRV-08 across Driver Management,
 * Onboarding Settings, and Document Controller.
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
import { STATE_OFFICIAL_DISTRICTS } from '@/modules/geographic-management/services/officialDistrictsData'
import { resolveOverviewDateRange } from '../utils/overviewDateRange'
import { buildDriverProfilePdfModel, exportDriverProfilePdf } from '../utils/driverProfilePdf'
import { DriverManagementOverviewPage } from '../pages/overview/DriverManagementOverviewPage'
import { DriversListPage } from '../pages/drivers/DriversListPage'
import { formatApplicationIdPreview } from '@/modules/platform/system-settings/components/OnboardingFlowPreview'
import { OnboardingSettingsPage } from '@/modules/platform/system-settings/platform/pages/OnboardingSettingsPage'
import { buildServedLocationOptions } from '@/modules/document-controller/utils/locationOptions'

const superAdmin: User = {
  id: 'u-sa',
  name: 'Super Admin',
  email: 'superadmin@zaroorat.test',
  role: 'system_admin',
  roles: ['system_admin'],
  permissions: [],
}

const nonSuperAdmin: User = {
  id: 'u-ops',
  name: 'Settings Operator',
  email: 'ops@zaroorat.test',
  role: 'admin',
  roles: ['admin'],
  permissions: ['platform:settings:read', 'platform:settings:write', 'drivers:read'],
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
        createElement(
          ToastProvider,
          null,
          createElement(MemoryRouter, null, element),
        ),
      ),
    )
  })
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

describe('DRV-01 & Quick Actions Restoration: DriverManagementOverviewPage', () => {
  it('resolves IST overview date presets accurately', () => {
    const now = new Date('2026-12-02T06:00:00.000Z') // 11:30 IST on 2026-12-02
    assert.deepEqual(resolveOverviewDateRange('all_time', undefined, undefined, now), {
      label: 'All time',
    })
    assert.deepEqual(resolveOverviewDateRange('today', undefined, undefined, now), {
      startDate: '2026-12-02',
      endDate: '2026-12-02',
      label: 'Today',
    })
    assert.deepEqual(resolveOverviewDateRange('last_7_days', undefined, undefined, now), {
      startDate: '2026-11-26',
      endDate: '2026-12-02',
      label: 'Last 7 days',
    })
    assert.deepEqual(resolveOverviewDateRange('custom', '2026-11-20', '2026-11-10', now), {
      startDate: '2026-11-10',
      endDate: '2026-11-20',
      label: '2026-11-10 – 2026-11-20',
    })
  })

  it('loads All time full-database counts, updates queries when preset changes, and retains Quick Actions', async () => {
    useAuthStore.setState({ user: superAdmin, token: 'tok', isAuthenticated: true })
    const seenStatsParams: Array<Record<string, unknown>> = []

    api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      const ok = (data: unknown) => ({ data, status: 200, statusText: 'OK', headers: {}, config })
      if (config.url === '/admin/applications/stats') {
        seenStatsParams.push({ ...(config.params ?? {}) })
        const filtered = Boolean(config.params?.startDate)
        return ok({
          data: {
            total: filtered ? 4 : 128,
            approved: filtered ? 3 : 92,
            rejected: filtered ? 0 : 8,
            pendingReview: filtered ? 1 : 20,
            underReview: filtered ? 0 : 8,
            suspended: 2,
            blocked: 1,
            recentRejections: [],
          },
        })
      }
      if (config.url === '/admin/drivers') {
        const filtered = Boolean(config.params?.startDate)
        return ok({
          data: [],
          meta: { currentPage: 1, totalPages: 1, pageSize: 50, totalCount: filtered ? 3 : 120 },
          counts: filtered
            ? { all: 3, active: 2, offline: 1, suspended: 0, blocked: 0 }
            : { all: 120, active: 85, offline: 30, suspended: 3, blocked: 2 },
        })
      }
      if (config.url === '/admin/applications') {
        return ok({
          data: [],
          meta: { currentPage: 1, totalPages: 1, pageSize: 50, totalCount: 0 },
        })
      }
      if (config.url === '/admin/drivers/expiry-alerts') {
        return ok({ data: { expired: 0, d30: 0, d60: 0, d90: 0, total: 0 } })
      }
      return ok({ data: [] })
    }

    await renderWithProviders(createElement(DriverManagementOverviewPage))
    await settle()

    const initialText = container.textContent ?? ''
    assert.ok(initialText.includes('All time'))
    assert.ok(initialText.includes('128'), 'renders full All time total applications')
    assert.ok(initialText.includes('120'), 'renders full All time driver counts beyond page size')
    assert.ok(initialText.includes('Quick Actions'), 'Quick Actions card is visible')
    assert.ok(initialText.includes('Review Apps'), 'Review Apps action restored')
    assert.ok(initialText.includes('Add driver partner'), 'Register Driver action restored')
    assert.ok(initialText.includes('Manage Fleet'), 'Manage Fleet action restored')
    assert.ok(initialText.includes('Expiry Alerts'), 'Expiry Alerts action restored')
    assert.ok(!initialText.includes('+12% from last month'), 'hardcoded +12% subtitle removed')

    const quickRegisterBtn = [...container.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Add driver partner'),
    )
    assert.ok(quickRegisterBtn, 'Quick Actions Register Driver button')
    await act(async () => {
      quickRegisterBtn.dispatchEvent(new window.MouseEvent('click', { bubbles: true }))
    })
    await settle()
    assert.ok(
      (document.body.textContent ?? '').includes('Manual'),
      'clicking Quick Actions Register Driver opens registration modal',
    )

    const filterBtn = [...container.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('All time'),
    )
    assert.ok(filterBtn, 'interactive All time filter button')
    await act(async () => {
      filterBtn.dispatchEvent(new window.MouseEvent('click', { bubbles: true }))
    })
    await settle()

    const todayBtn = [...container.querySelectorAll('button')].find(
      (b) => b.textContent?.trim() === 'Today',
    )
    assert.ok(todayBtn, 'Today preset option')
    await act(async () => {
      todayBtn.dispatchEvent(new window.MouseEvent('click', { bubbles: true }))
    })
    await settle()

    assert.ok(
      seenStatsParams.some((p) => typeof p.startDate === 'string' && typeof p.endDate === 'string'),
      'backend stats endpoint queried with IST date bounds when preset selected',
    )
  })

  it('opens custom popups for Recent Driver Applications (open + approved) and Recent Verifications & Activities', async () => {
    useAuthStore.setState({ user: superAdmin, token: 'tok', isAuthenticated: true })

    api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      const ok = (data: unknown) => ({ data, status: 200, statusText: 'OK', headers: {}, config })
      if (config.url === '/admin/applications/stats') {
        return ok({
          data: {
            total: 2,
            approved: 1,
            rejected: 0,
            pendingReview: 1,
            underReview: 0,
            suspended: 0,
            blocked: 0,
            recentRejections: [],
          },
        })
      }
      if (config.url === '/admin/applications') {
        return ok({
          data: [
            {
              id: 'app-1',
              applicationId: 'DRV_APP_001',
              driverId: 'app-1',
              driverName: 'Bilal Ahmad',
              mobileNumber: '+919900001111',
              vehicleType: 'cab',
              applicationStatus: 'pending_review',
              source: 'driver_app',
              submittedAt: '2026-12-01T10:00:00.000Z',
              createdAt: '2026-12-01T10:00:00.000Z',
              updatedAt: '2026-12-01T10:00:00.000Z',
              documentsCount: 4,
              totalDocuments: 5,
            },
          ],
          meta: { currentPage: 1, totalPages: 1, pageSize: 50, totalCount: 1 },
        })
      }
      if (config.url === '/admin/drivers') {
        return ok({
          data: [
            {
              id: 'drv-verified-1',
              applicationId: 'DRV_VER_002',
              driverCode: 'DRV_VER_002',
              driverName: 'Sameer Lone',
              mobileNumber: '+919900002222',
              vehicleType: 'auto',
              registrationPlate: 'JK01ZZ4321',
              driverStatus: 'active',
              verificationStatus: 'VERIFIED',
              ratingAvg: 4.9,
              totalTrips: 10,
              walletBalance: 500,
              joinedAt: '2026-11-30T08:00:00.000Z',
              createdAt: '2026-11-30T08:00:00.000Z',
              updatedAt: '2026-11-30T08:00:00.000Z',
              isOnline: true,
              documentsCount: 5,
              totalDocuments: 5,
            },
          ],
          meta: { currentPage: 1, totalPages: 1, pageSize: 50, totalCount: 1 },
          counts: { all: 1, active: 1, offline: 0, suspended: 0, blocked: 0 },
        })
      }
      if (config.url === '/admin/drivers/expiry-alerts') {
        return ok({ data: { expired: 0, d30: 0, d60: 0, d90: 0, total: 0 } })
      }
      if (config.url?.includes('audit')) {
        return ok({
          data: [
            {
              id: 'aud-1',
              entityId: 'drv-verified-1',
              entityType: 'driver',
              action: 'APPROVE',
              actorId: 'u-ops-1',
              actorName: 'Ops Reviewer',
              createdAt: '2026-12-01T11:30:00.000Z',
              summary: 'All KYC documents verified cleanly.',
            },
          ],
          meta: { page: 1, limit: 5, total: 1 },
        })
      }
      return ok({ data: [] })
    }

    await renderWithProviders(createElement(DriverManagementOverviewPage))
    await settle()

    // 1. Click open application row -> shows Application Quick View modal with "Open Full Review"
    const appRow = [...container.querySelectorAll('tr')].find((tr) =>
      tr.textContent?.includes('Bilal Ahmad'),
    )
    assert.ok(appRow, 'Recent application row for Bilal Ahmad')
    await act(async () => {
      appRow.dispatchEvent(new window.MouseEvent('click', { bubbles: true }))
    })
    await settle()
    assert.ok(document.body.textContent?.includes('Driver Application Details'))
    assert.ok(document.body.textContent?.includes('DRV_APP_001'))
    assert.ok(document.body.textContent?.includes('Open Full Review'))

    const closeAppBtn = [...document.body.querySelectorAll('button')].find(
      (b) => b.textContent?.trim() === 'Close',
    )
    assert.ok(closeAppBtn)
    await act(async () => {
      closeAppBtn.dispatchEvent(new window.MouseEvent('click', { bubbles: true }))
    })
    await settle()

    // 2. Click verified/approved driver row -> shows "Open Driver Profile" (avoids 409)
    const approvedRow = [...container.querySelectorAll('tr')].find((tr) =>
      tr.textContent?.includes('Sameer Lone'),
    )
    assert.ok(approvedRow, 'Approved driver row in recent table')
    await act(async () => {
      approvedRow.dispatchEvent(new window.MouseEvent('click', { bubbles: true }))
    })
    await settle()
    assert.ok(document.body.textContent?.includes('Driver Application Details'))
    assert.ok(document.body.textContent?.includes('Open Driver Profile'))

    const closeBtn2 = [...document.body.querySelectorAll('button')].find(
      (b) => b.textContent?.trim() === 'Close',
    )
    await act(async () => {
      closeBtn2?.dispatchEvent(new window.MouseEvent('click', { bubbles: true }))
    })
    await settle()

    // 3. Click Recent Verifications & Activities row -> shows Verification & Activity Details modal
    const activityRow = [...container.querySelectorAll('tr')].find((tr) =>
      tr.textContent?.includes('Ops Reviewer'),
    )
    assert.ok(activityRow, 'Recent activity row')
    await act(async () => {
      activityRow.dispatchEvent(new window.MouseEvent('click', { bubbles: true }))
    })
    await settle()
    assert.ok(document.body.textContent?.includes('Verification & Activity Details'))
    assert.ok(document.body.textContent?.includes('All KYC documents verified cleanly.'))
    assert.ok(document.body.textContent?.includes('Open Driver Profile'))
  })
})

describe('DRV-04: SuperAdmin Application ID Format Settings', () => {
  it('formats live previews across supported Application ID styles', () => {
    assert.equal(
      formatApplicationIdPreview({
        applicationIdPrefix: 'zrt',
        applicationIdFormat: 'PADDED_SEQUENCE',
        applicationIdSeparator: '-',
        applicationIdSequenceDigits: 6,
      }),
      'ZRT-000001',
    )
  })

  it('enables Application ID edit for SuperAdmin and locks it for non-SuperAdmin operators', async () => {
    api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      const ok = (data: unknown) => ({ data, status: 200, statusText: 'OK', headers: {}, config })
      if (config.url === '/admin/settings/onboarding') {
        return ok({
          data: {
            driverRequiredDocuments: { value: ['aadhaar'], source: 'default' },
            vehicleRequiredDocuments: { value: ['insurance'], source: 'default' },
            driverDocExpiryWarningDays: { value: 30, source: 'default' },
            requireApprovedDocuments: { value: true, source: 'default' },
            applicationIdPrefix: { value: 'DRV', source: 'default' },
            applicationIdFormat: { value: 'TIMESTAMP_RANDOM', source: 'default' },
            applicationIdSeparator: { value: '_', source: 'default' },
            applicationIdSequenceDigits: { value: 5, source: 'default' },
            applicationIdSample: { value: 'DRV_MWWCX0JP_A1B2', source: 'default' },
          },
        })
      }
      if (config.url === '/admin/settings/general') {
        return ok({ data: { platformName: { value: 'Zaroorat', source: 'default' } } })
      }
      return ok({ data: {} })
    }

    useAuthStore.setState({ user: nonSuperAdmin, token: 'tok', isAuthenticated: true })
    await renderWithProviders(createElement(OnboardingSettingsPage))
    await settle()

    const nonSaButtons = [...container.querySelectorAll('button')]
    const lockedBtn = nonSaButtons.find((b) => b.textContent?.trim() === 'SuperAdmin Only')
    assert.ok(lockedBtn, 'non-SuperAdmin sees SuperAdmin Only lock on Application ID Format')
    assert.equal((lockedBtn as HTMLButtonElement).disabled, true)

    await act(async () => root.unmount())
    root = createRoot(container)

    useAuthStore.setState({ user: superAdmin, token: 'tok', isAuthenticated: true })
    await renderWithProviders(createElement(OnboardingSettingsPage))
    await settle()

    assert.equal(
      [...container.querySelectorAll('button')].filter((b) =>
        b.textContent?.includes('SuperAdmin Only'),
      ).length,
      0,
      'SuperAdmin has unlocked Application ID edit access',
    )
  })
})

describe('DRV-06: Dedicated Driver Profile PDF Exporter', () => {
  it('builds structured driver profile data and exports PDF without UI chrome', () => {
    const sampleDriver = {
      id: 'drv-1',
      applicationId: 'DRV_0042',
      driverCode: 'DRV_0042',
      driverName: 'Aamir Khan',
      mobileNumber: '+919900001122',
      email: 'aamir@zaroorat.test',
      vehicleType: 'cab' as const,
      registrationPlate: 'JK01AB1234',
      driverStatus: 'active' as const,
      verificationStatus: 'VERIFIED',
      ratingAvg: 4.85,
      totalTrips: 47,
      walletBalance: 1200,
      commissionWalletBalance: 1200,
      earningsBalance: 8500,
      joinedAt: '2026-10-01T00:00:00.000Z',
      isOnline: true,
      city: 'Srinagar',
      state: 'Jammu and Kashmir',
      documents: [
        {
          id: 'doc-1',
          driverId: 'drv-1',
          docType: 'driving_license' as const,
          verifyStatus: 'approved' as const,
          fileUrl: 'https://example.com/dl.png',
          docNumber: 'JK0120260001',
          expiryDate: '2030-05-01',
        },
      ],
      bankAccounts: [
        {
          id: 'ba-1',
          bankName: 'J&K Bank',
          bankAccountName: 'Aamir Khan',
          accountNumberMasked: '********9012',
          bankIfsc: 'JAKA0SRINAG',
          status: 'VERIFIED',
          verificationStatus: 'VERIFIED',
          payoutEnabled: true,
          isActive: true,
          isDefault: true,
        },
      ],
      auditLogs: [],
    }

    const model = buildDriverProfilePdfModel(sampleDriver)
    assert.equal(model.fileName, 'Zaroorat_Driver_Profile_DRV_0042.pdf')
    assert.ok(model.personalRows.some(([k, v]) => k === 'Driver ID' && v === 'DRV_0042'))
    assert.ok(model.bankRows.some(([k, v]) => k === 'Account Number' && v === '********9012'))

    const result = exportDriverProfilePdf(sampleDriver, { download: false })
    assert.equal(result.fileName, 'Zaroorat_Driver_Profile_DRV_0042.pdf')
  })
})

describe('DRV-07: Document Controller Location Options Deduplication', () => {
  it('includes All Locations plus all official J&K districts and API cities without duplicates', () => {
    const options = buildServedLocationOptions(
      [
        { name: 'Srinagar', isActive: true },
        { name: 'srinagar', isActive: true },
        { name: 'Leh', isActive: true },
        { name: 'Inactive City', isActive: false },
      ],
      ['Anantnag', '—', 'Kargil'],
      STATE_OFFICIAL_DISTRICTS.JK,
    )

    assert.equal(options[0].value, 'all')
    assert.equal(options[0].label, 'All Locations')
    const values = options.slice(1).map((o) => o.value)
    assert.equal(new Set(values.map((v) => v.toLowerCase())).size, values.length)
    assert.ok(values.includes('Leh'))
    assert.ok(values.includes('Kargil'))
    assert.ok(values.includes('Kupwara'))
    assert.ok(values.includes('Pulwama'))
    assert.ok(!values.includes('Inactive City'))
    assert.ok(!values.includes('—'))
    assert.ok(values.length >= 22)
  })
})

describe('DRV-08: Drivers Directory Removes Subscription Filter & Column', () => {
  it('renders Drivers Directory without Subscription column or filter while preserving Phone Number and Vehicle Details', async () => {
    useAuthStore.setState({ user: superAdmin, token: 'tok', isAuthenticated: true })

    api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      const ok = (data: unknown) => ({ data, status: 200, statusText: 'OK', headers: {}, config })
      if (config.url === '/admin/drivers') {
        return ok({
          data: [
            {
              id: 'drv-1',
              applicationId: 'DRV_001',
              driverCode: 'DRV_001',
              driverName: 'Tariq Ahmad',
              mobileNumber: '+919900001122',
              vehicleType: 'cab',
              registrationPlate: 'JK01AB9999',
              driverStatus: 'active',
              ratingAvg: 4.9,
              totalTrips: 15,
              walletBalance: 500,
              joinedAt: '2026-10-01T00:00:00.000Z',
              isOnline: true,
            },
          ],
          meta: { currentPage: 1, totalPages: 1, pageSize: 100, totalCount: 1 },
        })
      }
      return ok({ data: [] })
    }

    await renderWithProviders(createElement(DriversListPage))
    await settle()

    const pageText = container.textContent ?? ''
    assert.ok(pageText.includes('Phone Number'))
    assert.ok(pageText.includes('Vehicle Details'))
    assert.ok(pageText.includes('Tariq Ahmad'))
    assert.ok(!pageText.includes('Subscription'))
    assert.ok(!pageText.includes('Not Subscribed'))
  })

  it('hides unapproved (pending/under_review/rejected) rows from Drivers Directory if returned', async () => {
    useAuthStore.setState({ user: superAdmin, token: 'tok', isAuthenticated: true })

    api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      const ok = (data: unknown) => ({ data, status: 200, statusText: 'OK', headers: {}, config })
      if (config.url === '/admin/drivers') {
        return ok({
          data: [
            {
              id: 'drv-verified',
              driverCode: 'DRV_101',
              driverName: 'Verified Partner',
              mobileNumber: '+919900001111',
              vehicleType: 'cab',
              registrationPlate: 'JK01AB1111',
              driverStatus: 'active',
              verificationStatus: 'VERIFIED',
              ratingAvg: 4.8,
              totalTrips: 10,
              walletBalance: 400,
              joinedAt: '2026-10-01T00:00:00.000Z',
              isOnline: true,
            },
            {
              id: 'drv-under-review',
              driverCode: 'DRV_102',
              driverName: 'Under Review Applicant',
              mobileNumber: '+919900002222',
              vehicleType: 'cab',
              registrationPlate: 'JK01AB2222',
              driverStatus: 'pending',
              verificationStatus: 'DOCUMENT_REVIEW',
              ratingAvg: 0,
              totalTrips: 0,
              walletBalance: 0,
              joinedAt: '2026-12-01T00:00:00.000Z',
              isOnline: false,
            },
          ],
          meta: { currentPage: 1, totalPages: 1, pageSize: 100, totalCount: 2 },
        })
      }
      return ok({ data: [] })
    }

    await renderWithProviders(createElement(DriversListPage))
    await settle()

    const pageText = container.textContent ?? ''
    assert.ok(pageText.includes('Verified Partner'))
    assert.ok(!pageText.includes('Under Review Applicant'))
    assert.ok(!pageText.includes('Under Review'))
  })
})
