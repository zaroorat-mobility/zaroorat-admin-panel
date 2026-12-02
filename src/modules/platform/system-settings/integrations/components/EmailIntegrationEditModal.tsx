import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Check, KeyRound, Mail } from 'lucide-react'
import { Button } from '@/shared/components/ui/Button'
import { Modal } from '@/shared/components/ui/Modal'
import { ConfirmationModal } from '@/shared/components/ConfirmationModal'
import {
  SETTINGS_STUDIO_INPUT_CLASS,
  SecretField,
  SettingFieldRow,
  isSecretDirty,
} from '@/modules/platform/system-settings/components'
import type { EmailProviderName } from '@/modules/platform/system-settings/types'

export type EmailSectionKey = 'relay' | 'credentials'

export interface EmailFormDraft {
  provider: EmailProviderName
  host: string
  port: number
  user: string
  password: string
  fromAddress: string
}

export interface EmailIntegrationEditModalProps {
  isOpen: boolean
  section: EmailSectionKey | null
  values: EmailFormDraft
  smtpConfigured: boolean
  isPending?: boolean
  onClose: () => void
  onSubmit: (values: EmailFormDraft) => Promise<void>
}

const SECTION_META: Record<
  EmailSectionKey,
  { title: string; subtitle: string; icon: React.ReactNode; confirmDescription: string }
> = {
  relay: {
    title: 'Email & SMTP Relay',
    subtitle: 'Configure transactional email host, port, and sender envelope address.',
    icon: <Mail className="w-5 h-5" />,
    confirmDescription:
      'Updated SMTP relay host, port, and sender envelope address apply immediately to outbound emails.',
  },
  credentials: {
    title: 'SMTP Authentication',
    subtitle: 'Manage relay login username and encrypted password credentials.',
    icon: <KeyRound className="w-5 h-5" />,
    confirmDescription:
      'Updated SMTP authentication credentials will be encrypted and used for subsequent email deliveries.',
  },
}

export const EmailIntegrationEditModal: React.FC<EmailIntegrationEditModalProps> = ({
  isOpen,
  section,
  values,
  smtpConfigured,
  isPending = false,
  onClose,
  onSubmit,
}) => {
  const wasOpenRef = useRef(false)
  const [draft, setDraft] = useState<EmailFormDraft>(values)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  useEffect(() => {
    const justOpened = isOpen && !wasOpenRef.current
    wasOpenRef.current = isOpen
    if (!justOpened) return
    setDraft({
      ...values,
      provider: values.provider === 'mock' ? 'smtp' : values.provider,
    })
    setSaveError(null)
    setConfirmOpen(false)
  }, [isOpen, values])

  const isDirty = useMemo(() => {
    if (!section) return false
    if (section === 'relay') {
      const normalizedProvider = values.provider === 'mock' ? 'smtp' : values.provider
      return (
        draft.provider !== normalizedProvider ||
        values.provider === 'mock' ||
        draft.host !== values.host ||
        draft.port !== values.port ||
        draft.fromAddress !== values.fromAddress
      )
    }
    return (
      draft.user !== values.user || isSecretDirty(draft.password, values.password)
    )
  }, [section, draft, values])

  const handleConfirm = async () => {
    setConfirmOpen(false)
    setSaveError(null)
    try {
      await onSubmit(draft)
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Could not save email settings')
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
              Secrets remain write-only in transit.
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

          {section === 'relay' && (
            <div className="space-y-4">
              <SettingFieldRow label="Provider">
                <select
                  value={draft.provider}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      provider: e.target.value as EmailProviderName,
                    }))
                  }
                  className={SETTINGS_STUDIO_INPUT_CLASS}
                >
                  <option value="smtp">smtp</option>
                </select>
              </SettingFieldRow>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <SettingFieldRow label="SMTP host">
                  <input
                    value={draft.host}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, host: e.target.value }))
                    }
                    placeholder="smtp.example.com"
                    className={SETTINGS_STUDIO_INPUT_CLASS}
                  />
                </SettingFieldRow>

                <SettingFieldRow label="SMTP port">
                  <input
                    type="number"
                    value={draft.port}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        port: Number(e.target.value) || 0,
                      }))
                    }
                    onWheel={(e) => e.currentTarget.blur()}
                    className={`${SETTINGS_STUDIO_INPUT_CLASS} font-mono font-semibold text-[#1F2B6D] dark:text-white`}
                  />
                </SettingFieldRow>
              </div>

              <SettingFieldRow
                label="From address"
                hint="Visible reply-to / sender email on ride receipts and settlement statements."
              >
                <input
                  type="email"
                  value={draft.fromAddress}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, fromAddress: e.target.value }))
                  }
                  placeholder="noreply@zaroorat.com"
                  className={SETTINGS_STUDIO_INPUT_CLASS}
                />
              </SettingFieldRow>
            </div>
          )}

          {section === 'credentials' && (
            <div className="space-y-4">
              <SettingFieldRow label="SMTP user">
                <input
                  value={draft.user}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, user: e.target.value }))
                  }
                  placeholder="SMTP relay username"
                  className={SETTINGS_STUDIO_INPUT_CLASS}
                />
              </SettingFieldRow>

              <SecretField
                label="SMTP password"
                value={draft.password}
                onChange={(val) => setDraft((prev) => ({ ...prev, password: val }))}
                configured={smtpConfigured}
              />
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

export default EmailIntegrationEditModal
