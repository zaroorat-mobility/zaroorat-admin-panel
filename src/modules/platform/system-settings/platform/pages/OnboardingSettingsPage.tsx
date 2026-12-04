import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Car, Hash, Pencil, ShieldCheck, UserCheck } from 'lucide-react'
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
  formatApplicationIdPreview,
  formatCustomerIdPreview,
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
import type {
  OnboardingSettings,
  UpdateOnboardingSettingsBody,
} from '@/modules/platform/system-settings/types'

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
    applicationIdPrefix: data.applicationIdPrefix?.value ?? 'DRV',
    applicationIdFormat: data.applicationIdFormat?.value ?? 'TIMESTAMP_RANDOM',
    applicationIdSeparator: data.applicationIdSeparator?.value ?? '_',
    applicationIdSequenceDigits: data.applicationIdSequenceDigits?.value ?? 5,
    customerIdPrefix: data.customerIdPrefix?.value ?? 'CUST',
    customerIdFormat: data.customerIdFormat?.value ?? 'TIMESTAMP_RANDOM',
    customerIdSeparator: data.customerIdSeparator?.value ?? '-',
    customerIdSequenceDigits: data.customerIdSequenceDigits?.value ?? 5,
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
    // Application ID (SuperAdmin)
    {
      id: 'applicationIdFormat',
      section: 'applicationId',
      label: 'Application ID Format (SuperAdmin)',
      description: `Prefix ${data.applicationIdPrefix?.value ?? 'DRV'} · Existing driver IDs remain unchanged`,
      value:
        data.applicationIdSample?.value ??
        formatApplicationIdPreview({
          applicationIdPrefix: data.applicationIdPrefix?.value ?? 'DRV',
          applicationIdFormat: data.applicationIdFormat?.value ?? 'TIMESTAMP_RANDOM',
          applicationIdSeparator: data.applicationIdSeparator?.value ?? '_',
          applicationIdSequenceDigits: data.applicationIdSequenceDigits?.value ?? 5,
        }),
      source: src(data.applicationIdPrefix ?? data.applicationIdFormat),
    },
    // Customer ID (SuperAdmin)
    {
      id: 'customerIdFormat',
      section: 'customerId',
      label: 'Customer ID Format (SuperAdmin)',
      description: `Prefix ${data.customerIdPrefix?.value ?? 'CUST'} · Existing customer IDs remain unchanged`,
      value:
        data.customerIdSample?.value ??
        formatCustomerIdPreview({
          customerIdPrefix: data.customerIdPrefix?.value ?? 'CUST',
          customerIdFormat: data.customerIdFormat?.value ?? 'TIMESTAMP_RANDOM',
          customerIdSeparator: data.customerIdSeparator?.value ?? '-',
          customerIdSequenceDigits: data.customerIdSequenceDigits?.value ?? 5,
        }),
      source: src(data.customerIdPrefix ?? data.customerIdFormat),
    },
  ]
}

// ─── Section config ──────────────────────────────────────────────────────────

const SECTION_ICONS: Record<OnboardingSectionKey, React.ReactNode> = {
  driver: <UserCheck className="w-3.5 h-3.5" />,
  vehicle: <Car className="w-3.5 h-3.5" />,
  compliance: <ShieldCheck className="w-3.5 h-3.5" />,
  applicationId: <Hash className="w-3.5 h-3.5" />,
  customerId: <Hash className="w-3.5 h-3.5" />,
}

const SECTION_LABEL: Record<OnboardingSectionKey, string> = {
  driver: 'Driver KYC',
  vehicle: 'Vehicle Docs',
  compliance: 'Compliance',
  applicationId: 'Application ID',
  customerId: 'Customer ID',
}

const SECTION_TITLE: Record<OnboardingSectionFilter, string> = {
  ALL: 'All Onboarding Settings',
  driver: 'Driver KYC Documents',
  vehicle: 'Vehicle Compliance Documents',
  compliance: 'Approval Gate & Expiry Alerts',
  applicationId: 'Application ID Format (SuperAdmin Only)',
  customerId: 'Customer ID Format (SuperAdmin Only)',
}

const SECTION_SUBTITLE: Record<OnboardingSectionFilter, string> = {
  ALL: 'All onboarding parameters — driver KYC, vehicle documents, approval gate, expiry alerts, Application ID, and Customer ID format.',
  driver: 'Configure mandatory identity, driving licence, and verification document keys for drivers.',
  vehicle: 'Specify registration certificate, insurance, and permit keys required for every vehicle.',
  compliance: 'Enforce strict admin approval before driver activation and configure expiry alert lead times.',
  applicationId:
    'SuperAdmin configuration for new driver Application ID prefix and pattern. Existing IDs are never regenerated.',
  customerId:
    'SuperAdmin configuration for new customer ID prefix and pattern. Existing Customer IDs are preserved.',
}

// ─── Component ───────────────────────────────────────────────────────────────

