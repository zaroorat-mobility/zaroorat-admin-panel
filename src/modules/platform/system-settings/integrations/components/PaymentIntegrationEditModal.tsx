import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Check, CreditCard, KeyRound, ShieldCheck, Wallet } from 'lucide-react'
import { Button } from '@/shared/components/ui/Button'
import { Modal } from '@/shared/components/ui/Modal'
import { ConfirmationModal } from '@/shared/components/ConfirmationModal'
import { StatusPill } from '@/shared/components/executive'
import {
  SETTINGS_STUDIO_INPUT_CLASS,
  SETTINGS_STUDIO_TEXTAREA_CLASS,
  SecretField,
  SettingFieldRow,
  isSecretDirty,
} from '@/modules/platform/system-settings/components'
import type {
  DriverPaymentsSettings,
  PaymentEnvironment,
  PaymentGatewayName,
} from '@/modules/platform/system-settings/types'

export type PaymentSectionKey = 'routing' | 'razorpay' | 'stripe' | 'driver-checkout'

export interface PaymentFormDraft {
  activeProvider: PaymentGatewayName
  defaultCurrency: string
  razorpayKeyId: string
  razorpayKeySecret: string
  razorpayWebhookSecret: string
  razorpayPrevWebhookSecret: string
  razorpayPrevWebhookExpiresAt: string
  razorpayEnvironment: PaymentEnvironment
  stripeSecretKey: string
  stripeWebhookSecret: string
  stripeEnvironment: PaymentEnvironment
  checkoutEmail: string
  methods: DriverPaymentsSettings['methods']
  pilotDriversText: string
}

export interface PaymentValidatedExtra {
  email: string
  pilotDriverIds: string[]
  prevExpiresIso: string | null | undefined
}

export interface PaymentIntegrationEditModalProps {
  isOpen: boolean
  section: PaymentSectionKey | null
  values: PaymentFormDraft
  razorpayConfigured: boolean
  razorpayWebhookConfigured: boolean
  hasRazorpayPrevWebhook: boolean
  stripeConfigured: boolean
  stripeWebhookConfigured: boolean
  hasSavedPrevExpires: boolean
  wasCardsEnabled: boolean
  isPilotActive: boolean
  isPending?: boolean
  onClose: () => void
  onSubmit: (values: PaymentFormDraft, extra: PaymentValidatedExtra) => Promise<void>
}

const METHOD_LABELS: [keyof DriverPaymentsSettings['methods'], string][] = [
  ['netbanking', 'Net banking'],
  ['wallet', 'Wallets'],
  ['card', 'Debit and credit cards'],
]

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const SECTION_META: Record<
  PaymentSectionKey,
  { title: string; subtitle: string; icon: React.ReactNode; confirmDescription: string }
> = {
  routing: {
    title: 'Gateway Routing & Currency',
    subtitle: 'Choose the primary checkout gateway and settlement currency across Zaroorat apps.',
    icon: <CreditCard className="w-5 h-5" />,
    confirmDescription:
      'Active gateway routing and settlement currency take effect immediately for all new checkout intents.',
  },
  razorpay: {
    title: 'Razorpay API Keys & Webhook Rotation',
    subtitle: 'Configure Razorpay environment keys and backup secret expiry for zero-downtime rotation.',
    icon: <KeyRound className="w-5 h-5" />,
    confirmDescription:
      'Updated Razorpay keys and webhook rotation settings will be encrypted and activated immediately.',
  },
  stripe: {
    title: 'Stripe Fallback / International',
    subtitle: 'Configure Stripe API credentials and webhook signing secrets for card settlements.',
    icon: <ShieldCheck className="w-5 h-5" />,
    confirmDescription:
      'Updated Stripe credentials and environment settings will be saved to encrypted storage immediately.',
  },
  'driver-checkout': {
    title: 'Driver Wallet Checkout & Pilot Controls',
    subtitle: 'Configure Razorpay company email, checkout methods, and pilot driver allowlist.',
    icon: <Wallet className="w-5 h-5" />,
    confirmDescription:
      'Driver Add Money checkout options, receipt email, and pilot driver allowlist will update immediately.',
  },
}

