import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { MapPin, Navigation, Pencil, ShieldAlert, Wallet } from 'lucide-react'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { SuccessModal } from '@/shared/components/SuccessModal'
import { Button } from '@/shared/components/ui/Button'
import { SectionCard, StatusPill } from '@/shared/components/executive'
import { hasPermission } from '@/infrastructure/permissions'
import { useToast } from '@/shared/context/toast'
import { useAuthStore } from '@/store/auth.store'
import { usePlatformPageActions } from '@/modules/platform/layout/platform-page-context'
import {
  RideDispatchPreview,
  RideSettingsEditModal,
  SETTINGS_STUDIO_GRID_CLASS,
  SettingSourceBadge,
  SettingsError,
  SettingsLoading,
  SettingsSectionRail,
  type RidePreviewDraft,
  type RidePreviewMode,
  type RideSectionKey,
  type SettingsSectionRailItem,
} from '@/modules/platform/system-settings/components'
import {
  usePaymentSettings,
  useRideSettings,
  useUpdateRideSettings,
} from '@/modules/platform/system-settings/hooks'
import type { RideSettings } from '@/modules/platform/system-settings/types'

// ─── Types ────────────────────────────────────────────────────────────────────

interface RideSettingRow {
  id: string
  section: RideSectionKey
  label: string
  description: string
  value: string
  source: 'database' | 'default'
}

// ─── Map API data → form draft ────────────────────────────────────────────────

function mapRideSettingsToForm(data: RideSettings): RidePreviewDraft {
  return {
    requestExpiryMinutes: data.requestExpiryMinutes.value,
    dispatchTimeoutSeconds: data.dispatchTimeoutSeconds.value,
    dispatchBatchSize: data.dispatchBatchSize.value,
    searchRadiusMeters: data.searchRadiusMeters.value,
    maxSearchRadiusMeters: data.maxSearchRadiusMeters.value,
    cancellationGraceMinutes: data.cancellationGraceMinutes.value,
    defaultCancellationFee: data.defaultCancellationFee.value,
    pickupGeofenceMeters: data.pickupGeofenceMeters?.value ?? 100,
    dropGeofenceMeters: data.dropGeofenceMeters?.value ?? 100,
    arrivalMaxAccuracyMeters: data.arrivalMaxAccuracyMeters?.value ?? 50,
    arrivalRequiredFixes: data.arrivalRequiredFixes?.value ?? 3,
    dispatchMaxRounds: data.dispatchMaxRounds?.value ?? 5,
    dispatchMaxAttemptedDrivers: data.dispatchMaxAttemptedDrivers?.value ?? 20,
    commissionMinOnlineBalance: data.commissionMinOnlineBalance?.value ?? 50,
    scheduledMinLeadMinutes: data.scheduledMinLeadMinutes?.value ?? 30,
    scheduledMaxAdvanceDays: data.scheduledMaxAdvanceDays?.value ?? 7,
  }
}

