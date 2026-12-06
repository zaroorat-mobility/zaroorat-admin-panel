import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Check, KeyRound } from 'lucide-react'
import { Button } from '@/shared/components/ui/Button'
import { Modal } from '@/shared/components/ui/Modal'
import { ConfirmationModal } from '@/shared/components/ConfirmationModal'
import {
  SETTINGS_STUDIO_INPUT_CLASS,
  SecretField,
  SettingFieldRow,
  isSecretDirty,
} from '@/modules/platform/system-settings/components'

export interface MapCredentialsDraft {
  apiKey: string
  clientSdkKey: string
  baseUrl: string
}

export interface MapSettingsEditModalProps {
  isOpen: boolean
  values: MapCredentialsDraft
  googleConfigured: boolean
  isPending?: boolean
  onClose: () => void
  onSubmit: (values: MapCredentialsDraft) => Promise<void>
}

export const MapSettingsEditModal: React.FC<MapSettingsEditModalProps> = ({
  isOpen,
  values,
  googleConfigured,
  isPending = false,
  onClose,
  onSubmit,
}) => {
  const wasOpenRef = useRef(false)
  const [draft, setDraft] = useState<MapCredentialsDraft>(values)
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

  const isDirty = useMemo(
    () =>
      isSecretDirty(draft.apiKey, values.apiKey) ||
      draft.clientSdkKey.trim() !== values.clientSdkKey ||
      draft.baseUrl !== values.baseUrl,
    [draft, values],
  )

  const handleConfirm = async () => {
    setConfirmOpen(false)
    setSaveError(null)
    try {
      await onSubmit(draft)
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Could not save Google Maps settings')
    }
  }

  const handleClose = () => {
    if (!isPending) onClose()
  }

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={handleClose}
        size="lg"
        icon={<KeyRound className="w-5 h-5" />}
        title="Google Maps Platform Credentials"
        subtitle="Configure server-side routing/places credentials, browser tile SDK key, and proxy URL."
        footer={
          <div className="flex items-center justify-between w-full gap-3">
            <div className="hidden sm:block text-xs text-slate-500 dark:text-slate-400">
              Server keys remain write-only in transit.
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

          <SecretField
            label="Server API Key (Private)"
            value={draft.apiKey}
            onChange={(val) => setDraft((prev) => ({ ...prev, apiKey: val }))}
            configured={googleConfigured}
            hint="Backend-only key used for Directions, Distance Matrix, Geocoding, and Places API (New). Never sent to browsers or mobile apps."
          />

          <SettingFieldRow
            label="Client SDK Key (Browser Tiles & Admin Studio)"
            hint="HTTP-referrer-restricted publishable key used for web map rendering. Leave blank to retain the stored browser key."
          >
            <input
              type="text"
              value={draft.clientSdkKey}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, clientSdkKey: e.target.value }))
              }
              placeholder="Leave blank to keep stored browser key"
              autoComplete="off"
              className={`${SETTINGS_STUDIO_INPUT_CLASS} font-mono`}
            />
          </SettingFieldRow>

          <SettingFieldRow
            label="Base URL Override"
            hint="Optional Google Maps API enterprise proxy or gateway URL."
          >
            <input
              value={draft.baseUrl}
              onChange={(e) => setDraft((prev) => ({ ...prev, baseUrl: e.target.value }))}
              placeholder="https://maps.googleapis.com/maps/api"
              className={`${SETTINGS_STUDIO_INPUT_CLASS} font-mono`}
            />
          </SettingFieldRow>
        </div>
      </Modal>

      <ConfirmationModal
        isOpen={confirmOpen}
        title="Save Google Maps Credentials?"
        description="Updated Google Maps API keys and base URL overrides will apply immediately to routing, geocoding, and Admin Studio tiles."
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

export default MapSettingsEditModal
