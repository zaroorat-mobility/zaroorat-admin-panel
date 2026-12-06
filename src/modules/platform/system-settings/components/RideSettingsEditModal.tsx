import React, { useEffect, useRef, useState } from 'react'
import { Check, MapPin, Navigation, ShieldAlert, Wallet } from 'lucide-react'
import { Button } from '@/shared/components/ui/Button'
import { Modal } from '@/shared/components/ui/Modal'
import { ConfirmationModal } from '@/shared/components/ConfirmationModal'
import { SettingFieldRow, SettingsUnitNumberInput } from './SettingsFormComponents'
import type { RidePreviewDraft } from './RideDispatchPreview'

export type RideSectionKey = 'dispatch' | 'geofence' | 'cancellation' | 'wallet'

export interface RideSettingsEditModalProps {
  isOpen: boolean
  section: RideSectionKey | null
  values: RidePreviewDraft
  currencyCode: string
  isPending?: boolean
  onClose: () => void
  onSubmit: (values: RidePreviewDraft) => Promise<void>
}

const SECTION_META: Record<
  RideSectionKey,
  { title: string; subtitle: string; icon: React.ReactNode; confirmDescription: string }
> = {
  dispatch: {
    title: 'Dispatch & Matching',
    subtitle: 'Configure broadcast wave sizing, driver offer timeouts, retry rounds, and request expiry.',
    icon: <Navigation className="w-5 h-5" />,
    confirmDescription:
      'Dispatch windows, batch sizes, and retry rounds take effect immediately for all new ride requests.',
  },
  geofence: {
    title: 'Radius & Geofence',
    subtitle: 'Tune driver discovery radius bounds and GPS proximity rules for pickup and drop-off.',
    icon: <MapPin className="w-5 h-5" />,
    confirmDescription:
      'Search radii and arrival geofence thresholds will apply to all active dispatch cycles immediately.',
  },
  cancellation: {
    title: 'Cancellation Policy',
    subtitle: 'Define penalty-free cancellation windows and default fallback cancellation fees.',
    icon: <ShieldAlert className="w-5 h-5" />,
    confirmDescription:
      'Grace windows and cancellation fees will apply to all new trip cancellations immediately.',
  },
  wallet: {
    title: 'Wallet Eligibility',
    subtitle: 'Set the minimum commission wallet balance required for drivers to remain online.',
    icon: <Wallet className="w-5 h-5" />,
    confirmDescription:
      'Minimum wallet balance gate takes effect immediately — drivers below the threshold will be blocked from going online.',
  },
}

