import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Check, Type } from 'lucide-react'
import { Button } from '@/shared/components/ui/Button'
import { Modal } from '@/shared/components/ui/Modal'
import { ConfirmationModal } from '@/shared/components/ConfirmationModal'
import type { AppFontSpec } from '@/design-system/tokens'
import {
  SETTINGS_STUDIO_INPUT_CLASS,
  SettingFieldRow,
  SettingsToggleRow,
} from '@/modules/platform/system-settings/components'
import { fontItemSchema } from '../schemas'
import type { AppClient } from '../types'

export interface FontEditModalProps {
  isOpen: boolean
  app: AppClient
  mode: 'add' | 'edit'
  initialFont: AppFontSpec | null
  isPending?: boolean
  onClose: () => void
  onSubmit: (font: AppFontSpec) => Promise<void>
}

const DEFAULT_FONT: AppFontSpec = {
  family: 'Inter',
  weight: '400',
  style: 'normal',
  source: 'bundled',
  url: null,
  isActive: true,
}

export const FontEditModal: React.FC<FontEditModalProps> = ({
  isOpen,
  app,
  mode,
  initialFont,
  isPending = false,
  onClose,
  onSubmit,
}) => {
  const wasOpenRef = useRef(false)
  const baseFont = initialFont ?? DEFAULT_FONT
  const [draft, setDraft] = useState<AppFontSpec>(baseFont)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  useEffect(() => {
    const justOpened = isOpen && !wasOpenRef.current
    wasOpenRef.current = isOpen
    if (!justOpened) return
    setDraft(initialFont ?? DEFAULT_FONT)
    setSaveError(null)
    setConfirmOpen(false)
  }, [isOpen, initialFont])

  const isDirty = useMemo(() => {
    if (mode === 'add') return draft.family.trim().length > 0
    return JSON.stringify(draft) !== JSON.stringify(baseFont)
  }, [mode, draft, baseFont])

  const handleSaveClick = () => {
    const parsed = fontItemSchema.safeParse({
      ...draft,
      url: draft.url ? draft.url : null,
    })
    if (!parsed.success) {
      setSaveError(parsed.error.issues[0]?.message ?? 'Please enter valid font details.')
      return
    }
    setSaveError(null)
    setConfirmOpen(true)
  }

  const handleConfirm = async () => {
    setConfirmOpen(false)
    setSaveError(null)
    try {
      const parsed = fontItemSchema.parse({
        ...draft,
        url: draft.url ? draft.url : null,
      })
      await onSubmit({
        family: parsed.family,
        weight: parsed.weight,
        style: parsed.style,
        source: parsed.source,
        url: parsed.url ? parsed.url : null,
        isActive: parsed.isActive,
      })
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Could not save font')
    }
  }

  const handleClose = () => {
    if (!isPending) onClose()
  }

  const title = mode === 'add' ? `Add Font · ${app.toUpperCase()}` : `Edit Font · ${draft.family || 'Font'}`

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={handleClose}
        size="lg"
        icon={<Type className="w-5 h-5" />}
        title={title}
        subtitle="Configure font family, weight, style, source, and optional remote stylesheet URL."
        footer={
          <div className="flex items-center justify-between w-full gap-3">
            <div className="hidden sm:block text-xs text-slate-500 dark:text-slate-400">
              Publish bundle to push font updates to client apps.
            </div>
            <div className="flex items-center gap-2.5 ml-auto">
              <Button variant="outline" size="md" onClick={handleClose} disabled={isPending}>
                Cancel
              </Button>
              <Button
                type="button"
                variant="primary"
                size="md"
                loading={isPending}
                disabled={isPending || !isDirty}
                onClick={handleSaveClick}
                icon={<Check className="w-4 h-4" />}
              >
                {mode === 'add' ? 'Add Font' : 'Save Changes'}
              </Button>
            </div>
          </div>
        }
      >
        <div className="space-y-5 text-left">
          {saveError && (
            <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 px-4 py-3 text-xs font-medium text-rose-700 dark:text-rose-300">
              {saveError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <SettingFieldRow label="Family Name">
              <input
                value={draft.family}
                onChange={(e) => setDraft((prev) => ({ ...prev, family: e.target.value }))}
                placeholder="Inter"
                className={SETTINGS_STUDIO_INPUT_CLASS}
              />
            </SettingFieldRow>

            <SettingFieldRow label="Weight">
              <input
                value={draft.weight}
                onChange={(e) => setDraft((prev) => ({ ...prev, weight: e.target.value }))}
                placeholder="400"
                className={`${SETTINGS_STUDIO_INPUT_CLASS} font-mono font-semibold text-[#1F2B6D] dark:text-white`}
              />
            </SettingFieldRow>

            <SettingFieldRow label="Style">
              <select
                value={draft.style}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    style: e.target.value === 'italic' ? 'italic' : 'normal',
                  }))
                }
                className={SETTINGS_STUDIO_INPUT_CLASS}
              >
                <option value="normal">Normal</option>
                <option value="italic">Italic</option>
              </select>
            </SettingFieldRow>

            <SettingFieldRow label="Source">
              <select
                value={draft.source}
                onChange={(e) => {
                  const val = e.target.value
                  const source =
                    val === 'google' || val === 'remote' ? val : 'bundled'
                  setDraft((prev) => ({ ...prev, source }))
                }}
                className={SETTINGS_STUDIO_INPUT_CLASS}
              >
                <option value="bundled">Bundled</option>
                <option value="google">Google Fonts</option>
                <option value="remote">Remote CDN</option>
              </select>
            </SettingFieldRow>
          </div>

          <SettingFieldRow
            label="Remote Stylesheet / Font URL"
            hint="Optional external URL when Source is Google Fonts or Remote CDN."
          >
            <input
              value={draft.url ?? ''}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, url: e.target.value || null }))
              }
              placeholder="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700"
              className={`${SETTINGS_STUDIO_INPUT_CLASS} font-mono text-xs`}
            />
          </SettingFieldRow>

          <SettingsToggleRow
            title="Enable Font Entry"
            description="Include this font weight and style in the active client font bundle."
            checked={draft.isActive !== false}
            onChange={(checked) => setDraft((prev) => ({ ...prev, isActive: checked }))}
          />
        </div>
      </Modal>

      <ConfirmationModal
        isOpen={confirmOpen}
        title={mode === 'add' ? `Add ${draft.family}?` : `Save ${draft.family} Changes?`}
        description={`This will update the ${app} font stack with ${draft.family} (${draft.weight} ${draft.style}).`}
        confirmText={mode === 'add' ? 'Add Font' : 'Save Changes'}
        cancelText="Go Back"
        variant="info"
        loading={isPending}
        onConfirm={() => void handleConfirm()}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  )
}

export default FontEditModal
