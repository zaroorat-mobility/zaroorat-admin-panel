import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { KeyRound, Mail, Pencil, SlidersHorizontal } from 'lucide-react'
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
  useEmailSettings,
  useTestEmailIntegration,
  useUpdateEmailSettings,
} from '@/modules/platform/system-settings/hooks'
import type { IntegrationTestResult } from '@/modules/platform/system-settings/types'
import { EmailIntegrationPreview } from '../components'
import {
  EmailIntegrationEditModal,
  type EmailFormDraft,
  type EmailSectionKey,
} from '../components/EmailIntegrationEditModal'

type EmailSectionFilter = EmailSectionKey | 'ALL'

interface EmailSettingRow {
  id: string
  section: EmailSectionKey
  label: string
  description: string
  value: string
  configuredBadge?: boolean
  pillTone?: 'blue' | 'slate'
}

const SECTION_ICONS: Record<EmailSectionKey, React.ReactNode> = {
  relay: <SlidersHorizontal className="w-3.5 h-3.5" />,
  credentials: <KeyRound className="w-3.5 h-3.5" />,
}

const SECTION_LABEL: Record<EmailSectionKey, string> = {
  relay: 'SMTP Relay',
  credentials: 'Auth',
}

const SECTION_TITLE: Record<EmailSectionFilter, string> = {
  ALL: 'All Email Settings',
  relay: 'Email & SMTP Relay',
  credentials: 'SMTP Authentication',
}

const SECTION_SUBTITLE: Record<EmailSectionFilter, string> = {
  ALL: 'All transactional SMTP relay, sender envelope, and authentication settings.',
  relay: 'Configure transactional email host, port, and sender envelope address.',
  credentials: 'Manage relay login username and encrypted password credentials.',
}

