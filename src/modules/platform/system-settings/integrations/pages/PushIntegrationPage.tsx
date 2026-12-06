import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Bell, KeyRound, Pencil, SlidersHorizontal } from 'lucide-react'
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
  usePushSettings,
  useTestPushIntegration,
  useUpdatePushSettings,
} from '@/modules/platform/system-settings/hooks'
import type { IntegrationTestResult } from '@/modules/platform/system-settings/types'
import { PushIntegrationPreview } from '../components'
import {
  PushIntegrationEditModal,
  type PushFormDraft,
  type PushSectionKey,
} from '../components/PushIntegrationEditModal'

type PushSectionFilter = PushSectionKey | 'ALL'

interface PushSettingRow {
  id: string
  section: PushSectionKey
  label: string
  description: string
  value: string
  configuredBadge?: boolean
  pillTone?: 'blue' | 'slate'
}

const SECTION_ICONS: Record<PushSectionKey, React.ReactNode> = {
  provider: <SlidersHorizontal className="w-3.5 h-3.5" />,
  credentials: <KeyRound className="w-3.5 h-3.5" />,
}

const SECTION_LABEL: Record<PushSectionKey, string> = {
  provider: 'Provider',
  credentials: 'FCM Auth',
}

const SECTION_TITLE: Record<PushSectionFilter, string> = {
  ALL: 'All Push Settings',
  provider: 'Push Notification Dispatch',
  credentials: 'FCM Credential Storage',
}

const SECTION_SUBTITLE: Record<PushSectionFilter, string> = {
  ALL: 'All push adapter routing and Firebase Cloud Messaging credential settings.',
  provider: 'Configure mobile push notification delivery across Rider and Driver mobile apps.',
  credentials: 'Store Firebase Cloud Messaging server keys used by real-time ride dispatch events.',
}

export const PushIntegrationPage: React.FC = () => {
  const { user } = useAuthStore()
  const canWrite = hasPermission(user, 'settings:write')
  const { data, isLoading, isError } = usePushSettings()
  const { mutateAsync: saveAsync, isPending } = useUpdatePushSettings()
  const { mutate: test, isPending: isTesting } = useTestPushIntegration()
  const { error } = useToast()

  const [activeSection, setActiveSection] = useState<PushSectionFilter>('ALL')
  const [editModalOpen, setEditModalOpen] = useState(false)
  const [editSection, setEditSection] = useState<PushSectionKey | null>(null)
  const [liveDraft, setLiveDraft] = useState<PushFormDraft | null>(null)
  const [lastTestResult, setLastTestResult] = useState<IntegrationTestResult | null>(null)
  const [successNotice, setSuccessNotice] = useState<{ title: string; message: string } | null>(null)

  const savedDraft = useMemo<PushFormDraft | null>(() => {
    if (!data) return null
    return {
      provider: data.provider,
      fcmServerKey: data.fcm.serverKey,
    }
  }, [data])

  useEffect(() => {
    setLiveDraft(null)
  }, [data])

  const currentDraft = liveDraft ?? savedDraft

  const openEdit = useCallback(
    (section: PushSectionKey) => {
      if (!canWrite) return
      setEditSection(section)
      setEditModalOpen(true)
    },
    [canWrite],
  )

  const headerActions = useMemo(() => {
    if (isLoading || isError || !data) return null
    const target: PushSectionKey = activeSection === 'ALL' ? 'provider' : activeSection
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
    async (values: PushFormDraft) => {
      try {
        await saveAsync({
          provider: values.provider,
          fcmServerKey: secretForUpdate(values.fcmServerKey, data?.fcm.serverKey ?? ''),
          expectedVersion: data?.version,
        })
        setLiveDraft(values)
        setEditModalOpen(false)
        setEditSection(null)
        setSuccessNotice({
          title: 'Push Settings Saved',
          message: 'Mobile notification push provider & FCM credentials were updated.',
        })
      } catch (err) {
        error('Save failed', err instanceof Error ? err.message : 'Could not save settings')
        throw err
      }
    },
    [data, saveAsync, error],
  )

  const rows: PushSettingRow[] = useMemo(() => {
    if (!currentDraft || !data) return []
    return [
      {
        id: 'provider',
        section: 'provider',
        label: 'Push Provider',
        description: 'Active backend adapter for mobile notifications',
        value: currentDraft.provider.toUpperCase(),
        pillTone: 'blue',
      },
      {
        id: 'fcmServerKey',
        section: 'credentials',
        label: 'FCM Server Key',
        description: 'Firebase Cloud Messaging encrypted server key',
        value: '',
        configuredBadge: data.fcm.configured,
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
    test(undefined, {
      onSuccess: (result) => {
        setLastTestResult(result)
        if (result.ok) {
          setSuccessNotice({
            title: 'Push Integration Verified',
            message: result.message || 'Push connection probe passed successfully.',
          })
        } else error('Test failed', result.message)
      },
      onError: (err) => {
        const msg = err instanceof Error ? err.message : 'Could not test integration'
        setLastTestResult({
          ok: false,
          integration: 'push',
          provider,
          message: msg,
          responseTimeMs: 0,
        })
        error('Test failed', msg)
      },
    })
  }

  if (isLoading) return <SettingsLoading />
  if (isError || !data || !currentDraft) return <SettingsError />

  const leftNavItems: SettingsSectionRailItem<PushSectionFilter>[] = [
    { id: 'ALL', label: 'All Settings', icon: Bell, count: rows.length },
    { id: 'provider', label: 'Dispatch Provider', icon: SlidersHorizontal },
    { id: 'credentials', label: 'FCM Credentials', icon: KeyRound },
  ]

  const columns: DataTableColumn<PushSettingRow>[] = [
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
            key: 'section' as keyof PushSettingRow,
            label: 'Section',
            align: 'center' as const,
            render: (val: string) => (
              <StatusPill
                label={SECTION_LABEL[val as PushSectionKey]}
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
    activeSection === 'ALL' ? <Bell className="w-4 h-4" /> : SECTION_ICONS[activeSection]

  return (
    <>
      <div className={SETTINGS_STUDIO_GRID_CLASS}>
        {/* Column 1: Sub-Section Rail */}
        <SettingsSectionRail
          items={leftNavItems}
          activeId={activeSection}
          onSelect={(sec) => setActiveSection(sec)}
        />

        {/* Column 2: Push Settings Table */}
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

        {/* Column 3: Sticky Right Push Notification Preview & Probe */}
        <div className="lg:sticky lg:top-4">
          <PushIntegrationPreview
            provider={currentDraft.provider}
            configured={data.configured}
            fcmConfigured={data.fcm.configured}
            version={data.version}
            isTesting={isTesting}
            lastResult={lastTestResult}
            onRunTest={handleTest}
          />
        </div>
      </div>

      <PushIntegrationEditModal
        isOpen={editModalOpen}
        section={editSection}
        values={currentDraft}
        fcmConfigured={data.fcm.configured}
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

export default PushIntegrationPage
