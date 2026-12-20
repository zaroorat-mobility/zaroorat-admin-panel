import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Check, Clock, KeyRound, Lock } from 'lucide-react'
import { Button } from '@/shared/components/ui/Button'
import { Modal } from '@/shared/components/ui/Modal'
import { ConfirmationModal } from '@/shared/components/ConfirmationModal'
import { StatusPill } from '@/shared/components/executive'
import {
  SettingFieldRow,
  SettingsToggleRow,
  SettingsUnitNumberInput,
} from '@/modules/platform/system-settings/components'
import type { SecurityPolicy } from '../types'

export type PolicySectionKey = 'sessions' | 'credentials' | 'enforcement'

export interface SecurityPolicyEditModalProps {
  isOpen: boolean
  section: PolicySectionKey | null
  values: SecurityPolicy
  isPending?: boolean
  onClose: () => void
  onSubmit: (values: SecurityPolicy) => Promise<void>
}

const SECTION_META: Record<
  PolicySectionKey,
  { title: string; subtitle: string; icon: React.ReactNode; confirmDescription: string }
> = {
  sessions: {
    title: 'Session Concurrency & Lifetime',
    subtitle:
      'Control active device ceilings and JWT session expiration windows for staff accounts.',
    icon: <Clock className="w-5 h-5" />,
    confirmDescription:
      'Updated session concurrency limits and TTL expiration windows will apply to new admin sessions immediately.',
  },
  credentials: {
    title: 'Password Complexity Baseline',
    subtitle:
      'Enforce minimum credential length for new admin passwords and credential resets.',
    icon: <KeyRound className="w-5 h-5" />,
    confirmDescription:
      'Updated password length requirement will be enforced for all new staff passwords and resets.',
  },
  enforcement: {
    title: 'MFA & Network Allowlist Gate',
    subtitle:
      'Enforce second-factor verification and restrict dashboard access to trusted office or VPN IPs.',
    icon: <Lock className="w-5 h-5" />,
    confirmDescription:
      'MFA and IP allowlist changes take effect immediately across all staff authentication flows.',
  },
}

export const SecurityPolicyEditModal: React.FC<SecurityPolicyEditModalProps> = ({
  isOpen,
  section,
  values,
  isPending = false,
  onClose,
  onSubmit,
}) => {
  const wasOpenRef = useRef(false)
  const [draft, setDraft] = useState<SecurityPolicy>(values)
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
    if (section === 'sessions') {
      return (
        draft.sessionMaxConcurrent !== values.sessionMaxConcurrent ||
        draft.sessionTtlHours !== values.sessionTtlHours
      )
    }
    if (section === 'credentials') {
      return draft.passwordMinLength !== values.passwordMinLength
    }
    return (
      draft.requireMfa !== values.requireMfa ||
      draft.ipAllowlistEnabled !== values.ipAllowlistEnabled
    )
  }, [section, draft, values])

  const handleConfirm = async () => {
    setConfirmOpen(false)
    setSaveError(null)
    try {
      await onSubmit(draft)
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Could not update security policy')
    }
  }

  const handleClose = () => {
    if (!isPending) onClose()
  }

  if (!section) return null

  const meta = SECTION_META[section]
  const disablingMfa = section === 'enforcement' && values.requireMfa && !draft.requireMfa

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
              Policy changes apply immediately across all staff roles.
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
                Save Policy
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

          {section === 'sessions' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <SettingFieldRow
                label="Max Concurrent Sessions"
                hint="Maximum active admin tokens allowed per administrator (range: 1 to 100 devices)."
              >
                <SettingsUnitNumberInput
                  value={draft.sessionMaxConcurrent}
                  min={1}
                  max={100}
                  unit="devices"
                  onChange={(v) =>
                    setDraft((prev) => ({ ...prev, sessionMaxConcurrent: v }))
                  }
                />
              </SettingFieldRow>

              <SettingFieldRow
                label="Session TTL"
                hint="Hours before an active session automatically expires (range: 1 to 720h)."
              >
                <SettingsUnitNumberInput
                  value={draft.sessionTtlHours}
                  min={1}
                  max={720}
                  unit="hours"
                  onChange={(v) => setDraft((prev) => ({ ...prev, sessionTtlHours: v }))}
                />
              </SettingFieldRow>
            </div>
          )}

          {section === 'credentials' && (
            <div className="space-y-4">
              <SettingFieldRow
                label="Minimum Password Length"
                hint="Minimum character count required when setting or rotating staff credentials (range: 8 to 128 chars)."
              >
                <SettingsUnitNumberInput
                  value={draft.passwordMinLength}
                  min={8}
                  max={128}
                  unit="chars"
                  onChange={(v) =>
                    setDraft((prev) => ({ ...prev, passwordMinLength: v }))
                  }
                />
              </SettingFieldRow>

              <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 flex items-center justify-between gap-3">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Entropy Baseline Classification
                </span>
                <StatusPill
                  label={
                    draft.passwordMinLength >= 12
                      ? 'Strong (>= 12 chars)'
                      : draft.passwordMinLength >= 10
                        ? 'Recommended (>= 10 chars)'
                        : 'Baseline (8-9 chars)'
                  }
                  tone={
                    draft.passwordMinLength >= 12
                      ? 'emerald'
                      : draft.passwordMinLength >= 10
                        ? 'blue'
                        : 'amber'
                  }
                  showDot={false}
                />
              </div>
            </div>
          )}

          {section === 'enforcement' && (
            <div className="space-y-3">
              <SettingsToggleRow
                title="Require MFA for Admin Login"
                description="Enforce second-factor verification before granting dashboard session access."
                checked={draft.requireMfa}
                onChange={(checked) =>
                  setDraft((prev) => ({ ...prev, requireMfa: checked }))
                }
              />
              <SettingsToggleRow
                title="Enable IP Allowlist Restriction"
                description="Restrict admin authentication attempts strictly to allowlisted office or VPN IPs."
                checked={draft.ipAllowlistEnabled}
                onChange={(checked) =>
                  setDraft((prev) => ({ ...prev, ipAllowlistEnabled: checked }))
                }
              />
            </div>
          )}
        </div>
      </Modal>

      <ConfirmationModal
        isOpen={confirmOpen}
        title={disablingMfa ? 'Disable Required MFA?' : `Save ${meta.title}?`}
        description={
          disablingMfa
            ? 'Disabling mandatory MFA lowers account security for all admin staff logins. Are you sure you want to proceed?'
            : meta.confirmDescription
        }
        confirmText={disablingMfa ? 'Disable MFA & Save' : 'Save Policy'}
        cancelText="Go Back"
        variant={disablingMfa ? 'warning' : 'info'}
        loading={isPending}
        onConfirm={() => void handleConfirm()}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  )
}

export default SecurityPolicyEditModal
