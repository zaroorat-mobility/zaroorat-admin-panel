import '../../dashboard/__tests__/dom-env'
import { describe, it, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { ToastProvider } from '@/shared/context/toast'
import { DriverRidesPerformanceTab } from '../components/DriverRidesPerformanceTab'
import { DriverRatingsReviewsTab } from '../components/DriverRatingsReviewsTab'
import type { DriverDetails } from '../types'

function testDriver(overrides?: Partial<DriverDetails>): DriverDetails {
  return {
    id: 'drv-1',
    applicationId: 'DRV_TEST_0001',
    driverCode: 'DRV_TEST_0001',
    driverName: 'Mohammad Farooq',
    mobileNumber: '+919419012345',
    vehicleType: 'cab',
    driverStatus: 'active',
    verificationStatus: 'VERIFIED',
    ratingAvg: 4.8,
    totalTrips: 320,
    walletBalance: 2000,
    joinedAt: '2026-10-10T04:27:32.000Z',
    isOnline: true,
    isSuspended: false,
    isBlocked: false,
    city: 'Srinagar',
    state: 'Jammu & Kashmir',
    createdAt: '2026-10-10T04:27:32.000Z',
    updatedAt: '2026-10-10T04:27:32.000Z',
    documents: [],
    timeline: [],
    auditLogs: [],
    ...overrides,
  }
}

let container: HTMLDivElement
let root: Root

const flush = () => act(async () => new Promise((r) => setTimeout(r, 0)))

describe('DriverRidesPerformanceTab', () => {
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

  it('renders honest zero and empty states when driver has no recorded rides or earnings', async () => {
    const driver = testDriver({ totalTrips: 0, ratingAvg: 0 })
    await act(async () => {
      root.render(
        createElement(
          ToastProvider,
          null,
          createElement(DriverRidesPerformanceTab, { driver }),
        ),
      )
    })
    await flush()

    const text = container.textContent || ''
    assert.ok(text.includes('Total Rides'), 'Should show Total Rides card')
    assert.ok(text.includes('Completed Rides'), 'Should show Completed Rides card')
    assert.ok(text.includes('Cancelled Rides'), 'Should show Cancelled Rides card')
    assert.ok(text.includes('Avg. Ride Duration'), 'Should show Avg Ride Duration card')
    assert.ok(text.includes('Total Distance'), 'Should show Total Distance card')
    assert.ok(text.includes('Driver Rating'), 'Should show Driver Rating card')
    assert.ok(text.includes('Ride Trends'), 'Should show Ride Trends section')
    assert.ok(text.includes('Service-wise Rides'), 'Should show Service-wise Rides distribution')
    assert.ok(text.includes('Recent Rides'), 'Should show Recent Rides table')
    assert.ok(text.includes('Earnings Overview (Driver)'), 'Should show Driver Earnings overview')
    assert.ok(text.includes('No rides recorded for this driver yet.'), 'Shows honest empty table state')
    assert.ok(!text.includes('RID_123456'), 'Must not render fake ride RID_123456')
    assert.ok(!text.includes('18,450'), 'Must not render fake earnings 18,450')
    assert.ok(!text.includes('1,248 km'), 'Must not render fake distance 1,248 km')
  })

  it('displays driver performance metrics and ride details modal from real recentRides', async () => {
    const driver = testDriver({
      totalTrips: 150,
      earningsMonth: 4200,
      recentRides: [
        {
          id: 'real-ride-1',
          dateTime: '20 Nov 2026, 09:00 AM',
          rideId: 'RID_REAL_901',
          service: 'Cab',
          pickupLocation: 'Lal Chowk',
          dropLocation: 'Airport',
          fare: '₹320.00',
          distanceKm: 10.5,
          durationMin: 24,
          status: 'Completed',
          riderName: 'Test Passenger',
          paymentMethod: 'UPI',
        },
      ],
    })
    await act(async () => {
      root.render(
        createElement(
          ToastProvider,
          null,
          createElement(DriverRidesPerformanceTab, { driver }),
        ),
      )
    })
    await flush()

    const text = container.textContent || ''
    assert.ok(text.includes('150'), 'Should reflect driver totalTrips of 150')
    assert.ok(text.includes('RID_REAL_901'), 'Should render real ride row')
    assert.ok(text.includes('4,200'), 'Should display recorded earningsMonth')
  })
})

describe('DriverRatingsReviewsTab', () => {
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

  it('renders empty states without sample placeholder reviews when none exist', async () => {
    const driver = testDriver({ ratingAvg: 0, recentReviews: [] })
    await act(async () => {
      root.render(
        createElement(
          ToastProvider,
          null,
          createElement(DriverRatingsReviewsTab, { driver }),
        ),
      )
    })
    await flush()

    const text = container.textContent || ''
    assert.ok(text.includes('Driver Rating'), 'Should show Driver Rating summary')
    assert.ok(text.includes('Rating Distribution'), 'Should show 5-Star Rating Distribution breakdown')
    assert.ok(text.includes('Category Performance'), 'Should show Category Performance scores')
    assert.ok(text.includes('Rider Behaviour'), 'Should show Rider Behaviour category')
    assert.ok(text.includes('Safe Driving'), 'Should show Safe Driving category')
    assert.ok(text.includes('Cleanliness'), 'Should show Cleanliness category')
    assert.ok(text.includes('Passenger Reviews & Feedback'), 'Should show Passenger Reviews & Feedback table')
    assert.ok(text.includes('No passenger reviews recorded yet.'), 'Shows honest empty table state')
    assert.ok(!text.includes('Aamir Farooq'), 'Must not render sample review author Aamir Farooq')
    assert.ok(!text.includes('4.9 / 5.0'), 'Must not render fake hardcoded category score 4.9 / 5.0')
  })

  it('opens custom review details popup modal when clicking View on a real review', async () => {
    const driver = testDriver({
      ratingAvg: 4.8,
      categoryScores: { behaviour: 4.9, driving: 4.8, punctuality: 4.7, cleanliness: 4.9 },
      recentReviews: [
        {
          id: 'rev-real-1',
          date: '2026-11-20T09:30:00Z',
          riderName: 'Sajad Bhat',
          score: 5,
          comment: 'Clean car and safe route.',
        },
      ],
    })
    await act(async () => {
      root.render(
        createElement(
          ToastProvider,
          null,
          createElement(DriverRatingsReviewsTab, { driver }),
        ),
      )
    })
    await flush()

    // Find the first View button
    const viewButtons = Array.from(container.querySelectorAll('button')).filter((b) =>
      b.textContent?.trim().includes('View'),
    )
    assert.ok(viewButtons.length > 0, 'Should have at least one View button in table')

    await act(async () => {
      viewButtons[0].click()
    })
    await flush()

    const text = container.textContent || ''
    assert.ok(text.includes('Review Details'), 'Modal should display Review Details header')
    assert.ok(text.includes('Passenger Feedback Quote'), 'Modal should display Passenger Feedback Quote')
    assert.ok(text.includes('Sajad Bhat'), 'Modal should render real reviewer name')
  })
})
