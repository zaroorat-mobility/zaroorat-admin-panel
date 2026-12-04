import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Bell, Check, KeyRound, SlidersHorizontal } from 'lucide-react'
import { Button } from '@/shared/components/ui/Button'
import { Modal } from '@/shared/components/ui/Modal'
import { ConfirmationModal } from '@/shared/components/ConfirmationModal'
import {
  SETTINGS_STUDIO_INPUT_CLASS,
  SecretField,
  SettingFieldRow,
  isSecretDirty,
} from '@/modules/platform/system-settings/components'
import type { PushProviderName } from '@/modules/platform/system-settings/types'

export type PushSectionKey = 'provider' | 'credentials'

export interface PushFormDraft {
  provider: PushProviderName
  fcmServerKey: string
}

export interface PushIntegrationEditModalProps {
  isOpen: boolean
  section: PushSectionKey | null
  values: PushFormDraft
  fcmConfigured: boolean
  isPending?: boolean
  onClose: () => void
  onSubmit: (values: PushFormDraft) => Promise<void>
}

const SECTION_META: Record<
  PushSectionKey,
  { title: string; subtitle: string; icon: React.ReactNode; confirmDescription: string }
> = {
  provider: {
    title: 'Push Notification Dispatch',
    subtitle: 'Configure mobile push notification delivery across Rider and Driver mobile apps.',
    icon: <Bell className="w-5 h-5" />,
    confirmDescription:
      'Active push adapter routing will update immediately across Rider and Driver push notifications.',
  },
  credentials: {
    title: 'FCM Credential Storage',
    subtitle: 'Store Firebase Cloud Messaging server keys used by real-time ride dispatch events.',
    icon: <KeyRound className="w-5 h-5" />,
    confirmDescription:
      'Your Firebase Cloud Messaging server key will be encrypted and updated for live push delivery.',
  },
}

export const PushIntegrationEditModal: React.FC<PushIntegrationEditModalProps> = ({
  isOpen,
  section,
  values,
  fcmConfigured,
  isPending = false,
  onClose,
  onSubmit,
}) => {
  const wasOpenRef = useRef(false)
  const [draft, setDraft] = useState<PushFormDraft>(values)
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
      return draft.provider !== values.provider
    }
    return isSecretDirty(draft.fcmServerKey, values.fcmServerKey)
  }, [section, draft, values])

  const handleConfirm = async () => {
    setConfirmOpen(false)
    setSaveError(null)
    try {
      await onSubmit(draft)
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Could not save push settings')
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
        icon={section === 'provider' ? <SlidersHorizontal className="w-5 h-5" /> : meta.icon}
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
            <SettingFieldRow
              label="Provider"
              hint="Active backend adapter handling ride state, driver ping, and alert notifications."
            >
              <select
                value={draft.provider}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    provider: e.target.value as PushProviderName,
                  }))
                }
                className={SETTINGS_STUDIO_INPUT_CLASS}
              >
                <option value="fcm">fcm (Firebase Cloud Messaging)</option>
                <option value="mock">mock (Testing mode)</option>
              </select>
            </SettingFieldRow>
          )}

          {section === 'credentials' && (
            <SecretField
              label="FCM server key"
              value={draft.fcmServerKey}
              onChange={(val) => setDraft((prev) => ({ ...prev, fcmServerKey: val }))}
              configured={fcmConfigured}
              hint="Firebase Cloud Messaging key used when dispatching live push payloads."
            />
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

export default PushIntegrationEditModal
