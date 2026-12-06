import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import {
  AlertTriangle,
  CreditCard,
  KeyRound,
  Pencil,
  ShieldCheck,
  SlidersHorizontal,
  Wallet,
} from 'lucide-react'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { SuccessModal } from '@/shared/components/SuccessModal'
import { Button } from '@/shared/components/ui/Button'
import { SectionCard, StatusPill } from '@/shared/components/executive'
import { hasPermission } from '@/infrastructure/permissions'
import { useToast } from '@/shared/context/toast'
import { useAuthStore } from '@/store/auth.store'
import { usePlatformPageActions } from '@/modules/platform/layout/platform-page-context'
import {
  ConfiguredBadge,
  SETTINGS_STUDIO_GRID_CLASS,
  SettingsError,
  SettingsLoading,
  SettingsSectionRail,
  secretForUpdate,
  type SettingsSectionRailItem,
} from '@/modules/platform/system-settings/components'
import {
  useFeatureFlags,
  usePaymentSettings,
  useTestPaymentIntegration,
  useUpdatePaymentSettings,
} from '@/modules/platform/system-settings/hooks'
import type {
  DriverPaymentsSettings,
  IntegrationTestResult,
  PaymentEnvironment,
  PaymentGatewayName,
} from '@/modules/platform/system-settings/types'
import { PaymentIntegrationPreview } from '../components'
import {
  PaymentIntegrationEditModal,
  type PaymentFormDraft,
  type PaymentSectionKey,
  type PaymentValidatedExtra,
} from '../components/PaymentIntegrationEditModal'

type PaymentSectionFilter = PaymentSectionKey | 'ALL'

interface PaymentSettingRow {
  id: string
  section: PaymentSectionKey
  label: string
  description: string
  value: string
  configuredBadge?: boolean
  pillTone?: 'emerald' | 'amber' | 'blue' | 'slate'
}

const DEFAULT_METHODS: DriverPaymentsSettings['methods'] = {
  netbanking: true,
  wallet: true,
  card: false,
}

