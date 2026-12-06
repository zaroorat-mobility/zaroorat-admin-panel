import '@/modules/dashboard/__tests__/dom-env'
import { describe, it, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { SuccessModal } from '../index'
import { PricingSuccessModal } from '@/modules/pricing-management/components/PricingSuccessModal'

let container: HTMLDivElement
let root: Root

const flush = () => act(async () => new Promise((r) => setTimeout(r, 0)))

describe('SuccessModal & PricingSuccessModal wrapper', () => {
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

  it('renders title, message, primary and secondary buttons via portal and fires callbacks', async () => {
    let primaryCalls = 0
    let secondaryCalls = 0

    await act(async () => {
      root.render(
        createElement(SuccessModal, {
          isOpen: true,
          onClose: () => {},
          onPrimaryAction: () => {
            primaryCalls += 1
          },
          onSecondaryAction: () => {
            secondaryCalls += 1
          },
          title: 'Application Submitted',
          message: 'Saved cleanly.',
          primaryButtonText: 'View Application',
          secondaryButtonText: 'Register Another Driver',
        }),
      )
    })
    await flush()

    const bodyText = document.body.textContent ?? ''
    assert.ok(bodyText.includes('Application Submitted'))
    assert.ok(bodyText.includes('Saved cleanly.'))

    const buttons = [...document.body.querySelectorAll('button')]
    const primary = buttons.find((b) => b.textContent?.trim() === 'View Application')
    const secondary = buttons.find((b) => b.textContent?.trim() === 'Register Another Driver')
    assert.ok(primary)
    assert.ok(secondary)

    await act(async () => {
      primary.click()
      secondary.click()
    })
    assert.equal(primaryCalls, 1)
    assert.equal(secondaryCalls, 1)
  })

  it('keeps PricingSuccessModal legacy props working identically', async () => {
    let overviewCalls = 0
    let configCalls = 0

    await act(async () => {
      root.render(
        createElement(PricingSuccessModal, {
          isOpen: true,
          onClose: () => {},
          onGoToOverview: () => {
            overviewCalls += 1
          },
          onViewConfiguration: () => {
            configCalls += 1
          },
          secondaryButtonText: 'View Rule',
        }),
      )
    })
    await flush()

    const bodyText = document.body.textContent ?? ''
    assert.ok(bodyText.includes('Configuration Saved'))

    const buttons = [...document.body.querySelectorAll('button')]
    const overviewBtn = buttons.find((b) => b.textContent?.trim() === 'Go to Overview')
    const viewBtn = buttons.find((b) => b.textContent?.trim() === 'View Rule')
    assert.ok(overviewBtn)
    assert.ok(viewBtn)

    await act(async () => {
      overviewBtn.click()
      viewBtn.click()
    })
    assert.equal(overviewCalls, 1)
    assert.equal(configCalls, 1)
  })
})
