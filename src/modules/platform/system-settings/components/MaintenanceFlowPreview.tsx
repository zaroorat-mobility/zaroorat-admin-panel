import React, { useMemo } from 'react'
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  Info,
  ShieldCheck,
  Smartphone,
  Wrench,
} from 'lucide-react'
import { SpecList, SpecRow, StatusPill } from '@/shared/components/executive'
import type { MaintenanceWindow } from '@/modules/platform/system-settings/types'
import { formatPlatformTimestamp } from '../../components'

export type MaintenancePreviewMode = 'downtime' | 'schedule'

export interface MaintenancePreviewDraft {
  enabled: boolean
  message: string
  allowAdminAccess: boolean
  scheduleTitle: string
  scheduleStartDate: string
  scheduleStartTime: string
  scheduleEndDate: string
  scheduleEndTime: string
}

interface MaintenanceFlowPreviewProps {
  draft: MaintenancePreviewDraft
  activeWindow: MaintenanceWindow | null
  scheduled: MaintenanceWindow[]
  mode: MaintenancePreviewMode
  onModeChange: (mode: MaintenancePreviewMode) => void
  platformName?: string
}

/**
 * Interactive right-hand Maintenance downtime screen & window schedule preview.
 */
export const MaintenanceFlowPreview: React.FC<MaintenanceFlowPreviewProps> = ({
  draft,
  activeWindow,
  scheduled,
  mode,
  onModeChange,
  platformName = 'Zaroorat',
}) => {
  const brand = platformName.trim() || 'Zaroorat'

  const warnings = useMemo(() => {
    const issues: string[] = []
    if (draft.enabled && !draft.allowAdminAccess) {
      issues.push('Admin console access is blocked while maintenance mode is active.')
    }
    if (draft.scheduleTitle.trim() && (!draft.scheduleStartDate || !draft.scheduleEndDate)) {
      issues.push('Pick both start and end dates to include the scheduled window on save.')
    }
    if (draft.scheduleStartDate && draft.scheduleEndDate) {
      const start = new Date(`${draft.scheduleStartDate}T${draft.scheduleStartTime || '00:00'}:00`)
      const end = new Date(`${draft.scheduleEndDate}T${draft.scheduleEndTime || '23:59'}:00`)
      if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime()) && end <= start) {
        issues.push('Scheduled window end date/time must be after start date/time.')
      }
    }
    return issues
  }, [draft])

  const hasDraftWindow = Boolean(
    draft.scheduleTitle.trim() || draft.scheduleStartDate || draft.scheduleEndDate,
  )

  return (
    <div className="w-full bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-sm p-4 space-y-3.5 select-none text-left">
      {/* Header matching Platform Studio Interactive Preview */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <h3 className="text-xs sm:text-sm font-bold text-[#1F2B6D] dark:text-white">
            Interactive Preview
          </h3>
          <span
            title="Live end-user downtime screen and window schedule preview"
            className="text-slate-400 hover:text-[#1F2B6D] cursor-help"
          >
            <Info className="w-3.5 h-3.5" />
          </span>
        </div>
        <StatusPill
          label={draft.enabled ? 'Maintenance On' : 'Normal Ops'}
          tone={draft.enabled ? 'amber' : 'emerald'}
          pulse={draft.enabled}
        />
      </div>

      {/* Mode Switcher */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => onModeChange('downtime')}
          className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
            mode === 'downtime'
              ? 'bg-[#1F2B6D] text-white shadow-sm'
              : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
          }`}
        >
          <Smartphone className="w-3.5 h-3.5 shrink-0" />
          <span>App Notice</span>
        </button>
        <button
          type="button"
          onClick={() => onModeChange('schedule')}
          className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
            mode === 'schedule'
              ? 'bg-[#1F2B6D] text-white shadow-sm'
              : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
          }`}
        >
          <Calendar className="w-3.5 h-3.5 shrink-0" />
          <span>Schedule View</span>
        </button>
      </div>

      {/* Executive Light-Theme Simulation Viewport */}
      {mode === 'downtime' ? (
        <div className="rounded-2xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/90 dark:border-slate-700/80 p-4 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold tracking-wide text-[#1F2B6D] dark:text-blue-300">
              {brand}
            </span>
            <span
              className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                draft.enabled
                  ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/60 text-amber-800 dark:text-amber-300'
                  : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300'
              }`}
            >
              {draft.enabled ? 'Traffic Paused' : 'Live Traffic'}
            </span>
          </div>

          <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 p-3.5 flex flex-col items-center text-center space-y-2 shadow-2xs">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center border ${
                draft.enabled
                  ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-300 border-amber-200 dark:border-amber-800/60'
                  : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60'
              }`}
            >
              {draft.enabled ? (
                <Wrench className="w-5 h-5" />
              ) : (
                <CheckCircle2 className="w-5 h-5" />
              )}
            </div>
            <p className="text-xs font-bold text-[#1F2B6D] dark:text-white">
              {draft.enabled ? 'Scheduled Maintenance' : 'All Services Running'}
            </p>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed break-words max-w-full">
              {draft.enabled
                ? draft.message.trim() ||
                  'We are performing scheduled maintenance. Services will resume shortly.'
                : 'Customer and driver apps connect normally with zero downtime banner shown.'}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 px-3 py-2 flex items-center justify-between shadow-2xs">
              <span className="text-slate-500 dark:text-slate-400">Apps</span>
              <span
                className={`font-mono font-bold ${
                  draft.enabled
                    ? 'text-amber-700 dark:text-amber-300'
                    : 'text-emerald-700 dark:text-emerald-300'
                }`}
              >
                {draft.enabled ? 'Paused' : 'Online'}
              </span>
            </div>
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 px-3 py-2 flex items-center justify-between shadow-2xs">
              <span className="text-slate-500 dark:text-slate-400">Admins</span>
              <span
                className={`font-mono font-bold ${
                  draft.allowAdminAccess
                    ? 'text-emerald-700 dark:text-emerald-300'
                    : 'text-rose-600 dark:text-rose-300'
                }`}
              >
                {draft.allowAdminAccess ? 'Allowed' : 'Locked'}
              </span>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/90 dark:border-slate-700/80 p-4 space-y-3">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-bold text-[#1F2B6D] dark:text-blue-300">Window Queue</span>
            <span className="font-mono text-slate-500 dark:text-slate-400">
              {scheduled.length} upcoming
            </span>
          </div>

          {activeWindow && (
            <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 p-3 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                  Active Now
                </span>
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-300 shrink-0" />
              </div>
              <p className="text-xs font-bold text-[#1F2B6D] dark:text-white truncate">
                {activeWindow.title}
              </p>
              <p className="text-[10px] font-mono text-amber-700 dark:text-amber-200">
                {formatPlatformTimestamp(activeWindow.startsAt)} —{' '}
                {formatPlatformTimestamp(activeWindow.endsAt)}
              </p>
            </div>
          )}

          {hasDraftWindow && (
            <div className="rounded-xl bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/60 p-3 space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#1F2B6D] dark:text-blue-300">
                New Draft Window
              </span>
              <p className="text-xs font-bold text-[#1F2B6D] dark:text-white truncate">
                {draft.scheduleTitle.trim() || 'Untitled Window'}
              </p>
              <p className="text-[10px] font-mono text-slate-600 dark:text-slate-300">
                {draft.scheduleStartDate || 'YYYY-MM-DD'} {draft.scheduleStartTime || '00:00'} →{' '}
                {draft.scheduleEndDate || 'YYYY-MM-DD'} {draft.scheduleEndTime || '00:00'}
              </p>
            </div>
          )}

          {!activeWindow && !hasDraftWindow && scheduled.length === 0 ? (
            <div className="rounded-xl bg-white/80 dark:bg-slate-900/50 border border-dashed border-slate-300 dark:border-slate-700 px-3 py-5 text-center text-[11px] text-slate-500 dark:text-slate-400">
              No active or scheduled downtime windows queued.
            </div>
          ) : scheduled.length > 0 ? (
            <div className="space-y-1.5 max-h-36 overflow-y-auto pr-0.5">
              {scheduled.slice(0, 3).map((win) => (
                <div
                  key={win.id}
                  className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 px-3 py-2 space-y-0.5 shadow-2xs"
                >
                  <p className="text-[11px] font-semibold text-[#1F2B6D] dark:text-white truncate">
                    {win.title}
                  </p>
                  <p className="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate">
                    {formatPlatformTimestamp(win.startsAt)}
                  </p>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      )}

      {/* Sanity Warnings */}
      {warnings.length > 0 && (
        <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 p-2.5 space-y-1">
          {warnings.map((msg) => (
            <div
              key={msg}
              className="flex items-start gap-2 text-[11px] text-amber-800 dark:text-amber-300 font-medium"
            >
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600" />
              <span>{msg}</span>
            </div>
          ))}
        </div>
      )}

      {/* Telemetry Readout */}
      <SpecList>
        <SpecRow
          icon={<Wrench className="w-3.5 h-3.5" />}
          label="End-User Traffic"
          value={draft.enabled ? 'Paused' : 'Normal'}
          valueClassName="font-mono"
        />
        <SpecRow
          icon={<ShieldCheck className="w-3.5 h-3.5" />}
          label="Admin Console"
          value={draft.allowAdminAccess ? 'Allowed' : 'Blocked'}
          valueClassName="font-mono"
        />
        <SpecRow
          icon={<Clock className="w-3.5 h-3.5" />}
          label="Scheduled Queue"
          value={`${scheduled.length} upcoming`}
          valueClassName="font-mono text-[#1F2B6D] dark:text-blue-400"
          highlight={Boolean(activeWindow || draft.enabled)}
        />
      </SpecList>
    </div>
  )
}

export default MaintenanceFlowPreview