import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Clock, KeyRound, Pencil, ShieldAlert } from 'lucide-react'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { SuccessModal } from '@/shared/components/SuccessModal'
import { Button } from '@/shared/components/ui/Button'
import { SectionCard, StatusPill } from '@/shared/components/executive'
import { hasPermission } from '@/infrastructure/permissions'
import { useToast } from '@/shared/context/toast'
import { useAuthStore } from '@/store/auth.store'
import { usePlatformPageActions } from '@/modules/platform/layout/platform-page-context'
import {
  OtpFlowPreview,
  OtpSettingsEditModal,
  SETTINGS_STUDIO_GRID_CLASS,
  SettingSourceBadge,
  SettingsError,
  SettingsLoading,
  SettingsSectionRail,
  type OtpPreviewDraft,
  type OtpPreviewMode,
  type OtpSectionKey,
  type SettingsSectionRailItem,
} from '@/modules/platform/system-settings/components'
import {
  useGeneralSettings,
  useOtpSettings,
  useUpdateOtpSettings,
} from '@/modules/platform/system-settings/hooks'
import type { OtpSettings } from '@/modules/platform/system-settings/types'

// ─── Types ─────────────────────────────────────────────────────────────────

type OtpSectionFilter = OtpSectionKey | 'ALL'

interface OtpSettingRow {
  id: string
  section: OtpSectionKey
  label: string
  description: string
  value: string
  source: 'database' | 'default'
}

// ─── Map API data → form draft ──────────────────────────────────────────────

function mapOtpSettingsToForm(data: OtpSettings): OtpPreviewDraft {
  return {
    enabled: data.enabled.value,
    codeLength: data.codeLength.value,
    ttlSeconds: data.ttlSeconds.value,
    maxVerifyAttempts: data.maxVerifyAttempts.value,
    lockoutSeconds: data.lockoutSeconds.value,
    resendIntervalSeconds: data.resendIntervalSeconds.value,
  }
}

// ─── Build table rows ────────────────────────────────────────────────────────

function buildOtpRows(data: OtpSettings): OtpSettingRow[] {
  const src = (s?: { source?: string }): 'database' | 'default' =>
    s?.source === 'database' ? 'database' : 'default'

  return [
    // Verification
    {
      id: 'enabled',
      section: 'verification',
      label: 'OTP Enabled',
      description: 'Require SMS/OTP for logins and ride PIN verification',
      value: data.enabled.value ? 'Enabled' : 'Disabled',
      source: src(data.enabled),
    },
    {
      id: 'codeLength',
      section: 'verification',
      label: 'Code Length',
      description: 'Numeric digits generated in SMS verification codes',
      value: `${data.codeLength.value} digits`,
      source: src(data.codeLength),
    },
    // Timing
    {
      id: 'ttlSeconds',
      section: 'timing',
      label: 'Code Expiry TTL',
      description: 'Seconds before an issued OTP expires',
      value: `${data.ttlSeconds.value} sec`,
      source: src(data.ttlSeconds),
    },
    {
      id: 'resendInterval',
      section: 'timing',
      label: 'Resend Cooldown',
      description: 'Minimum wait between consecutive OTP resend requests',
      value: `${data.resendIntervalSeconds.value} sec`,
      source: src(data.resendIntervalSeconds),
    },
    // Lockout
    {
      id: 'maxAttempts',
      section: 'lockout',
      label: 'Max Attempts',
      description: 'Invalid code submissions before temporary lockout',
      value: `${data.maxVerifyAttempts.value} attempts`,
      source: src(data.maxVerifyAttempts),
    },
    {
      id: 'lockoutSeconds',
      section: 'lockout',
      label: 'Lockout Duration',
      description: 'Cooldown seconds after reaching max attempts',
      value: `${data.lockoutSeconds.value} sec`,
      source: src(data.lockoutSeconds),
    },
  ]
}

// ─── Section config ──────────────────────────────────────────────────────────

const SECTION_ICONS: Record<OtpSectionKey, React.ReactNode> = {
  verification: <KeyRound className="w-3.5 h-3.5" />,
  timing: <Clock className="w-3.5 h-3.5" />,
  lockout: <ShieldAlert className="w-3.5 h-3.5" />,
}

const SECTION_LABEL: Record<OtpSectionKey, string> = {
  verification: 'Verification',
  timing: 'Timing',
  lockout: 'Lockout',
}

const SECTION_TITLE: Record<OtpSectionFilter, string> = {
  ALL: 'All OTP Settings',
  verification: 'Verification & Code',
  timing: 'Expiry & Resend',
  lockout: 'Retries & Lockout',
}

const SECTION_SUBTITLE: Record<OtpSectionFilter, string> = {
  ALL: 'All OTP parameters — verification toggle, code format, timing, and lockout rules.',
  verification: 'Control global SMS/OTP enforcement and the numeric verification code length.',
  timing: 'Tune how long generated OTP codes stay valid and when users can request a resend.',
  lockout: 'Protect logins and ride PIN checks against brute-force verification retries.',
}

// ─── Component ───────────────────────────────────────────────────────────────