export const RideSettingsEditModal: React.FC<RideSettingsEditModalProps> = ({
  isOpen,
  section,
  values,
  currencyCode,
  isPending = false,
  onClose,
  onSubmit,
}) => {
  const wasOpenRef = useRef(false)
  const [draft, setDraft] = useState<RidePreviewDraft>(values)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  // Reset draft when modal opens with fresh values
  useEffect(() => {
    const justOpened = isOpen && !wasOpenRef.current
    wasOpenRef.current = isOpen
    if (!justOpened) return
    setDraft(values)
    setSaveError(null)
    setConfirmOpen(false)
  }, [isOpen, values])

  const setNum = (key: keyof RidePreviewDraft) => (val: number) =>
    setDraft((prev) => ({ ...prev, [key]: val }))

  const handleConfirm = async () => {
    setConfirmOpen(false)
    setSaveError(null)
    try {
      await onSubmit(draft)
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Could not save settings')
    }
  }

  const handleClose = () => {
    if (!isPending) onClose()
  }

  if (!section) return null

  const meta = SECTION_META[section]

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={handleClose}
        size="lg"
        icon={meta.icon}
        title={meta.title}
        subtitle={meta.subtitle}
        footer={
          <div className="flex items-center justify-between w-full gap-3">
            <div className="hidden sm:block text-xs text-slate-500 dark:text-slate-400">
              Changes apply immediately to all active ride processing.
            </div>
            <div className="flex items-center gap-2.5 ml-auto">
              <Button variant="outline" size="md" onClick={handleClose} disabled={isPending}>
                Cancel
              </Button>
              <Button
                type="button"
                variant="primary"
                size="md"
                loading={isPending}
                disabled={isPending}
                onClick={() => setConfirmOpen(true)}
                icon={<Check className="w-4 h-4" />}
              >
                Save Changes
              </Button>
            </div>
          </div>
        }
      >
        <div className="space-y-5 text-left">
          {saveError && (
            <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 px-4 py-3 text-xs font-medium text-rose-700 dark:text-rose-300">
              {saveError}
            </div>
          )}

          {section === 'dispatch' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <SettingFieldRow
                  label="Request Expiry"
                  hint="Total minutes before an unmatched ride request closes."
                >
                  <SettingsUnitNumberInput
                    value={draft.requestExpiryMinutes}
                    onChange={setNum('requestExpiryMinutes')}
                    min={1}
                    unit="min"
                  />
                </SettingFieldRow>

                <SettingFieldRow
                  label="Dispatch Timeout"
                  hint="Seconds a driver has to respond per offer wave."
                >
                  <SettingsUnitNumberInput
                    value={draft.dispatchTimeoutSeconds}
                    onChange={setNum('dispatchTimeoutSeconds')}
                    min={5}
                    unit="sec"
                  />
                </SettingFieldRow>

                <SettingFieldRow
                  label="Dispatch Batch Size"
                  hint="Number of nearby drivers pinged simultaneously per wave."
                >
                  <SettingsUnitNumberInput
                    value={draft.dispatchBatchSize}
                    onChange={setNum('dispatchBatchSize')}
                    min={1}
                    unit="drivers"
                  />
                </SettingFieldRow>

                <SettingFieldRow
                  label="Dispatch Max Rounds"
                  hint="Maximum wave expansions before dispatch halts."
                >
                  <SettingsUnitNumberInput
                    value={draft.dispatchMaxRounds}
                    onChange={setNum('dispatchMaxRounds')}
                    min={1}
                    unit="rounds"
                  />
                </SettingFieldRow>
              </div>

              <SettingFieldRow
                label="Max Attempted Drivers"
                hint="Hard cap on unique drivers contacted for a single trip request."
              >
                <SettingsUnitNumberInput
                  value={draft.dispatchMaxAttemptedDrivers}
                  onChange={setNum('dispatchMaxAttemptedDrivers')}
                  min={1}
                  unit="drivers"
                />
              </SettingFieldRow>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2 border-t border-slate-100 dark:border-slate-800">
                <SettingFieldRow
                  label="Min Scheduled Lead Time"
                  hint="Earliest a customer can schedule a future pickup from now."
                >
                  <SettingsUnitNumberInput
                    value={draft.scheduledMinLeadMinutes}
                    onChange={setNum('scheduledMinLeadMinutes')}
                    min={5}
                    max={1440}
                    unit="min"
                  />
                </SettingFieldRow>

                <SettingFieldRow
                  label="Max Advance Window"
                  hint="How many days ahead customers may book scheduled rides."
                >
                  <SettingsUnitNumberInput
                    value={draft.scheduledMaxAdvanceDays}
                    onChange={setNum('scheduledMaxAdvanceDays')}
                    min={1}
                    max={30}
                    unit="days"
                  />
                </SettingFieldRow>
              </div>
            </div>
          )}

          {section === 'geofence' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <SettingFieldRow
                label="Initial Search Radius"
                hint="Starting pickup perimeter used in dispatch wave 1."
              >
                <SettingsUnitNumberInput
                  value={draft.searchRadiusMeters}
                  onChange={setNum('searchRadiusMeters')}
                  min={100}
                  step={100}
                  unit="m"
                />
              </SettingFieldRow>

              <SettingFieldRow
                label="Max Search Radius"
                hint="Outer expansion ceiling across later dispatch rounds."
              >
                <SettingsUnitNumberInput
                  value={draft.maxSearchRadiusMeters}
                  onChange={setNum('maxSearchRadiusMeters')}
                  min={100}
                  step={100}
                  unit="m"
                />
              </SettingFieldRow>

              <SettingFieldRow
                label="Pickup Geofence"
                hint="Proximity radius to mark driver arrival at pickup point."
              >
                <SettingsUnitNumberInput
                  value={draft.pickupGeofenceMeters}
                  onChange={setNum('pickupGeofenceMeters')}
                  min={10}
                  unit="m"
                />
              </SettingFieldRow>

              <SettingFieldRow
                label="Drop-off Geofence"
                hint="Proximity radius to allow trip completion at destination."
              >
                <SettingsUnitNumberInput
                  value={draft.dropGeofenceMeters}
                  onChange={setNum('dropGeofenceMeters')}
                  min={10}
                  unit="m"
                />
              </SettingFieldRow>

              <SettingFieldRow
                label="Arrival Max GPS Accuracy"
                hint="Reject GPS readings looser than this accuracy threshold."
              >
                <SettingsUnitNumberInput
                  value={draft.arrivalMaxAccuracyMeters}
                  onChange={setNum('arrivalMaxAccuracyMeters')}
                  min={5}
                  unit="m"
                />
              </SettingFieldRow>

              <SettingFieldRow
                label="Required Consecutive Fixes"
                hint="Valid GPS readings inside geofence needed to lock arrival."
              >
                <SettingsUnitNumberInput
                  value={draft.arrivalRequiredFixes}
                  onChange={setNum('arrivalRequiredFixes')}
                  min={1}
                  unit="fixes"
                />
              </SettingFieldRow>
            </div>
          )}

          {section === 'cancellation' && (
            <div className="space-y-5">
              <SettingFieldRow
                label="Free Cancellation Grace Window"
                hint="Minutes after driver acceptance during which riders can cancel at zero fee."
              >
                <SettingsUnitNumberInput
                  value={draft.cancellationGraceMinutes}
                  onChange={setNum('cancellationGraceMinutes')}
                  min={0}
                  unit="min"
                />
              </SettingFieldRow>

              <SettingFieldRow
                label="Default Cancellation Fee"
                hint="Fallback penalty charged when no city-specific cancellation rule applies."
              >
                <SettingsUnitNumberInput
                  value={draft.defaultCancellationFee}
                  onChange={setNum('defaultCancellationFee')}
                  min={0}
                  unit={currencyCode}
                />
              </SettingFieldRow>
            </div>
          )}

          {section === 'wallet' && (
            <SettingFieldRow
              label="Minimum Commission Balance to Go Online"
              hint="Commission-model drivers whose wallet drops below this floor are blocked from accepting rides."
            >
              <SettingsUnitNumberInput
                value={draft.commissionMinOnlineBalance}
                onChange={setNum('commissionMinOnlineBalance')}
                min={0}
                unit={currencyCode}
              />
            </SettingFieldRow>
          )}
        </div>
      </Modal>

      <ConfirmationModal
        isOpen={confirmOpen}
        title={`Save ${meta.title}?`}
        description={meta.confirmDescription}
        confirmText="Save Changes"
        cancelText="Go Back"
        variant="info"
        loading={isPending}
        onConfirm={() => void handleConfirm()}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  )
}

export default RideSettingsEditModal
