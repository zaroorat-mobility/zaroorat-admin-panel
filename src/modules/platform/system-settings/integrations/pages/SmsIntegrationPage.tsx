import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { KeyRound, MessageSquare, Pencil, SlidersHorizontal } from 'lucide-react'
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
  useSmsSettings,
  useTestSmsIntegration,
  useUpdateSmsSettings,
} from '@/modules/platform/system-settings/hooks'
import type { IntegrationTestResult } from '@/modules/platform/system-settings/types'
import { SmsIntegrationPreview } from '../components'
import {
  SmsIntegrationEditModal,
  type SmsFormDraft,
  type SmsSectionKey,
} from '../components/SmsIntegrationEditModal'

type SmsSectionFilter = SmsSectionKey | 'ALL'

interface SmsSettingRow {
  id: string
  section: SmsSectionKey
  label: string
  description: string
  value: string
  configuredBadge?: boolean
  pillTone?: 'blue' | 'slate'
}

const SECTION_ICONS: Record<SmsSectionKey, React.ReactNode> = {
  provider: <SlidersHorizontal className="w-3.5 h-3.5" />,
  credentials: <KeyRound className="w-3.5 h-3.5" />,
  dlt: <MessageSquare className="w-3.5 h-3.5" />,
}

const SECTION_LABEL: Record<SmsSectionKey, string> = {
  provider: 'Provider',
  credentials: 'Auth',
  dlt: 'DLT',
}

const SECTION_TITLE: Record<SmsSectionFilter, string> = {
  ALL: 'All SMS Settings',
  provider: 'SMS Gateway Provider & Timeout',
  credentials: 'Airtel IQ Authentication',
  dlt: 'DLT Compliance & Templates',
}

const SECTION_SUBTITLE: Record<SmsSectionFilter, string> = {
  ALL: 'All SMS gateway, Airtel IQ credential, and TRAI DLT compliance settings.',
  provider: 'Select the active SMS provider backend and HTTP dispatch timeout SLA.',
  credentials: 'Manage Airtel IQ Basic Auth credentials, Bearer API token, and customer ID.',
  dlt: 'Configure TRAI DLT header, registered PE Entity ID, and OTP template ID.',
}

