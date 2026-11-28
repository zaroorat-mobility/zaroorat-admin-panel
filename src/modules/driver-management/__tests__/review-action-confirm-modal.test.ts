import '@/modules/dashboard/__tests__/dom-env'
import { describe, it, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { act, createElement, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { ReviewActionConfirmModal } from '../components/ReviewActionConfirmModal'

let container: HTMLDivElement
let root: Root

const flush = () => act(async () => new Promise((r) => setTimeout(r, 0)))

describe('ReviewActionConfirmModal', () => {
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
    document.body.style.overflow = ''
  })

  it('renders 3-ring halo dialog into document.body with summary, warning, and impacts', async () => {
    await act(async () => {
      root.render(
        createElement(ReviewActionConfirmModal, {
          isOpen: true,
          tone: 'emerald',
          icon: createElement('span', null, 'OK'),
          title: 'Verify Document?',
          subtitle: 'Confirm document authenticity.',
          summaryCard: createElement('div', null, 'Driving License Front & Back'),
          warningBanner: createElement('div', null, 'Document is expired'),
          impacts: [{ icon: createElement('span', null, '*'), content: 'Marks document VERIFIED' }],
          confirmText: 'Confirm Verification',
          onCancel: () => {},
          onConfirm: () => {},
        }),
      )
    })
    await flush()

    const dialog = document.body.querySelector('[role="dialog"]')
    assert.ok(dialog)
    assert.equal(dialog.getAttribute('aria-modal'), 'true')
    assert.ok(dialog.className.includes('rounded-[24px]'))

    // Verify 3 concentric halo rings are rendered around the icon
    assert.ok(dialog.querySelector('.w-\\[82px\\].h-\\[82px\\]'))
    assert.ok(dialog.querySelector('.w-\\[64px\\].h-\\[64px\\]'))
    assert.ok(dialog.querySelector('.w-\\[46px\\].h-\\[46px\\]'))

    const text = dialog.textContent ?? ''
    assert.ok(text.includes('Verify Document?'))
    assert.ok(text.includes('Driving License Front & Back'))
    assert.ok(text.includes('Document is expired'))
    assert.ok(text.includes('Marks document VERIFIED'))
  })

  it('disables confirm until a required reason is provided or preset chip is selected', async () => {
    let confirmedWith: string | null = null

    function Harness() {
      const [reason, setReason] = useState('')
      return createElement(ReviewActionConfirmModal, {
        isOpen: true,
        tone: 'rose',
        icon: createElement('span', null, '!'),
        title: 'Reject Document?',
        subtitle: 'Provide a clear reason for rejection.',
        reasonLabel: 'Rejection Reason',
        presetReasons: ['Image is blurry / unreadable', 'Document has expired'],
        reasonValue: reason,
        onReasonChange: setReason,
        reasonPlaceholder: 'Enter rejection reason...',
        requireReason: true,
        showReasonInput: true,
        confirmText: 'Confirm Reject',
        onCancel: () => {},
        onConfirm: () => {
          confirmedWith = reason
        },
      })
    }

    await act(async () => {
      root.render(createElement(Harness))
    })
    await flush()

    const dialog = document.body.querySelector('[role="dialog"]')!
    const confirmBtn = [...dialog.querySelectorAll('button')].find(
      (b) => b.textContent?.trim() === 'Confirm Reject',
    ) as HTMLButtonElement | undefined
    assert.ok(confirmBtn)
    assert.equal(confirmBtn.disabled, true)

    const presetBtn = [...dialog.querySelectorAll('button')].find(
      (b) => b.textContent?.trim() === 'Image is blurry / unreadable',
    ) as HTMLButtonElement | undefined
    assert.ok(presetBtn)

    await act(async () => {
      presetBtn.click()
    })
    await flush()

    const textarea = dialog.querySelector('textarea') as HTMLTextAreaElement | null
    assert.ok(textarea)
    assert.equal(textarea.value, 'Image is blurry / unreadable')
    assert.equal(confirmBtn.disabled, false)

    await act(async () => {
      confirmBtn.click()
    })
    assert.equal(confirmedWith, 'Image is blurry / unreadable')
  })

  it('calls onCancel on backdrop click and Escape only when not pending', async () => {
    let cancelCount = 0

    await act(async () => {
      root.render(
        createElement(ReviewActionConfirmModal, {
          isOpen: true,
          tone: 'amber',
          icon: createElement('span', null, 'R'),
          title: 'Request Re-upload?',
          subtitle: 'Ask applicant for clearer image.',
          confirmText: 'Send Request',
          isPending: false,
          onCancel: () => {
            cancelCount += 1
          },
          onConfirm: () => {},
        }),
      )
    })
    await flush()

    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement
    const backdrop = dialog.parentElement as HTMLElement
    assert.ok(backdrop)

    // Clicking inside dialog must not dismiss
    await act(async () => {
      dialog.click()
    })
    assert.equal(cancelCount, 0)

    // Clicking backdrop dismisses
    await act(async () => {
      backdrop.click()
    })
    assert.equal(cancelCount, 1)

    // Pressing Escape dismisses
    await act(async () => {
      window.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape' }))
    })
    assert.equal(cancelCount, 2)

    // Re-render in pending state: backdrop click and Escape should be ignored
    await act(async () => {
      root.render(
        createElement(ReviewActionConfirmModal, {
          isOpen: true,
          tone: 'amber',
          icon: createElement('span', null, 'R'),
          title: 'Request Re-upload?',
          subtitle: 'Ask applicant for clearer image.',
          confirmText: 'Send Request',
          loadingText: 'Sending...',
          isPending: true,
          onCancel: () => {
            cancelCount += 1
          },
          onConfirm: () => {},
        }),
      )
    })
    await flush()

    await act(async () => {
      backdrop.click()
      window.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape' }))
    })
    assert.equal(cancelCount, 2)
    assert.ok(dialog.textContent?.includes('Sending...'))
  })
})
