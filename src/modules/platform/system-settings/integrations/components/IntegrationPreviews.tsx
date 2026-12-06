import React from 'react'
import {
  Activity,
  Bell,
  CheckCircle2,
  CreditCard,
  FlaskConical,
  Info,
  KeyRound,
  Mail,
  MessageSquare,
  ShieldCheck,
  Smartphone,
  Wallet,
  XCircle,
} from 'lucide-react'
import {
  EXECUTIVE_OUTLINE_BTN_CLASS,
  SpecList,
  SpecRow,
  StatusPill,
} from '@/shared/components/executive'
import { hasPermission } from '@/infrastructure/permissions'
import { useAuthStore } from '@/store/auth.store'
import { SETTINGS_STUDIO_INPUT_CLASS } from '@/modules/platform/system-settings/components'
import type {
  DriverPaymentsSettings,
  EmailProviderName,
  IntegrationTestResult,
  PaymentEnvironment,
  PaymentGatewayName,
  PushProviderName,
  SmsProviderName,
} from '@/modules/platform/system-settings/types'

interface ProbePanelProps {
  buttonLabel: string
  onRunTest: () => void
  isTesting: boolean
  result: IntegrationTestResult | null
  inputValue?: string
  onInputChange?: (val: string) => void
  inputPlaceholder?: string
  inputType?: string
  inputLabel?: string
}

/**
 * Compact light-theme connection probe control & telemetry readout inside Studio preview cards.
 */
const IntegrationProbePanel: React.FC<ProbePanelProps> = ({
  buttonLabel,
  onRunTest,
  isTesting,
  result,
  inputValue,
  onInputChange,
  inputPlaceholder,
  inputType = 'text',
  inputLabel,
}) => {
  const { user } = useAuthStore()
  const canWrite = hasPermission(user, 'settings:write')

  return (
    <div className="rounded-xl border border-slate-200/90 dark:border-slate-700/80 bg-slate-50/80 dark:bg-slate-800/40 p-3 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-[#1F2B6D] dark:text-slate-200 flex items-center gap-1.5">
          <Activity className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
          <span>Connection Probe</span>
        </span>
        {result && (
          <StatusPill
            label={`${result.ok ? 'Passed' : 'Failed'} · ${result.responseTimeMs}ms`}
            tone={result.ok ? 'emerald' : 'rose'}
            showDot={false}
          />
        )}
      </div>

      {onInputChange !== undefined && (
        <div className="space-y-1">
          {inputLabel && (
            <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400">
              {inputLabel}
            </label>
          )}
          <input
            type={inputType}
            value={inputValue ?? ''}
            onChange={(e) => onInputChange(e.target.value)}
            placeholder={inputPlaceholder}
            className={`${SETTINGS_STUDIO_INPUT_CLASS} h-9 text-xs font-mono`}
          />
        </div>
      )}

      <button
        type="button"
        disabled={!canWrite || isTesting}
        onClick={onRunTest}
        className={`${EXECUTIVE_OUTLINE_BTN_CLASS} w-full justify-center`}
      >
        <FlaskConical className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
        <span>{isTesting ? 'Probing Adapter...' : buttonLabel}</span>
      </button>

      {result && (
        <div
          className={`rounded-lg border px-2.5 py-2 text-[11px] flex items-start gap-2 ${
            result.ok
              ? 'bg-emerald-50/80 border-emerald-200 text-emerald-800 dark:bg-emerald-950/30 dark:border-emerald-900 dark:text-emerald-300'
              : 'bg-rose-50/80 border-rose-200 text-rose-800 dark:bg-rose-950/30 dark:border-rose-900 dark:text-rose-300'
          }`}
        >
          {result.ok ? (
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          ) : (
            <XCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          )}
          <span className="leading-snug break-words">{result.message}</span>
        </div>
      )}
    </div>
  )
}

interface PreviewCardHeaderProps {
  tooltip: string
  statusLabel: string
  tone: 'emerald' | 'amber' | 'blue' | 'slate'
  pulse?: boolean
}

