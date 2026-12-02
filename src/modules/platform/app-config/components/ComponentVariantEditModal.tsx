import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Check, SlidersHorizontal } from 'lucide-react'
import { Button } from '@/shared/components/ui/Button'
import { Modal } from '@/shared/components/ui/Modal'
import { ConfirmationModal } from '@/shared/components/ConfirmationModal'
import type { ButtonVariant } from '@/design-system/tokens'
import {
  SETTINGS_STUDIO_INPUT_CLASS,
  SettingFieldRow,
} from '@/modules/platform/system-settings/components'
import { cn } from '@/shared/utils'
import { componentsFormSchema, type ComponentsFormValues } from '../schemas'
import type { AppClient, AppColorScheme } from '../types'

export type VariantFormSpec = ComponentsFormValues['button'][ButtonVariant]

export interface ComponentVariantEditModalProps {
  isOpen: boolean
  variant: ButtonVariant | null
  app: AppClient
  colorScheme: AppColorScheme
  allValues: ComponentsFormValues
  isPending?: boolean
  onClose: () => void
  onSubmit: (values: ComponentsFormValues) => Promise<void>
}

const COLOR_FIELDS: ReadonlyArray<{
  key: 'background' | 'backgroundHover' | 'text' | 'border'
  label: string
}> = [
  { key: 'background', label: 'Background' },
  { key: 'backgroundHover', label: 'Background Hover' },
  { key: 'text', label: 'Text Color' },
  { key: 'border', label: 'Border Color' },
]

