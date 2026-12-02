import React, { useEffect, useRef, useState } from 'react'
import { Car, Check, Plus, ShieldCheck, Trash2, UserCheck } from 'lucide-react'
import { Button } from '@/shared/components/ui/Button'
import { Modal } from '@/shared/components/ui/Modal'
import { ConfirmationModal } from '@/shared/components/ConfirmationModal'
import { EXECUTIVE_OUTLINE_BTN_CLASS } from '@/shared/components/executive'
import {
  SettingFieldRow,
  SettingsToggleRow,
  SettingsUnitNumberInput,
  SETTINGS_STUDIO_INPUT_CLASS,
} from './SettingsFormComponents'
import { formatDocKeyLabel, type OnboardingPreviewDraft } from './OnboardingFlowPreview'

export type OnboardingSectionKey = 'driver' | 'vehicle' | 'compliance'

export interface OnboardingSettingsEditModalProps {
  isOpen: boolean
  section: OnboardingSectionKey | null
  values: OnboardingPreviewDraft
  isPending?: boolean
  onClose: () => void
  onSubmit: (values: OnboardingPreviewDraft) => Promise<void>
}

const SECTION_META: Record<
  OnboardingSectionKey,
  { title: string; subtitle: string; icon: React.ReactNode; confirmDescription: string }
> = {
  driver: {
    title: 'Driver KYC Documents',
    subtitle:
      'Configure mandatory identity, driving licence, and verification document keys for drivers.',
    icon: <UserCheck className="w-5 h-5" />,
    confirmDescription:
      'Driver document key changes apply to all future registrations. Existing drivers will not be retroactively affected.',
  },
  vehicle: {
    title: 'Vehicle Compliance Documents',
    subtitle:
      'Specify registration certificate, insurance, and permit keys required for every vehicle.',
    icon: <Car className="w-5 h-5" />,
    confirmDescription:
      'Vehicle document key changes apply to all future vehicle registrations. Existing vehicles keep their current requirements.',
  },
  compliance: {
    title: 'Approval Gate & Expiry Alerts',
    subtitle:
      'Enforce strict admin approval before driver activation and configure expiry alert lead times.',
    icon: <ShieldCheck className="w-5 h-5" />,
    confirmDescription:
      'Approval gate and expiry warning changes take effect immediately on all pending and new driver onboarding flows.',
  },
}

// ─── DocumentKeyListEditor (embedded in modal) ──────────────────────────────

interface DocumentKeyListEditorProps {
  label: string
  hint: string
  placeholder: string
  items: string[]
  onChange: (items: string[]) => void
}

