import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Check, KeyRound, MessageSquare, SlidersHorizontal } from 'lucide-react'
import { Button } from '@/shared/components/ui/Button'
import { Modal } from '@/shared/components/ui/Modal'
import { ConfirmationModal } from '@/shared/components/ConfirmationModal'
import {
  SETTINGS_STUDIO_INPUT_CLASS,
  SecretField,
  SettingFieldRow,
  SettingsUnitNumberInput,
  isSecretDirty,
} from '@/modules/platform/system-settings/components'
import type { SmsProviderName } from '@/modules/platform/system-settings/types'

export type SmsSectionKey = 'provider' | 'credentials' | 'dlt'

export interface SmsFormDraft {
  provider: SmsProviderName
  apiKey: string
  username: string
  password: string
  customerId: string
  senderId: string
  entityId: string
  otpTemplateId: string
  timeoutMs: number
}

export interface SmsIntegrationEditModalProps {
  isOpen: boolean
  section: SmsSectionKey | null
  values: SmsFormDraft
  airtelConfigured: boolean
  isPending?: boolean
  onClose: () => void
  onSubmit: (values: SmsFormDraft) => Promise<void>
}

const SECTION_META: Record<
  SmsSectionKey,
  { title: string; subtitle: string; icon: React.ReactNode; confirmDescription: string }
> = {
  provider: {
    title: 'SMS Gateway Provider & Timeout',
    subtitle: 'Select the active SMS provider backend and HTTP dispatch timeout SLA.',
    icon: <SlidersHorizontal className="w-5 h-5" />,
    confirmDescription:
      'SMS provider selection and timeout SLA changes take effect immediately for all outbound OTP messages.',
  },
  credentials: {
    title: 'Airtel IQ Authentication',
    subtitle: 'Manage Airtel IQ Basic Auth credentials, Bearer API token, and customer ID.',
    icon: <KeyRound className="w-5 h-5" />,
    confirmDescription:
      'Updated Airtel IQ authentication keys will be encrypted and used for subsequent SMS dispatches.',
  },
  dlt: {
    title: 'DLT Compliance & Templates',
    subtitle: 'Configure TRAI DLT header, registered PE Entity ID, and OTP template ID.',
    icon: <MessageSquare className="w-5 h-5" />,
    confirmDescription:
      'Updated DLT sender ID, Entity ID, and template ID will apply to all newly sent SMS templates.',
  },
}

export const SmsIntegrationEditModal: React.FC<SmsIntegrationEditModalProps> = ({
  isOpen,
  section,
  values,
  airtelConfigured,
  isPending = false,
  onClose,
  onSubmit,
}) => {
  const wasOpenRef = useRef(false)
  const [draft, setDraft] = useState<SmsFormDraft>(values)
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

  const isDirty = useMemo(() => {
    if (!section) return false
    if (section === 'provider') {
      return draft.provider !== values.provider || draft.timeoutMs !== values.timeoutMs
    }
    if (section === 'credentials') {
      return (
        draft.username !== values.username ||
        draft.customerId !== values.customerId ||
        isSecretDirty(draft.password, values.password) ||
        isSecretDirty(draft.apiKey, values.apiKey)
      )
    }
    return (
      draft.senderId !== values.senderId ||
      draft.entityId !== values.entityId ||
      draft.otpTemplateId !== values.otpTemplateId
    )
  }, [section, draft, values])

  const handleConfirm = async () => {
    setConfirmOpen(false)
    setSaveError(null)
    try {
      await onSubmit(draft)
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Could not save SMS settings')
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

          {section === 'provider' && (
            <div className="space-y-4">
              <SettingFieldRow
                label="Provider"
                hint="Use Mock for non-production environments; select Airtel IQ for live OTP dispatch."
              >
                <select
                  value={draft.provider}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      provider: e.target.value as SmsProviderName,
                    }))
                  }
                  className={SETTINGS_STUDIO_INPUT_CLASS}
                >
                  <option value="mock">mock (Testing mode)</option>
                  <option value="airtel">airtel (Airtel IQ Production)</option>
                </select>
              </SettingFieldRow>

              <SettingFieldRow
                label="Request Timeout SLA"
                hint="Maximum milliseconds to wait for gateway acceptance before timing out."
              >
                <SettingsUnitNumberInput
                  value={draft.timeoutMs}
                  onChange={(val) => setDraft((prev) => ({ ...prev, timeoutMs: val }))}
                  min={0}
                  step={500}
                  unit="ms"
                />
              </SettingFieldRow>
            </div>
          )}

          {section === 'credentials' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <SettingFieldRow label="Airtel Username (Basic Auth)">
                  <input
                    value={draft.username}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, username: e.target.value }))
                    }
                    placeholder="Username for Airtel IQ Basic Auth"
                    className={SETTINGS_STUDIO_INPUT_CLASS}
                  />
                </SettingFieldRow>

                <SettingFieldRow label="Customer / Account ID">
                  <input
                    value={draft.customerId}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, customerId: e.target.value }))
                    }
                    placeholder="Optional customer ID"
                    className={SETTINGS_STUDIO_INPUT_CLASS}
                  />
                </SettingFieldRow>
              </div>

              <SecretField
                label="Airtel Password (Basic Auth)"
                value={draft.password}
                onChange={(val) => setDraft((prev) => ({ ...prev, password: val }))}
                configured={airtelConfigured}
              />

              <SecretField
                label="Airtel API Key (Bearer / Token Auth - Alternative)"
                value={draft.apiKey}
                onChange={(val) => setDraft((prev) => ({ ...prev, apiKey: val }))}
                configured={airtelConfigured}
              />
            </div>
          )}

          {section === 'dlt' && (
            <div className="space-y-4">
              <SettingFieldRow
                label="Sender / Header"
                hint="Registered 6-character alphanumeric DLT header."
              >
                <input
                  value={draft.senderId}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, senderId: e.target.value }))
                  }
                  maxLength={12}
                  placeholder="DLT Header (e.g. ZARORT)"
                  className={`${SETTINGS_STUDIO_INPUT_CLASS} uppercase font-mono font-semibold text-[#1F2B6D] dark:text-white`}
                />
              </SettingFieldRow>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <SettingFieldRow label="DLT Entity ID">
                  <input
                    value={draft.entityId}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, entityId: e.target.value }))
                    }
                    placeholder="DLT PE Entity ID"
                    className={`${SETTINGS_STUDIO_INPUT_CLASS} font-mono`}
                  />
                </SettingFieldRow>

                <SettingFieldRow label="OTP Template ID">
                  <input
                    value={draft.otpTemplateId}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, otpTemplateId: e.target.value }))
                    }
                    placeholder="DLT Content Template ID"
                    className={`${SETTINGS_STUDIO_INPUT_CLASS} font-mono`}
                  />
                </SettingFieldRow>
              </div>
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

export default SmsIntegrationEditModal
