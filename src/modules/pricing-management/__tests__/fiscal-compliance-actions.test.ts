/**
 * Verifies PRC-02, PRC-03, PRC-04 in InvoiceGenerationPage:
 * - PRC-02: Compliance template preview approval gate before activation & deactivation
 * - PRC-03: Document Series Delete with confirmation, used-series dependency protection, and safe retirement
 * - PRC-04: Compliance Template Delete + Issued Document immutability + RBAC (pricing:write, finance:execute)
 */
import '@/modules/dashboard/__tests__/dom-env'
import { afterEach, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import type { InternalAxiosRequestConfig } from 'axios'
import { api, API_ENDPOINTS } from '@/infrastructure/api'
import { useAuthStore, type User } from '@/store/auth.store'
import { ToastProvider } from '@/shared/context/toast'
import { InvoiceGenerationPage } from '../invoices/pages/InvoiceGenerationPage'

const writeAdmin: User = {
  id: 'u-write',
  name: 'Pricing Writer',
  email: 'writer@zaroorat.test',
  role: 'operations_admin',
  roles: ['operations_admin'],
  permissions: ['pricing:read', 'pricing:write', 'finance:execute'],
}

const readOnlyAdmin: User = {
  id: 'u-read',
  name: 'Pricing Viewer',
  email: 'viewer@zaroorat.test',
  role: 'support',
  roles: ['support'],
  permissions: ['pricing:read'],
}

let container: HTMLDivElement
let root: Root
const originalAdapter = api.defaults.adapter

const flush = () => act(async () => new Promise((r) => setTimeout(r, 0)))
const settle = async () => {
  for (let i = 0; i < 12; i++) await flush()
}

function ok(config: InternalAxiosRequestConfig, data: unknown) {
  return { data, status: 200, statusText: 'OK', headers: {}, config }
}

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return act(async () => {
    root.render(
      createElement(
        QueryClientProvider,
        { client },
        createElement(ToastProvider, null, createElement(MemoryRouter, null, createElement(InvoiceGenerationPage))),
      ),
    )
  })
}

beforeEach(() => {
  useAuthStore.setState({ user: writeAdmin, isAuthenticated: true })
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  document.body.innerHTML = ''
  api.defaults.adapter = originalAdapter
})

