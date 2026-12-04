import '../../dashboard/__tests__/dom-env'
import { describe, it, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { useAuthStore, type User } from '@/store/auth.store'
import { REFERRAL_SEGMENTS } from '../constants'
import { ProgramFormModal } from '../components/ProgramFormModal'
import { CodeFormModal } from '../components/CodeFormModal'
import { ReferralCodeDetailsModal } from '../components/ReferralModals'
import { CodesListPage } from '../codes/pages/CodesListPage'
import { validateReferralCode } from '../utils'
import { AUDIT_ENTITY_LABELS, resolveAuditEntityRoute } from '@/modules/audit-log/components/AuditStatusPill'
import type { ReferralCodeRow, ReferralProgram } from '../types'

const superAdminUser: User = {
  id: 'usr-super',
  name: 'Super Admin',
  email: 'super@zaroorat.test',
  role: 'system_admin',
  roles: ['system_admin'],
  permissions: ['referrals:read', 'referrals:write'],
}

const opsAdminUser: User = {
  id: 'usr-ops',
  name: 'Ops Admin',
  email: 'ops@zaroorat.test',
  role: 'admin',
  roles: ['admin'],
  permissions: ['referrals:read', 'referrals:write'],
}

const sampleProgram: ReferralProgram = {
  id: '11111111-1111-4111-8111-111111111111',
  code: 'DRV_BONUS500',
  name: 'Driver Bonus',
  audience: 'DRIVER',
  referrerReward: 500,
  refereeReward: 200,
  rewardType: 'WALLET',
  rewardWallet: 'DRIVER',
  qualifyingEvent: 'DRIVER_APPROVED',
  qualifyingThreshold: 1,
  maxReferralsPerUser: 10,
  rewardExpiryDays: 30,
  validFrom: '2026-12-01T00:00:00.000Z',
  validTo: '2027-01-01T00:00:00.000Z',
  isActive: true,
  status: 'active',
  milestones: [],
  codesCount: 1,
  referralsCount: 0,
  createdAt: '2026-12-01T00:00:00.000Z',
}

const sampleCodeRow: ReferralCodeRow = {
  id: '22222222-2222-4222-8222-222222222222',
  userId: '33333333-3333-4333-8333-333333333333',
  userName: 'Tariq Driver',
  userEmail: 'tariq@zaroorat.test',
  userPhone: '+919876543210',
  programId: sampleProgram.id,
  programCode: sampleProgram.code,
  programAudience: 'DRIVER',
  code: 'DRV_TARIQ10',
  usesCount: 2,
  maxUses: 15,
  isActive: true,
  status: 'active',
  createdAt: '2026-12-01T00:00:00.000Z',
}

describe('REF-01: Manual Referral & Reward Codes (Admin Panel)', () => {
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

  it('validates manual referral/reward code format rules', () => {
    assert.equal(validateReferralCode('', true), 'Referral code is required.')
    assert.equal(validateReferralCode('', false), null)
    assert.ok(validateReferralCode('AB', true)?.includes('3–50 characters'))
    assert.equal(validateReferralCode('drv_vip-2026', true), null)
  })

  it('ProgramFormModal exposes manual Program/Reward Code on Create and unlocks Edit only for SuperAdmin', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false, enabled: false } } })

    // Create mode: unlocked manual code input
    useAuthStore.getState().setCredentials('t1', opsAdminUser, 'r1', { rememberMe: false })
    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client: qc },
          createElement(ProgramFormModal, {
            isOpen: true,
            program: null,
            segment: REFERRAL_SEGMENTS.driver,
            onClose: () => {},
            onSuccess: () => {},
          }),
        ),
      )
    })

    const createInput = document.body.querySelector('#program-manual-code-input') as HTMLInputElement | null
    assert.ok(createInput, 'Program / Reward Code input should exist on Create')
    assert.equal(createInput.readOnly, false)
    assert.ok((document.body.textContent ?? '').includes('Program / Reward Code'))

    // Edit mode as non-SuperAdmin: code stays readOnly
    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client: qc },
          createElement(ProgramFormModal, {
            isOpen: true,
            program: sampleProgram,
            segment: REFERRAL_SEGMENTS.driver,
            onClose: () => {},
            onSuccess: () => {},
          }),
        ),
      )
    })

    const opsEditInput = document.body.querySelector('#program-manual-code-input') as HTMLInputElement | null
    assert.equal(opsEditInput?.readOnly, true)

    // Edit mode as SuperAdmin: code input is unlocked
    useAuthStore.getState().setCredentials('t2', superAdminUser, 'r2', { rememberMe: false })
    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client: qc },
          createElement(ProgramFormModal, {
            isOpen: true,
            program: sampleProgram,
            segment: REFERRAL_SEGMENTS.driver,
            onClose: () => {},
            onSuccess: () => {},
          }),
        ),
      )
    })

    const superEditInput = document.body.querySelector('#program-manual-code-input') as HTMLInputElement | null
    assert.equal(superEditInput?.readOnly, false)
  })

  it('CodesListPage opens CodeFormModal for Create Manual Code and gates Edit Code to SuperAdmin', async () => {
    useAuthStore.getState().setCredentials('t-super', superAdminUser, 'r-super', { rememberMe: false })
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false, enabled: false } } })

    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client: qc },
          createElement(
            MemoryRouter,
            { initialEntries: ['/referral-management/rider/codes'] },
            createElement(
              Routes,
              null,
              createElement(Route, {
                path: '/referral-management/rider/codes',
                element: createElement(CodesListPage),
              }),
            ),
          ),
        ),
      )
    })

    const createBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Create Manual Code'),
    )
    assert.ok(createBtn, 'Create Manual Code button should be visible for referrals:write')

    await act(async () => {
      createBtn.click()
    })

    assert.ok(
      (document.body.textContent ?? '').includes('Create Manual Rider Referral Code'),
      'Clicking Create Manual Code opens manual Rider code modal',
    )

    // Verify Edit mode permission gate on non-SuperAdmin vs DetailsModal
    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client: qc },
          createElement(CodeFormModal, {
            isOpen: true,
            editingCode: sampleCodeRow,
            segment: REFERRAL_SEGMENTS.driver,
            programs: [sampleProgram],
            canWrite: true,
            isSuperAdmin: false,
            onClose: () => {},
            onSuccess: () => {},
          }),
          createElement(ReferralCodeDetailsModal, {
            codeRow: sampleCodeRow,
            segment: REFERRAL_SEGMENTS.driver,
            canWrite: true,
            canEdit: true,
            onClose: () => {},
            onEdit: () => {},
          }),
        ),
      )
    })

    const bodyText = document.body.textContent ?? ''
    assert.ok(
      bodyText.includes('SuperAdmin (system_admin) permissions are required to edit existing referral codes'),
      'Non-SuperAdmin edit modal displays permission warning',
    )
    assert.ok(
      !bodyText.includes('System generated'),
      'Details modal must not display hardcoded System generated label',
    )
    assert.ok(bodyText.includes('Edit Code'), 'Details modal exposes Edit Code for SuperAdmin')
  })

  it('Audit log entity resolvers support referral_program, referral_milestone, and referral_code', () => {
    for (const key of ['referral_program', 'referral_milestone', 'referral_code']) {
      assert.ok(AUDIT_ENTITY_LABELS[key], `Missing audit label for ${key}`)
      assert.ok(resolveAuditEntityRoute(key, 'ref-id-1'), `Missing audit route for ${key}`)
    }
  })
})
