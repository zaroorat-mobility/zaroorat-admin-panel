import React, { useEffect, useRef, useState } from 'react'
import { Check, Clock, KeyRound, ShieldAlert } from 'lucide-react'
import { Button } from '@/shared/components/ui/Button'
import { Modal } from '@/shared/components/ui/Modal'
import { ConfirmationModal } from '@/shared/components/ConfirmationModal'
import { SettingFieldRow, SettingsToggleRow, SettingsUnitNumberInput } from './SettingsFormComponents'
import type { OtpPreviewDraft } from './OtpFlowPreview'

export type OtpSectionKey = 'verification' | 'timing' | 'lockout'

export interface OtpSettingsEditModalProps {
  isOpen: boolean
  section: OtpSectionKey | null
  values: OtpPreviewDraft
  isPending?: boolean
  onClose: () => void
  onSubmit: (values: OtpPreviewDraft) => Promise<void>
}

const SECTION_META: Record<
  OtpSectionKey,
  { title: string; subtitle: string; icon: React.ReactNode; confirmDescription: string }
> = {
  verification: {
    title: 'Verification & Code',
    subtitle: 'Control global SMS/OTP enforcement and the numeric verification code length.',
    icon: <KeyRound className="w-5 h-5" />,
    confirmDescription:
      'OTP enforcement and code length changes apply immediately to all new login and ride PIN verification flows.',
  },
  timing: {
    title: 'Expiry & Resend',
    subtitle: 'Tune how long generated OTP codes stay valid and when users can request a resend.',
    icon: <Clock className="w-5 h-5" />,
    confirmDescription:
      'Code expiry TTL and resend cooldown will apply to all newly issued OTP codes immediately.',
  },
  lockout: {
    title: 'Retries & Lockout',
    subtitle: 'Protect logins and ride PIN checks against brute-force verification retries.',
    icon: <ShieldAlert className="w-5 h-5" />,
    confirmDescription:
      'Max attempt limits and lockout duration take effect immediately on the next failed OTP verification.',
  },
}

export const OtpSettingsEditModal: React.FC<OtpSettingsEditModalProps> = ({
  isOpen,
  section,
  values,
  isPending = false,
  onClose,
  onSubmit,
}) => {
  const wasOpenRef = useRef(false)
  const [draft, setDraft] = useState<OtpPreviewDraft>(values)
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

  const setNum =
    (key: Exclude<keyof OtpPreviewDraft, 'enabled'>) => (val: number) =>
      setDraft((prev) => ({ ...prev, [key]: val }))

  const handleConfirm = async () => {
    setConfirmOpen(false)
    setSaveError(null)
    try {
      await onSubmit(draft)
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Could not save OTP settings')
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
              Changes apply immediately to all active OTP flows.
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

          {section === 'verification' && (
            <div className="space-y-5">
              <SettingsToggleRow
                title="Enable OTP Verification"
                description="Require SMS/OTP verification for logins and ride start PIN verification."
                checked={draft.enabled}
                onChange={(checked) => setDraft((prev) => ({ ...prev, enabled: checked }))}
              />

              <SettingFieldRow
                label="Code Length"
                hint="Number of numeric digits generated in SMS verification codes (standard: 4 or 6)."
              >
                <SettingsUnitNumberInput
                  value={draft.codeLength}
                  onChange={setNum('codeLength')}
                  min={1}
                  max={12}
                  unit="digits"
                />
              </SettingFieldRow>
            </div>
          )}

          {section === 'timing' && (
            <div className="space-y-5">
              <SettingFieldRow
                label="Code Expiry TTL"
                hint="Seconds before an issued OTP expires and can no longer be verified."
              >
                <SettingsUnitNumberInput
                  value={draft.ttlSeconds}
                  onChange={setNum('ttlSeconds')}
                  min={1}
                  unit="sec"
                />
              </SettingFieldRow>

              <SettingFieldRow
                label="Resend Interval Cooldown"
                hint="Minimum waiting seconds between consecutive SMS OTP resend requests."
              >
                <SettingsUnitNumberInput
                  value={draft.resendIntervalSeconds}
                  onChange={setNum('resendIntervalSeconds')}
                  min={0}
                  unit="sec"
                />
              </SettingFieldRow>
            </div>
          )}

          {section === 'lockout' && (
            <div className="space-y-5">
              <SettingFieldRow
                label="Max Verification Attempts"
                hint="Maximum invalid code submissions allowed before triggering temporary lockout."
              >
                <SettingsUnitNumberInput
                  value={draft.maxVerifyAttempts}
                  onChange={setNum('maxVerifyAttempts')}
                  min={1}
                  unit="attempts"
                />
              </SettingFieldRow>

              <SettingFieldRow
                label="Lockout Hold Duration"
                hint="Cooldown seconds before another OTP verification attempt is permitted after lockout."
              >
                <SettingsUnitNumberInput
                  value={draft.lockoutSeconds}
                  onChange={setNum('lockoutSeconds')}
                  min={0}
                  unit="sec"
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

export default OtpSettingsEditModal
