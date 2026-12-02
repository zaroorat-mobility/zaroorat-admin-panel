import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Check, Globe } from 'lucide-react'
import { Button } from '@/shared/components/ui/Button'
import { Modal } from '@/shared/components/ui/Modal'
import { ConfirmationModal } from '@/shared/components/ConfirmationModal'
import type { AppLocaleSpec } from '@/design-system/tokens'
import {
  SETTINGS_STUDIO_INPUT_CLASS,
  SettingFieldRow,
  SettingsToggleRow,
} from '@/modules/platform/system-settings/components'
import { localeItemSchema } from '../schemas'

export interface LocaleEditModalProps {
  isOpen: boolean
  mode: 'add' | 'edit'
  initialLocale: AppLocaleSpec | null
  nextSortOrder?: number
  isPending?: boolean
  onClose: () => void
  onSubmit: (locale: AppLocaleSpec) => Promise<void>
}

export const LocaleEditModal: React.FC<LocaleEditModalProps> = ({
  isOpen,
  mode,
  initialLocale,
  nextSortOrder = 0,
  isPending = false,
  onClose,
  onSubmit,
}) => {
  const wasOpenRef = useRef(false)
  const emptyLocale: AppLocaleSpec = useMemo(
    () => ({
      code: '',
      label: '',
      nativeLabel: '',
      isRtl: false,
      isActive: true,
      isDefault: false,
      sortOrder: nextSortOrder,
    }),
    [nextSortOrder],
  )
  const baseLocale = initialLocale ?? emptyLocale
  const [draft, setDraft] = useState<AppLocaleSpec>(baseLocale)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  useEffect(() => {
    const justOpened = isOpen && !wasOpenRef.current
    wasOpenRef.current = isOpen
    if (!justOpened) return
    setDraft(initialLocale ?? emptyLocale)
    setSaveError(null)
    setConfirmOpen(false)
  }, [isOpen, initialLocale, emptyLocale])

  const isDirty = useMemo(() => {
    if (mode === 'add') {
      return Boolean(draft.code.trim() && draft.label.trim() && draft.nativeLabel.trim())
    }
    return JSON.stringify(draft) !== JSON.stringify(baseLocale)
  }, [mode, draft, baseLocale])

  const handleSaveClick = () => {
    const normalized: AppLocaleSpec = {
      ...draft,
      code: draft.code.trim().toLowerCase(),
      label: draft.label.trim(),
      nativeLabel: draft.nativeLabel.trim(),
    }
    const parsed = localeItemSchema.safeParse(normalized)
    if (!parsed.success) {
      setSaveError(parsed.error.issues[0]?.message ?? 'Please enter valid locale details.')
      return
    }
    setDraft({ ...draft, ...parsed.data } as AppLocaleSpec)
    setSaveError(null)
    setConfirmOpen(true)
  }

  const handleConfirm = async () => {
    setConfirmOpen(false)
    setSaveError(null)
    try {
      const parsed = localeItemSchema.parse(draft)
      await onSubmit({ ...draft, ...parsed } as AppLocaleSpec)
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Could not save locale')
    }
  }

  const handleClose = () => {
    if (!isPending) onClose()
  }

  const title =
    mode === 'add'
      ? 'Add Supported Locale'
      : `Edit Locale · ${draft.nativeLabel || draft.label || draft.code.toUpperCase()}`

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={handleClose}
        size="lg"
        icon={<Globe className="w-5 h-5" />}
        title={title}
        subtitle="Configure ISO code, display labels, text direction, and language picker order."
        footer={
          <div className="flex items-center justify-between w-full gap-3">
            <div className="hidden sm:block text-xs text-slate-500 dark:text-slate-400">
              Publish bundle to push locale updates to client apps.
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
                {mode === 'add' ? 'Add Locale' : 'Save Changes'}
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
            <SettingFieldRow
              label="ISO Code"
              hint={mode === 'edit' ? 'ISO code is locked after creation.' : '2-10 character code (e.g. en, hi, ur).'}
            >
              <input
                value={draft.code}
                disabled={mode === 'edit'}
                onChange={(e) => setDraft((prev) => ({ ...prev, code: e.target.value }))}
                placeholder="en"
                className={`${SETTINGS_STUDIO_INPUT_CLASS} font-mono font-semibold text-[#1F2B6D] dark:text-white disabled:opacity-60`}
              />
            </SettingFieldRow>

            <SettingFieldRow label="Sort Order" hint="Display sequence in the language picker.">
              <input
                type="number"
                min={0}
                max={999}
                value={draft.sortOrder}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, sortOrder: Number(e.target.value) || 0 }))
                }
                onWheel={(e) => e.currentTarget.blur()}
                className={`${SETTINGS_STUDIO_INPUT_CLASS} font-mono font-semibold text-[#1F2B6D] dark:text-white`}
              />
            </SettingFieldRow>

            <SettingFieldRow label="English Label">
              <input
                value={draft.label}
                onChange={(e) => setDraft((prev) => ({ ...prev, label: e.target.value }))}
                placeholder="English"
                className={SETTINGS_STUDIO_INPUT_CLASS}
              />
            </SettingFieldRow>

            <SettingFieldRow label="Native Label">
              <input
                value={draft.nativeLabel}
                onChange={(e) => setDraft((prev) => ({ ...prev, nativeLabel: e.target.value }))}
                placeholder="English"
                className={SETTINGS_STUDIO_INPUT_CLASS}
              />
            </SettingFieldRow>
          </div>

          <div className="space-y-3">
            <SettingsToggleRow
              title="Active in App"
              description="Make this language selectable inside mobile and admin language pickers."
              checked={draft.isActive !== false}
              onChange={(checked) => setDraft((prev) => ({ ...prev, isActive: checked }))}
            />

            <SettingsToggleRow
              title="Right-to-Left (RTL)"
              description="Mirror layout direction for scripts such as Urdu or Arabic."
              checked={Boolean(draft.isRtl)}
              onChange={(checked) => setDraft((prev) => ({ ...prev, isRtl: checked }))}
            />

            <SettingsToggleRow
              title="Default Fallback Locale"
              description="Use this locale when a client does not specify a preferred language."
              checked={Boolean(draft.isDefault)}
              onChange={(checked) => setDraft((prev) => ({ ...prev, isDefault: checked }))}
            />
          </div>
        </div>
      </Modal>

      <ConfirmationModal
        isOpen={confirmOpen}
        title={mode === 'add' ? `Add "${draft.label || draft.code}" Locale?` : `Save "${draft.label || draft.code}" Changes?`}
        description={`This will update language configuration (${draft.code.toUpperCase()} · ${draft.isRtl ? 'RTL' : 'LTR'}) across all app language pickers.`}
        confirmText={mode === 'add' ? 'Add Locale' : 'Save Changes'}
        cancelText="Go Back"
        variant="info"
        loading={isPending}
        onConfirm={() => void handleConfirm()}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  )
}

export default LocaleEditModal
