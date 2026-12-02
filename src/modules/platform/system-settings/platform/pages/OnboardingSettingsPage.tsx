import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Car, Pencil, ShieldCheck, UserCheck } from 'lucide-react'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { SuccessModal } from '@/shared/components/SuccessModal'
import { Button } from '@/shared/components/ui/Button'
import { SectionCard, StatusPill } from '@/shared/components/executive'
import { hasPermission } from '@/infrastructure/permissions'
import { useToast } from '@/shared/context/toast'
import { useAuthStore } from '@/store/auth.store'
import { usePlatformPageActions } from '@/modules/platform/layout/platform-page-context'
import {
  OnboardingFlowPreview,
  OnboardingSettingsEditModal,
  SETTINGS_STUDIO_GRID_CLASS,
  SettingSourceBadge,
  SettingsError,
  SettingsLoading,
  SettingsSectionRail,
  formatDocKeyLabel,
  type OnboardingPreviewDraft,
  type OnboardingPreviewMode,
  type OnboardingSectionKey,
  type SettingsSectionRailItem,
} from '@/modules/platform/system-settings/components'
import {
  useGeneralSettings,
  useOnboardingSettings,
  useUpdateOnboardingSettings,
} from '@/modules/platform/system-settings/hooks'
import type { OnboardingSettings } from '@/modules/platform/system-settings/types'

// ─── Types ─────────────────────────────────────────────────────────────────

type OnboardingSectionFilter = OnboardingSectionKey | 'ALL'

interface OnboardingSettingRow {
  id: string
  section: OnboardingSectionKey
  label: string
  description: string
  value: string
  source: 'database' | 'default'
}

// ─── Map API data → form draft ──────────────────────────────────────────────

function mapOnboardingToForm(data: OnboardingSettings): OnboardingPreviewDraft {
  return {
    driverRequiredDocuments: data.driverRequiredDocuments.value,
    vehicleRequiredDocuments: data.vehicleRequiredDocuments.value,
    driverDocExpiryWarningDays: data.driverDocExpiryWarningDays.value,
    requireApprovedDocuments: data.requireApprovedDocuments.value,
  }
}

// ─── Build table rows ────────────────────────────────────────────────────────

function buildOnboardingRows(data: OnboardingSettings): OnboardingSettingRow[] {
  const src = (s?: { source?: string }): 'database' | 'default' =>
    s?.source === 'database' ? 'database' : 'default'

  const driverDocs = data.driverRequiredDocuments.value
  const vehicleDocs = data.vehicleRequiredDocuments.value

  return [
    // Driver
    {
      id: 'driverDocs',
      section: 'driver',
      label: 'Driver KYC Documents',
      description: driverDocs.length > 0
        ? driverDocs.map(formatDocKeyLabel).join(', ')
        : 'No document types configured',
      value: `${driverDocs.length} document type${driverDocs.length !== 1 ? 's' : ''}`,
      source: src(data.driverRequiredDocuments),
    },
    // Vehicle
    {
      id: 'vehicleDocs',
      section: 'vehicle',
      label: 'Vehicle Documents',
      description: vehicleDocs.length > 0
        ? vehicleDocs.map(formatDocKeyLabel).join(', ')
        : 'No document types configured',
      value: `${vehicleDocs.length} document type${vehicleDocs.length !== 1 ? 's' : ''}`,
      source: src(data.vehicleRequiredDocuments),
    },
    // Compliance
    {
      id: 'requireApproved',
      section: 'compliance',
      label: 'Approval Gate',
      description: 'Block onboarding until all required docs are approved',
      value: data.requireApprovedDocuments.value ? 'Enabled' : 'Disabled',
      source: src(data.requireApprovedDocuments),
    },
    {
      id: 'expiryWarning',
      section: 'compliance',
      label: 'Expiry Warning',
      description: 'Days before a document expires when renewal alerts begin',
      value: `${data.driverDocExpiryWarningDays.value} days`,
      source: src(data.driverDocExpiryWarningDays),
    },
  ]
}

// ─── Section config ──────────────────────────────────────────────────────────

const SECTION_ICONS: Record<OnboardingSectionKey, React.ReactNode> = {
  driver: <UserCheck className="w-3.5 h-3.5" />,
  vehicle: <Car className="w-3.5 h-3.5" />,
  compliance: <ShieldCheck className="w-3.5 h-3.5" />,
}

const SECTION_LABEL: Record<OnboardingSectionKey, string> = {
  driver: 'Driver KYC',
  vehicle: 'Vehicle Docs',
  compliance: 'Compliance',
}

const SECTION_TITLE: Record<OnboardingSectionFilter, string> = {
  ALL: 'All Onboarding Settings',
  driver: 'Driver KYC Documents',
  vehicle: 'Vehicle Compliance Documents',
  compliance: 'Approval Gate & Expiry Alerts',
}