export const SmsIntegrationPage: React.FC = () => {
  const { user } = useAuthStore()
  const canWrite = hasPermission(user, 'settings:write')
  const { data, isLoading, isError } = useSmsSettings()
  const { mutateAsync: saveAsync, isPending } = useUpdateSmsSettings()
  const { mutate: test, isPending: isTesting } = useTestSmsIntegration()
  const { error } = useToast()

  const [activeSection, setActiveSection] = useState<SmsSectionFilter>('ALL')
  const [editModalOpen, setEditModalOpen] = useState(false)
  const [editSection, setEditSection] = useState<SmsSectionKey | null>(null)
  const [liveDraft, setLiveDraft] = useState<SmsFormDraft | null>(null)
  const [testPhone, setTestPhone] = useState('')
  const [lastTestResult, setLastTestResult] = useState<IntegrationTestResult | null>(null)
  const [successNotice, setSuccessNotice] = useState<{ title: string; message: string } | null>(null)

  const savedDraft = useMemo<SmsFormDraft | null>(() => {
    if (!data) return null
    return {
      provider: data.provider,
      apiKey: data.airtel?.apiKey ?? '',
      username: data.airtel?.username ?? '',
      password: data.airtel?.password ?? '',
      customerId: data.airtel?.customerId ?? '',
      senderId: data.airtel?.senderId ?? '',
      entityId: data.airtel?.entityId ?? '',
      otpTemplateId: data.airtel?.otpTemplateId ?? '',
      timeoutMs: data.airtel?.timeoutMs ?? 5000,
    }
  }, [data])

  useEffect(() => {
    setLiveDraft(null)
  }, [data])

  const currentDraft = liveDraft ?? savedDraft

  const openEdit = useCallback(
    (section: SmsSectionKey) => {
      if (!canWrite) return
      setEditSection(section)
      setEditModalOpen(true)
    },
    [canWrite],
  )

  const headerActions = useMemo(() => {
    if (isLoading || isError || !data) return null
    const target: SmsSectionKey = activeSection === 'ALL' ? 'provider' : activeSection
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
    async (values: SmsFormDraft) => {
      try {
        await saveAsync({
          provider: values.provider,
          airtelApiKey: secretForUpdate(values.apiKey, data?.airtel?.apiKey ?? ''),
          airtelUsername: values.username,
          airtelPassword: secretForUpdate(values.password, data?.airtel?.password ?? ''),
          airtelCustomerId: values.customerId,
          airtelSenderId: values.senderId,
          airtelEntityId: values.entityId,
          airtelOtpTemplateId: values.otpTemplateId,
          timeoutMs: values.timeoutMs,
          expectedVersion: data?.version,
        })
        setLiveDraft(values)
        setEditModalOpen(false)
        setEditSection(null)
        setSuccessNotice({
          title: 'SMS Settings Saved',
          message: 'SMS gateway credentials and DLT template settings were updated.',
        })
      } catch (err) {
        error('Save failed', err instanceof Error ? err.message : 'Could not save settings')
        throw err
      }
    },
    [data, saveAsync, error],
  )

  const rows: SmsSettingRow[] = useMemo(() => {
    if (!currentDraft || !data) return []
    const isAirtelConfigured = Boolean(data.airtel?.configured)
    return [
      {
        id: 'provider',
        section: 'provider',
        label: 'SMS Provider',
        description: 'Active gateway backend for OTP delivery',
        value: currentDraft.provider.toUpperCase(),
        pillTone: 'blue',
      },
      {
        id: 'timeoutMs',
        section: 'provider',
        label: 'Request Timeout SLA',
        description: 'Maximum milliseconds before gateway timeout',
        value: `${currentDraft.timeoutMs} ms`,
      },
      {
        id: 'username',
        section: 'credentials',
        label: 'Airtel Username',
        description: 'Basic Auth username for Airtel IQ',
        value: currentDraft.username || 'Not set',
      },
      {
        id: 'customerId',
        section: 'credentials',
        label: 'Customer / Account ID',
        description: 'Optional Airtel IQ account identifier',
        value: currentDraft.customerId || 'Not set',
      },
      {
        id: 'password',
        section: 'credentials',
        label: 'Airtel Password',
        description: 'Encrypted Basic Auth secret',
        value: '',
        configuredBadge: isAirtelConfigured,
      },
      {
        id: 'apiKey',
        section: 'credentials',
        label: 'Airtel API Key',
        description: 'Bearer / Token Auth secret (alternative)',
        value: '',
        configuredBadge: isAirtelConfigured,
      },
      {
        id: 'senderId',
        section: 'dlt',
        label: 'Sender / Header',
        description: 'Registered 6-character DLT alphanumeric header',
        value: currentDraft.senderId ? currentDraft.senderId.toUpperCase() : 'Not set',
      },
      {
        id: 'entityId',
        section: 'dlt',
        label: 'DLT Entity ID',
        description: 'TRAI DLT Principal Entity (PE) ID',
        value: currentDraft.entityId || 'Not set',
      },
      {
        id: 'otpTemplateId',
        section: 'dlt',
        label: 'OTP Template ID',
        description: 'Registered DLT content template ID',
        value: currentDraft.otpTemplateId || 'Not set',
      },
    ]
  }, [currentDraft, data])

  const visibleRows = useMemo(
    () =>
      activeSection === 'ALL' ? rows : rows.filter((r) => r.section === activeSection),
    [rows, activeSection],
  )

  const handleTest = () => {
    const provider = currentDraft?.provider ?? 'mock'
    test(
      { testPhone: testPhone || undefined },
      {
        onSuccess: (result) => {
          setLastTestResult(result)
          if (result.ok) {
            setSuccessNotice({
              title: 'SMS Gateway Verified',
              message: result.message || 'SMS test dispatch succeeded.',
            })
          } else error('Test failed', result.message)
        },
        onError: (err) => {
          const msg = err instanceof Error ? err.message : 'Could not test integration'
          setLastTestResult({
            ok: false,
            integration: 'sms',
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

  const leftNavItems: SettingsSectionRailItem<SmsSectionFilter>[] = [
    { id: 'ALL', label: 'All Settings', icon: MessageSquare, count: rows.length },
    { id: 'provider', label: 'Provider & SLA', icon: SlidersHorizontal },
    { id: 'credentials', label: 'Airtel IQ Auth', icon: KeyRound },
    { id: 'dlt', label: 'DLT & Sender IDs', icon: MessageSquare },
  ]

  const columns: DataTableColumn<SmsSettingRow>[] = [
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
            key: 'section' as keyof SmsSettingRow,
            label: 'Section',
            align: 'center' as const,
            render: (val: string) => (
              <StatusPill
                label={SECTION_LABEL[val as SmsSectionKey]}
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
      <MessageSquare className="w-4 h-4" />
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

        {/* Column 2: SMS Settings Table */}
        <div className="min-w-0 space-y-4">
          <SectionCard
            title={SECTION_TITLE[activeSection]}
            subtitle={SECTION_SUBTITLE[activeSection]}
            icon={currentIcon}
            hideDividers
            className="rounded-2xl"
            bodyClassName="p-0"
            headerRight={
              <div className="flex items-center gap-2">
                <ConfiguredBadge configured={data.configured} />
                <StatusPill label={`v${data.version}`} tone="slate" showDot={false} />
              </div>
            }
          >
            <div className="pt-2">
              <DataTable
                columns={columns}
                data={visibleRows}
                rowIdKey="id"
                pageSizeOptions={[30]}
                hideToolbar
                hidePagination
                compact
                onRowClick={(row) => openEdit(row.section)}
                className="border-0 rounded-none shadow-none"
              />
            </div>
          </SectionCard>
        </div>

        {/* Column 3: Sticky Right SMS Preview & Probe */}
        <div className="lg:sticky lg:top-4">
          <SmsIntegrationPreview
            provider={currentDraft.provider}
            configured={data.configured}
            senderId={currentDraft.senderId}
            entityId={currentDraft.entityId}
            otpTemplateId={currentDraft.otpTemplateId}
            timeoutMs={currentDraft.timeoutMs}
            testPhone={testPhone}
            onTestPhoneChange={setTestPhone}
            isTesting={isTesting}
            lastResult={lastTestResult}
            onRunTest={handleTest}
          />
        </div>
      </div>

      <SmsIntegrationEditModal
        isOpen={editModalOpen}
        section={editSection}
        values={currentDraft}
        airtelConfigured={Boolean(data.airtel?.configured)}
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

export default SmsIntegrationPage