function buildRideRows(data: RideSettings, currency: string): RideSettingRow[] {
  const src = (s?: { source?: string }): 'database' | 'default' =>
    s?.source === 'database' ? 'database' : 'default'

  return [
    // Dispatch
    {
      id: 'requestExpiry',
      section: 'dispatch',
      label: 'Request Expiry',
      description: 'Minutes before an unmatched ride request closes',
      value: `${data.requestExpiryMinutes.value} min`,
      source: src(data.requestExpiryMinutes),
    },
    {
      id: 'dispatchTimeout',
      section: 'dispatch',
      label: 'Dispatch Timeout',
      description: 'Seconds a driver has to respond per offer wave',
      value: `${data.dispatchTimeoutSeconds.value} sec`,
      source: src(data.dispatchTimeoutSeconds),
    },
    {
      id: 'dispatchBatch',
      section: 'dispatch',
      label: 'Batch Size',
      description: 'Drivers pinged simultaneously per wave',
      value: `${data.dispatchBatchSize.value} drivers`,
      source: src(data.dispatchBatchSize),
    },
    {
      id: 'dispatchRounds',
      section: 'dispatch',
      label: 'Max Rounds',
      description: 'Maximum wave expansions before dispatch halts',
      value: `${data.dispatchMaxRounds?.value ?? 5} rounds`,
      source: src(data.dispatchMaxRounds),
    },
    {
      id: 'dispatchMaxDrivers',
      section: 'dispatch',
      label: 'Max Attempted Drivers',
      description: 'Hard cap on unique drivers per trip request',
      value: `${data.dispatchMaxAttemptedDrivers?.value ?? 20} drivers`,
      source: src(data.dispatchMaxAttemptedDrivers),
    },
    {
      id: 'scheduledMinLead',
      section: 'dispatch',
      label: 'Min Scheduled Lead Time',
      description: 'Minimum minutes in advance required for Book Later pickups',
      value: `${data.scheduledMinLeadMinutes?.value ?? 30} min`,
      source: src(data.scheduledMinLeadMinutes),
    },
    {
      id: 'scheduledMaxAdvance',
      section: 'dispatch',
      label: 'Max Advance Booking Window',
      description: 'Furthest days ahead a customer may book a scheduled ride',
      value: `${data.scheduledMaxAdvanceDays?.value ?? 7} days`,
      source: src(data.scheduledMaxAdvanceDays),
    },
    // Geofence
    {
      id: 'searchRadius',
      section: 'geofence',
      label: 'Initial Search Radius',
      description: 'Starting pickup perimeter in wave 1',
      value: `${data.searchRadiusMeters.value} m`,
      source: src(data.searchRadiusMeters),
    },
    {
      id: 'maxSearchRadius',
      section: 'geofence',
      label: 'Max Search Radius',
      description: 'Outer expansion ceiling across later rounds',
      value: `${data.maxSearchRadiusMeters.value} m`,
      source: src(data.maxSearchRadiusMeters),
    },
    {
      id: 'pickupGeofence',
      section: 'geofence',
      label: 'Pickup Geofence',
      description: 'Proximity radius to mark driver arrival at pickup',
      value: `${data.pickupGeofenceMeters?.value ?? 100} m`,
      source: src(data.pickupGeofenceMeters),
    },
    {
      id: 'dropGeofence',
      section: 'geofence',
      label: 'Drop-off Geofence',
      description: 'Proximity radius to allow trip completion',
      value: `${data.dropGeofenceMeters?.value ?? 100} m`,
      source: src(data.dropGeofenceMeters),
    },
    {
      id: 'arrivalAccuracy',
      section: 'geofence',
      label: 'Arrival GPS Accuracy',
      description: 'Max acceptable GPS accuracy for arrival lock',
      value: `${data.arrivalMaxAccuracyMeters?.value ?? 50} m`,
      source: src(data.arrivalMaxAccuracyMeters),
    },
    {
      id: 'arrivalFixes',
      section: 'geofence',
      label: 'Required GPS Fixes',
      description: 'Consecutive valid readings to lock arrival',
      value: `${data.arrivalRequiredFixes?.value ?? 3} fixes`,
      source: src(data.arrivalRequiredFixes),
    },
    // Cancellation
    {
      id: 'cancelGrace',
      section: 'cancellation',
      label: 'Free Cancel Window',
      description: 'Minutes after acceptance for zero-fee cancellation',
      value: `${data.cancellationGraceMinutes.value} min`,
      source: src(data.cancellationGraceMinutes),
    },
    {
      id: 'cancelFee',
      section: 'cancellation',
      label: 'Default Cancel Fee',
      description: 'Fallback fee when no city rule applies',
      value: `${currency} ${data.defaultCancellationFee.value}`,
      source: src(data.defaultCancellationFee),
    },
    // Wallet
    {
      id: 'walletMin',
      section: 'wallet',
      label: 'Min Commission Balance',
      description: 'Minimum wallet balance to remain online',
      value: `${currency} ${data.commissionMinOnlineBalance?.value ?? 50}`,
      source: src(data.commissionMinOnlineBalance),
    },
  ]
}

// ─── Section config ───────────────────────────────────────────────────────────

const SECTION_ICONS: Record<RideSectionKey, React.ReactNode> = {
  dispatch: <Navigation className="w-3.5 h-3.5" />,
  geofence: <MapPin className="w-3.5 h-3.5" />,
  cancellation: <ShieldAlert className="w-3.5 h-3.5" />,
  wallet: <Wallet className="w-3.5 h-3.5" />,
}

const SECTION_LABEL: Record<RideSectionKey, string> = {
  dispatch: 'Dispatch & Matching',
  geofence: 'Radius & Geofence',
  cancellation: 'Cancellation Policy',
  wallet: 'Wallet Eligibility',
}

const SECTION_SUBTITLE: Record<RideSectionKey, string> = {
  dispatch: 'Broadcast wave sizing, driver offer timeouts, retry rounds, and request expiry.',
  geofence: 'Driver discovery radius bounds and GPS proximity rules for pickup and drop-off.',
  cancellation: 'Penalty-free cancellation windows and default fallback cancellation fees.',
  wallet: 'Minimum commission wallet balance required for drivers to remain online.',
}

// ─── Component ────────────────────────────────────────────────────────────────

type ActiveSection = RideSectionKey | 'ALL'

