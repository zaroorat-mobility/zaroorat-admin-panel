import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { AlertTriangle, Calendar, Pencil, Plus, Wrench } from 'lucide-react'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { SuccessModal } from '@/shared/components/SuccessModal'
import { Button } from '@/shared/components/ui/Button'
import { SectionCard, StatusPill } from '@/shared/components/executive'
import { hasPermission } from '@/infrastructure/permissions'
import { useToast } from '@/shared/context/toast'
import { useAuthStore } from '@/store/auth.store'
import { usePlatformPageActions } from '@/modules/platform/layout/platform-page-context'
import {
  MaintenanceFlowPreview,
  MaintenanceSettingsEditModal,
  SETTINGS_STUDIO_GRID_CLASS,
  SettingsError,
  SettingsLoading,
  SettingsSectionRail,
  type MaintenanceControlDraft,
  type MaintenancePreviewDraft,
  type MaintenancePreviewMode,
  type MaintenanceScheduleDraft,
  type MaintenanceSectionKey,
  type SettingsSectionRailItem,
} from '@/modules/platform/system-settings/components'
import {
  useGeneralSettings,
  useMaintenanceSettings,
  useUpdateMaintenanceSettings,
} from '@/modules/platform/system-settings/hooks'
import type { UpdateMaintenanceSettingsBody } from '@/modules/platform/system-settings/types'
import { formatPlatformTimestamp } from '../../../components'

// ─── Types ─────────────────────────────────────────────────────────────────

type MaintenanceSectionFilter = MaintenanceSectionKey | 'ALL'

interface MaintenanceSettingRow {
  id: string
  section: MaintenanceSectionKey
  label: string
  description: string
  value: string
  tone?: 'emerald' | 'slate' | 'amber'
}

// ─── Build table rows ────────────────────────────────────────────────────────

function buildMaintenanceRows(
  enabled: boolean,
  message: string,
  allowAdminAccess: boolean,
  scheduledCount: number,
  activeWindowTitle: string | null,
): MaintenanceSettingRow[] {
  return [
    // Control
    {
      id: 'enabled',
      section: 'control',
      label: 'Maintenance Mode',
      description: 'Pauses customer and driver app traffic',
      value: enabled ? 'Active' : 'Inactive',
      tone: enabled ? 'amber' : 'emerald',
    },
    {
      id: 'message',
      section: 'control',
      label: 'Banner Message',
      description: message
        ? message.length > 60
          ? `${message.slice(0, 60)}…`
          : message
        : 'No message configured',
      value: message ? `${message.length} chars` : 'Empty',
    },
    {
      id: 'adminAccess',
      section: 'control',
      label: 'Admin Panel Access',
      description: 'Allow admin operators during maintenance',
      value: allowAdminAccess ? 'Allowed' : 'Blocked',
      tone: allowAdminAccess ? 'emerald' : 'slate',
    },
    // Schedule
    {
      id: 'activeWindow',
      section: 'schedule',
      label: 'Active Window',
      description: activeWindowTitle ?? 'No active maintenance window',
      value: activeWindowTitle ? 'Active' : 'None',
      tone: activeWindowTitle ? 'amber' : 'slate',
    },
    {
      id: 'scheduledWindows',
      section: 'schedule',
      label: 'Scheduled Windows',
      description: `${scheduledCount} upcoming maintenance window${scheduledCount !== 1 ? 's' : ''} queued`,
      value: `${scheduledCount} queued`,
    },
  ]
}

// ─── Section config ──────────────────────────────────────────────────────────

const SECTION_ICONS: Record<MaintenanceSectionKey, React.ReactNode> = {
  control: <Wrench className="w-3.5 h-3.5" />,
  schedule: <Calendar className="w-3.5 h-3.5" />,
}

const SECTION_LABEL: Record<MaintenanceSectionKey, string> = {
  control: 'Live Control',
  schedule: 'Schedule',
}

const SECTION_TITLE: Record<MaintenanceSectionFilter, string> = {
  ALL: 'All Maintenance Settings',
  control: 'Live Maintenance Control',
  schedule: 'Schedule & Queued Windows',
}

const SECTION_SUBTITLE: Record<MaintenanceSectionFilter, string> = {
  ALL: 'All maintenance parameters — live control, banner messages, and scheduled windows.',
  control:
    'Toggle global end-user maintenance mode and configure the notice banner surfaced in apps.',
  schedule:
    'Register upcoming maintenance windows and inspect active queues.',
}

// ─── Component ───────────────────────────────────────────────────────────────