const SECTION_SUBTITLE: Record<OnboardingSectionFilter, string> = {
  ALL: 'All onboarding parameters — driver KYC, vehicle documents, approval gate, and expiry alerts.',
  driver: 'Configure mandatory identity, driving licence, and verification document keys for drivers.',
  vehicle: 'Specify registration certificate, insurance, and permit keys required for every vehicle.',
  compliance: 'Enforce strict admin approval before driver activation and configure expiry alert lead times.',
}

// ─── Component ───────────────────────────────────────────────────────────────

export const OnboardingSettingsPage: React.FC = () => {
  const { data, isLoading, isError } = useOnboardingSettings()
  const { data: generalData } = useGeneralSettings()
  const { mutate: saveMutate, isPending } = useUpdateOnboardingSettings()
  const { error } = useToast()
  const { user } = useAuthStore()

  const canWrite = hasPermission(user, 'platform:settings:write')

  const [activeSection, setActiveSection] = useState<OnboardingSectionFilter>('ALL')
  const [previewMode, setPreviewMode] = useState<OnboardingPreviewMode>('driver')
  const [editModalOpen, setEditModalOpen] = useState(false)
  const [editSection, setEditSection] = useState<OnboardingSectionKey | null>(null)
  const [liveValues, setLiveValues] = useState<OnboardingPreviewDraft | null>(null)
  const [successNotice, setSuccessNotice] = useState<{ title: string; message: string } | null>(null)

  // Seed live values once data loads
  useEffect(() => {
    if (data && !liveValues) {
      setLiveValues(mapOnboardingToForm(data))
    }
  }, [data, liveValues])

  const rows = useMemo(() => (data ? buildOnboardingRows(data) : []), [data])

  const visibleRows = useMemo(
    () => (activeSection === 'ALL' ? rows : rows.filter((r) => r.section === activeSection)),
    [rows, activeSection],
  )

  const openEdit = useCallback(
    (section: OnboardingSectionKey) => {
      if (!canWrite) return
      setEditSection(section)
      setEditModalOpen(true)
      setPreviewMode(section === 'vehicle' ? 'vehicle' : 'driver')
    },
    [canWrite],
  )

  // Wrap mutate in a Promise for modal async onSubmit
  const handleSave = useCallback(
    (values: OnboardingPreviewDraft): Promise<void> =>
      new Promise<void>((resolve, reject) => {
        saveMutate(values, {
          onSuccess: () => {
            setLiveValues(values)
            setEditModalOpen(false)
            setEditSection(null)
            setSuccessNotice({
              title: 'Onboarding Settings Saved',
              message: 'Driver KYC, vehicle documentation, and compliance rules were updated.',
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
    const targetSection: OnboardingSectionKey = activeSection === 'ALL' ? 'driver' : activeSection
    return (
      <Button
        type="button"
        variant="primary"
        size="sm"
        disabled={!canWrite}
        onClick={() => openEdit(targetSection)}
        icon={<Pencil className="w-3.5 h-3.5" />}
      >
        {activeSection === 'ALL' ? 'Edit Driver KYC' : `Edit ${SECTION_LABEL[activeSection]}`}
      </Button>
    )
  }, [activeSection, canWrite, data, isError, isLoading, openEdit])
  usePlatformPageActions(headerActions)

  if (isLoading) return <SettingsLoading />
  if (isError || !data) return <SettingsError />

  const leftNavItems: SettingsSectionRailItem<OnboardingSectionFilter>[] = [
    { id: 'ALL', label: 'All Settings', icon: UserCheck },
    { id: 'driver', label: 'Driver KYC', icon: UserCheck },
    { id: 'vehicle', label: 'Vehicle Docs', icon: Car },
    { id: 'compliance', label: 'Approval & Expiry', icon: ShieldCheck },
  ]

  const currentTitle = SECTION_TITLE[activeSection]
  const currentSubtitle = SECTION_SUBTITLE[activeSection]
  const currentIcon =
    activeSection === 'ALL' ? (
      <UserCheck className="w-4 h-4" />
    ) : (
      SECTION_ICONS[activeSection]
    )

  const columns: DataTableColumn<OnboardingSettingRow>[] = [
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
        row.id === 'requireApproved' ? (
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
            key: 'section' as keyof OnboardingSettingRow,
            label: 'Section',
            align: 'center' as const,
            render: (val: string) => (
              <StatusPill
                label={SECTION_LABEL[val as OnboardingSectionKey]}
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
      render: (val: OnboardingSettingRow['source']) => <SettingSourceBadge source={val} />,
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
              setPreviewMode(sec === 'vehicle' ? 'vehicle' : 'driver')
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
          <OnboardingFlowPreview
            draft={liveValues ?? mapOnboardingToForm(data)}
            mode={previewMode}
            onModeChange={setPreviewMode}
            platformName={generalData?.platformName.value}
          />
        </div>
      </div>

      <OnboardingSettingsEditModal
        isOpen={editModalOpen}
        section={editSection}
        values={liveValues ?? mapOnboardingToForm(data)}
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
              err instanceof Error ? err.message : 'Could not save onboarding settings',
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

export default OnboardingSettingsPage