export const OtpSettingsPage: React.FC = () => {
  const { data, isLoading, isError } = useOtpSettings()
  const { data: generalData } = useGeneralSettings()
  const { mutate: saveMutate, isPending } = useUpdateOtpSettings()
  const { error } = useToast()
  const { user } = useAuthStore()

  const canWrite = hasPermission(user, 'platform:settings:write')

  const [activeSection, setActiveSection] = useState<OtpSectionFilter>('ALL')
  const [previewMode, setPreviewMode] = useState<OtpPreviewMode>('verify')
  const [editModalOpen, setEditModalOpen] = useState(false)
  const [editSection, setEditSection] = useState<OtpSectionKey | null>(null)
  const [liveValues, setLiveValues] = useState<OtpPreviewDraft | null>(null)
  const [successNotice, setSuccessNotice] = useState<{ title: string; message: string } | null>(null)

  // Seed live values once data loads
  useEffect(() => {
    if (data && !liveValues) {
      setLiveValues(mapOtpSettingsToForm(data))
    }
  }, [data, liveValues])

  const rows = useMemo(() => (data ? buildOtpRows(data) : []), [data])

  const visibleRows = useMemo(
    () => (activeSection === 'ALL' ? rows : rows.filter((r) => r.section === activeSection)),
    [rows, activeSection],
  )

  const openEdit = useCallback(
    (section: OtpSectionKey) => {
      if (!canWrite) return
      setEditSection(section)
      setEditModalOpen(true)
      setPreviewMode(section === 'lockout' ? 'lockout' : 'verify')
    },
    [canWrite],
  )

  // Wrap mutate in a Promise for modal async onSubmit
  const handleSave = useCallback(
    (values: OtpPreviewDraft): Promise<void> =>
      new Promise<void>((resolve, reject) => {
        saveMutate(values, {
          onSuccess: () => {
            setLiveValues(values)
            setEditModalOpen(false)
            setEditSection(null)
            setSuccessNotice({
              title: 'OTP Settings Saved',
              message: 'OTP verification, cooldown timing, and lockout thresholds were updated.',
            })
            resolve()
          },
          onError: (err) => {
            error('Save failed', err instanceof Error ? err.message : 'Could not save settings')
            reject(err)
          },
        })
      }),
    [saveMutate, error],
  )

  // Header button wiring
  const headerActions = useMemo(() => {
    if (isLoading || isError || !data) return null
    const targetSection: OtpSectionKey = activeSection === 'ALL' ? 'verification' : activeSection
    return (
      <Button
        type="button"
        variant="primary"
        size="sm"
        disabled={!canWrite}
        onClick={() => openEdit(targetSection)}
        icon={<Pencil className="w-3.5 h-3.5" />}
      >
        {activeSection === 'ALL' ? 'Edit Verification' : `Edit ${SECTION_LABEL[activeSection]}`}
      </Button>
    )
  }, [activeSection, canWrite, data, isError, isLoading, openEdit])
  usePlatformPageActions(headerActions)

  if (isLoading) return <SettingsLoading />
  if (isError || !data) return <SettingsError />

  const leftNavItems: SettingsSectionRailItem<OtpSectionFilter>[] = [
    { id: 'ALL', label: 'All Settings', icon: KeyRound },
    { id: 'verification', label: 'Verification & Code', icon: KeyRound },
    { id: 'timing', label: 'Expiry & Resend', icon: Clock },
    { id: 'lockout', label: 'Retries & Lockout', icon: ShieldAlert },
  ]

  const currentTitle = SECTION_TITLE[activeSection]
  const currentSubtitle = SECTION_SUBTITLE[activeSection]
  const currentIcon =
    activeSection === 'ALL' ? (
      <KeyRound className="w-4 h-4" />
    ) : (
      SECTION_ICONS[activeSection]
    )

  const columns: DataTableColumn<OtpSettingRow>[] = [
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
        row.id === 'enabled' ? (
          <StatusPill
            label={val}
            tone={val === 'Enabled' ? 'emerald' : 'slate'}
            showDot={false}
          />
        ) : (
          <span className="text-xs font-bold font-mono text-slate-900 dark:text-white">{val}</span>
        ),
    },
    ...(activeSection === 'ALL'
      ? [
          {
            key: 'section' as keyof OtpSettingRow,
            label: 'Section',
            align: 'center' as const,
            render: (val: string) => (
              <StatusPill
                label={SECTION_LABEL[val as OtpSectionKey]}
                tone="blue"
                showDot={false}
              />
            ),
          },
        ]
      : []),
    {
      key: 'source',
      label: 'Source',
      align: 'center',
      render: (val: OtpSettingRow['source']) => <SettingSourceBadge source={val} />,
    },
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
              setPreviewMode(sec === 'lockout' ? 'lockout' : 'verify')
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
        </div>

        {/* Column 3: Sticky live preview */}
        <div className="lg:sticky lg:top-4">
          <OtpFlowPreview
            draft={liveValues ?? mapOtpSettingsToForm(data)}
            mode={previewMode}
            onModeChange={setPreviewMode}
            platformName={generalData?.platformName.value}
          />
        </div>
      </div>

      <OtpSettingsEditModal
        isOpen={editModalOpen}
        section={editSection}
        values={liveValues ?? mapOtpSettingsToForm(data)}
        isPending={isPending}
        onClose={() => {
          setEditModalOpen(false)
          setEditSection(null)
        }}
        onSubmit={async (values) => {
          try {
            await handleSave(values)
          } catch (err) {
            error(
              'Save failed',
              err instanceof Error ? err.message : 'Could not save OTP settings',
            )
            throw err
          }
        }}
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

export default OtpSettingsPage