export const MaintenanceSettingsPage: React.FC = () => {
  const { data, isLoading, isError } = useMaintenanceSettings()
  const { data: generalData } = useGeneralSettings()
  const { mutate: saveMutate, isPending } = useUpdateMaintenanceSettings()
  const { error } = useToast()
  const { user } = useAuthStore()
  const [successNotice, setSuccessNotice] = useState<{ title: string; message: string } | null>(null)

  const canWrite = hasPermission(user, 'platform:settings:write')

  const [activeSection, setActiveSection] = useState<MaintenanceSectionFilter>('ALL')
  const [previewMode, setPreviewMode] = useState<MaintenancePreviewMode>('downtime')
  const [editModalOpen, setEditModalOpen] = useState(false)
  const [editSection, setEditSection] = useState<MaintenanceSectionKey | null>(null)

  // Live control values (track after save so table stays updated)
  const [liveEnabled, setLiveEnabled] = useState<boolean | null>(null)
  const [liveMessage, setLiveMessage] = useState<string | null>(null)
  const [liveAdminAccess, setLiveAdminAccess] = useState<boolean | null>(null)

  // Seed from API
  useEffect(() => {
    if (data && liveEnabled === null) {
      setLiveEnabled(data.enabled)
      setLiveMessage(data.message)
      setLiveAdminAccess(data.allowAdminAccess)
    }
  }, [data, liveEnabled])

  const currentEnabled = liveEnabled ?? data?.enabled ?? false
  const currentMessage = liveMessage ?? data?.message ?? ''
  const currentAdminAccess = liveAdminAccess ?? data?.allowAdminAccess ?? true

  const rows = useMemo(
    () =>
      data
        ? buildMaintenanceRows(
            currentEnabled,
            currentMessage,
            currentAdminAccess,
            data.scheduled.length,
            data.activeWindow?.title ?? null,
          )
        : [],
    [data, currentEnabled, currentMessage, currentAdminAccess],
  )

  const visibleRows = useMemo(
    () =>
      activeSection === 'ALL' ? rows : rows.filter((r) => r.section === activeSection),
    [rows, activeSection],
  )

  const openEdit = useCallback(
    (section: MaintenanceSectionKey) => {
      if (!canWrite) return
      setEditSection(section)
      setEditModalOpen(true)
      setPreviewMode(section === 'schedule' ? 'schedule' : 'downtime')
    },
    [canWrite],
  )

  // Save control settings
  const handleSaveControl = useCallback(
    (values: MaintenanceControlDraft): Promise<void> =>
      new Promise<void>((resolve, reject) => {
        const body: UpdateMaintenanceSettingsBody = {
          enabled: values.enabled,
          message: values.message,
          allowAdminAccess: values.allowAdminAccess,
        }
        saveMutate(body, {
          onSuccess: () => {
            setLiveEnabled(values.enabled)
            setLiveMessage(values.message)
            setLiveAdminAccess(values.allowAdminAccess)
            setEditModalOpen(false)
            setEditSection(null)
            setSuccessNotice({
              title: 'Maintenance Settings Saved',
              message: 'Maintenance mode controls and notice banner were updated.',
            })
            resolve()
          },
          onError: (err) => {
            error(
              'Save failed',
              err instanceof Error ? err.message : 'Could not save settings',
            )
            reject(err)
          },
        })
      }),
    [saveMutate, error],
  )

  // Save schedule
  const handleSaveSchedule = useCallback(
    (values: MaintenanceScheduleDraft): Promise<void> =>
      new Promise<void>((resolve, reject) => {
        const startIso = new Date(
          `${values.scheduleStartDate}T${values.scheduleStartTime || '00:00'}:00`,
        )
        const endIso = new Date(
          `${values.scheduleEndDate}T${values.scheduleEndTime || '23:59'}:00`,
        )
        const body: UpdateMaintenanceSettingsBody = {
          schedule: {
            title: values.scheduleTitle.trim(),
            description: values.scheduleDescription.trim() || undefined,
            startsAt: startIso.toISOString(),
            endsAt: endIso.toISOString(),
          },
        }
        saveMutate(body, {
          onSuccess: () => {
            setEditModalOpen(false)
            setEditSection(null)
            setSuccessNotice({
              title: 'Maintenance Window Scheduled',
              message: 'Scheduled maintenance window has been queued successfully.',
            })
            resolve()
          },
          onError: (err) => {
            error(
              'Schedule failed',
              err instanceof Error ? err.message : 'Could not schedule window',
            )
            reject(err)
          },
        })
      }),
    [saveMutate, error],
  )

  // Header button wiring
  const headerActions = useMemo(() => {
    if (isLoading || isError || !data) return null
    const targetSection: MaintenanceSectionKey =
      activeSection === 'ALL' ? 'control' : activeSection
    return (
      <Button
        type="button"
        variant="primary"
        size="sm"
        disabled={!canWrite}
        onClick={() => openEdit(targetSection)}
        icon={
          targetSection === 'schedule' ? (
            <Plus className="w-3.5 h-3.5" />
          ) : (
            <Pencil className="w-3.5 h-3.5" />
          )
        }
      >
        {targetSection === 'schedule'
          ? 'Schedule Window'
          : `Edit ${SECTION_LABEL[targetSection]}`}
      </Button>
    )
  }, [activeSection, canWrite, data, isError, isLoading, openEdit])
  usePlatformPageActions(headerActions)

  if (isLoading) return <SettingsLoading />
  if (isError || !data) return <SettingsError />

  const queuedCount = data.scheduled.length + (data.activeWindow ? 1 : 0)

  const leftNavItems: SettingsSectionRailItem<MaintenanceSectionFilter>[] = [
    { id: 'ALL', label: 'All Settings', icon: Wrench },
    { id: 'control', label: 'Live Control', icon: Wrench },
    {
      id: 'schedule',
      label: 'Maintenance Windows',
      icon: Calendar,
      count: queuedCount,
    },
  ]

  const currentTitle = SECTION_TITLE[activeSection]
  const currentSubtitle = SECTION_SUBTITLE[activeSection]
  const currentIcon =
    activeSection === 'ALL' ? (
      <Wrench className="w-4 h-4" />
    ) : (
      SECTION_ICONS[activeSection]
    )

  const columns: DataTableColumn<MaintenanceSettingRow>[] = [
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
        row.tone ? (
          <StatusPill label={val} tone={row.tone} showDot={false} />
        ) : (
          <span className="text-xs font-bold font-mono text-slate-900 dark:text-white">
            {val}
          </span>
        ),
    },
    ...(activeSection === 'ALL'
      ? [
          {
            key: 'section' as keyof MaintenanceSettingRow,
            label: 'Section',
            align: 'center' as const,
            render: (val: string) => (
              <StatusPill
                label={SECTION_LABEL[val as MaintenanceSectionKey]}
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

  const previewDraft: MaintenancePreviewDraft = {
    enabled: currentEnabled,
    message: currentMessage,
    allowAdminAccess: currentAdminAccess,
    scheduleTitle: '',
    scheduleStartDate: '',
    scheduleStartTime: '01:00',
    scheduleEndDate: '',
    scheduleEndTime: '03:00',
  }

  return (
    <>
      <div className={SETTINGS_STUDIO_GRID_CLASS}>
        {/* Column 1: Sub-section rail */}
        <SettingsSectionRail
          items={leftNavItems}
          activeId={activeSection}
          onSelect={(sec) => {
            setActiveSection(sec)
            if (sec !== 'ALL') {
              setPreviewMode(sec === 'schedule' ? 'schedule' : 'downtime')
            }
          }}
        />

        {/* Column 2: Settings table */}
        <div className="min-w-0 space-y-4">
          <SectionCard
            title={currentTitle}
            subtitle={currentSubtitle}
            icon={currentIcon}
            hideDividers
            className="rounded-2xl"
            bodyClassName="p-0"
            headerRight={
              <StatusPill
                label={`${visibleRows.length} Parameters`}
                tone="blue"
                showDot={false}
              />
            }
          >
            <div className="pt-2">
              <DataTable
                columns={columns}
                data={visibleRows}
                rowIdKey="id"
                hideToolbar
                hidePagination
                compact
                onRowClick={(row) => openEdit(row.section)}
                className="border-0 rounded-none shadow-none"
              />
            </div>
          </SectionCard>

          {/* Active window banner below the table */}
          {data.activeWindow && (
            <div className="rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/30 p-3.5 flex items-start gap-3">
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div className="min-w-0 space-y-0.5 text-left">
                <p className="text-xs font-bold text-amber-900 dark:text-amber-200">
                  Active Window: {data.activeWindow.title}
                </p>
                <p className="text-[11px] font-mono text-amber-700 dark:text-amber-300">
                  {formatPlatformTimestamp(data.activeWindow.startsAt)} –{' '}
                  {formatPlatformTimestamp(data.activeWindow.endsAt)}
                </p>
                {data.activeWindow.description && (
                  <p className="text-[11px] text-amber-800/90 dark:text-amber-300/90 pt-0.5">
                    {data.activeWindow.description}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Upcoming windows list */}
          {data.scheduled.length > 0 && (
            <SectionCard
              title={`Upcoming Windows (${data.scheduled.length})`}
              icon={<Calendar className="w-4 h-4" />}
              hideDividers
              className="rounded-2xl"
              bodyClassName="p-4 space-y-2"
            >
              {data.scheduled.map((win) => (
                <div
                  key={win.id}
                  className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-[#1F2B6D] dark:text-white truncate">
                      {win.title}
                    </p>
                    {win.description && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {win.description}
                      </p>
                    )}
                  </div>
                  <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                    {formatPlatformTimestamp(win.startsAt)} –{' '}
                    {formatPlatformTimestamp(win.endsAt)}
                  </span>
                </div>
              ))}
            </SectionCard>
          )}
        </div>

        {/* Column 3: Sticky live preview */}
        <div className="lg:sticky lg:top-4">
          <MaintenanceFlowPreview
            draft={previewDraft}
            activeWindow={data.activeWindow}
            scheduled={data.scheduled}
            mode={previewMode}
            onModeChange={setPreviewMode}
            platformName={generalData?.platformName.value}
          />
        </div>
      </div>

      <MaintenanceSettingsEditModal
        isOpen={editModalOpen}
        section={editSection}
        controlValues={{
          enabled: currentEnabled,
          message: currentMessage,
          allowAdminAccess: currentAdminAccess,
        }}
        isPending={isPending}
        wasDisabled={!currentEnabled}
        onClose={() => {
          setEditModalOpen(false)
          setEditSection(null)
        }}
        onSubmitControl={handleSaveControl}
        onSubmitSchedule={handleSaveSchedule}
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

export default MaintenanceSettingsPage