export const OnboardingSettingsPage: React.FC = () => {
  const { data, isLoading, isError } = useOnboardingSettings()
  const { data: generalData } = useGeneralSettings()
  const { mutate: saveMutate, isPending } = useUpdateOnboardingSettings()
  const { error } = useToast()
  const { user } = useAuthStore()

  const canWrite = hasPermission(user, 'settings:write')
  const isSuperAdmin =
    user?.role === 'system_admin' || (user?.roles?.includes('system_admin') ?? false)

  const [activeSection, setActiveSection] = useState<OnboardingSectionFilter>('ALL')
  const [previewMode, setPreviewMode] = useState<OnboardingPreviewMode>('driver')
  const [editModalOpen, setEditModalOpen] = useState(false)
  const [editSection, setEditSection] = useState<OnboardingSectionKey | null>(null)
  const [liveValues, setLiveValues] = useState<OnboardingPreviewDraft | null>(null)
  const [successNotice, setSuccessNotice] = useState<{ title: string; message: string } | null>(null)

  // Sync live preview state whenever server data refreshes
  useEffect(() => {
    if (data) {
      setLiveValues(mapOnboardingToForm(data))
    }
  }, [data])

  const rows = useMemo(() => (data ? buildOnboardingRows(data) : []), [data])

  const visibleRows = useMemo(
    () => (activeSection === 'ALL' ? rows : rows.filter((r) => r.section === activeSection)),
    [rows, activeSection],
  )

  const canEditSection = useCallback(
    (section: OnboardingSectionKey) =>
      canWrite &&
      ((section !== 'applicationId' && section !== 'customerId') || isSuperAdmin),
    [canWrite, isSuperAdmin],
  )

  const openEdit = useCallback(
    (section: OnboardingSectionKey) => {
      if (!canEditSection(section)) return
      setEditSection(section)
      setEditModalOpen(true)
      setPreviewMode(section === 'vehicle' ? 'vehicle' : 'driver')
    },
    [canEditSection],
  )

  // Wrap mutate in a Promise for modal async onSubmit
  const handleSave = useCallback(
    (values: OnboardingPreviewDraft, section: OnboardingSectionKey): Promise<void> =>
      new Promise<void>((resolve, reject) => {
        const payload: UpdateOnboardingSettingsBody =
          section === 'driver'
            ? { driverRequiredDocuments: values.driverRequiredDocuments }
            : section === 'vehicle'
              ? { vehicleRequiredDocuments: values.vehicleRequiredDocuments }
              : section === 'compliance'
                ? {
                    driverDocExpiryWarningDays: values.driverDocExpiryWarningDays,
                    requireApprovedDocuments: values.requireApprovedDocuments,
                  }
                : section === 'applicationId'
                  ? {
                      applicationIdPrefix: values.applicationIdPrefix,
                      applicationIdFormat: values.applicationIdFormat,
                      applicationIdSeparator: values.applicationIdSeparator,
                      applicationIdSequenceDigits: values.applicationIdSequenceDigits,
                    }
                  : {
                      customerIdPrefix: values.customerIdPrefix,
                      customerIdFormat: values.customerIdFormat,
                      customerIdSeparator: values.customerIdSeparator,
                      customerIdSequenceDigits: values.customerIdSequenceDigits,
                    }

        saveMutate(payload, {
          onSuccess: () => {
            setLiveValues(values)
            setEditModalOpen(false)
            setEditSection(null)
            setSuccessNotice({
              title: 'Onboarding Settings Saved',
              message:
                section === 'applicationId'
                  ? 'New Application ID format saved. Existing driver IDs remain unchanged.'
                  : section === 'customerId'
                    ? 'New Customer ID format saved. Existing customer IDs remain unchanged.'
                    : 'Driver KYC, vehicle documentation, and compliance rules were updated.',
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
        disabled={!canEditSection(targetSection)}
        onClick={() => openEdit(targetSection)}
        icon={<Pencil className="w-3.5 h-3.5" />}
      >
        {activeSection === 'ALL' ? 'Edit Driver KYC' : `Edit ${SECTION_LABEL[activeSection]}`}
      </Button>
    )
  }, [activeSection, canEditSection, data, isError, isLoading, openEdit])
  usePlatformPageActions(headerActions)

  if (isLoading) return <SettingsLoading />
  if (isError || !data) return <SettingsError />

  const leftNavItems: SettingsSectionRailItem<OnboardingSectionFilter>[] = [
    { id: 'ALL', label: 'All Settings', icon: UserCheck },
    { id: 'driver', label: 'Driver KYC', icon: UserCheck },
    { id: 'vehicle', label: 'Vehicle Docs', icon: Car },
    { id: 'compliance', label: 'Approval & Expiry', icon: ShieldCheck },
    { id: 'applicationId', label: 'Application ID', icon: Hash },
    { id: 'customerId', label: 'Customer ID', icon: Hash },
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
            disabled={!canEditSection(row.section)}
            onClick={() => openEdit(row.section)}
            icon={<Pencil className="w-3.5 h-3.5" />}
          >
            {(row.section === 'applicationId' || row.section === 'customerId') && !isSuperAdmin
              ? 'SuperAdmin Only'
              : 'Edit'}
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
                pageSizeOptions={[25, 50]}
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
        onSubmit={async (values, section) => {
          try {
            await handleSave(values, section)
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
