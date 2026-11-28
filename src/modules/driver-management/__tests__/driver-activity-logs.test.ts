import '../../dashboard/__tests__/dom-env'
import { describe, it, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { ToastProvider } from '@/shared/context/toast'
import { DriverActivityLogsTab } from '../components/DriverActivityLogsTab'
import type { DriverDetails } from '../types'

function testDriver(overrides?: Partial<DriverDetails>): DriverDetails {
  const timeline = Array.from({ length: 12 }, (_, idx) => ({
    id: `tl-${idx + 1}`,
    action: idx === 0 ? 'Application Approved' : idx === 1 ? 'Wallet Recharge' : `Ride Completed #${idx}`,
    actor: idx === 0 ? 'Admin User' : 'System',
    timestamp: `2026-10-${String(12 - idx).padStart(2, '0')}T10:00:00Z`,
    notes: idx === 1 ? '+ ₹500.00 manual credit' : `Event detail ${idx + 1}`,
  }))

  return {
    id: 'drv-1',
    applicationId: 'DRV_TEST_0001',
    driverCode: 'DRV_TEST_0001',
    driverName: 'Ramesh Kumar',
    mobileNumber: '+919800000001',
    vehicleType: 'cab',
    driverStatus: 'active',
    verificationStatus: 'VERIFIED',
    ratingAvg: 4.8,
    totalTrips: 142,
    walletBalance: 2000,
    joinedAt: '2026-10-10T04:27:32.000Z',
    isOnline: true,
    isSuspended: false,
    isBlocked: false,
    createdAt: '2026-10-10T04:27:32.000Z',
    updatedAt: '2026-10-10T04:27:32.000Z',
    documents: [],
    timeline,
    auditLogs: [],
    ...overrides,
  }
}

let container: HTMLDivElement
let root: Root

const flush = () => act(async () => new Promise((r) => setTimeout(r, 0)))

describe('DriverActivityLogsTab', () => {
  beforeEach(() => {
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(async () => {
    await act(async () => {
      root.unmount()
    })
    container.remove()
  })

  it('renders table headers, title, and export action matching design', async () => {
    const driver = testDriver()
    await act(async () => {
      root.render(
        createElement(
          ToastProvider,
          null,
          createElement(DriverActivityLogsTab, { driver }),
        ),
      )
    })
    await flush()

    const text = container.textContent || ''
    assert.ok(text.includes('Activity Logs'), 'renders main title')
    assert.ok(
      text.includes('Complete history of actions, changes, and important events'),
      'renders subtitle',
    )
    assert.ok(text.includes('Export Logs'), 'renders Export Logs button')

    // Table columns
    assert.ok(text.includes('Date & Time'), 'has Date & Time column')
    assert.ok(text.includes('Category'), 'has Category column')
    assert.ok(text.includes('Event / Action'), 'has Event / Action column')
    assert.ok(text.includes('Details'), 'has Details column')
    assert.ok(text.includes('Performed By'), 'has Performed By column')
    assert.ok(text.includes('Actions'), 'has Actions column')
  })

  it('renders activity records from real driver timeline events', async () => {
    const driver = testDriver()
    await act(async () => {
      root.render(
        createElement(
          ToastProvider,
          null,
          createElement(DriverActivityLogsTab, { driver }),
        ),
      )
    })
    await flush()

    const text = container.textContent || ''
    assert.ok(text.includes('Application Approved'), 'includes Application Approved')
    assert.ok(text.includes('Wallet Recharge'), 'includes Wallet Recharge')
    assert.ok(text.includes('12 events logged for this driver'), 'reflects exact timeline length')
    assert.ok(!text.includes('Auto Monthly Plan'), 'never renders fake Auto Monthly Plan')
    assert.ok(!text.includes('RID_123456 completed'), 'never renders fake RID_123456')
  })

  it('never injects mock activities or KPI numbers for drv-1 when timeline is empty', async () => {
    const emptyDriver = testDriver({ timeline: [], totalTrips: 142 })
    await act(async () => {
      root.render(
        createElement(
          ToastProvider,
          null,
          createElement(DriverActivityLogsTab, { driver: emptyDriver }),
        ),
      )
    })
    await flush()

    const text = container.textContent || ''
    assert.ok(text.includes('Quick Actions'), 'renders Quick Actions sidebar')
    assert.ok(text.includes('Total Activities'), 'renders Total Activities KPI')
    assert.ok(text.includes('Driver Profile Created'), 'shows profile creation record')
    assert.ok(text.includes('1 events logged for this driver'), 'reports real 1 activity count')
    assert.ok(!text.includes('Auto Monthly Plan'), 'never renders mock subscription')
    assert.ok(!text.includes('+ ₹2,000.00'), 'never renders mock recharge amount')
    assert.ok(!text.includes('+20% vs previous 30 days'), 'never renders hardcoded KPI delta')
  })

  it('opens details modal when clicking View', async () => {
    const driver = testDriver()
    await act(async () => {
      root.render(
        createElement(
          ToastProvider,
          null,
          createElement(DriverActivityLogsTab, { driver }),
        ),
      )
    })
    await flush()

    // Find the first "View" button in the table
    const viewButtons = Array.from(container.querySelectorAll('button')).filter((b) =>
      b.textContent?.includes('View'),
    )
    assert.ok(viewButtons.length > 0, 'found at least one View button')

    await act(async () => {
      viewButtons[0].click()
    })
    await flush()

    const bodyText = document.body.textContent || ''
    assert.ok(
      bodyText.includes('Activity Log Details'),
      'modal opened with Activity Log Details title',
    )
    assert.ok(
      bodyText.includes('Copy Details'),
      'modal contains Copy Details button',
    )
  })

  it('calculates and renders dynamic pagination without hardcoded numbers', async () => {
    const driver = testDriver()
    await act(async () => {
      root.render(
        createElement(
          ToastProvider,
          null,
          createElement(DriverActivityLogsTab, { driver }),
        ),
      )
    })
    await flush()

    const text = container.textContent || ''
    // Total default activities is 12, with 10/page default:
    // It should say "Showing 1 to 10 of 12 records"
    assert.ok(
      text.includes('Showing 1 to 10 of 12 records'),
      'renders dynamic showing 1 to 10 of 12 records',
    )
    // It should NOT have hardcoded 142 records or hardcoded page 15
    assert.ok(!text.includes('142 records'), 'does NOT have hardcoded 142 records')
    assert.ok(!text.includes('...'), 'does NOT show ellipsis when only 2 pages exist')
  })

  it('strictly displays activities and metrics for real driver without system-wide fake logs', async () => {
    const pendingDriver: DriverDetails = {
      ...testDriver(),
      id: 'drv-pending-99',
      driverName: 'Mir Saqib',
      driverStatus: 'pending',
      totalTrips: 0,
      walletBalance: 0,
      documents: [],
      timeline: [
        {
          id: 'tl-1',
          action: 'Driver Profile Created',
          actor: 'System',
          timestamp: '2026-10-10T09:57:00Z',
          isSystem: true,
        },
        {
          id: 'tl-2',
          action: 'Driver Resubmission Requested',
          actor: 'Admin User',
          timestamp: '2026-10-14T23:56:00Z',
          notes: 'Document is expired',
        },
        {
          id: 'tl-3',
          action: 'Driver Verification Approved',
          actor: 'Admin User',
          timestamp: '2026-10-15T00:26:00Z',
          notes: 'Application approved',
        },
      ],
    }

    await act(async () => {
      root.render(
        createElement(
          ToastProvider,
          null,
          createElement(DriverActivityLogsTab, { driver: pendingDriver }),
        ),
      )
    })
    await flush()

    const text = container.textContent || ''
    // Must contain this driver's actual events
    assert.ok(text.includes('Driver Profile Created'), 'has Driver Profile Created')
    assert.ok(text.includes('Driver Resubmission Requested'), 'has Driver Resubmission Requested')
    assert.ok(text.includes('Driver Verification Approved'), 'has Driver Verification Approved')

    // Must NOT contain fake rides or subscriptions from other drivers
    assert.ok(!text.includes('RID_123456 completed'), 'does not contain fake completed ride RID_123456')
    assert.ok(!text.includes('Auto Monthly Plan'), 'does not contain fake subscription Auto Monthly Plan')

    // Total activities must be 3, ride activities must be 0
    assert.ok(text.includes('3 events logged for this driver'), 'displays 3 events logged for this driver')
    assert.ok(text.includes('0 completed trips'), 'displays 0 completed trips')
    assert.ok(text.includes('3 Events'), 'sidebar shows 3 Events badge')
  })
})