const PreviewCardHeader: React.FC<PreviewCardHeaderProps> = ({
  tooltip,
  statusLabel,
  tone,
  pulse = false,
}) => (
  <div className="flex items-center justify-between gap-2">
    <div className="flex items-center gap-1.5">
      <h3 className="text-xs sm:text-sm font-bold text-[#1F2B6D] dark:text-white">
        Interactive Preview
      </h3>
      <span title={tooltip} className="text-slate-400 hover:text-[#1F2B6D] cursor-help">
        <Info className="w-3.5 h-3.5" />
      </span>
    </div>
    <StatusPill label={statusLabel} tone={tone} pulse={pulse} />
  </div>
)

/* -------------------------------------------------------------------------- */
/* 1. Payment Integration Preview                                             */
/* -------------------------------------------------------------------------- */

interface PaymentIntegrationPreviewProps {
  activeProvider: PaymentGatewayName
  currency: string
  environment: PaymentEnvironment
  configured: boolean
  webhookConfigured: boolean
  hasBackupWebhook: boolean
  checkoutEmail: string
  methods: DriverPaymentsSettings['methods']
  isPilotActive: boolean
  pilotDriverCount: number
  isTesting: boolean
  lastResult: IntegrationTestResult | null
  onRunTest: () => void
}

export const PaymentIntegrationPreview: React.FC<PaymentIntegrationPreviewProps> = ({
  activeProvider,
  currency,
  environment,
  configured,
  webhookConfigured,
  hasBackupWebhook,
  checkoutEmail,
  methods,
  isPilotActive,
  pilotDriverCount,
  isTesting,
  lastResult,
  onRunTest,
}) => {
  const emailMissing = activeProvider === 'razorpay' && !checkoutEmail.trim()

  return (
    <div className="w-full bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-sm p-4 space-y-3.5 select-none text-left">
      <PreviewCardHeader
        tooltip="Simulated Driver App Add Money sheet & gateway webhook probe"
        statusLabel={configured ? 'Configured' : 'Needs Keys'}
        tone={configured ? 'emerald' : 'amber'}
        pulse={configured && !emailMissing}
      />

      {/* Light Theme Simulated Driver Wallet Checkout */}
      <div className="rounded-2xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/90 dark:border-slate-700/80 p-3.5 space-y-2.5">
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 p-3 space-y-2.5 shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-lg bg-[#1F2B6D]/10 text-[#1F2B6D] dark:text-blue-300 flex items-center justify-center">
                <Wallet className="w-3.5 h-3.5" />
              </span>
              <div>
                <p className="text-[11px] font-bold text-[#1F2B6D] dark:text-white leading-tight">
                  Driver Add Money
                </p>
                <p className="text-[10px] font-mono text-slate-400 uppercase">
                  {activeProvider} · {environment}
                </p>
              </div>
            </div>
            <span className="text-xs font-extrabold font-mono text-[#1F2B6D] dark:text-white">
              {currency.toUpperCase() || 'INR'} 500
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <StatusPill label="UPI Apps" tone="emerald" showDot={false} />
            <StatusPill
              label="Net Banking"
              tone={methods.netbanking ? 'blue' : 'slate'}
              showDot={false}
            />
            <StatusPill
              label="Wallets"
              tone={methods.wallet ? 'blue' : 'slate'}
              showDot={false}
            />
            <StatusPill
              label="Cards"
              tone={methods.card ? 'indigo' : 'slate'}
              showDot={false}
            />
          </div>

          {emailMissing && (
            <div className="rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 px-2.5 py-1.5 text-[10px] font-semibold text-rose-700 dark:text-rose-300">
              Checkout blocked: set company checkout email.
            </div>
          )}
        </div>
      </div>

      <IntegrationProbePanel
        buttonLabel={`Test ${activeProvider} adapter`}
        onRunTest={onRunTest}
        isTesting={isTesting}
        result={lastResult}
      />

      <SpecList>
        <SpecRow
          icon={<CreditCard className="w-3.5 h-3.5" />}
          label="Active Gateway"
          value={`${activeProvider} (${environment})`}
          valueClassName="font-mono capitalize"
        />
        <SpecRow
          icon={<KeyRound className="w-3.5 h-3.5" />}
          label="Webhook Secret"
          value={
            webhookConfigured
              ? hasBackupWebhook
                ? 'Active + Backup'
                : 'Active'
              : 'Not Configured'
          }
          valueClassName="font-mono"
        />
        <SpecRow
          icon={<ShieldCheck className="w-3.5 h-3.5" />}
          label="Pilot Allowlist"
          value={isPilotActive ? `${pilotDriverCount} driver(s)` : 'Open to all drivers'}
          valueClassName="font-mono text-[#1F2B6D] dark:text-blue-400"
          highlight={isPilotActive}
        />
      </SpecList>
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* 2. SMS Integration Preview                                                 */
/* -------------------------------------------------------------------------- */

interface SmsIntegrationPreviewProps {
  provider: SmsProviderName
  configured: boolean
  senderId: string
  entityId: string
  otpTemplateId: string
  timeoutMs: number
  testPhone: string
  onTestPhoneChange: (val: string) => void
  isTesting: boolean
  lastResult: IntegrationTestResult | null
  onRunTest: () => void
}

export const SmsIntegrationPreview: React.FC<SmsIntegrationPreviewProps> = ({
  provider,
  configured,
  senderId,
  entityId,
  otpTemplateId,
  timeoutMs,
  testPhone,
  onTestPhoneChange,
  isTesting,
  lastResult,
  onRunTest,
}) => {
  const displaySender = senderId.trim().toUpperCase() || 'ZARORT'

  return (
    <div className="w-full bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-sm p-4 space-y-3.5 select-none text-left">
      <PreviewCardHeader
        tooltip="Simulated DLT SMS delivery card and live gateway probe"
        statusLabel={configured ? 'Configured' : 'Needs Setup'}
        tone={configured ? 'emerald' : 'amber'}
        pulse={configured}
      />

      <div className="rounded-2xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/90 dark:border-slate-700/80 p-3.5 space-y-2.5">
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 p-3 space-y-2 shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#1F2B6D] dark:text-white font-mono">
              <MessageSquare className="w-3.5 h-3.5" />
              VM-{displaySender}
            </span>
            <StatusPill
              label={provider === 'airtel' ? 'Airtel IQ' : 'Mock Mode'}
              tone={provider === 'airtel' ? 'blue' : 'slate'}
              showDot={false}
            />
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-slate-800/70 rounded-lg px-2.5 py-2 border border-slate-100 dark:border-slate-700">
            Your Zaroorat verification code is{' '}
            <span className="font-mono font-bold text-[#1F2B6D] dark:text-white">••••••</span>. Do
            not share with anyone.
          </p>
        </div>
      </div>

      <IntegrationProbePanel
        buttonLabel="Send Test SMS Probe"
        onRunTest={onRunTest}
        isTesting={isTesting}
        result={lastResult}
        inputLabel="Test Phone Number (Optional)"
        inputValue={testPhone}
        onInputChange={onTestPhoneChange}
        inputPlaceholder="Enter E.164 recipient number"
      />

      <SpecList>
        <SpecRow
          icon={<MessageSquare className="w-3.5 h-3.5" />}
          label="DLT Header"
          value={displaySender}
          valueClassName="font-mono uppercase"
        />
        <SpecRow
          icon={<ShieldCheck className="w-3.5 h-3.5" />}
          label="Entity / Template"
          value={entityId && otpTemplateId ? 'Mapped' : 'Incomplete'}
          valueClassName="font-mono"
        />
        <SpecRow
          icon={<Activity className="w-3.5 h-3.5" />}
          label="Timeout SLA"
          value={`${timeoutMs} ms`}
          valueClassName="font-mono text-[#1F2B6D] dark:text-blue-400"
          highlight
        />
      </SpecList>
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* 3. Push Integration Preview                                                */
/* -------------------------------------------------------------------------- */

interface PushIntegrationPreviewProps {
  provider: PushProviderName
  configured: boolean
  fcmConfigured: boolean
  version: number
  isTesting: boolean
  lastResult: IntegrationTestResult | null
  onRunTest: () => void
}

export const PushIntegrationPreview: React.FC<PushIntegrationPreviewProps> = ({
  provider,
  configured,
  fcmConfigured,
  version,
  isTesting,
  lastResult,
  onRunTest,
}) => (
  <div className="w-full bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-sm p-4 space-y-3.5 select-none text-left">
    <PreviewCardHeader
      tooltip="Simulated Rider & Driver lock-screen push alert card"
      statusLabel={configured ? 'Configured' : 'Needs Setup'}
      tone={configured ? 'emerald' : 'amber'}
      pulse={configured}
    />

    <div className="rounded-2xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/90 dark:border-slate-700/80 p-3.5">
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 p-3 flex items-start gap-2.5 shadow-2xs">
        <div className="w-8 h-8 rounded-lg bg-[#1F2B6D] text-white flex items-center justify-center shrink-0">
          <Bell className="w-4 h-4" />
        </div>
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-bold text-[#1F2B6D] dark:text-white truncate">
              Zaroorat Ride Alert
            </p>
            <span className="text-[10px] font-mono text-slate-400">now</span>
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
            Sample dispatch push payload routed via {provider.toUpperCase()} adapter (config v
            {version}).
          </p>
        </div>
      </div>
    </div>

    <IntegrationProbePanel
      buttonLabel="Test Push Adapter"
      onRunTest={onRunTest}
      isTesting={isTesting}
      result={lastResult}
    />

    <SpecList>
      <SpecRow
        icon={<Smartphone className="w-3.5 h-3.5" />}
        label="Push Adapter"
        value={provider}
        valueClassName="font-mono uppercase"
      />
      <SpecRow
        icon={<KeyRound className="w-3.5 h-3.5" />}
        label="FCM Server Key"
        value={fcmConfigured ? 'Stored' : 'Missing'}
        valueClassName="font-mono"
      />
      <SpecRow
        icon={<ShieldCheck className="w-3.5 h-3.5" />}
        label="Config Version"
        value={`v${version}`}
        valueClassName="font-mono text-[#1F2B6D] dark:text-blue-400"
        highlight
      />
    </SpecList>
  </div>
)

/* -------------------------------------------------------------------------- */
/* 4. Email Integration Preview                                               */
/* -------------------------------------------------------------------------- */

interface EmailIntegrationPreviewProps {
  provider: EmailProviderName
  configured: boolean
  host: string
  port: number
  user: string
  fromAddress: string
  testEmail: string
  onTestEmailChange: (val: string) => void
  isTesting: boolean
  lastResult: IntegrationTestResult | null
  onRunTest: () => void
}

export const EmailIntegrationPreview: React.FC<EmailIntegrationPreviewProps> = ({
  provider,
  configured,
  host,
  port,
  user,
  fromAddress,
  testEmail,
  onTestEmailChange,
  isTesting,
  lastResult,
  onRunTest,
}) => (
  <div className="w-full bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-sm p-4 space-y-3.5 select-none text-left">
    <PreviewCardHeader
      tooltip="Simulated transactional ride invoice envelope & SMTP probe"
      statusLabel={configured ? 'Configured' : 'Needs Setup'}
      tone={configured ? 'emerald' : 'amber'}
      pulse={configured}
    />

    <div className="rounded-2xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/90 dark:border-slate-700/80 p-3.5">
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 p-3 space-y-2 shadow-2xs">
        <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-100 dark:border-slate-800">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#1F2B6D] dark:text-white truncate">
            <Mail className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{fromAddress || 'noreply@zaroorat.com'}</span>
          </span>
          <StatusPill label={port === 465 ? 'SMTPS' : 'STARTTLS'} tone="blue" showDot={false} />
        </div>
        <div className="space-y-0.5">
          <p className="text-[11px] font-bold text-[#1F2B6D] dark:text-white">
            Zaroorat Trip Receipt (Template Preview)
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
            Outbound transactional email sent via {provider.toUpperCase()} from{' '}
            {fromAddress || 'unconfigured sender'}.
          </p>
        </div>
      </div>
    </div>

    <IntegrationProbePanel
      buttonLabel="Send Test Email Probe"
      onRunTest={onRunTest}
      isTesting={isTesting}
      result={lastResult}
      inputLabel="Test Recipient Email (Optional)"
      inputValue={testEmail}
      onInputChange={onTestEmailChange}
      inputType="email"
      inputPlaceholder="Enter test recipient email"
    />

    <SpecList>
      <SpecRow
        icon={<Mail className="w-3.5 h-3.5" />}
        label="SMTP Endpoint"
        value={host ? `${host}:${port}` : 'Not set'}
        valueClassName="font-mono"
      />
      <SpecRow
        icon={<KeyRound className="w-3.5 h-3.5" />}
        label="Relay Account"
        value={user || '—'}
        valueClassName="font-mono"
      />
      <SpecRow
        icon={<ShieldCheck className="w-3.5 h-3.5" />}
        label="Transport"
        value={provider.toUpperCase()}
        valueClassName="font-mono text-[#1F2B6D] dark:text-blue-400"
        highlight
      />
    </SpecList>
  </div>
)
