import './dom-env'
import { describe, it, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { useAuthStore, onCredentialsCleared, type User } from '@/store/auth.store'
import { useDashboardFilterStore, formatDateRangeDisplay } from '@/store/dashboardFilter.store'
import { useI18nStore, translate } from '@/store/i18n.store'
import { loginSchema } from '@/modules/auth/schemas'
import { LiveOperationsMapSection } from '../components/LiveOperationsMapSection'
import {
  buildDashboardExportModel,
  exportDashboardExcel,
  exportDashboardPdf,
} from '../utils/dashboardExport'

const testUser: User = {
  id: 'usr-1',
  name: 'Admin Tester',
  email: 'admin@zaroorat.test',
  role: 'admin',
  roles: ['admin'],
  permissions: ['operations:read', 'finance:read'],
}

describe('DASH-01..10: Core Admin & Dashboard Improvements', () => {
  beforeEach(() => {
    window.localStorage.clear()
    window.sessionStorage.clear()
    useAuthStore.getState().clearCredentials()
    useDashboardFilterStore.getState().reset()
    useI18nStore.getState().setLanguage('en')
  })

  it('DASH-01: loginSchema enforces minimum 8 characters and matches backend limit', () => {
    const tooShort = loginSchema.safeParse({ email: 'admin@zaroorat.test', password: '123' })
    assert.equal(tooShort.success, false)

    const valid = loginSchema.safeParse({ email: 'admin@zaroorat.test', password: 'Password1!' })
    assert.equal(valid.success, true)
  })

  it('DASH-01: rememberMe=false persists session tokens in sessionStorage and fires clear listeners on logout', () => {
    let clearedCount = 0
    const unsub = onCredentialsCleared(() => {
      clearedCount += 1
    })

    try {
      useAuthStore
        .getState()
        .setCredentials('access-1', testUser, 'refresh-1', { rememberMe: false, accessTokenExpiresInSec: 900 })

      assert.equal(window.sessionStorage.getItem('auth_token'), JSON.stringify('access-1'))
      assert.equal(window.localStorage.getItem('auth_token'), null)

      useAuthStore.getState().updateTokens('access-2', 'refresh-2', 900)
      assert.equal(window.sessionStorage.getItem('auth_token'), JSON.stringify('access-2'))
      assert.equal(window.localStorage.getItem('auth_token'), null)

      useAuthStore.getState().clearCredentials()
      assert.equal(useAuthStore.getState().isAuthenticated, false)
      assert.equal(window.sessionStorage.getItem('auth_token'), null)
      assert.equal(clearedCount, 1)
    } finally {
      unsub()
    }
  })

  it('DASH-07: dashboardFilter store resolves IST presets and orders custom date ranges', () => {
    const store = useDashboardFilterStore.getState()
    store.setPreset('7d')
    let next = useDashboardFilterStore.getState()
    assert.equal(next.preset, '7d')
    assert.ok(next.startDate <= next.endDate)

    store.setCustomRange('2026-11-20', '2026-11-10')
    next = useDashboardFilterStore.getState()
    assert.equal(next.preset, 'custom')
    assert.equal(next.startDate, '2026-11-10')
    assert.equal(next.endDate, '2026-11-20')
    assert.ok(formatDateRangeDisplay(next.startDate, next.endDate, 'en').includes('–'))

    store.reset()
    assert.equal(useDashboardFilterStore.getState().preset, 'today')
  })

  it('DASH-09: i18n store updates language, RTL attribute for Urdu, and returns real translations', () => {
    const store = useI18nStore.getState()
    store.setLanguage('hi')
    assert.equal(document.documentElement.lang, 'hi')
    assert.equal(document.documentElement.dir, 'ltr')
    assert.equal(translate(useI18nStore.getState().language, 'dashboard.exportReport'), 'रिपोर्ट निर्यात')

    store.setLanguage('ur')
    assert.equal(document.documentElement.lang, 'ur')
    assert.equal(document.documentElement.dir, 'rtl')
    assert.equal(translate(useI18nStore.getState().language, 'dashboard.exportReport'), 'رپورٹ برآمد کریں')

    store.setLanguage('en')
    assert.equal(document.documentElement.dir, 'ltr')
  })

  it('DASH-10: exportDashboardPdf and exportDashboardExcel produce real PDF and XLSX downloads with Commission + GST', async () => {
    const payload = {
      startDate: '2026-11-01',
      endDate: '2026-11-07',
      analyticsRange: '7d' as const,
      overview: {
        activeDrivers: 18,
        activeDriversChangePct: 12,
        onlineDrivers: 12,
        onlineDriversPctOfActive: 66.7,
        ongoingRides: 4,
        ongoingRidesChangePct: 0,
        inFlightRiders: 4,
        completedRidesToday: 56,
        completedRidesYesterday: 50,
        completedRidesChangePct: 12,
        pendingVerifications: 3,
        pendingVerificationsChangePct: null,
        registeredDrivers: 120,
        calculatedAt: '2026-11-07T10:00:00.000Z',
      },
      financials: {
        platformRevenueToday: 1180,
        platformRevenueYesterday: 1000,
        platformRevenueChangePct: 18,
        rideCommissionToday: 1000,
        rideCommissionYesterday: 850,
        rideCommissionChangePct: 17.6,
        gstAmountToday: 180,
        gstAmountYesterday: 150,
        gstAmountChangePct: 20,
        gstRatePct: 18,
        grossRideValueToday: 8000,
        grossRideValueYesterday: 7000,
        grossRideValueChangePct: 14.3,
        driverRideCollectionsToday: 7000,
        driverRideCollectionsYesterday: 6150,
        driverRideCollectionsChangePct: 13.8,
        currency: 'INR',
        reportingTimeZone: 'Asia/Kolkata',
        calculatedAt: '2026-11-07T10:00:00.000Z',
      },
      financialAnalytics: {
        range: '7d' as const,
        platformRevenueTrend: [
          {
            date: 'Nov 07, 2026',
            dayOfWeek: 'Sat',
            dateKey: '2026-11-07',
            platformRevenue: 1180,
            rideCommission: 1000,
            gstAmount: 180,
          },
        ],
        grossRideValueTrend: [
          {
            date: 'Nov 07, 2026',
            dayOfWeek: 'Sat',
            dateKey: '2026-11-07',
            grossRideValue: 8000,
            ridesCount: 56,
          },
        ],
        reportingTimeZone: 'Asia/Kolkata',
        calculatedAt: '2026-11-07T10:00:00.000Z',
      },
      activities: [
        {
          id: 'act-1',
          type: 'RIDE_COMPLETED' as const,
          title: 'Ride Completed',
          description: 'Trip #ZR-5001 settled',
          actorName: 'Driver A',
          timestamp: '2026-11-07T09:30:00.000Z',
          timeAgoText: '30m ago',
        },
      ],
    }

    const model = buildDashboardExportModel(payload)
    assert.equal(model.fileBaseName, 'zaroorat-dashboard-report-2026-11-01_2026-11-07')
    assert.ok(model.financialRows.some((r) => r.label.includes('GST') && r.value.includes('180.00')))
    assert.ok(!model.financialRows.some((r) => r.label.toLowerCase().includes('subscription')))
    assert.ok(!model.financialRows.some((r) => r.label.toLowerCase().includes('platform fee')))

    const pdfResult = await exportDashboardPdf(payload, { download: false })
    assert.equal(pdfResult.fileName, 'zaroorat-dashboard-report-2026-11-01_2026-11-07.pdf')
    assert.ok(pdfResult.blob && pdfResult.blob.size > 1000)

    const excelResult = await exportDashboardExcel(payload, { download: false })
    assert.equal(excelResult.fileName, 'zaroorat-dashboard-report-2026-11-01_2026-11-07.xlsx')
    assert.ok(excelResult.blob && excelResult.blob.size > 1000)
  })
})

describe('DASH-05: LiveOperationsMapSection toggles cleanly without crashing', () => {
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    useAuthStore.setState({ user: testUser, token: 'tok', isAuthenticated: true })
  })

  afterEach(async () => {
    await act(async () => root.unmount())
    container.remove()
  })

  it('switches between Live Map, Heatmap, and Zones view modes via button click', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(
            MemoryRouter,
            null,
            createElement(LiveOperationsMapSection, { drivers: [], onlineCount: 0 }),
          ),
        ),
      )
    })

    const heatmapBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Heatmap'),
    )
    const zonesBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Zones'),
    )
    assert.ok(heatmapBtn)
    assert.ok(zonesBtn)

    await act(async () => {
      heatmapBtn.click()
    })
    assert.equal(heatmapBtn.getAttribute('aria-pressed'), 'true')

    await act(async () => {
      zonesBtn.click()
    })
    assert.equal(zonesBtn.getAttribute('aria-pressed'), 'true')
  })
})
