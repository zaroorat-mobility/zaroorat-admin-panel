/**
 * Verifies DRV-08 on DriverDetailsPage: Subscription tabs, cards, banners, and plan
 * controls are removed while preserving Commission Wallet and historical activity records.
 */
import '../../dashboard/__tests__/dom-env'
import { describe, it, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import type { InternalAxiosRequestConfig } from 'axios'
import { api } from '@/infrastructure/api'
import { useAuthStore, type User } from '@/store/auth.store'
import { ToastProvider } from '@/shared/context/toast'
import { DriverDetailsPage } from '../pages/drivers/DriverDetailsPage'

const admin: User = {
  id: 'u-admin',
  name: 'Ops Admin',
  email: 'ops@zaroorat.test',
  role: 'admin',
  roles: ['admin'],
  permissions: ['drivers:read', 'drivers:write', 'drivers:verify'],
}

function driver(extra: Record<string, unknown> = {}) {
  return {
    id: 'drv-1',
    applicationId: 'DRV_TEST_0001',
    driverCode: 'DRV_TEST_0001',
    driverName: 'Historical Driver',
    mobileNumber: '+919800000001',
    vehicleType: 'cab',
    driverStatus: 'active',
    verificationStatus: 'VERIFIED',
    ratingAvg: 4.9,
    totalTrips: 12,
    walletBalance: 450,
    commissionWalletBalance: 450,
    commissionWallet: { balance: 450, currency: 'INR' },
    joinedAt: '2026-10-10T04:27:32.000Z',
    isOnline: false,
    isSuspended: false,
    isBlocked: false,
    createdAt: '2026-10-10T04:27:32.000Z',
    updatedAt: '2026-10-10T04:27:32.000Z',
    documents: [],
    timeline: [],
    auditLogs: [
      {
        action: 'APPROVED',
        operator: 'Ops Admin',
        timestamp: '2026-10-10T05:00:00.000Z',
        notes: 'Historical KYC approved',
      },
    ],
    ...extra,
  }
}

const originalAdapter = api.defaults.adapter
let fixture: ReturnType<typeof driver>
let container: HTMLDivElement
let root: Root

const flush = () => act(async () => new Promise((r) => setTimeout(r, 0)))
const settle = async () => {
  for (let i = 0; i < 10; i++) await flush()
}

async function render(extra: Record<string, unknown> = {}) {
  fixture = driver(extra)
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  await act(async () =>
    root.render(
      createElement(
        QueryClientProvider,
        { client },
        createElement(
          ToastProvider,
          null,
          createElement(
            MemoryRouter,
            { initialEntries: ['/driver-management/drivers/drv-1'] },
            createElement(
              Routes,
              null,
              createElement(Route, {
                path: '/driver-management/drivers/:id',
                element: createElement(DriverDetailsPage),
              }),
            ),
          ),
        ),
      ),
    ),
  )
  await settle()
}

const text = () => container.textContent ?? ''
const buttons = (label: string) =>
  [...container.querySelectorAll('button')].filter((b) => b.textContent?.trim() === label)

beforeEach(() => {
  api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    const ok = (data: unknown) => ({ data, status: 200, statusText: 'OK', headers: {}, config })
    if (config.url === '/admin/drivers/drv-1') return ok({ data: fixture })
    return ok({ data: [] })
  }
  useAuthStore.setState({ user: admin, token: 'token-1', isAuthenticated: true })
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})
afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
  api.defaults.adapter = originalAdapter
})

describe('DriverDetailsPage (DRV-08 Subscription removal & historical preservation)', () => {
  it('omits Subscription Plan tabs, banners, and Subscription & Plan card even when legacy data is present', async () => {
    await render({
      paymentModel: 'SUBSCRIPTION',
      subscription: { planName: 'Weekly Saver', status: 'ACTIVE' },
    })

    assert.equal(buttons('Subscription Plan').length, 0)
    assert.equal(buttons('Payment Model').length, 0)
    assert.ok(!text().includes('Subscription & Plan'))
    assert.ok(!text().includes('View Active Subscription'))
    assert.ok(!text().includes('Weekly Saver'))
    assert.ok(text().includes('Commission Wallet'))
    assert.ok(text().includes('Download Profile'))
  })

  it('keeps Commission Wallet & Activity Logs accessible and offers no plan assignment controls', async () => {
    await render({ paymentModel: 'COMMISSION' })
    assert.ok(buttons('Commission Wallet').length >= 1)
    assert.equal(buttons('Manage').length, 0)
    assert.equal(buttons('Change Plan').length, 0)
    assert.ok(!text().includes('Change Monetization Plan'))
  })
})
