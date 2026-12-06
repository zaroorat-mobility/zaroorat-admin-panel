import React, { useEffect, useRef, useState } from 'react'
import { Calendar, Check, Wrench } from 'lucide-react'
import { Button } from '@/shared/components/ui/Button'
import { Modal } from '@/shared/components/ui/Modal'
import { ConfirmationModal } from '@/shared/components/ConfirmationModal'
import DatePicker from '@/shared/components/ui/DatePicker'
import {
  SettingFieldRow,
  SettingsToggleRow,
  SETTINGS_STUDIO_INPUT_CLASS,
  SETTINGS_STUDIO_TEXTAREA_CLASS,
} from './SettingsFormComponents'

export type MaintenanceSectionKey = 'control' | 'schedule'

// ─── Draft shapes ────────────────────────────────────────────────────────────

export interface MaintenanceControlDraft {
  enabled: boolean
  message: string
  allowAdminAccess: boolean
}

export interface MaintenanceScheduleDraft {
  scheduleTitle: string
  scheduleDescription: string
  scheduleStartDate: string
  scheduleStartTime: string
  scheduleEndDate: string
  scheduleEndTime: string
}

export interface MaintenanceSettingsEditModalProps {
  isOpen: boolean
  section: MaintenanceSectionKey | null
  controlValues: MaintenanceControlDraft
  isPending?: boolean
  /** Was maintenance previously disabled? Used for the extra "Enable?" confirm. */
  wasDisabled?: boolean
  onClose: () => void
  onSubmitControl: (values: MaintenanceControlDraft) => Promise<void>
  onSubmitSchedule: (values: MaintenanceScheduleDraft) => Promise<void>
}

const SECTION_META: Record<
  MaintenanceSectionKey,
  { title: string; subtitle: string; icon: React.ReactNode; confirmDescription: string }
> = {
  control: {
    title: 'Live Maintenance Control',
    subtitle:
      'Toggle global end-user maintenance mode and configure the notice banner surfaced in apps.',
    icon: <Wrench className="w-5 h-5" />,
    confirmDescription:
      'Maintenance mode, banner messages, and admin access rules will update for all end users immediately.',
  },
  schedule: {
    title: 'Schedule Maintenance Window',
    subtitle:
      'Register an upcoming maintenance window with title, description, and time range.',
    icon: <Calendar className="w-5 h-5" />,
    confirmDescription:
      'This maintenance window will be queued and automatically activate at the scheduled start time.',
  },
}

const EMPTY_SCHEDULE: MaintenanceScheduleDraft = {
  scheduleTitle: '',
  scheduleDescription: '',
  scheduleStartDate: '',
  scheduleStartTime: '01:00',
  scheduleEndDate: '',
  scheduleEndTime: '03:00',
}

// ─── Component ───────────────────────────────────────────────────────────────