export const PaymentIntegrationEditModal: React.FC<PaymentIntegrationEditModalProps> = ({
  isOpen,
  section,
  values,
  razorpayConfigured,
  razorpayWebhookConfigured,
  hasRazorpayPrevWebhook,
  stripeConfigured,
  stripeWebhookConfigured,
  hasSavedPrevExpires,
  wasCardsEnabled,
  isPilotActive,
  isPending = false,
  onClose,
  onSubmit,
}) => {
  const wasOpenRef = useRef(false)
  const [draft, setDraft] = useState<PaymentFormDraft>(values)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [confirmLiveCard, setConfirmLiveCard] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  useEffect(() => {
    const justOpened = isOpen && !wasOpenRef.current
    wasOpenRef.current = isOpen
    if (!justOpened) return
    setDraft(values)
    setSaveError(null)
    setConfirmOpen(false)
    setConfirmLiveCard(false)
  }, [isOpen, values])

  const isDirty = useMemo(() => {
    if (!section) return false
    if (section === 'routing') {
      return (
        draft.activeProvider !== values.activeProvider ||
        draft.defaultCurrency !== values.defaultCurrency
      )
    }
    if (section === 'razorpay') {
      return (
        draft.razorpayEnvironment !== values.razorpayEnvironment ||
        isSecretDirty(draft.razorpayKeyId, values.razorpayKeyId) ||
        isSecretDirty(draft.razorpayKeySecret, values.razorpayKeySecret) ||
        isSecretDirty(draft.razorpayWebhookSecret, values.razorpayWebhookSecret) ||
        isSecretDirty(draft.razorpayPrevWebhookSecret, values.razorpayPrevWebhookSecret) ||
        draft.razorpayPrevWebhookExpiresAt !== values.razorpayPrevWebhookExpiresAt
      )
    }
    if (section === 'stripe') {
      return (
        draft.stripeEnvironment !== values.stripeEnvironment ||
        isSecretDirty(draft.stripeSecretKey, values.stripeSecretKey) ||
        isSecretDirty(draft.stripeWebhookSecret, values.stripeWebhookSecret)
      )
    }
    return (
      draft.checkoutEmail !== values.checkoutEmail ||
      draft.methods.netbanking !== values.methods.netbanking ||
      draft.methods.wallet !== values.methods.wallet ||
      draft.methods.card !== values.methods.card ||
      draft.pilotDriversText !== values.pilotDriversText
    )
  }, [section, draft, values])

  const validate = (): PaymentValidatedExtra | null => {
    const email = draft.checkoutEmail.trim()
    if (email && !EMAIL_RE.test(email)) {
      setSaveError('Enter a valid payment email address, or leave it empty.')
      return null
    }
    const rawPilotIds = draft.pilotDriversText
      .split(/[\n,\s]+/)
      .map((s) => s.trim())
      .filter(Boolean)
    const invalidPilot = rawPilotIds.find((id) => !UUID_RE.test(id))
    if (invalidPilot) {
      setSaveError(`"${invalidPilot}" is not a valid Driver UUID.`)
      return null
    }
    let prevExpiresIso: string | null | undefined = undefined
    if (draft.razorpayPrevWebhookExpiresAt.trim()) {
      const parsed = new Date(draft.razorpayPrevWebhookExpiresAt)
      if (Number.isNaN(parsed.getTime())) {
        setSaveError('Enter a valid expiry date/time for the backup webhook secret.')
        return null
      }
      prevExpiresIso = parsed.toISOString()
    } else if (hasSavedPrevExpires) {
      prevExpiresIso = null
    }
    return {
      email,
      pilotDriverIds: Array.from(new Set(rawPilotIds)),
      prevExpiresIso,
    }
  }

  const handleSaveClick = () => {
    const validated = validate()
    if (!validated) return
    setSaveError(null)
    const turningCardsOn = draft.methods.card && !wasCardsEnabled
    if (section === 'driver-checkout' && turningCardsOn && draft.razorpayEnvironment === 'live') {
      setConfirmLiveCard(true)
      return
    }
    setConfirmOpen(true)
  }

  const handleConfirm = async () => {
    const validated = validate()
    if (!validated) return
    setConfirmOpen(false)
    setConfirmLiveCard(false)
    setSaveError(null)
    try {
      await onSubmit(draft, validated)
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Could not save payment settings')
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
                onClick={handleSaveClick}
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

          {section === 'routing' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <SettingFieldRow
                label="Active Payment Gateway"
                hint="Primary gateway for ride transactions, wallet top-ups, and subscriptions."
              >
                <select
                  value={draft.activeProvider}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      activeProvider: e.target.value as PaymentGatewayName,
                    }))
                  }
                  className={SETTINGS_STUDIO_INPUT_CLASS}
                >
                  <option value="mock">mock (Testing without external gateways)</option>
                  <option value="razorpay">razorpay (Default for India / UPI / NetBanking)</option>
                  <option value="stripe">stripe (International Cards)</option>
                </select>
              </SettingFieldRow>

              <SettingFieldRow
                label="Default Currency"
                hint="3-letter ISO currency code used across checkout intents."
              >
                <input
                  value={draft.defaultCurrency}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      defaultCurrency: e.target.value.toUpperCase(),
                    }))
                  }
                  maxLength={3}
                  className={`${SETTINGS_STUDIO_INPUT_CLASS} uppercase font-mono font-bold text-[#1F2B6D] dark:text-white`}
                />
              </SettingFieldRow>
            </div>
          )}

          {section === 'razorpay' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <SettingFieldRow label="Razorpay Environment">
                  <select
                    value={draft.razorpayEnvironment}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        razorpayEnvironment: e.target.value as PaymentEnvironment,
                      }))
                    }
                    className={SETTINGS_STUDIO_INPUT_CLASS}
                  >
                    <option value="sandbox">Sandbox / Test</option>
                    <option value="live">Live / Production</option>
                  </select>
                </SettingFieldRow>

                <SettingFieldRow label="Razorpay Key ID">
                  <input
                    value={draft.razorpayKeyId === '********' ? '' : draft.razorpayKeyId}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, razorpayKeyId: e.target.value }))
                    }
                    placeholder={
                      razorpayConfigured
                        ? '••••••••••••••••'
                        : 'Enter Razorpay Key ID (rzp_...)'
                    }
                    className={`${SETTINGS_STUDIO_INPUT_CLASS} font-mono`}
                  />
                </SettingFieldRow>
              </div>

              <SecretField
                label="Razorpay Key Secret"
                value={draft.razorpayKeySecret}
                onChange={(val) =>
                  setDraft((prev) => ({ ...prev, razorpayKeySecret: val }))
                }
                configured={razorpayConfigured}
                placeholder="Enter Razorpay Key Secret"
              />

              <SecretField
                label="Razorpay Webhook Secret"
                value={draft.razorpayWebhookSecret}
                onChange={(val) =>
                  setDraft((prev) => ({ ...prev, razorpayWebhookSecret: val }))
                }
                configured={razorpayWebhookConfigured}
                placeholder="Enter Razorpay Webhook Secret"
              />

              <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4 space-y-3">
                <div>
                  <p className="text-xs font-bold text-[#1F2B6D] dark:text-white">
                    Backup Webhook Secret (Zero-Downtime Key Rotation)
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Keep the previous secret briefly during rotation so in-flight payments still verify.
                  </p>
                </div>
                <SecretField
                  label="Previous Webhook Secret (optional)"
                  value={draft.razorpayPrevWebhookSecret}
                  onChange={(val) =>
                    setDraft((prev) => ({ ...prev, razorpayPrevWebhookSecret: val }))
                  }
                  configured={hasRazorpayPrevWebhook}
                  placeholder="Paste old webhook secret during key rotation"
                />
                <SettingFieldRow
                  label="Accept Previous Secret Until"
                  hint="Leave empty to stop accepting the previous secret immediately after clearing."
                >
                  <input
                    type="datetime-local"
                    value={draft.razorpayPrevWebhookExpiresAt}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        razorpayPrevWebhookExpiresAt: e.target.value,
                      }))
                    }
                    className={`${SETTINGS_STUDIO_INPUT_CLASS} font-mono max-w-xs`}
                  />
                </SettingFieldRow>
              </div>
            </div>
          )}

          {section === 'stripe' && (
            <div className="space-y-4">
              <SettingFieldRow label="Stripe Environment">
                <select
                  value={draft.stripeEnvironment}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      stripeEnvironment: e.target.value as PaymentEnvironment,
                    }))
                  }
                  className={`${SETTINGS_STUDIO_INPUT_CLASS} max-w-xs`}
                >
                  <option value="sandbox">Sandbox / Test</option>
                  <option value="live">Live / Production</option>
                </select>
              </SettingFieldRow>

              <SecretField
                label="Stripe Secret Key"
                value={draft.stripeSecretKey}
                onChange={(val) =>
                  setDraft((prev) => ({ ...prev, stripeSecretKey: val }))
                }
                configured={stripeConfigured}
                placeholder="Enter Stripe Secret Key (sk_...)"
              />

              <SecretField
                label="Stripe Webhook Secret"
                value={draft.stripeWebhookSecret}
                onChange={(val) =>
                  setDraft((prev) => ({ ...prev, stripeWebhookSecret: val }))
                }
                configured={stripeWebhookConfigured}
                placeholder="Enter Stripe Webhook Secret (whsec_...)"
              />
            </div>
          )}

          {section === 'driver-checkout' && (
            <div className="space-y-4">
              <SettingFieldRow
                label="Payment email sent to Razorpay"
                hint="Use a company mailbox for Razorpay receipts. Drivers never see this address."
                rightElement={
                  <StatusPill
                    label={isPilotActive ? 'Pilot Mode ON' : 'Pilot Mode OFF (All Drivers)'}
                    tone={isPilotActive ? 'amber' : 'slate'}
                    showDot={false}
                  />
                }
              >
                <input
                  type="email"
                  value={draft.checkoutEmail}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, checkoutEmail: e.target.value }))
                  }
                  placeholder="payments@yourcompany.com"
                  maxLength={254}
                  className={SETTINGS_STUDIO_INPUT_CLASS}
                />
              </SettingFieldRow>

              <SettingFieldRow
                label="Payment methods shown to drivers"
                hint="Turning a method off hides it in Driver App Add Money."
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 px-3.5 py-2.5 flex items-center justify-between text-xs text-slate-500">
                    <span className="font-semibold">UPI Apps</span>
                    <StatusPill label="Always ON" tone="emerald" showDot={false} />
                  </div>

                  {METHOD_LABELS.map(([key, label]) => {
                    const checked = draft.methods[key]
                    return (
                      <div
                        key={key}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2.5 flex items-center justify-between text-xs"
                      >
                        <span className="font-bold text-[#1F2B6D] dark:text-white">{label}</span>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={checked}
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              methods: { ...prev.methods, [key]: !checked },
                            }))
                          }
                          className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                            checked ? 'bg-[#1F2B6D]' : 'bg-slate-300 dark:bg-slate-700'
                          }`}
                        >
                          <span
                            className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${
                              checked ? 'translate-x-4' : 'translate-x-0'
                            }`}
                          />
                        </button>
                      </div>
                    )
                  })}
                </div>
                <p className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 pt-1">
                  Turn debit/credit cards on in LIVE mode only after PCI DSS assessment is complete.
                </p>
              </SettingFieldRow>

              <SettingFieldRow
                label="Pilot Mode Allowed Driver IDs"
                hint="When payments.pilot_mode is enabled, only drivers whose UUIDs are listed here can start online checkout."
              >
                <textarea
                  rows={3}
                  value={draft.pilotDriversText}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, pilotDriversText: e.target.value }))
                  }
                  placeholder="Paste Driver UUIDs here (one per line)"
                  className={`${SETTINGS_STUDIO_TEXTAREA_CLASS} font-mono`}
                />
              </SettingFieldRow>
            </div>
          )}
        </div>
      </Modal>

      <ConfirmationModal
        isOpen={confirmOpen || confirmLiveCard}
        title={confirmLiveCard ? 'Enable Live Card Payments?' : `Save ${meta.title}?`}
        description={
          confirmLiveCard
            ? 'Turning on debit & credit card payments in LIVE production mode should only happen after PCI DSS compliance verification is complete.'
            : meta.confirmDescription
        }
        confirmText={confirmLiveCard ? 'Enable & Save' : 'Save Changes'}
        cancelText="Go Back"
        variant={confirmLiveCard ? 'warning' : 'info'}
        loading={isPending}
        onConfirm={() => void handleConfirm()}
        onCancel={() => {
          setConfirmOpen(false)
          setConfirmLiveCard(false)
        }}
      />
    </>
  )
}

export default PaymentIntegrationEditModal