const DocumentKeyListEditor: React.FC<DocumentKeyListEditorProps> = ({
  label,
  hint,
  placeholder,
  items,
  onChange,
}) => {
  const [draftKey, setDraftKey] = useState('')

  const appendKeys = (raw: string) => {
    const incoming = raw
      .split(/[\r\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean)
    if (incoming.length === 0) return

    const existing = new Set(items)
    const next = [...items]
    for (const key of incoming) {
      if (!existing.has(key)) {
        existing.add(key)
        next.push(key)
      }
    }
    onChange(next)
    setDraftKey('')
  }

  const removeKey = (keyToRemove: string) => {
    onChange(items.filter((k) => k !== keyToRemove))
  }

  return (
    <SettingFieldRow label={label} hint={hint}>
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <input
            value={draftKey}
            onChange={(e) => setDraftKey(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                appendKeys(draftKey)
              }
            }}
            onPaste={(e) => {
              const text = e.clipboardData.getData('text')
              if (/[\r\n,]/.test(text)) {
                e.preventDefault()
                appendKeys(text)
              }
            }}
            placeholder={placeholder}
            className={`${SETTINGS_STUDIO_INPUT_CLASS} font-mono`}
          />
          <button
            type="button"
            disabled={!draftKey.trim()}
            onClick={() => appendKeys(draftKey)}
            className={EXECUTIVE_OUTLINE_BTN_CLASS}
          >
            <Plus className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
            <span>Add</span>
          </button>
        </div>

        {items.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/30 px-4 py-5 text-center text-xs text-slate-500 dark:text-slate-400">
            No required documents configured yet. Add a document type key above.
          </div>
        ) : (
          <div className="space-y-2">
            {items.map((docKey) => (
              <div
                key={docKey}
                className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#1F2B6D] dark:text-white truncate">
                    {formatDocKeyLabel(docKey)}
                  </p>
                  <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                    {docKey}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => removeKey(docKey)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors shrink-0"
                  aria-label={`Remove ${docKey}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </SettingFieldRow>
  )
}

// ─── Main modal ──────────────────────────────────────────────────────────────

export const OnboardingSettingsEditModal: React.FC<OnboardingSettingsEditModalProps> = ({
  isOpen,
  section,
  values,
  isPending = false,
  onClose,
  onSubmit,
}) => {
  const wasOpenRef = useRef(false)
  const [draft, setDraft] = useState<OnboardingPreviewDraft>(values)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  useEffect(() => {
    const justOpened = isOpen && !wasOpenRef.current
    wasOpenRef.current = isOpen
    if (!justOpened) return
    setDraft(values)
    setSaveError(null)
    setConfirmOpen(false)
  }, [isOpen, values])

  const handleConfirm = async () => {
    setConfirmOpen(false)
    setSaveError(null)
    try {
      await onSubmit(draft)
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Could not save onboarding settings')
    }
  }

  const handleClose = () => {
    if (!isPending) onClose()
  }

  if (!section) return null

  const meta = SECTION_META[section]

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={handleClose}
        size="lg"
        icon={meta.icon}
        title={meta.title}
        subtitle={meta.subtitle}
        footer={
          <div className="flex items-center justify-between w-full gap-3">
            <div className="hidden sm:block text-xs text-slate-500 dark:text-slate-400">
              Changes apply to all future driver & vehicle registrations.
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
                disabled={isPending}
                onClick={() => setConfirmOpen(true)}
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

          {section === 'driver' && (
            <DocumentKeyListEditor
              label="Driver Document Keys"
              hint="Press Enter or click Add (comma or multi-line paste is supported)."
              placeholder="e.g. driving_licence"
              items={draft.driverRequiredDocuments}
              onChange={(items) =>
                setDraft((prev) => ({ ...prev, driverRequiredDocuments: items }))
              }
            />
          )}

          {section === 'vehicle' && (
            <DocumentKeyListEditor
              label="Vehicle Document Keys"
              hint="Press Enter or click Add (comma or multi-line paste is supported)."
              placeholder="e.g. insurance"
              items={draft.vehicleRequiredDocuments}
              onChange={(items) =>
                setDraft((prev) => ({ ...prev, vehicleRequiredDocuments: items }))
              }
            />
          )}

          {section === 'compliance' && (
            <div className="space-y-5">
              <SettingsToggleRow
                title="Require Approved Documents"
                description="Block driver onboarding completion until every required KYC & vehicle document is approved."
                checked={draft.requireApprovedDocuments}
                onChange={(checked) =>
                  setDraft((prev) => ({ ...prev, requireApprovedDocuments: checked }))
                }
              />

              <SettingFieldRow
                label="Document Expiry Warning Lead Time"
                hint="Days before a document expires when proactive renewal alerts begin firing."
              >
                <SettingsUnitNumberInput
                  value={draft.driverDocExpiryWarningDays}
                  onChange={(days) =>
                    setDraft((prev) => ({ ...prev, driverDocExpiryWarningDays: days }))
                  }
                  min={0}
                  unit="days"
                />
              </SettingFieldRow>
            </div>
          )}
        </div>
      </Modal>

      <ConfirmationModal
        isOpen={confirmOpen}
        title={`Save ${meta.title}?`}
        description={meta.confirmDescription}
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

export default OnboardingSettingsEditModal