export const RideSettingsPage: React.FC = () => {
  const { user } = useAuthStore()
  const canWrite = hasPermission(user, 'settings:write')
  const { data, isLoading, isError } = useRideSettings()
  const { data: paymentData } = usePaymentSettings()
  const { mutateAsync: saveAsync, isPending } = useUpdateRideSettings()
  const { error } = useToast()

  const [activeSection, setActiveSection] = useState<ActiveSection>('ALL')
  const [previewMode, setPreviewMode] = useState<RidePreviewMode>('dispatch')
  const [editSection, setEditSection] = useState<RideSectionKey | null>(null)
  const [editModalOpen, setEditModalOpen] = useState(false)

  const savedValues = useMemo(() => (data ? mapRideSettingsToForm(data) : null), [data])
  const [liveValues, setLiveValues] = useState<RidePreviewDraft | null>(null)
  const [successNotice, setSuccessNotice] = useState<{ title: string; message: string } | null>(null)

  useEffect(() => {
    if (savedValues) {
      setLiveValues(savedValues)
    }
  }, [savedValues])

  const currencyCode = paymentData?.defaultCurrency || 'INR'
  const allRows = useMemo(() => (data ? buildRideRows(data, currencyCode) : []), [data, currencyCode])

  const visibleRows = useMemo(
    () => (activeSection === 'ALL' ? allRows : allRows.filter((r) => r.section === activeSection)),
    [allRows, activeSection],
  )

  const openEdit = useCallback(
    (section: RideSectionKey) => {
      setEditSection(section)
      setEditModalOpen(true)
    },
    [],
  )

  // Header button wired to edit active section (or dispatch if ALL)
  const headerActions = useMemo(() => {
    if (isLoading || isError || !data) return null
    const targetSection: RideSectionKey = activeSection === 'ALL' ? 'dispatch' : activeSection
    return (
      <Button
        type="button"
        variant="primary"
        size="sm"
        disabled={!canWrite}
        onClick={() => openEdit(targetSection)}
        icon={<Pencil className="w-3.5 h-3.5" />}
      >
        {activeSection === 'ALL' ? 'Edit Dispatch' : `Edit ${SECTION_LABEL[activeSection]}`}
      </Button>
    )
  }, [activeSection, canWrite, data, isError, isLoading, openEdit])

  usePlatformPageActions(headerActions)

  const handleSave = async (values: RidePreviewDraft) => {
    const savedSection = editSection ? SECTION_LABEL[editSection] : 'Ride Settings'
    await saveAsync(values)
    setLiveValues(values)
    setEditModalOpen(false)
    setEditSection(null)
    setSuccessNotice({
      title: 'Ride Settings Saved',
      message: `${savedSection} parameters have been updated successfully.`,
    })
  }

  if (isLoading) return <SettingsLoading />
  if (isError || !data) return <SettingsError />

  const SECTION_KEYS: RideSectionKey[] = ['dispatch', 'geofence', 'cancellation', 'wallet']

  const leftNavItems: SettingsSectionRailItem<ActiveSection>[] = [
    {
      id: 'ALL',
      label: 'All Settings',
      icon: Navigation,
      count: allRows.length,
    },
    ...SECTION_KEYS.map((key) => ({
      id: key as ActiveSection,
      label: SECTION_LABEL[key],
      icon:
        key === 'dispatch'
          ? Navigation
          : key === 'geofence'
            ? MapPin
            : key === 'cancellation'
              ? ShieldAlert
              : Wallet,
      count: allRows.filter((r) => r.section === key).length,
    })),
  ]

  const currentTitle =
    activeSection === 'ALL' ? 'All Ride Settings' : SECTION_LABEL[activeSection]
  const currentSubtitle =
    activeSection === 'ALL'
      ? 'All platform ride parameters grouped by category. Click Edit on a section to modify.'
      : SECTION_SUBTITLE[activeSection]
  const currentIcon =
    activeSection === 'ALL' ? (
      <Navigation className="w-4 h-4" />
    ) : (
      SECTION_ICONS[activeSection]
    )

  const columns: DataTableColumn<RideSettingRow>[] = [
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
      render: (val: string) => (
        <span className="text-xs font-bold font-mono text-slate-900 dark:text-white">{val}</span>
      ),
    },
    ...(activeSection === 'ALL'
      ? [
          {
            key: 'section' as keyof RideSettingRow,
            label: 'Section',
            align: 'center' as const,
            render: (val: string) => (
              <StatusPill
                label={SECTION_LABEL[val as RideSectionKey]}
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
      render: (val: RideSettingRow['source']) => <SettingSourceBadge source={val} />,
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
              setPreviewMode(sec === 'geofence' ? 'geofence' : 'dispatch')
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
          <RideDispatchPreview
            draft={liveValues ?? mapRideSettingsToForm(data)}
            mode={previewMode}
            onModeChange={setPreviewMode}
            currency={currencyCode}
          />
        </div>
      </div>

      <RideSettingsEditModal
        isOpen={editModalOpen}
        section={editSection}
        values={liveValues ?? mapRideSettingsToForm(data)}
        currencyCode={currencyCode}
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
              err instanceof Error ? err.message : 'Could not save ride settings',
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

export default RideSettingsPage