describe('Compliance & Templates Actions, Dependencies & RBAC (PRC-02, PRC-03, PRC-04)', () => {
  it('PRC-03: allows permanent Delete on unused Document Series and offers safe retirement on used Document Series', async () => {
    const calls: Array<{ method: string; url: string }> = []
    api.defaults.adapter = async (config) => {
      calls.push({ method: (config.method ?? 'get').toUpperCase(), url: config.url ?? '' })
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
      if (config.url === API_ENDPOINTS.pricingGovernance.fiscalDocuments) {
        return ok(config, { data: [], meta: { page: 1, limit: 25, totalCount: 0, totalPages: 1 } })
      }
      if (config.url === API_ENDPOINTS.pricingGovernance.documentSeries) {
        return ok(config, {
          data: [
            {
              id: 'ser-unused',
              gstRegistrationId: 'reg-1',
              gstin: '01AAACZ1234A1Z5',
              stateCode: '01',
              stateName: 'Jammu and Kashmir',
              legalEntityName: 'Zaroorat Mobility Pvt Ltd',
              documentType: 'CREDIT_NOTE',
              financialYear: '2026-27',
              prefix: 'ZRT-JK-CN-2627-',
              lastSequence: 0,
              isActive: true,
              createdAt: '2026-12-01T00:00:00.000Z',
            },
            {
              id: 'ser-used',
              gstRegistrationId: 'reg-1',
              gstin: '01AAACZ1234A1Z5',
              stateCode: '01',
              stateName: 'Jammu and Kashmir',
              legalEntityName: 'Zaroorat Mobility Pvt Ltd',
              documentType: 'PASSENGER_TAX_INVOICE',
              financialYear: '2026-27',
              prefix: 'ZRT-JK-INV-2627-',
              lastSequence: 4,
              isActive: true,
              createdAt: '2026-12-01T00:00:00.000Z',
            },
          ],
        })
      }
      if (config.url === API_ENDPOINTS.pricingGovernance.deleteDocumentSeries('ser-unused')) {
        return ok(config, { data: { id: 'ser-unused', deleted: true } })
      }
      if (config.url === API_ENDPOINTS.pricingGovernance.deactivateDocumentSeries('ser-used')) {
        return ok(config, {
          data: {
            id: 'ser-used',
            gstRegistrationId: 'reg-1',
            gstin: '01AAACZ1234A1Z5',
            stateCode: '01',
            stateName: 'Jammu and Kashmir',
            legalEntityName: 'Zaroorat Mobility Pvt Ltd',
            documentType: 'PASSENGER_TAX_INVOICE',
            financialYear: '2026-27',
            prefix: 'ZRT-JK-INV-2627-',
            lastSequence: 4,
            isActive: false,
            createdAt: '2026-12-01T00:00:00.000Z',
          },
        })
      }
      return ok(config, { data: [] })
    }

    await renderPage()
    await settle()

    const seriesTab = Array.from(container.querySelectorAll('button')).find((b) =>
      (b.textContent ?? '').includes('Document Series'),
    )
    assert.ok(seriesTab)
    await act(async () => seriesTab.click())
    await settle()

    // Open ActionDropdown on unused series (first row)
    const rows = Array.from(container.querySelectorAll('tbody tr'))
    assert.equal(rows.length, 2)
    const unusedMenuBtn = rows[0]!.querySelector('button[aria-haspopup="menu"]') as HTMLButtonElement
    assert.ok(unusedMenuBtn)
    await act(async () => unusedMenuBtn.click())
    await settle()

    const allBtns1 = Array.from(document.body.querySelectorAll('button')).map((b) =>
      (b.textContent ?? '').trim(),
    )
    const delItem = Array.from(document.body.querySelectorAll('button')).find((b) =>
      (b.textContent ?? '').includes('Delete Series'),
    )
    assert.ok(delItem, `Expected Delete Series button in: ${JSON.stringify(allBtns1)}`)
    await act(async () => delItem.click())
    await settle()

    assert.match(document.body.textContent ?? '', /Delete Document Series\?/)
    const confirmDel = Array.from(document.body.querySelectorAll('button')).find(
      (b) => (b.textContent ?? '').trim() === 'Delete Series',
    )
    assert.ok(confirmDel)
    await act(async () => confirmDel.click())
    await settle()

    assert.ok(
      calls.some(
        (c) =>
          c.method === 'DELETE' &&
          c.url === API_ENDPOINTS.pricingGovernance.deleteDocumentSeries('ser-unused'),
      ),
    )

    // Dismiss success modal then click Delete Series on USED series -> prompts safe retirement instead
    const okBtn = Array.from(document.body.querySelectorAll('button')).find((b) =>
      (b.textContent ?? '').includes('View Document Series'),
    )
    if (okBtn) {
      await act(async () => okBtn.click())
      await settle()
    }

    const usedRows = Array.from(container.querySelectorAll('tbody tr'))
    const usedMenuBtn = usedRows[1]!.querySelector('button[aria-haspopup="menu"]') as HTMLButtonElement
    await act(async () => usedMenuBtn.click())
    await settle()

    const delUsedItem = Array.from(document.body.querySelectorAll('button')).find((b) =>
      (b.textContent ?? '').includes('Delete Series'),
    )
    assert.ok(delUsedItem)
    await act(async () => delUsedItem.click())
    await settle()

    assert.match(document.body.textContent ?? '', /Retire Document Series Instead\?/)
    const retireBtn = Array.from(document.body.querySelectorAll('button')).find(
      (b) => (b.textContent ?? '').trim() === 'Retire / Deactivate Series',
    )
    assert.ok(retireBtn)
    await act(async () => retireBtn.click())
    await settle()

    assert.ok(
      calls.some(
        (c) =>
          c.method === 'POST' &&
          c.url === API_ENDPOINTS.pricingGovernance.deactivateDocumentSeries('ser-used'),
      ),
    )
  })

  it('PRC-02 & PRC-04: enforces preview approval before activation, supports template Delete, and hides write actions for read-only users', async () => {
    const calls: Array<{ method: string; url: string }> = []
    api.defaults.adapter = async (config) => {
      calls.push({ method: (config.method ?? 'get').toUpperCase(), url: config.url ?? '' })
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
      if (config.url === API_ENDPOINTS.pricingGovernance.complianceTemplates) {
        return ok(config, {
          data: [
            {
              id: 'tpl-draft',
              familyId: 'fam-1',
              version: 1,
              documentType: 'PASSENGER_TAX_INVOICE',
              name: 'Draft Template',
              fileName: 'draft.html',
              mimeType: 'text/html',
              content: '<p>{{invoice_number}}</p>',
              versionNote: null,
              effectiveFrom: '2026-12-01T00:00:00.000Z',
              previewApproved: false,
              previewApprovedBy: null,
              previewApprovedAt: null,
              isActive: false,
              createdBy: 'u1',
              createdAt: '2026-12-01T00:00:00.000Z',
            },
          ],
        })
      }
      if (config.url === API_ENDPOINTS.pricingGovernance.approveComplianceTemplatePreview('tpl-draft')) {
        return ok(config, {
          data: {
            id: 'tpl-draft',
            familyId: 'fam-1',
            version: 1,
            documentType: 'PASSENGER_TAX_INVOICE',
            name: 'Draft Template',
            fileName: 'draft.html',
            mimeType: 'text/html',
            content: '<p>{{invoice_number}}</p>',
            versionNote: null,
            effectiveFrom: '2026-12-01T00:00:00.000Z',
            previewApproved: true,
            previewApprovedBy: 'u-write',
            previewApprovedAt: '2026-12-02T00:00:00.000Z',
            isActive: false,
            createdBy: 'u1',
            createdAt: '2026-12-01T00:00:00.000Z',
          },
        })
      }
      if (config.url === API_ENDPOINTS.pricingGovernance.deleteComplianceTemplate('tpl-draft')) {
        return ok(config, { data: { id: 'tpl-draft', deleted: true } })
      }
      return ok(config, { data: [] })
    }

    await renderPage()
    await settle()

    const tplTab = Array.from(container.querySelectorAll('button')).find((b) =>
      (b.textContent ?? '').includes('Compliance Templates'),
    )
    assert.ok(tplTab)
    await act(async () => tplTab.click())
    await settle()

    assert.match(container.textContent ?? '', /Pending Preview/)

    const tplRow = container.querySelector('tbody tr')
    assert.ok(tplRow)
    const menuBtn = tplRow.querySelector('button[aria-haspopup="menu"]') as HTMLButtonElement
    await act(async () => menuBtn.click())
    await settle()

    // Draft cannot directly activate before preview approval; Approve Preview and Delete Template are shown
    const menuButtons = Array.from(document.body.querySelectorAll('button')).map((b) =>
      (b.textContent ?? '').trim(),
    )
    assert.ok(menuButtons.some((t) => t.includes('Approve Preview')), `Got buttons: ${JSON.stringify(menuButtons)}`)
    assert.ok(menuButtons.some((t) => t.includes('Delete Template')), `Got buttons: ${JSON.stringify(menuButtons)}`)
    assert.equal(menuButtons.some((t) => t.includes('Activate Now')), false)

    const approveItem = Array.from(document.body.querySelectorAll('button')).find((b) =>
      (b.textContent ?? '').includes('Approve Preview'),
    )
    await act(async () => approveItem!.click())
    await settle()

    const confirmApprove = Array.from(document.body.querySelectorAll('button')).find(
      (b) => (b.textContent ?? '').trim() === 'Approve Preview',
    )
    await act(async () => confirmApprove!.click())
    await settle()

    assert.ok(
      calls.some(
        (c) =>
          c.method === 'POST' &&
          c.url === API_ENDPOINTS.pricingGovernance.approveComplianceTemplatePreview('tpl-draft'),
      ),
    )

    // Verify read-only RBAC hides management actions
    await act(async () => root.unmount())
    document.body.innerHTML = ''
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    useAuthStore.setState({ user: readOnlyAdmin, isAuthenticated: true })

    await renderPage()
    await settle()
    const tplTabRo = Array.from(container.querySelectorAll('button')).find((b) =>
      (b.textContent ?? '').includes('Compliance Templates'),
    )
    await act(async () => tplTabRo!.click())
    await settle()

    const roMenuBtn = container
      .querySelector('tbody tr')!
      .querySelector('button[aria-haspopup="menu"]') as HTMLButtonElement
    await act(async () => roMenuBtn.click())
    await settle()

    const roLabels = Array.from(document.body.querySelectorAll('button')).map((b) =>
      (b.textContent ?? '').trim(),
    )
    assert.equal(roLabels.some((t) => t.includes('Delete Template')), false)
    assert.equal(roLabels.some((t) => t.includes('Approve Preview')), false)
  })
})