export const MaintenanceSettingsEditModal: React.FC<MaintenanceSettingsEditModalProps> = ({
  isOpen,
  section,
  controlValues,
  isPending = false,
  wasDisabled = false,
  onClose,
  onSubmitControl,
  onSubmitSchedule,
}) => {
  const wasOpenRef = useRef(false)

  // Control draft
  const [controlDraft, setControlDraft] = useState<MaintenanceControlDraft>(controlValues)
  // Schedule draft
  const [scheduleDraft, setScheduleDraft] = useState<MaintenanceScheduleDraft>(EMPTY_SCHEDULE)

  const [confirmOpen, setConfirmOpen] = useState(false)
  const [enableConfirmOpen, setEnableConfirmOpen] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  useEffect(() => {
    const justOpened = isOpen && !wasOpenRef.current
    wasOpenRef.current = isOpen
    if (!justOpened) return
    setControlDraft(controlValues)
    setScheduleDraft(EMPTY_SCHEDULE)
    setSaveError(null)
    setConfirmOpen(false)
    setEnableConfirmOpen(false)
  }, [isOpen, controlValues])

  const handleSaveClick = () => {
    if (section === 'schedule') {
      // Validate schedule fields
      if (
        !scheduleDraft.scheduleTitle.trim() ||
        !scheduleDraft.scheduleStartDate ||
        !scheduleDraft.scheduleEndDate
      ) {
        setSaveError(
          'Provide window title, start date, and end date to schedule a maintenance window.',
        )
        return
      }
      const startIso = new Date(
        `${scheduleDraft.scheduleStartDate}T${scheduleDraft.scheduleStartTime || '00:00'}:00`,
      )
      const endIso = new Date(
        `${scheduleDraft.scheduleEndDate}T${scheduleDraft.scheduleEndTime || '23:59'}:00`,
      )
      if (
        Number.isNaN(startIso.getTime()) ||
        Number.isNaN(endIso.getTime()) ||
        endIso <= startIso
      ) {
        setSaveError('Maintenance end date/time must be after start date/time.')
        return
      }
      setSaveError(null)
      setConfirmOpen(true)
      return
    }

    // Control section: extra confirm when enabling maintenance
    if (wasDisabled && controlDraft.enabled) {
      setSaveError(null)
      setEnableConfirmOpen(true)
      return
    }

    setSaveError(null)
    setConfirmOpen(true)
  }

  const handleConfirm = async () => {
    setConfirmOpen(false)
    setEnableConfirmOpen(false)
    setSaveError(null)
    try {
      if (section === 'schedule') {
        await onSubmitSchedule(scheduleDraft)
      } else {
        await onSubmitControl(controlDraft)
      }
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Could not save maintenance settings')
    }
  }

  const handleClose = () => {
    if (!isPending) onClose()
  }

  if (!section) return null

  const meta = SECTION_META[section]

  const confirmTitle =
    section === 'control' && wasDisabled && controlDraft.enabled
      ? 'Enable Maintenance Mode?'
      : `Save ${meta.title}?`

  const confirmDescription =
    section === 'control' && wasDisabled && controlDraft.enabled
      ? controlDraft.allowAdminAccess
        ? 'Enabling maintenance mode will immediately block customer and driver traffic across live apps while keeping admin panel access enabled.'
        : 'Enabling maintenance mode with Admin Access disabled will immediately block end users AND lock out admin panel operators.'
      : meta.confirmDescription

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
              {section === 'control'
                ? 'Changes apply immediately to all end-user apps.'
                : 'Window will activate at the scheduled start time.'}
            </div>
            <div className="flex items-center gap-2.5 ml-auto">
              <Button variant="outline" size="md" onClick={handleClose} disabled={isPending}>
                Cancel
              </Button>
              <Button
                type="button"
                variant={section === 'control' && wasDisabled && controlDraft.enabled ? 'danger' : 'primary'}
                size="md"
                loading={isPending}
                disabled={isPending}
                onClick={handleSaveClick}
                icon={<Check className="w-4 h-4" />}
              >
                {section === 'schedule' ? 'Schedule Window' : 'Save Changes'}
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

          {section === 'control' && (
            <div className="space-y-5">
              <SettingsToggleRow
                title="Enable Maintenance Mode for End Users"
                description="Pauses customer and driver app traffic while showing the downtime notice below."
                checked={controlDraft.enabled}
                onChange={(checked) =>
                  setControlDraft((prev) => ({ ...prev, enabled: checked }))
                }
              />

              <SettingFieldRow
                label="Maintenance Banner Message"
                hint="Displayed on customer and driver maintenance screens when downtime mode is active."
              >
                <textarea
                  value={controlDraft.message}
                  onChange={(e) =>
                    setControlDraft((prev) => ({ ...prev, message: e.target.value }))
                  }
                  rows={3}
                  className={SETTINGS_STUDIO_TEXTAREA_CLASS}
                  placeholder="We are performing scheduled maintenance..."
                />
              </SettingFieldRow>

              <SettingsToggleRow
                title="Allow Admin Panel Access During Maintenance"
                description="Keep admin operators signed in to monitor health and finish maintenance updates."
                checked={controlDraft.allowAdminAccess}
                onChange={(checked) =>
                  setControlDraft((prev) => ({ ...prev, allowAdminAccess: checked }))
                }
              />
            </div>
          )}

          {section === 'schedule' && (
            <div className="space-y-5">
              <SettingFieldRow label="Window Title">
                <input
                  value={scheduleDraft.scheduleTitle}
                  onChange={(e) =>
                    setScheduleDraft((prev) => ({ ...prev, scheduleTitle: e.target.value }))
                  }
                  placeholder="e.g. Database index migration window"
                  className={SETTINGS_STUDIO_INPUT_CLASS}
                />
              </SettingFieldRow>

              <SettingFieldRow label="Description (optional)">
                <textarea
                  value={scheduleDraft.scheduleDescription}
                  onChange={(e) =>
                    setScheduleDraft((prev) => ({
                      ...prev,
                      scheduleDescription: e.target.value,
                    }))
                  }
                  rows={2}
                  placeholder="Brief note for operators and status display..."
                  className={SETTINGS_STUDIO_TEXTAREA_CLASS}
                />
              </SettingFieldRow>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="grid grid-cols-5 gap-2 items-end">
                  <div className="col-span-3">
                    <DatePicker
                      label="Starts Date"
                      value={scheduleDraft.scheduleStartDate}
                      onChange={(val) =>
                        setScheduleDraft((prev) => ({ ...prev, scheduleStartDate: val }))
                      }
                    />
                  </div>
                  <div className="col-span-2 space-y-1">
                    <label className="text-xs font-bold text-[#1F2B6D] dark:text-slate-200 block">
                      Time
                    </label>
                    <input
                      type="time"
                      value={scheduleDraft.scheduleStartTime}
                      onChange={(e) =>
                        setScheduleDraft((prev) => ({
                          ...prev,
                          scheduleStartTime: e.target.value,
                        }))
                      }
                      className={`${SETTINGS_STUDIO_INPUT_CLASS} font-mono`}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-5 gap-2 items-end">
                  <div className="col-span-3">
                    <DatePicker
                      label="Ends Date"
                      value={scheduleDraft.scheduleEndDate}
                      onChange={(val) =>
                        setScheduleDraft((prev) => ({ ...prev, scheduleEndDate: val }))
                      }
                    />
                  </div>
                  <div className="col-span-2 space-y-1">
                    <label className="text-xs font-bold text-[#1F2B6D] dark:text-slate-200 block">
                      Time
                    </label>
                    <input
                      type="time"
                      value={scheduleDraft.scheduleEndTime}
                      onChange={(e) =>
                        setScheduleDraft((prev) => ({
                          ...prev,
                          scheduleEndTime: e.target.value,
                        }))
                      }
                      className={`${SETTINGS_STUDIO_INPUT_CLASS} font-mono`}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </Modal>

      <ConfirmationModal
        isOpen={confirmOpen || enableConfirmOpen}
        title={confirmTitle}
        description={confirmDescription}
        confirmText={section === 'schedule' ? 'Schedule Window' : enableConfirmOpen ? 'Enable Maintenance' : 'Save Changes'}
        cancelText="Go Back"
        variant={enableConfirmOpen ? 'warning' : 'info'}
        loading={isPending}
        onConfirm={() => void handleConfirm()}
        onCancel={() => {
          setConfirmOpen(false)
          setEnableConfirmOpen(false)
        }}
      />
    </>
  )
}

export default MaintenanceSettingsEditModal