const toDatetimeLocalValue = (iso?: string | null): string => {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const SECTION_ICONS: Record<PaymentSectionKey, React.ReactNode> = {
  routing: <SlidersHorizontal className="w-3.5 h-3.5" />,
  razorpay: <KeyRound className="w-3.5 h-3.5" />,
  stripe: <ShieldCheck className="w-3.5 h-3.5" />,
  'driver-checkout': <Wallet className="w-3.5 h-3.5" />,
}

const SECTION_LABEL: Record<PaymentSectionKey, string> = {
  routing: 'Routing',
  razorpay: 'Razorpay',
  stripe: 'Stripe',
  'driver-checkout': 'Checkout',
}

const SECTION_TITLE: Record<PaymentSectionFilter, string> = {
  ALL: 'All Payment Settings',
  routing: 'Gateway Routing & Currency',
  razorpay: 'Razorpay API Keys & Webhook Rotation',
  stripe: 'Stripe Fallback / International',
  'driver-checkout': 'Driver Wallet Checkout & Pilot Controls',
}

const SECTION_SUBTITLE: Record<PaymentSectionFilter, string> = {
  ALL: 'All gateway routing, provider credentials, and driver checkout settings.',
  routing: 'Choose the primary checkout gateway and settlement currency across Zaroorat apps.',
  razorpay: 'Configure Razorpay environment keys and backup secret expiry for zero-downtime rotation.',
  stripe: 'Configure Stripe API credentials and webhook signing secrets for card settlements.',
  'driver-checkout': 'Configure Razorpay company email, checkout methods, and pilot driver allowlist.',
}

export const PaymentIntegrationPage: React.FC = () => {
  const location = useLocation()
  const { user } = useAuthStore()
  const canWrite = hasPermission(user, 'settings:write')
  const { data, isLoading, isError } = usePaymentSettings()
  const { data: featureFlags } = useFeatureFlags()
  const { mutateAsync: saveAsync, isPending } = useUpdatePaymentSettings()
  const { mutate: test, isPending: isTesting } = useTestPaymentIntegration()
  const { error } = useToast()

  const pilotFlag = featureFlags?.find((f) => f.key === 'payments.pilot_mode')
  const isPilotActive = pilotFlag?.status === 'ON' || pilotFlag?.status === 'PARTIAL'

  const [activeSection, setActiveSection] = useState<PaymentSectionFilter>('ALL')
  const [editModalOpen, setEditModalOpen] = useState(false)
  const [editSection, setEditSection] = useState<PaymentSectionKey | null>(null)
  const [liveDraft, setLiveDraft] = useState<PaymentFormDraft | null>(null)
  const [lastTestResult, setLastTestResult] = useState<IntegrationTestResult | null>(null)
  const [successNotice, setSuccessNotice] = useState<{ title: string; message: string } | null>(null)

  useEffect(() => {
    const section = new URLSearchParams(location.search).get('section')
    if (section === 'configuration') setActiveSection('driver-checkout')
    else if (section === 'gateway') setActiveSection('routing')
  }, [location.search])

  const razorpayConfig = useMemo(
    () => ({
      keyId: data?.providers?.razorpay?.keyId ?? data?.razorpay?.keyId ?? '',
      keySecret: data?.providers?.razorpay?.keySecret ?? data?.razorpay?.keySecret ?? '',
      webhookSecret:
        data?.providers?.razorpay?.webhookSecret ?? data?.razorpay?.webhookSecret ?? '',
      previousWebhookSecret:
        data?.providers?.razorpay?.previousWebhookSecret ??
        data?.razorpay?.previousWebhookSecret ??
        '',
      previousWebhookSecretExpiresAt:
        data?.providers?.razorpay?.previousWebhookSecretExpiresAt ??
        data?.razorpay?.previousWebhookSecretExpiresAt ??
        null,
      configured: Boolean(data?.providers?.razorpay?.configured ?? data?.razorpay?.configured),
      webhookConfigured: Boolean(
        data?.providers?.razorpay?.webhookConfigured ?? data?.razorpay?.webhookConfigured,
      ),
      environment: (data?.providers?.razorpay?.environment ??
        data?.razorpay?.environment ??
        'sandbox') as PaymentEnvironment,
    }),
    [data],
  )

  const stripeConfig = useMemo(
    () => ({
      secretKey: data?.providers?.stripe?.secretKey ?? data?.stripe?.secretKey ?? '',
      webhookSecret: data?.providers?.stripe?.webhookSecret ?? data?.stripe?.webhookSecret ?? '',
      configured: Boolean(data?.providers?.stripe?.configured ?? data?.stripe?.configured),
      webhookConfigured: Boolean(
        data?.providers?.stripe?.webhookConfigured ?? data?.stripe?.webhookConfigured,
      ),
      environment: (data?.providers?.stripe?.environment ??
        data?.stripe?.environment ??
        'sandbox') as PaymentEnvironment,
    }),
    [data],
  )

  const savedDraft = useMemo<PaymentFormDraft | null>(() => {
    if (!data) return null
    const rzp = data.providers?.razorpay ?? data.razorpay
    const str = data.providers?.stripe ?? data.stripe
    return {
      activeProvider: (data.activeProvider ?? data.defaultGateway ?? 'mock') as PaymentGatewayName,
      defaultCurrency: data.defaultCurrency ?? 'INR',
      razorpayKeyId: rzp?.keyId === '********' ? '********' : rzp?.keyId ?? '',
      razorpayKeySecret: rzp?.keySecret ?? '',
      razorpayWebhookSecret: rzp?.webhookSecret ?? '',
      razorpayPrevWebhookSecret: rzp?.previousWebhookSecret ?? '',
      razorpayPrevWebhookExpiresAt: toDatetimeLocalValue(rzp?.previousWebhookSecretExpiresAt),
      razorpayEnvironment: (rzp?.environment ?? 'sandbox') as PaymentEnvironment,
      stripeSecretKey: str?.secretKey ?? '',
      stripeWebhookSecret: str?.webhookSecret ?? '',
      stripeEnvironment: (str?.environment ?? 'sandbox') as PaymentEnvironment,
      checkoutEmail: data.driverPayments?.checkoutEmail ?? '',
      methods: data.driverPayments?.methods ?? DEFAULT_METHODS,
      pilotDriversText: (data.driverPayments?.pilotDriverIds ?? []).join('\n'),
    }
  }, [data])

  useEffect(() => {
    setLiveDraft(null)
  }, [data])

  const currentDraft = liveDraft ?? savedDraft

  const openEdit = useCallback(
    (section: PaymentSectionKey) => {
      if (!canWrite) return
      setEditSection(section)
      setEditModalOpen(true)
    },
    [canWrite],
  )

  const headerActions = useMemo(() => {
    if (isLoading || isError || !data) return null
    const target: PaymentSectionKey = activeSection === 'ALL' ? 'routing' : activeSection
    return (
      <Button
        type="button"
        variant="primary"
        size="sm"
        disabled={!canWrite}
        onClick={() => openEdit(target)}
        icon={<Pencil className="w-3.5 h-3.5" />}
      >
        Edit {SECTION_LABEL[target]}
      </Button>
    )
  }, [activeSection, canWrite, data, isError, isLoading, openEdit])
  usePlatformPageActions(headerActions)

  const handleSave = useCallback(
    async (values: PaymentFormDraft, extra: PaymentValidatedExtra) => {
      try {
        await saveAsync({
          activeProvider: values.activeProvider,
          defaultGateway: values.activeProvider,
          defaultCurrency: values.defaultCurrency,
          expectedVersion: data?.version,
          providers: {
            razorpay: {
              environment: values.razorpayEnvironment,
              keyId: secretForUpdate(values.razorpayKeyId, razorpayConfig.keyId),
              keySecret: secretForUpdate(values.razorpayKeySecret, razorpayConfig.keySecret),
              webhookSecret: secretForUpdate(
                values.razorpayWebhookSecret,
                razorpayConfig.webhookSecret,
              ),
              previousWebhookSecret: secretForUpdate(
                values.razorpayPrevWebhookSecret,
                razorpayConfig.previousWebhookSecret,
              ),
              ...(extra.prevExpiresIso !== undefined
                ? { previousWebhookSecretExpiresAt: extra.prevExpiresIso }
                : {}),
            },
            stripe: {
              environment: values.stripeEnvironment,
              secretKey: secretForUpdate(values.stripeSecretKey, stripeConfig.secretKey),
              webhookSecret: secretForUpdate(
                values.stripeWebhookSecret,
                stripeConfig.webhookSecret,
              ),
            },
          },
          driverPayments: {
            checkoutEmail: extra.email,
            methods: values.methods,
            pilotDriverIds: extra.pilotDriverIds,
          },
          razorpayKeyId: secretForUpdate(values.razorpayKeyId, razorpayConfig.keyId),
          razorpayKeySecret: secretForUpdate(values.razorpayKeySecret, razorpayConfig.keySecret),
          stripeSecretKey: secretForUpdate(values.stripeSecretKey, stripeConfig.secretKey),
          webhookSecret: secretForUpdate(
            values.razorpayWebhookSecret,
            razorpayConfig.webhookSecret,
          ),
        })
        setLiveDraft(values)
        setEditModalOpen(false)
        setEditSection(null)
        setSuccessNotice({
          title: 'Payment Settings Saved',
          message: 'Payment gateway routing, API keys, and checkout rules were updated.',
        })
      } catch (err) {
        error('Save failed', err instanceof Error ? err.message : 'Could not save settings')
        throw err
      }
    },
    [data?.version, razorpayConfig, stripeConfig, saveAsync, error],
  )

  const pilotDriverCount = useMemo(() => {
    if (!currentDraft) return 0
    return Array.from(
      new Set(
        currentDraft.pilotDriversText
          .split(/[\n,\s]+/)
          .map((s) => s.trim())
          .filter(Boolean),
      ),
    ).length
  }, [currentDraft])

  const rows: PaymentSettingRow[] = useMemo(() => {
    if (!currentDraft) return []
    const enabledMethods = [
      'UPI',
      ...(currentDraft.methods.netbanking ? ['Net banking'] : []),
      ...(currentDraft.methods.wallet ? ['Wallets'] : []),
      ...(currentDraft.methods.card ? ['Cards'] : []),
    ]

    return [
      {
        id: 'activeProvider',
        section: 'routing',
        label: 'Active Payment Gateway',
        description: 'Primary gateway for transactions & top-ups',
        value: currentDraft.activeProvider.toUpperCase(),
        pillTone: 'blue',
      },
      {
        id: 'defaultCurrency',
        section: 'routing',
        label: 'Default Currency',
        description: '3-letter ISO currency code for checkout',
        value: currentDraft.defaultCurrency.toUpperCase(),
      },
      {
        id: 'rzpEnv',
        section: 'razorpay',
        label: 'Razorpay Environment',
        description: 'Sandbox test vs live production mode',
        value: currentDraft.razorpayEnvironment.toUpperCase(),
        pillTone: currentDraft.razorpayEnvironment === 'live' ? 'emerald' : 'amber',
      },
      {
        id: 'rzpKeyId',
        section: 'razorpay',
        label: 'Razorpay Key ID',
        description: 'Public merchant key ID (rzp_...)',
        value:
          currentDraft.razorpayKeyId && currentDraft.razorpayKeyId !== '********'
            ? currentDraft.razorpayKeyId
            : razorpayConfig.configured
              ? 'Configured (masked)'
              : 'Not set',
      },
      {
        id: 'rzpKeySecret',
        section: 'razorpay',
        label: 'Razorpay Key Secret',
        description: 'Encrypted API secret key',
        value: '',
        configuredBadge: razorpayConfig.configured,
      },
      {
        id: 'rzpWebhook',
        section: 'razorpay',
        label: 'Razorpay Webhook Secret',
        description: 'Primary signature secret for webhooks',
        value: '',
        configuredBadge: razorpayConfig.webhookConfigured,
      },
      {
        id: 'rzpBackupWebhook',
        section: 'razorpay',
        label: 'Backup Webhook Secret',
        description: currentDraft.razorpayPrevWebhookExpiresAt
          ? `Expires ${currentDraft.razorpayPrevWebhookExpiresAt.replace('T', ' ')}`
          : 'Zero-downtime secret rotation fallback',
        value: '',
        configuredBadge: Boolean(razorpayConfig.previousWebhookSecret),
      },
      {
        id: 'stripeEnv',
        section: 'stripe',
        label: 'Stripe Environment',
        description: 'Sandbox test vs live production mode',
        value: currentDraft.stripeEnvironment.toUpperCase(),
        pillTone: currentDraft.stripeEnvironment === 'live' ? 'emerald' : 'amber',
      },
      {
        id: 'stripeSecret',
        section: 'stripe',
        label: 'Stripe Secret Key',
        description: 'Encrypted Stripe secret key (sk_...)',
        value: '',
        configuredBadge: stripeConfig.configured,
      },
      {
        id: 'stripeWebhook',
        section: 'stripe',
        label: 'Stripe Webhook Secret',
        description: 'Signing secret for Stripe webhooks',
        value: '',
        configuredBadge: stripeConfig.webhookConfigured,
      },
      {
        id: 'checkoutEmail',
        section: 'driver-checkout',
        label: 'Razorpay Checkout Email',
        description: 'Company mailbox sent to Razorpay receipts',
        value: currentDraft.checkoutEmail || 'Not configured',
      },
      {
        id: 'checkoutMethods',
        section: 'driver-checkout',
        label: 'Driver Payment Methods',
        description: 'Methods shown in Driver App Add Money',
        value: enabledMethods.join(', '),
      },
      {
        id: 'pilotDrivers',
        section: 'driver-checkout',
        label: 'Pilot Driver Allowlist',
        description: isPilotActive
          ? 'payments.pilot_mode is ON'
          : 'payments.pilot_mode is OFF (all drivers)',
        value: `${pilotDriverCount} driver UUID${pilotDriverCount === 1 ? '' : 's'}`,
      },
    ]
  }, [
    currentDraft,
    razorpayConfig,
    stripeConfig,
    isPilotActive,
    pilotDriverCount,
  ])

  const visibleRows = useMemo(
    () =>
      activeSection === 'ALL' ? rows : rows.filter((r) => r.section === activeSection),
    [rows, activeSection],
  )

  const handleTest = () => {
    const provider = currentDraft?.activeProvider ?? 'mock'
    test(
      { provider },
      {
        onSuccess: (result) => {
          setLastTestResult(result)
          if (result.ok) {
            setSuccessNotice({
              title: 'Payment Gateway Verified',
              message: result.message || 'Payment provider health check passed.',
            })
          } else error('Test failed', result.message)
        },
        onError: (err) => {
          const msg = err instanceof Error ? err.message : 'Could not test integration'
          setLastTestResult({
            ok: false,
            integration: 'payment',
            provider,
            message: msg,
            responseTimeMs: 0,
          })
          error('Test failed', msg)
        },
      },
    )
  }

  if (isLoading) return <SettingsLoading />
  if (isError || !data || !currentDraft) return <SettingsError />

  const savedEmail = data.driverPayments?.checkoutEmail ?? ''
  const isConfigured =
    currentDraft.activeProvider === 'mock'
      ? true
      : currentDraft.activeProvider === 'razorpay'
        ? razorpayConfig.configured
        : stripeConfig.configured
  const isWebhookConfigured =
    currentDraft.activeProvider === 'razorpay'
      ? razorpayConfig.webhookConfigured
      : currentDraft.activeProvider === 'stripe'
        ? stripeConfig.webhookConfigured
        : true
  const activeEnvironment =
    currentDraft.activeProvider === 'stripe'
      ? currentDraft.stripeEnvironment
      : currentDraft.razorpayEnvironment

  const leftNavItems: SettingsSectionRailItem<PaymentSectionFilter>[] = [
    { id: 'ALL', label: 'All Settings', icon: CreditCard, count: rows.length },
    { id: 'routing', label: 'Gateway Routing', icon: SlidersHorizontal },
    { id: 'razorpay', label: 'Razorpay & Webhook', icon: KeyRound },
    { id: 'stripe', label: 'Stripe Fallback', icon: ShieldCheck },
    {
      id: 'driver-checkout',
      label: 'Driver Checkout',
      icon: Wallet,
      count: pilotDriverCount > 0 ? pilotDriverCount : undefined,
    },
  ]

  const columns: DataTableColumn<PaymentSettingRow>[] = [
    {
      key: 'label',
      label: 'Setting',
      align: 'left',
      render: (_val: string, row) => (
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-[#1F2B6D]/[0.07] dark:bg-slate-800 text-[#1F2B6D] dark:text-blue-400 flex items-center justify-center shrink-0">
            {SECTION_ICONS[row.section]}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#1F2B6D] dark:text-white truncate">
              {row.label}
            </p>
            <p className="text-[10.5px] text-slate-500 dark:text-slate-400 truncate">
              {row.description}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'value',
      label: 'Current Value',
      align: 'left',
      render: (val: string, row) =>
        row.configuredBadge !== undefined ? (
          <ConfiguredBadge configured={row.configuredBadge} />
        ) : row.pillTone ? (
          <StatusPill label={val} tone={row.pillTone} showDot={false} />
        ) : (
          <span className="text-xs font-bold font-mono text-slate-900 dark:text-white">
            {val}
          </span>
        ),
    },
    ...(activeSection === 'ALL'
      ? [
          {
            key: 'section' as keyof PaymentSettingRow,
            label: 'Section',
            align: 'center' as const,
            render: (val: string) => (
              <StatusPill
                label={SECTION_LABEL[val as PaymentSectionKey]}
                tone="blue"
                showDot={false}
              />
            ),
          },
        ]
      : []),
    {
      key: 'id',
      label: 'Actions',
      align: 'right',
      render: (_val: string, row) => (
        <div
          className="inline-flex items-center justify-end"
          onClick={(e) => e.stopPropagation()}
        >
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!canWrite}
            onClick={() => openEdit(row.section)}
            icon={<Pencil className="w-3.5 h-3.5" />}
          >
            Edit
          </Button>
        </div>
      ),
    },
  ]

  const currentIcon =
    activeSection === 'ALL' ? (
      <CreditCard className="w-4 h-4" />
    ) : (
      SECTION_ICONS[activeSection]
    )

  return (
    <>
      <div className={SETTINGS_STUDIO_GRID_CLASS}>
        {/* Column 1: Sub-Section Rail */}
        <SettingsSectionRail
          items={leftNavItems}
          activeId={activeSection}
          onSelect={(sec) => setActiveSection(sec)}
        />

        {/* Column 2: Payment Settings Table */}
        <div className="min-w-0 space-y-4">
          <SectionCard
            title={SECTION_TITLE[activeSection]}
            subtitle={SECTION_SUBTITLE[activeSection]}
            icon={currentIcon}
            hideDividers
            className="rounded-2xl"
            bodyClassName="p-0"
            headerRight={
              <div className="flex flex-wrap items-center gap-2">
                <ConfiguredBadge configured={Boolean(isConfigured)} />
                <StatusPill
                  label={isWebhookConfigured ? 'Webhook OK' : 'Webhook Missing'}
                  tone={isWebhookConfigured ? 'emerald' : 'amber'}
                  showDot={false}
                />
                <StatusPill label={`v${data.version}`} tone="slate" showDot={false} />
              </div>
            }
          >
            {currentDraft.activeProvider === 'razorpay' && !savedEmail && (
              <div className="px-5 pt-3 pb-2">
                <div className="rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/30 dark:border-rose-900/50 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-rose-700 dark:text-rose-300">
                  <span className="inline-flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>Driver payments blocked: Razorpay checkout email is not set.</span>
                  </span>
                  <button
                    type="button"
                    disabled={!canWrite}
                    onClick={() => openEdit('driver-checkout')}
                    className="underline font-bold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Set Checkout Email →
                  </button>
                </div>
              </div>
            )}

            <div className="pt-2">
              <DataTable
                columns={columns}
                data={visibleRows}
                rowIdKey="id"
                pageSizeOptions={[50]}
                hideToolbar
                hidePagination
                compact
                onRowClick={(row) => openEdit(row.section)}
                className="border-0 rounded-none shadow-none"
              />
            </div>
          </SectionCard>
        </div>

        {/* Column 3: Sticky Right Checkout Preview & Adapter Probe */}
        <div className="lg:sticky lg:top-4">
          <PaymentIntegrationPreview
            activeProvider={currentDraft.activeProvider}
            currency={currentDraft.defaultCurrency}
            environment={activeEnvironment}
            configured={Boolean(isConfigured)}
            webhookConfigured={Boolean(isWebhookConfigured)}
            hasBackupWebhook={Boolean(currentDraft.razorpayPrevWebhookSecret)}
            checkoutEmail={currentDraft.checkoutEmail}
            methods={currentDraft.methods}
            isPilotActive={isPilotActive}
            pilotDriverCount={pilotDriverCount}
            isTesting={isTesting}
            lastResult={lastTestResult}
            onRunTest={handleTest}
          />
        </div>
      </div>

      <PaymentIntegrationEditModal
        isOpen={editModalOpen}
        section={editSection}
        values={currentDraft}
        razorpayConfigured={razorpayConfig.configured}
        razorpayWebhookConfigured={razorpayConfig.webhookConfigured}
        hasRazorpayPrevWebhook={Boolean(razorpayConfig.previousWebhookSecret)}
        stripeConfigured={stripeConfig.configured}
        stripeWebhookConfigured={stripeConfig.webhookConfigured}
        hasSavedPrevExpires={Boolean(razorpayConfig.previousWebhookSecretExpiresAt)}
        wasCardsEnabled={Boolean(data.driverPayments?.methods.card)}
        isPilotActive={isPilotActive}
        isPending={isPending}
        onClose={() => {
          setEditModalOpen(false)
          setEditSection(null)
        }}
        onSubmit={handleSave}
      />

      <SuccessModal
        isOpen={Boolean(successNotice)}
        onClose={() => setSuccessNotice(null)}
        title={successNotice?.title}
        message={successNotice?.message}
        primaryButtonText="Done"
      />
    </>
  )
}

export default PaymentIntegrationPage
