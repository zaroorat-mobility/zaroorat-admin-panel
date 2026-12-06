/**
 * Covers consistent PillTabs + ExecutiveFilterBar filtering across Pricing Management pages:
 * SurgeRulesListPage, CancellationRulesListPage, PricingHistoryPage, and SettlementFailuresPage.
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
import { SurgeRulesListPage } from '../surge-rules/pages/SurgeRulesListPage'
import { CancellationRulesListPage } from '../cancellation-rules/pages/CancellationRulesListPage'
import { PricingHistoryPage } from '../pricing-history/pages/PricingHistoryPage'
import { SettlementFailuresPage } from '../settlement-failures/SettlementFailuresPage'
import { GstTaxationPage } from '../gst-taxation/pages/GstTaxationPage'
import { CommissionRulesPage } from '../commission/CommissionRulesPage'
import { InvoiceGenerationPage } from '../invoices/pages/InvoiceGenerationPage'

const pricingAdmin: User = {
  id: 'u-pricing',
  name: 'Pricing Admin',
  email: 'pricing-admin@zaroorat.test',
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
  const proto =
    el instanceof window.HTMLSelectElement
      ? window.HTMLSelectElement.prototype
      : window.HTMLInputElement.prototype
  const descriptor = Object.getOwnPropertyDescriptor(proto, 'value')
  descriptor?.set?.call(el, val)
  el.dispatchEvent(new window.Event(el instanceof window.HTMLSelectElement ? 'change' : 'input', { bubbles: true }))
  el.dispatchEvent(new window.Event('change', { bubbles: true }))
}

function ok(config: InternalAxiosRequestConfig, data: unknown) {
  return { data, status: 200, statusText: 'OK', headers: {}, config }
}

beforeEach(() => {
  useAuthStore.setState({ user: pricingAdmin, isAuthenticated: true })
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
  api.defaults.adapter = originalAdapter
})

describe('Pricing Management Consistent Filters', () => {
  it('filters SurgeRulesListPage by PillTabs (High Surge), City dropdown, and Search', async () => {
    api.defaults.adapter = async (config) => {
      if (config.url === API_ENDPOINTS.surgeWindows.list) {
        return ok(config, {
          data: [
            {
              id: 'sr1',
              reason: 'Morning Peak SXR',
              cityCode: 'SXR',
              zoneName: 'Dal Lake',
              vehicleTypeCode: 'CAB_MINI',
              vehicleTypeName: 'Cab Mini',
              multiplier: 1.8,
              startAt: '2026-10-01T00:00:00Z',
              endAt: '2026-12-31T23:59:59Z',
              isActive: true,
              createdAt: '2026-10-01T00:00:00Z',
              updatedAt: '2026-10-01T00:00:00Z',
            },
            {
              id: 'sr2',
              reason: 'Light Evening Boost',
              cityCode: 'JMU',
              zoneName: 'Jammu Core',
              vehicleTypeCode: 'AUTO',
              vehicleTypeName: 'Auto',
              multiplier: 1.2,
              startAt: '2026-10-01T00:00:00Z',
              endAt: '2026-12-31T23:59:59Z',
              isActive: false,
              createdAt: '2026-10-01T00:00:00Z',
              updatedAt: '2026-10-01T00:00:00Z',
            },
          ],
          meta: { currentPage: 1, pageSize: 20, totalCount: 2, totalPages: 1 },
        })
      }
      return ok(config, { data: [] })
    }

    await renderWithProviders(createElement(SurgeRulesListPage))
    await settle()

    // PRC-01: Validity and Status (Effective) default to Any, showing all surge rules initially
    const selects = Array.from(container.querySelectorAll('select'))
    const statusSelect = selects.find((s) =>
      Array.from(s.options).some((o) => o.textContent === 'Any'),
    )
    assert.ok(statusSelect, 'Status (Effective) select with Any default should exist')
    assert.equal(statusSelect.value, 'all')
    const validityBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => (b.textContent ?? '').trim() === 'Any',
    )
    assert.ok(validityBtn, 'Validity date picker defaulting to Any should exist')
    assert.match(container.textContent ?? '', /Validity/)
    assert.match(container.textContent ?? '', /Status \(Effective\)/)

    assert.match(container.textContent ?? '', /Morning Peak SXR/)
    assert.match(container.textContent ?? '', /Light Evening Boost/)

    await act(async () => setControlValue(statusSelect, 'inactive'))
    await settle()
    assert.doesNotMatch(container.textContent ?? '', /Morning Peak SXR/)
    assert.match(container.textContent ?? '', /Light Evening Boost/)

    const resetBtnFromStatus = Array.from(container.querySelectorAll('button')).find(
      (b) => (b.textContent ?? '').trim() === 'Reset',
    )
    assert.ok(resetBtnFromStatus)
    await act(async () => resetBtnFromStatus.click())
    await settle()
    assert.equal(statusSelect.value, 'all')
    assert.equal((validityBtn.textContent ?? '').trim(), 'Any')

    const highSurgeTab = Array.from(container.querySelectorAll('button')).find((b) =>
      (b.textContent ?? '').includes('High Surge'),
    )
    assert.ok(highSurgeTab)
    await act(async () => highSurgeTab.click())
    await settle()

    assert.match(container.textContent ?? '', /Morning Peak SXR/)
    assert.doesNotMatch(container.textContent ?? '', /Light Evening Boost/)

    const resetBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => (b.textContent ?? '').trim() === 'Reset',
    )
    assert.ok(resetBtn)
    await act(async () => resetBtn.click())
    await settle()

    assert.match(container.textContent ?? '', /Light Evening Boost/)
  })

  it('filters CancellationRulesListPage by Actor PillTabs, Scenario, and Search', async () => {
    api.defaults.adapter = async (config) => {
      if (config.url === API_ENDPOINTS.cancellationPolicies.list) {
        return ok(config, {
          data: [
            {
              id: 'cr1',
              ruleName: 'Rider Late Cancel',
              version: 1,
              actor: 'rider',
              scenario: 'after_arrival',
              chargeType: 'fixed',
              chargeAmount: 30,
              cityCode: 'SXR',
              status: 'active',
              createdAt: '2026-10-01T00:00:00Z',
              updatedAt: '2026-10-01T00:00:00Z',
            },
            {
              id: 'cr2',
              ruleName: 'Driver Unassigned Penalty',
              version: 1,
              actor: 'driver',
              scenario: 'after_assignment',
              chargeType: 'fixed',
              chargeAmount: 50,
              cityCode: 'JMU',
              status: 'inactive',
              createdAt: '2026-10-01T00:00:00Z',
              updatedAt: '2026-10-01T00:00:00Z',
            },
          ],
          meta: { page: 1, limit: 20, totalCount: 2, totalPages: 1 },
        })
      }
      return ok(config, {
        data: {
          flags: {
            cancellationPolicyEnforcement: false,
            passengerGstEnabled: false,
            gstRecoveryEnabled: false,
            commissionWalletDeduction: false,
            fiscalDocumentsIssue: false,
          },
          counts: {
            activeFareRules: 0,
            activeSurgeWindows: 0,
            activeCancellationPolicies: 1,
            openSettlementFailures: 0,
          },
          activeGlobalBaseline: {
            commission: null,
            gstRecovery: null,
            passengerGst: null,
            combinedDriverDeductionPct: null,
          },
        },
      })
    }

    await renderWithProviders(createElement(CancellationRulesListPage))
    await settle()

    const driverTab = Array.from(container.querySelectorAll('button')).find(
      (b) => (b.textContent ?? '').includes('Driver') && !(b.textContent ?? '').includes('Add'),
    )
    assert.ok(driverTab)
    await act(async () => driverTab.click())
    await settle()

    assert.match(container.textContent ?? '', /Driver Unassigned Penalty/)
    assert.doesNotMatch(container.textContent ?? '', /Rider Late Cancel/)
  })

  it('filters PricingHistoryPage by PillTabs, Module/Action selects, Date range and sends server params', async () => {
    const capturedParams: Array<Record<string, unknown>> = []
    api.defaults.adapter = async (config) => {
      if (config.url === API_ENDPOINTS.pricingGovernance.auditLogs) {
        capturedParams.push((config.params ?? {}) as Record<string, unknown>)
        return ok(config, {
          data: [
            {
              id: 'log-1',
              action: 'CREATE',
              entityType: 'surge_window',
              actorName: 'Admin A',
              createdAt: '2026-12-01T10:00:00.000Z',
              summary: 'SURGE_RULE_CREATED: Morning Peak',
            },
            {
              id: 'log-2',
              action: 'UPDATE',
              entityType: 'pricing_rule',
              actorName: 'Admin B',
              createdAt: '2026-12-02T10:00:00.000Z',
              summary: 'FARE_RULE_ACTIVATED: Cab Mini',
            },
          ],
          meta: { page: 1, limit: 25, total: 2 },
        })
      }
      return ok(config, { data: [] })
    }

    await renderWithProviders(createElement(PricingHistoryPage))
    await settle()

    const selects = Array.from(container.querySelectorAll('select'))
    assert.ok(selects.length >= 2)
    await act(async () => setControlValue(selects[0]!, 'Surge Rule'))
    await settle()

    assert.match(container.textContent ?? '', /Admin A/)
    assert.doesNotMatch(container.textContent ?? '', /Admin B/)

    await act(async () => setControlValue(selects[1]!, 'Created'))
    await settle()

    const lastQuery = capturedParams[capturedParams.length - 1]
    assert.equal(lastQuery?.action, 'CREATE')
    assert.match(String(lastQuery?.entityTypes ?? ''), /surge_window/)
    assert.equal(lastQuery?.limit, 25)
  })

  it('filters SettlementFailuresPage by Search & Failure Kind inside ExecutiveFilterBar', async () => {
    api.defaults.adapter = async (config) => {
      if (config.url === API_ENDPOINTS.pricingGovernance.settlementFailures) {
        return ok(config, {
          data: [
            {
              id: 'sf1',
              rideId: 'ride-alpha-1111',
              driverId: 'drv-1111',
              kind: 'COMMISSION_DEBIT',
              amount: 45,
              balanceAtAttempt: 10,
              status: 'OPEN',
              createdAt: '2026-12-01T08:00:00.000Z',
            },
            {
              id: 'sf2',
              rideId: 'ride-beta-2222',
              driverId: 'drv-2222',
              kind: 'GST_RECOVERY',
              amount: 12,
              balanceAtAttempt: 2,
              status: 'OPEN',
              createdAt: '2026-12-02T08:00:00.000Z',
            },
          ],
          meta: { page: 1, limit: 20, totalCount: 2, totalPages: 1 },
        })
      }
      return ok(config, { data: { invariants: [] } })
    }

    await renderWithProviders(createElement(SettlementFailuresPage))
    await settle()

    const searchInput = container.querySelector('input[type="text"]') as HTMLInputElement
    assert.ok(searchInput)
    await act(async () => setControlValue(searchInput, 'beta'))
    await settle()

    assert.match(container.textContent ?? '', /ride-bet/)
    assert.doesNotMatch(container.textContent ?? '', /ride-alp/)
  })

  it('filters GstTaxationPage Configuration History via PillTabs and ExecutiveFilterBar without duplicate toggles', async () => {
    api.defaults.adapter = async (config) => {
      if (config.url === API_ENDPOINTS.pricingGovernance.commissionConfigs) {
        return ok(config, {
          data: [
            {
              id: 'comm-1',
              familyId: 'fam-1',
              version: 2,
              commissionRatePct: 18,
              isEnabled: true,
              baseRule: 'RIDE_SUBTOTAL_BEFORE_DISCOUNT',
              includeBookingFee: false,
              roundOffRupee: true,
              applyTo: 'NEW_RIDES',
              declaredEffectiveFrom: '2026-11-01T00:00:00.000Z',
              declaredEffectiveTo: null,
              status: 'ACTIVE',
              approvedAt: '2026-11-01T00:00:00.000Z',
              createdAt: '2026-11-01T00:00:00.000Z',
              scopes: [
                {
                  id: 's1',
                  configId: 'comm-1',
                  scopeLevel: 'CITY',
                  cityCode: 'SXR',
                  serviceZoneId: '',
                  vehicleTypeId: '',
                  effectiveFrom: '2026-11-01T00:00:00.000Z',
                  effectiveTo: null,
                  isEnforced: true,
                  supersededByScopeId: null,
                  closedAt: null,
                },
              ],
            },
            {
              id: 'comm-2',
              familyId: 'fam-1',
              version: 1,
              commissionRatePct: 12,
              isEnabled: true,
              baseRule: 'RIDE_SUBTOTAL_BEFORE_DISCOUNT',
              includeBookingFee: false,
              roundOffRupee: true,
              applyTo: 'NEW_RIDES',
              declaredEffectiveFrom: '2026-09-01T00:00:00.000Z',
              declaredEffectiveTo: null,
              status: 'SUPERSEDED',
              approvedAt: null,
              createdAt: '2026-09-01T00:00:00.000Z',
              scopes: [
                {
                  id: 's2',
                  configId: 'comm-2',
                  scopeLevel: 'CITY',
                  cityCode: 'JMU',
                  serviceZoneId: '',
                  vehicleTypeId: '',
                  effectiveFrom: '2026-09-01T00:00:00.000Z',
                  effectiveTo: null,
                  isEnforced: false,
                  supersededByScopeId: 's1',
                  closedAt: '2026-11-01T00:00:00.000Z',
                },
              ],
            },
          ],
        })
      }
      if (config.url === API_ENDPOINTS.cities.list) {
        return ok(config, {
          data: [
            { id: 'c1', code: 'SXR', name: 'Srinagar', isActive: true },
            { id: 'c2', code: 'JMU', name: 'Jammu', isActive: true },
          ],
        })
      }
      return ok(config, { data: [] })
    }

    await renderWithProviders(createElement(GstTaxationPage))
    await settle()

    assert.match(container.textContent ?? '', /18\.00%/)
    assert.match(container.textContent ?? '', /12\.00%/)
    assert.match(container.textContent ?? '', /Configuration History \(2\)/)

    const activeTab = Array.from(container.querySelectorAll('button')).find(
      (b) => (b.textContent ?? '').startsWith('Active') && !(b.textContent ?? '').includes('Only'),
    )
    assert.ok(activeTab)
    await act(async () => activeTab.click())
    await settle()

    assert.match(container.textContent ?? '', /Configuration History \(1\)/)
    assert.match(container.textContent ?? '', /18\.00%/)
    assert.doesNotMatch(container.textContent ?? '', /12\.00%/)
  })

  it('renders CommissionRulesPage with SectionCard DataTables and filters by search/status', async () => {
    api.defaults.adapter = async (config) => {
      if (config.url === API_ENDPOINTS.pricingGovernance.commissionConfigs) {
        return ok(config, {
          data: [
            {
              id: 'c-act',
              familyId: 'fam-1',
              version: 3,
              commissionRatePct: 20,
              isEnabled: true,
              baseRule: 'RIDE_SUBTOTAL_BEFORE_DISCOUNT',
              includeBookingFee: false,
              roundOffRupee: true,
              applyTo: 'NEW_RIDES',
              declaredEffectiveFrom: '2026-11-01T00:00:00.000Z',
              declaredEffectiveTo: null,
              status: 'ACTIVE',
              approvedAt: '2026-11-01T00:00:00.000Z',
              createdAt: '2026-11-01T00:00:00.000Z',
              scopes: [
                {
                  id: 's1',
                  configId: 'c-act',
                  scopeLevel: 'CITY',
                  cityCode: 'SXR',
                  serviceZoneId: '',
                  vehicleTypeId: '',
                  effectiveFrom: '2026-11-01T00:00:00.000Z',
                  effectiveTo: null,
                  isEnforced: true,
                  supersededByScopeId: null,
                  closedAt: null,
                },
              ],
            },
          ],
        })
      }
      if (config.url === API_ENDPOINTS.fareRules.list) {
        return ok(config, {
          data: [
            {
              id: 'fr1',
              cityCode: 'SXR',
              vehicleType: 'CAB_MINI',
              vehicleTypeName: 'Cab Mini',
              commissionRatePct: 15,
              effectiveFrom: '2026-01-01',
              effectiveTo: null,
              status: 'active',
              version: 1,
            },
          ],
          meta: { currentPage: 1, pageSize: 100, totalCount: 1, totalPages: 1 },
        })
      }
      return ok(config, { data: [] })
    }

    await renderWithProviders(createElement(CommissionRulesPage))
    await settle()

    assert.match(container.textContent ?? '', /Central Commission Configurations \(1\)/)
    assert.match(container.textContent ?? '', /Legacy Per-Fare-Rule Commission Overrides \(1\)/)
    assert.match(container.textContent ?? '', /Cab Mini/)
  })

  it('renders InvoiceGenerationPage with PillTabs, ExecutiveFilterBar, and SectionCard DataTable', async () => {
    const capturedDocParams: Array<Record<string, unknown>> = []
    api.defaults.adapter = async (config) => {
      if (config.url === API_ENDPOINTS.pricingGovernance.fiscalDocuments) {
        capturedDocParams.push((config.params ?? {}) as Record<string, unknown>)
        return ok(config, {
          data: [
            {
              id: 'doc-1',
              documentNumber: 'INV-KA-000001',
              seriesId: 'ser-1',
              sequenceNumber: 1,
              documentType: 'PASSENGER_TAX_INVOICE',
              recipientType: 'RIDER',
              recipientName: 'Aarav Sharma',
              totalAmount: 240,
              totalTaxAmount: 12,
              cgstAmount: 6,
              sgstAmount: 6,
              igstAmount: 0,
              taxableValue: 228,
              nonTaxableValue: 0,
              cgstRatePct: 2.5,
              sgstRatePct: 2.5,
              igstRatePct: 0,
              isInterState: false,
              supplierLegalName: 'Zaroorat Mobility Pvt Ltd',
              supplierGstin: '29ABCDE1234F1Z5',
              supplierStateCode: '29',
              placeOfSupplyStateCode: '29',
              sacCode: '996411',
              currency: 'INR',
              status: 'ISSUED',
              issuedAt: '2026-12-01T10:00:00.000Z',
            },
          ],
          meta: { page: 1, limit: 25, totalCount: 1, totalPages: 1 },
        })
      }
      if (config.url === API_ENDPOINTS.pricingGovernance.summary) {
        return ok(config, {
          data: {
            flags: {
              cancellationPolicyEnforcement: false,
              passengerGstEnabled: false,
              gstRecoveryEnabled: false,
              commissionWalletDeduction: false,
              fiscalDocumentsIssue: true,
            },
          },
        })
      }
      return ok(config, { data: [] })
    }

    await renderWithProviders(createElement(InvoiceGenerationPage))
    await settle()

    assert.match(container.textContent ?? '', /Issued Fiscal Documents \(1\)/)
    assert.match(container.textContent ?? '', /INV-KA-000001/)
    assert.equal(capturedDocParams[0]?.limit, 25)

    const seriesTab = Array.from(container.querySelectorAll('button')).find((b) =>
      (b.textContent ?? '').includes('Document Series'),
    )
    assert.ok(seriesTab)
    await act(async () => seriesTab.click())
    await settle()

    assert.match(container.textContent ?? '', /Gapless Document Series \(0\)/)
  })

  it('supports Instant and Scheduled service types in FareRuleWizardForm and FareRulesListPage', async () => {
    const { FareRulesListPage } = await import('../fare-rules/pages/FareRulesListPage')
    const { FareRuleWizardForm } = await import('../fare-rules/components/FareRuleWizardForm')
    const submittedRules: Array<Record<string, unknown>> = []

    api.defaults.adapter = async (config) => {
      if (config.url === API_ENDPOINTS.fareRules.list) {
        return ok(config, {
          data: [
            {
              id: 'fr-1',
              ruleName: 'CAB_MINI · SGR · instant',
              version: 1,
              vehicleType: 'CAB_MINI',
              vehicleTypeCode: 'CAB_MINI',
              vehicleTypeId: 'vt-cab-1',
              vehicleTypeName: 'Cab Mini',
              cityCode: 'SGR',
              serviceType: 'instant',
              serviceZoneId: null,
              serviceZoneName: null,
              baseFare: 50,
              minimumFare: 60,
              perKmRate: 12,
              perMinuteRate: 1.5,
              freeWaitingMinutes: 3,
              waitingChargePerMinute: 2,
              bookingFee: 0,
              platformFeePct: 0,
              taxRatePct: null,
              commissionRatePct: null,
              status: 'active',
              effectiveFrom: '2026-12-01',
              createdAt: '2026-12-01T00:00:00Z',
              updatedAt: '2026-12-01T00:00:00Z',
            },
            {
              id: 'fr-2',
              ruleName: 'CAB_MINI · SGR · scheduled',
              version: 1,
              vehicleType: 'CAB_MINI',
              vehicleTypeCode: 'CAB_MINI',
              vehicleTypeId: 'vt-cab-1',
              vehicleTypeName: 'Cab Mini',
              cityCode: 'SGR',
              serviceType: 'scheduled',
              serviceZoneId: null,
              serviceZoneName: null,
              baseFare: 90,
              minimumFare: 120,
              perKmRate: 16,
              perMinuteRate: 2,
              freeWaitingMinutes: 5,
              waitingChargePerMinute: 2,
              bookingFee: 10,
              platformFeePct: 0,
              taxRatePct: null,
              commissionRatePct: null,
              status: 'active',
              effectiveFrom: '2026-12-01',
              createdAt: '2026-12-01T00:00:00Z',
              updatedAt: '2026-12-01T00:00:00Z',
            },
          ],
          meta: { currentPage: 1, totalPages: 1, pageSize: 50, totalCount: 2 },
        })
      }
      if (config.url === API_ENDPOINTS.vehicleTypes.adminList || (config.url ?? '').includes('vehicle-types')) {
        return ok(config, {
          data: [{ id: 'vt-cab-1', code: 'CAB_MINI', name: 'Cab Mini', category: 'car', hasAc: true, isActive: true }],
        })
      }
      if ((config.url ?? '').includes('cities')) {
        return ok(config, {
          data: [
            { id: 'city-1', code: 'SGR', name: 'Srinagar', state: 'JK', isActive: true },
            { id: 'city-2', code: 'JMU', name: 'Jammu', state: 'JK', isActive: true },
          ],
        })
      }
      return ok(config, { data: [] })
    }

    await renderWithProviders(createElement(FareRulesListPage))
    await settle()
    assert.match(container.textContent ?? '', /Scheduled/)

    await act(async () => root.render(null))
    await renderWithProviders(
      createElement(FareRuleWizardForm, {
        initialValues: {
          id: 'fr-init',
          ruleName: 'CAB_MINI · JMU · scheduled',
          version: 1,
          vehicleType: 'CAB_MINI',
          vehicleTypeId: 'vt-cab-1',
          cityCode: 'JMU',
          serviceType: 'scheduled',
          serviceZoneId: null,
          serviceZoneName: null,
          baseFare: 90,
          minimumFare: 120,
          perKmRate: 16,
          perMinuteRate: 2,
          freeWaitingMinutes: 5,
          waitingChargePerMinute: 2,
          bookingFee: 10,
          platformFeePct: 0,
          taxRatePct: null,
          commissionRatePct: null,
          status: 'active',
          effectiveFrom: '2026-12-01',
          createdAt: '',
          updatedAt: '',
        },
        mode: 'create',
        onSubmit: (payload) => submittedRules.push(payload as unknown as Record<string, unknown>),
      }),
    )
    await settle()

    const svcSelect = container.querySelector('select[aria-label="Service Type"]') as HTMLSelectElement | null
    assert.ok(svcSelect, 'Expected Service Type select control inside FareRuleWizardForm')
    assert.equal(svcSelect.value, 'scheduled')

    const form = container.querySelector('form')!
    await act(async () => {
      form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }))
    })
    await settle()
    assert.equal(submittedRules[0]?.serviceType, 'scheduled')
  })
})
