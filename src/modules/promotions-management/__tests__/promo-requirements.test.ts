import '../../dashboard/__tests__/dom-env'
import { describe, it, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { useAuthStore, type User } from '@/store/auth.store'
import { PromotionFormPage } from '../promotions/pages/PromotionFormPage'
import { PromotionsListPage } from '../promotions/pages/PromotionsListPage'
import {
  BannerFormModal,
  BANNER_PLACEMENTS,
  BatchFormModal,
  formatSegmentRulesSummary,
  SegmentFormModal,
} from '../components/SegmentBatchBannerModals'
import { CampaignFormModal, PromotionDetailsModal } from '../components/PromotionModals'
import { CampaignsListPage } from '../campaigns/pages/CampaignsListPage'
import { AUDIT_ENTITY_LABELS, resolveAuditEntityRoute } from '@/modules/audit-log/components/AuditStatusPill'
import type { AudienceSegment, SegmentInput } from '../types'

const superAdminUser: User = {
  id: 'usr-super',
  name: 'Super Admin',
  email: 'super@zaroorat.test',
  role: 'system_admin',
  roles: ['system_admin'],
  permissions: ['campaigns:read', 'campaigns:write'],
}

const opsAdminUser: User = {
  id: 'usr-ops',
  name: 'Ops Admin',
  email: 'ops@zaroorat.test',
  role: 'admin',
  roles: ['admin'],
  permissions: ['campaigns:read', 'campaigns:write'],
}

describe('PROMO-01..05: Admin Panel UI & Audit Compliance', () => {
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    useAuthStore.getState().clearCredentials()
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

  it('PROMO-01 & PROMO-02: PromotionFormPage exposes manual code input and replaces First Ride Only with configurable eligible rides input', async () => {
    useAuthStore
      .getState()
      .setCredentials('token-1', superAdminUser, 'refresh-1', { rememberMe: false })
    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false, enabled: false } },
    })

    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client: qc },
          createElement(
            MemoryRouter,
            { initialEntries: ['/promotions-management/promotions/new'] },
            createElement(
              Routes,
              null,
              createElement(Route, {
                path: '/promotions-management/promotions/new',
                element: createElement(PromotionFormPage),
              }),
            ),
          ),
        ),
      )
    })

    const form = document.body.querySelector('form')
    assert.ok(form, 'PromotionFormModal should render inside a portaled custom modal form')
    const text = document.body.textContent ?? ''
    assert.ok(text.includes('Create Promotion Rule'), 'Custom modal header should display Create Promotion Rule')
    assert.ok(text.includes('Coupon Code'), 'Manual Coupon Code field should be rendered on create')
    assert.ok(
      !text.includes('Discount Preview') && !text.includes('Quick Info'),
      'Unnecessary simulated Discount Preview and Quick Info cards must be removed',
    )
    const numberInputs = Array.from(form.querySelectorAll('input[type="number"]')) as HTMLInputElement[]
    assert.ok(
      numberInputs.every((inp) => inp.value === ''),
      'Create form must not prefill arbitrary numeric defaults',
    )
    assert.ok(
      !text.includes('First Ride Only Restriction'),
      'Legacy First Ride Only toggle text must be removed',
    )
    assert.ok(
      text.includes('Limit by Number of Eligible Rides'),
      'Checkbox to enable configurable ride limit must be rendered',
    )

    const rideCheckbox = form.querySelector('#limit-eligible-rides-checkbox') as HTMLInputElement | null
    assert.ok(rideCheckbox, 'Ride limit checkbox should exist')
    await act(async () => {
      rideCheckbox.click()
    })

    const ridesInput = form.querySelector('#max-eligible-rides-input') as HTMLInputElement | null
    assert.ok(ridesInput, 'Positive integer eligible rides input should appear when checked')
    assert.equal(ridesInput.type, 'number')
    assert.equal(ridesInput.min, '1')
  })

  it('Custom Popup: clicking Create Promotion on PromotionsListPage opens PromotionFormModal in place', async () => {
    useAuthStore
      .getState()
      .setCredentials('token-popup', superAdminUser, 'refresh-popup', { rememberMe: false })
    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false, enabled: false } },
    })

    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client: qc },
          createElement(
            MemoryRouter,
            { initialEntries: ['/promotions-management/promotions'] },
            createElement(PromotionsListPage),
          ),
        ),
      )
    })

    assert.equal(
      document.body.querySelector('form'),
      null,
      'Modal form should stay closed before clicking Create Promotion',
    )

    const buttons = Array.from(container.querySelectorAll('button'))
    const createBtn = buttons.find((btn) => btn.textContent?.includes('Create Promotion'))
    assert.ok(createBtn, 'Create Promotion button should exist on PromotionsListPage')

    await act(async () => {
      createBtn.click()
    })

    const modalText = document.body.textContent ?? ''
    assert.ok(document.body.querySelector('form'), 'Clicking Create Promotion must open PromotionFormModal')
    assert.ok(modalText.includes('Create Promotion Rule'))
  })

  it('PROMO-03: PromotionFormPage warns and disables post-creation edits for non-SuperAdmin users', async () => {
    useAuthStore
      .getState()
      .setCredentials('token-2', opsAdminUser, 'refresh-2', { rememberMe: false })
    const promoId = '11111111-1111-4111-8111-111111111111'
    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false, enabled: false } },
    })
    qc.setQueryData(['promotions-management', 'promotion', promoId], {
      id: promoId,
      code: 'SAVE20',
      title: 'Save 20%',
      description: null,
      discountType: 'PERCENT',
      discountValue: 20,
      maxDiscount: 50,
      minFare: 100,
      applicableCity: null,
      applicableVehicleTypeId: null,
      firstRideOnly: false,
      maxEligibleRides: 3,
      usageLimitTotal: 100,
      usageLimitPerUser: 1,
      usedCount: 0,
      validFrom: '2026-12-01T00:00:00.000Z',
      validTo: '2027-01-01T00:00:00.000Z',
      isActive: true,
      status: 'active',
      createdAt: '2026-12-01T00:00:00.000Z',
    })

    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client: qc },
          createElement(
            MemoryRouter,
            { initialEntries: [`/promotions-management/promotions/${promoId}/edit`] },
            createElement(
              Routes,
              null,
              createElement(Route, {
                path: '/promotions-management/promotions/:id/edit',
                element: createElement(PromotionFormPage),
              }),
            ),
          ),
        ),
      )
    })

    const text = document.body.textContent ?? ''
    assert.ok(
      text.includes('SuperAdmin (`system_admin`) permissions are required'),
      'Non-SuperAdmin should see SuperAdmin enforcement banner in edit mode',
    )
    const submitBtn = document.body.querySelector('button[type="submit"]') as HTMLButtonElement | null
    assert.equal(submitBtn?.disabled, true)
  })

  it('PROMO-02 & PROMO-04: SegmentFormModal preserves userIds on edit and supports maxEligibleRides', async () => {
    const existingSegment: AudienceSegment = {
      id: 'seg-1',
      code: 'VIP3RIDES',
      name: 'VIP First 3 Rides',
      description: 'Targeted riders',
      rules: {
        cityCodes: ['DEL'],
        maxEligibleRides: 3,
        userIds: ['user-a', 'user-b'],
      },
      estimatedSize: 2,
      isDynamic: true,
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
    }

    assert.match(formatSegmentRulesSummary(existingSegment.rules), /First 3 eligible rides/)

    let savedPayload: SegmentInput | null = null
    await act(async () => {
      root.render(
        createElement(SegmentFormModal, {
          isOpen: true,
          editingSegment: existingSegment,
          cityOptions: [{ value: 'DEL', label: 'DEL', hint: 'Delhi' }],
          vehicleOptions: [],
          isPending: false,
          onClose: () => {},
          onSave: async (payload) => {
            savedPayload = payload
          },
        }),
      )
    })

    const form = document.body.querySelector('form')
    assert.ok(form)
    await act(async () => {
      form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }))
    })

    assert.ok(savedPayload, 'Segment save callback should fire')
    assert.deepEqual(savedPayload!.rules?.userIds, ['user-a', 'user-b'])
    assert.equal(savedPayload!.rules?.maxEligibleRides, 3)
  })

  it('PROMO-03: Audit log entities support promotions, campaigns, segments, batches, coupons, and banners', () => {
    for (const key of [
      'promotion',
      'promo_campaign',
      'audience_segment',
      'coupon_batch',
      'coupon',
      'promo_banner',
    ]) {
      assert.ok(AUDIT_ENTITY_LABELS[key], `Missing audit label for ${key}`)
      assert.ok(resolveAuditEntityRoute(key, 'id-123'), `Missing audit route for ${key}`)
    }
  })

  it('Production hardening: CampaignsListPage includes Cancelled tab & CampaignFormModal hides target editor when canEditTargets=false', async () => {
    useAuthStore
      .getState()
      .setCredentials('token-ops', opsAdminUser, 'refresh-ops', { rememberMe: false })
    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false, enabled: false } },
    })

    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client: qc },
          createElement(
            MemoryRouter,
            null,
            createElement(CampaignsListPage),
            createElement(CampaignFormModal, {
              isOpen: true,
              editingCampaign: null,
              segments: [],
              promotions: [],
              canEditTargets: false,
              isPending: false,
              onClose: () => {},
              onSave: async () => {},
            }),
          ),
        ),
      )
    })

    const bodyText = document.body.textContent ?? ''
    assert.ok(bodyText.includes('Cancelled'), 'CampaignsListPage should expose Cancelled status tab')
    assert.ok(
      !bodyText.includes('Campaign Targets (Segment ↔ Promotion)'),
      'Target assignment UI must be hidden when canEditTargets=false',
    )
  })

  it('UI cleanup: PromotionDetailsModal handles null limits cleanly and Banner/Batch modals omit WALLET and hardcoded prefills', async () => {
    assert.equal(
      (BANNER_PLACEMENTS as readonly string[]).includes('WALLET'),
      false,
      'WALLET placement must be excluded because Customer App has no Wallet screen',
    )

    await act(async () => {
      root.render(
        createElement(
          'div',
          null,
          createElement(PromotionDetailsModal, {
            promotion: {
              id: 'promo-1',
              code: 'UNLIM',
              title: 'Unlimited Rider',
              description: null,
              discountType: 'FIXED',
              discountValue: 30,
              maxDiscount: null,
              minFare: 0,
              applicableCity: 'SGR',
              applicableVehicleTypeId: 'veh-1',
              firstRideOnly: false,
              maxEligibleRides: null,
              usageLimitTotal: null,
              usageLimitPerUser: null,
              usedCount: 5,
              validFrom: '2026-12-01T00:00:00.000Z',
              validTo: '2027-01-01T00:00:00.000Z',
              isActive: true,
              status: 'active',
              createdAt: '2026-12-01T00:00:00.000Z',
            },
            cityLabel: 'SGR — Srinagar',
            vehicleLabel: 'SUV — Mahindra XUV700',
            canWrite: false,
            onClose: () => {},
            onEdit: () => {},
          }),
          createElement(BatchFormModal, {
            isOpen: true,
            promotions: [],
            campaigns: [],
            isPending: false,
            onClose: () => {},
            onCreate: async () => {},
          }),
          createElement(BannerFormModal, {
            isOpen: true,
            editingBanner: null,
            campaigns: [],
            isPending: false,
            onClose: () => {},
            onSave: async () => {},
          }),
        ),
      )
    })

    const text = document.body.textContent ?? ''
    assert.ok(!text.includes('null per rider limit'), 'Must never render "null per rider limit"')
    assert.ok(text.includes('Unlimited per rider'), 'Should render "Unlimited per rider"')
    assert.ok(text.includes('SUV — Mahindra XUV700'), 'Should display resolved vehicle label')
    const batchInputs = Array.from(document.body.querySelectorAll('input')) as HTMLInputElement[]
    assert.equal(batchInputs.some((i) => i.value === 'CPN'), false, 'Batch prefix must not prefill CPN')
  })
})
