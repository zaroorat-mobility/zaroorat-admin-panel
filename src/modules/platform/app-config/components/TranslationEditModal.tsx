import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Check, Languages } from 'lucide-react'
import { Button } from '@/shared/components/ui/Button'
import { Modal } from '@/shared/components/ui/Modal'
import { ConfirmationModal } from '@/shared/components/ConfirmationModal'
import { StatusPill } from '@/shared/components/executive'
import {
  SETTINGS_STUDIO_TEXTAREA_CLASS,
  SettingFieldRow,
} from '@/modules/platform/system-settings/components'
import type { AppClient } from '../types'

export interface TranslationLocaleMeta {
  code: string
  label: string
  nativeLabel: string
  isRtl: boolean
}

export interface TranslationEditModalProps {
  isOpen: boolean
  app: AppClient
  translationKey: string | null
  locales: TranslationLocaleMeta[]
  initialByLocale: Record<string, string>
  isPending?: boolean
  onClose: () => void
  onSubmit: (key: string, valuesByLocale: Record<string, string>) => Promise<void>
}

export const TranslationEditModal: React.FC<TranslationEditModalProps> = ({
  isOpen,
  app,
  translationKey,
  locales,
  initialByLocale,
  isPending = false,
  onClose,
  onSubmit,
}) => {
  const wasOpenRef = useRef(false)
  const [draft, setDraft] = useState<Record<string, string>>(initialByLocale)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  useEffect(() => {
    const justOpened = isOpen && !wasOpenRef.current
    wasOpenRef.current = isOpen
    if (!justOpened) return
    setDraft(initialByLocale)
    setSaveError(null)
    setConfirmOpen(false)
  }, [isOpen, initialByLocale])

  const changedLocales = useMemo(
    () =>
      locales
        .filter((l) => (draft[l.code] ?? '') !== (initialByLocale[l.code] ?? ''))
        .map((l) => l.code),
    [locales, draft, initialByLocale],
  )

  const isDirty = changedLocales.length > 0

  const handleConfirm = async () => {
    if (!translationKey) return
    setConfirmOpen(false)
    setSaveError(null)
    try {
      await onSubmit(translationKey, draft)
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Could not save translations')
    }
  }

  const handleClose = () => {
    if (!isPending) onClose()
  }

  if (!translationKey) return null

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={handleClose}
        size="lg"
        icon={<Languages className="w-5 h-5" />}
        title={`Edit Translation · ${app.toUpperCase()}`}
        subtitle="Update localized strings across all active languages for this key."
        footer={
          <div className="flex items-center justify-between w-full gap-3">
            <div className="hidden sm:block text-xs text-slate-500 dark:text-slate-400">
              Publish bundle to push copy updates to live apps.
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
                onClick={() => setConfirmOpen(true)}
                icon={<Check className="w-4 h-4" />}
              >
                Save Changes
              </Button>
            </div>
          </div>
        }
      >
        <div className="space-y-4 text-left">
          {saveError && (
            <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 px-4 py-3 text-xs font-medium text-rose-700 dark:text-rose-300">
              {saveError}
            </div>
          )}

          {/* Key Banner */}
          <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 px-4 py-3 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                Translation Key
              </p>
              <p className="text-xs font-mono font-bold text-[#1F2B6D] dark:text-white truncate">
                {translationKey}
              </p>
            </div>
            <StatusPill
              label={`${locales.length} locales`}
              tone="blue"
              showDot={false}
            />
          </div>

          <div className="space-y-4">
            {locales.map((loc) => (
              <SettingFieldRow
                key={loc.code}
                label={`${loc.nativeLabel || loc.label} (${loc.code.toUpperCase()})`}
                hint={loc.isRtl ? 'Right-to-left (RTL) input enabled' : undefined}
              >
                <textarea
                  rows={2}
                  dir={loc.isRtl ? 'rtl' : 'ltr'}
                  value={draft[loc.code] ?? ''}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, [loc.code]: e.target.value }))
                  }
                  placeholder={`Enter ${loc.label} copy...`}
                  className={SETTINGS_STUDIO_TEXTAREA_CLASS}
                />
              </SettingFieldRow>
            ))}
          </div>
        </div>
      </Modal>

      <ConfirmationModal
        isOpen={confirmOpen}
        title="Save Translations?"
        description={`This updates "${translationKey}" across ${changedLocales.length} locale(s) (${changedLocales.map((c) => c.toUpperCase()).join(', ')}) for the ${app} app.`}
        confirmText="Save Changes"
        cancelText="Go Back"
        variant="info"
        loading={isPending}
        onConfirm={() => void handleConfirm()}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  )
}

export default TranslationEditModal