export const ComponentVariantEditModal: React.FC<ComponentVariantEditModalProps> = ({
  isOpen,
  variant,
  app,
  colorScheme,
  allValues,
  isPending = false,
  onClose,
  onSubmit,
}) => {
  const wasOpenRef = useRef(false)
  const [draft, setDraft] = useState<VariantFormSpec>(
    variant ? allValues.button[variant] : allValues.button.primary,
  )
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  useEffect(() => {
    const justOpened = isOpen && !wasOpenRef.current
    wasOpenRef.current = isOpen
    if (!justOpened || !variant) return
    setDraft(allValues.button[variant])
    setSaveError(null)
    setConfirmOpen(false)
  }, [isOpen, variant, allValues])

  const initialVariantSpec = variant ? allValues.button[variant] : null
  const isDirty = useMemo(
    () =>
      initialVariantSpec != null &&
      JSON.stringify(draft) !== JSON.stringify(initialVariantSpec),
    [draft, initialVariantSpec],
  )

  const handleSaveClick = () => {
    if (!variant) return
    const nextAll: ComponentsFormValues = {
      ...allValues,
      button: {
        ...allValues.button,
        [variant]: draft,
      },
    }
    const parsed = componentsFormSchema.safeParse(nextAll)
    if (!parsed.success) {
      setSaveError(
        parsed.error.issues[0]?.message ?? 'Please enter valid colors and button dimensions.',
      )
      return
    }
    setSaveError(null)
    setConfirmOpen(true)
  }

  const handleConfirm = async () => {
    if (!variant) return
    setConfirmOpen(false)
    setSaveError(null)
    try {
      const nextAll = componentsFormSchema.parse({
        ...allValues,
        button: {
          ...allValues.button,
          [variant]: draft,
        },
      })
      await onSubmit(nextAll)
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Could not save component style')
    }
  }

  const handleClose = () => {
    if (!isPending) onClose()
  }

  if (!variant) return null

  const variantTitle = `${variant.charAt(0).toUpperCase()}${variant.slice(1)} Button`

  const renderPreviewBtn = (label: string, state: 'default' | 'hover' | 'disabled') => {
    const bg =
      state === 'hover' && draft.backgroundHover
        ? draft.backgroundHover
        : state === 'disabled' && draft.backgroundDisabled
          ? draft.backgroundDisabled
          : draft.background
    const color =
      state === 'disabled' && draft.textDisabled ? draft.textDisabled : draft.text
    return (
      <button
        type="button"
        disabled={state === 'disabled'}
        className="px-4 inline-flex items-center justify-center cursor-default"
        style={{
          backgroundColor: bg || '#1F2B6D',
          color: color || '#FFFFFF',
          border: draft.border ? `1px solid ${draft.border}` : '1px solid transparent',
          borderRadius: `${draft.borderRadius}px`,
          height: `${draft.height}px`,
          fontSize: `${draft.fontSize}px`,
          fontWeight: draft.fontWeight,
          opacity: state === 'disabled' && !draft.backgroundDisabled ? 0.5 : 1,
        }}
      >
        {label}
      </button>
    )
  }

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={handleClose}
        size="lg"
        icon={<SlidersHorizontal className="w-5 h-5" />}
        title={`${variantTitle} · ${app.toUpperCase()} (${colorScheme})`}
        subtitle="Configure colors, hover contrast, corner radius, height, and font weight."
        footer={
          <div className="flex items-center justify-between w-full gap-3">
            <div className="hidden sm:block text-xs text-slate-500 dark:text-slate-400">
              Publish bundle to push button updates to live apps.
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
                Save Changes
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

          {/* Clean Flat Preview Strip */}
          <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              States Preview
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {renderPreviewBtn('Default', 'default')}
              {renderPreviewBtn('Hover', 'hover')}
              {renderPreviewBtn('Disabled', 'disabled')}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {COLOR_FIELDS.map(({ key, label }) => {
              const value = draft[key] ?? ''
              const pickerValue = /^#[0-9A-Fa-f]{6}$/.test(value) ? value : '#000000'
              return (
                <div key={key} className="space-y-1.5 text-left">
                  <label className="block text-xs font-bold text-[#1F2B6D] dark:text-slate-200 truncate">
                    {label}
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={pickerValue}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          [key]: e.target.value.toUpperCase(),
                        }))
                      }
                      className="h-10 w-10 shrink-0 cursor-pointer rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-900 shadow-2xs"
                      aria-label={`${label} color picker`}
                    />
                    <input
                      value={value}
                      placeholder={key === 'border' || key === 'backgroundHover' ? 'Optional' : '#000000'}
                      onChange={(e) =>
                        setDraft((prev) => ({ ...prev, [key]: e.target.value }))
                      }
                      className={cn(SETTINGS_STUDIO_INPUT_CLASS, 'font-mono text-xs')}
                    />
                  </div>
                </div>
              )
            })}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <SettingFieldRow label="Radius (px)">
              <input
                type="number"
                value={draft.borderRadius}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, borderRadius: Number(e.target.value) }))
                }
                onWheel={(e) => e.currentTarget.blur()}
                className={`${SETTINGS_STUDIO_INPUT_CLASS} font-mono font-semibold text-[#1F2B6D] dark:text-white`}
              />
            </SettingFieldRow>
            <SettingFieldRow label="Height (px)">
              <input
                type="number"
                value={draft.height}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, height: Number(e.target.value) }))
                }
                onWheel={(e) => e.currentTarget.blur()}
                className={`${SETTINGS_STUDIO_INPUT_CLASS} font-mono font-semibold text-[#1F2B6D] dark:text-white`}
              />
            </SettingFieldRow>
            <SettingFieldRow label="Font Size">
              <input
                type="number"
                value={draft.fontSize}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, fontSize: Number(e.target.value) }))
                }
                onWheel={(e) => e.currentTarget.blur()}
                className={`${SETTINGS_STUDIO_INPUT_CLASS} font-mono font-semibold text-[#1F2B6D] dark:text-white`}
              />
            </SettingFieldRow>
            <SettingFieldRow label="Weight">
              <input
                value={draft.fontWeight}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, fontWeight: e.target.value }))
                }
                className={`${SETTINGS_STUDIO_INPUT_CLASS} font-mono font-semibold text-[#1F2B6D] dark:text-white`}
              />
            </SettingFieldRow>
          </div>
        </div>
      </Modal>

      <ConfirmationModal
        isOpen={confirmOpen}
        title={`Save ${variantTitle} Style?`}
        description={`Updated colors and dimensions for "${variant}" will apply to ${app} (${colorScheme}).`}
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

export default ComponentVariantEditModal