export const EmailIntegrationPage: React.FC = () => {
  const { user: authUser } = useAuthStore()
  const canWrite = hasPermission(authUser, 'settings:write')
  const { data, isLoading, isError } = useEmailSettings()
  const { mutateAsync: saveAsync, isPending } = useUpdateEmailSettings()
  const { mutate: test, isPending: isTesting } = useTestEmailIntegration()
  const { error } = useToast()

  const [activeSection, setActiveSection] = useState<EmailSectionFilter>('ALL')
  const [editModalOpen, setEditModalOpen] = useState(false)
  const [editSection, setEditSection] = useState<EmailSectionKey | null>(null)
  const [liveDraft, setLiveDraft] = useState<EmailFormDraft | null>(null)
  const [testEmail, setTestEmail] = useState('')
  const [lastTestResult, setLastTestResult] = useState<IntegrationTestResult | null>(null)
  const [successNotice, setSuccessNotice] = useState<{ title: string; message: string } | null>(null)

  const savedDraft = useMemo<EmailFormDraft | null>(() => {
    if (!data) return null
    return {
      provider: data.provider,
      host: data.smtp.host,
      port: data.smtp.port,
      user: data.smtp.user,
      password: data.smtp.password,
      fromAddress: data.smtp.fromAddress,
    }
  }, [data])

  useEffect(() => {
    setLiveDraft(null)
  }, [data])

  const currentDraft = liveDraft ?? savedDraft

  const openEdit = useCallback(
    (section: EmailSectionKey) => {
      if (!canWrite) return
      setEditSection(section)
      setEditModalOpen(true)
    },
    [canWrite],
  )

  const headerActions = useMemo(() => {
    if (isLoading || isError || !data) return null
    const target: EmailSectionKey = activeSection === 'ALL' ? 'relay' : activeSection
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
    async (values: EmailFormDraft) => {
      try {
        const isRelay = editSection === 'relay'
        const body = isRelay
          ? {
              provider: values.provider === 'mock' ? 'smtp' : values.provider,
              ...(values.host.trim() ? { smtpHost: values.host.trim() } : {}),
              ...(values.port > 0 ? { smtpPort: values.port } : {}),
              ...(values.fromAddress.trim() ? { fromAddress: values.fromAddress.trim() } : {}),
              expectedVersion: data?.version,
            }
          : {
              smtpUser: values.user.trim(),
              smtpPassword: secretForUpdate(values.password, data?.smtp.password ?? ''),
              expectedVersion: data?.version,
            }

        await saveAsync(body)
        setLiveDraft(values)
        setEditModalOpen(false)
        setEditSection(null)
        setSuccessNotice({
          title: 'Email Settings Saved',
          message: 'SMTP & outbound email transport settings have been updated.',
        })
      } catch (err) {
        error('Save failed', err instanceof Error ? err.message : 'Could not save settings')
        throw err
      }
    },
    [data, editSection, saveAsync, error],
  )

  const rows: EmailSettingRow[] = useMemo(() => {
    if (!currentDraft || !data) return []
    return [
      {
        id: 'provider',
        section: 'relay',
        label: 'Email Provider',
        description: 'Outbound transactional email transport',
        value: currentDraft.provider.toUpperCase(),
        pillTone: 'blue',
      },
      {
        id: 'host',
        section: 'relay',
        label: 'SMTP Host',
        description: 'Mail relay server hostname',
        value: currentDraft.host || 'Not set',
      },
      {
        id: 'port',
        section: 'relay',
        label: 'SMTP Port',
        description: 'Relay port (587 STARTTLS, 465 SSL)',
        value: String(currentDraft.port || '—'),
      },
      {
        id: 'fromAddress',
        section: 'relay',
        label: 'From Address',
        description: 'Visible sender email on receipts & statements',
        value: currentDraft.fromAddress || 'Not set',
      },
      {
        id: 'user',
        section: 'credentials',
        label: 'SMTP User',
        description: 'Relay authentication username',
        value: currentDraft.user || 'Not set',
      },
      {
        id: 'password',
        section: 'credentials',
        label: 'SMTP Password',
        description: 'Encrypted relay authentication password',
        value: '',
        configuredBadge: data.smtp.configured,
      },
    ]
  }, [currentDraft, data])

  const visibleRows = useMemo(
    () =>
      activeSection === 'ALL' ? rows : rows.filter((r) => r.section === activeSection),
    [rows, activeSection],
  )

  const handleTest = () => {
    const provider = currentDraft?.provider ?? 'smtp'
    test(
      { testEmail: testEmail || undefined },
      {
        onSuccess: (result) => {
          setLastTestResult(result)
          if (result.ok) {
            setSuccessNotice({
              title: 'Email Integration Verified',
              message: result.message || 'SMTP connection probe passed successfully.',
            })
          } else error('Test failed', result.message)
        },
        onError: (err) => {
          const msg = err instanceof Error ? err.message : 'Could not test integration'
          setLastTestResult({
            ok: false,
            integration: 'email',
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

  const leftNavItems: SettingsSectionRailItem<EmailSectionFilter>[] = [
    { id: 'ALL', label: 'All Settings', icon: Mail, count: rows.length },
    { id: 'relay', label: 'SMTP Relay & Sender', icon: SlidersHorizontal },
    { id: 'credentials', label: 'SMTP Authentication', icon: KeyRound },
  ]

  const columns: DataTableColumn<EmailSettingRow>[] = [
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
            key: 'section' as keyof EmailSettingRow,
            label: 'Section',
            align: 'center' as const,
            render: (val: string) => (
              <StatusPill
                label={SECTION_LABEL[val as EmailSectionKey]}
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
    activeSection === 'ALL' ? <Mail className="w-4 h-4" /> : SECTION_ICONS[activeSection]

  return (
    <>
      <div className={SETTINGS_STUDIO_GRID_CLASS}>
        {/* Column 1: Sub-Section Rail */}
        <SettingsSectionRail
          items={leftNavItems}
          activeId={activeSection}
          onSelect={(sec) => setActiveSection(sec)}
        />

        {/* Column 2: Email Settings Table */}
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
                pageSizeOptions={[20]}
                hideToolbar
                hidePagination
                compact
                onRowClick={(row) => openEdit(row.section)}
                className="border-0 rounded-none shadow-none"
              />
            </div>
          </SectionCard>
        </div>

        {/* Column 3: Sticky Right Email Envelope Preview & Probe */}
        <div className="lg:sticky lg:top-4">
          <EmailIntegrationPreview
            provider={currentDraft.provider}
            configured={data.configured}
            host={currentDraft.host}
            port={currentDraft.port}
            user={currentDraft.user}
            fromAddress={currentDraft.fromAddress}
            testEmail={testEmail}
            onTestEmailChange={setTestEmail}
            isTesting={isTesting}
            lastResult={lastTestResult}
            onRunTest={handleTest}
          />
        </div>
      </div>

      <EmailIntegrationEditModal
        isOpen={editModalOpen}
        section={editSection}
        values={currentDraft}
        smtpConfigured={data.smtp.configured}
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

export default EmailIntegrationPage
