import React, { useMemo } from 'react'
import {
  AlertTriangle,
  Car,
  Clock,
  Info,
  MapPin,
  Navigation,
  ShieldAlert,
  Wallet,
} from 'lucide-react'
import { SpecList, SpecRow, StatusPill } from '@/shared/components/executive'

export type RidePreviewMode = 'dispatch' | 'geofence'

export interface RidePreviewDraft {
  requestExpiryMinutes: number
  dispatchTimeoutSeconds: number
  dispatchBatchSize: number
  searchRadiusMeters: number
  maxSearchRadiusMeters: number
  cancellationGraceMinutes: number
  defaultCancellationFee: number
  pickupGeofenceMeters: number
  dropGeofenceMeters: number
  arrivalMaxAccuracyMeters: number
  arrivalRequiredFixes: number
  dispatchMaxRounds: number
  dispatchMaxAttemptedDrivers: number
  commissionMinOnlineBalance: number
  scheduledMinLeadMinutes: number
  scheduledMaxAdvanceDays: number
}

interface RideDispatchPreviewProps {
  draft: RidePreviewDraft
  mode: RidePreviewMode
  onModeChange: (mode: RidePreviewMode) => void
  currency?: string
}

function formatDistance(meters: number): string {
  const safe = Math.max(0, meters)
  if (safe >= 1000) {
    const km = safe / 1000
    return `${Number.isInteger(km) ? km : km.toFixed(1)} km`
  }
  return `${safe.toLocaleString()} m`
}

/**
 * Interactive right-hand simulation card synced live with Ride Settings draft values.
 */
export const RideDispatchPreview: React.FC<RideDispatchPreviewProps> = ({
  draft,
  mode,
  onModeChange,
  currency = 'INR',
}) => {
  const currencyPrefix = currency.trim().toUpperCase() === 'INR' ? '₹' : `${currency} `

  const warnings = useMemo(() => {
    const issues: string[] = []
    if (draft.searchRadiusMeters > draft.maxSearchRadiusMeters) {
      issues.push('Initial search radius exceeds max search radius.')
    }
    const maxBroadcastSeconds = draft.dispatchTimeoutSeconds * draft.dispatchMaxRounds
    const expirySeconds = draft.requestExpiryMinutes * 60
    if (expirySeconds > 0 && maxBroadcastSeconds > expirySeconds) {
      issues.push(
        `Max wave cycle (${maxBroadcastSeconds}s) exceeds request expiry (${expirySeconds}s).`,
      )
    }
    if (draft.dispatchBatchSize > draft.dispatchMaxAttemptedDrivers) {
      issues.push('Batch size exceeds max attempted drivers.')
    }
    return issues
  }, [draft])

  const driverMarkers = useMemo(() => {
    const count = Math.min(Math.max(draft.dispatchBatchSize, 1), 8)
    return Array.from({ length: count }, (_, idx) => {
      const angle = (idx / count) * Math.PI * 2 - Math.PI / 2
      const radiusPct = idx % 2 === 0 ? 23 : 33
      return {
        x: 50 + Math.cos(angle) * radiusPct,
        y: 50 + Math.sin(angle) * radiusPct,
      }
    })
  }, [draft.dispatchBatchSize])

  const initialRingPct = useMemo(() => {
    const maxR = Math.max(draft.maxSearchRadiusMeters, 1)
    const ratio = Math.min(Math.max(draft.searchRadiusMeters / maxR, 0.28), 0.92)
    return Math.round(ratio * 42)
  }, [draft.searchRadiusMeters, draft.maxSearchRadiusMeters])

  const maxWaveSeconds = draft.dispatchTimeoutSeconds * draft.dispatchMaxRounds
  const expirySeconds = draft.requestExpiryMinutes * 60

  return (
    <div className="w-full bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-sm p-4 space-y-3.5 select-none text-left">
      {/* Header matching General Interactive Preview */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <h3 className="text-xs sm:text-sm font-bold text-[#1F2B6D] dark:text-white">
            Interactive Preview
          </h3>
          <span
            title="Live dispatch & arrival geofence simulation synced with your unsaved draft"
            className="text-slate-400 hover:text-[#1F2B6D] cursor-help"
          >
            <Info className="w-3.5 h-3.5" />
          </span>
        </div>
        <StatusPill
          label={warnings.length === 0 ? 'Balanced' : `${warnings.length} Check`}
          tone={warnings.length === 0 ? 'emerald' : 'amber'}
          pulse={warnings.length > 0}
        />
      </div>

      {/* Mode Switcher matching Customer App / Driver App pill styling */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => onModeChange('dispatch')}
          className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
            mode === 'dispatch'
              ? 'bg-[#1F2B6D] text-white shadow-sm'
              : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
          }`}
        >
          <Navigation className="w-3.5 h-3.5 shrink-0" />
          <span>Dispatch Radar</span>
        </button>
        <button
          type="button"
          onClick={() => onModeChange('geofence')}
          className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
            mode === 'geofence'
              ? 'bg-[#1F2B6D] text-white shadow-sm'
              : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
          }`}
        >
          <MapPin className="w-3.5 h-3.5 shrink-0" />
          <span>Arrival Geofence</span>
        </button>
      </div>

      {/* Executive Light-Theme Simulation Viewport */}
      {mode === 'dispatch' ? (
        <div className="rounded-2xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/90 dark:border-slate-700/80 p-4 space-y-3">
          <div className="flex items-center justify-between text-[10px]">
            <span className="font-bold text-[#1F2B6D] dark:text-blue-300">
              Start {formatDistance(draft.searchRadiusMeters)}
            </span>
            <span className="font-mono font-semibold text-slate-500 dark:text-slate-400">
              Max {formatDistance(draft.maxSearchRadiusMeters)}
            </span>
          </div>

          <div className="relative mx-auto w-44 h-44 flex items-center justify-center">
            <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible">
              {/* Outer Max Search Radius Ring */}
              <circle
                cx="50"
                cy="50"
                r="44"
                fill="rgba(31, 43, 109, 0.04)"
                stroke="rgba(31, 43, 109, 0.25)"
                strokeWidth="1"
                strokeDasharray="3 2.5"
              />
              {/* Mid Expansion Ring */}
              <circle
                cx="50"
                cy="50"
                r="31"
                fill="none"
                stroke="rgba(37, 99, 235, 0.2)"
                strokeWidth="0.75"
              />
              {/* Initial Search Radius Ring */}
              <circle
                cx="50"
                cy="50"
                r={initialRingPct}
                fill="rgba(31, 43, 109, 0.1)"
                stroke="#1F2B6D"
                strokeWidth="1.25"
              />
              {/* Wave Ping Lines & Driver Markers */}
              {driverMarkers.map((pos, idx) => (
                <g key={idx}>
                  <line
                    x1="50"
                    y1="50"
                    x2={pos.x}
                    y2={pos.y}
                    stroke="rgba(31, 43, 109, 0.28)"
                    strokeWidth="0.75"
                    strokeDasharray="1.5 1.5"
                  />
                  <circle cx={pos.x} cy={pos.y} r="3.4" fill="#10B981" stroke="#FFFFFF" strokeWidth="1" />
                </g>
              ))}
              {/* Center Pickup Pin */}
              <circle cx="50" cy="50" r="6" fill="#1F2B6D" stroke="#FFFFFF" strokeWidth="1.5" />
              <circle cx="50" cy="50" r="2" fill="#FFFFFF" />
            </svg>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 px-3 py-2 text-[11px] shadow-2xs">
            <span className="flex items-center gap-1.5 text-[#1F2B6D] dark:text-slate-200 font-semibold">
              <Car className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>{draft.dispatchBatchSize} drivers / wave</span>
            </span>
            <span className="font-mono font-semibold text-[#1F2B6D] dark:text-blue-300">
              {draft.dispatchTimeoutSeconds}s × {draft.dispatchMaxRounds} rounds
            </span>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/90 dark:border-slate-700/80 p-4 space-y-3">
          <div className="flex items-center justify-between text-[10px]">
            <span className="font-bold text-emerald-700 dark:text-emerald-300">
              GPS Accuracy ≤ ±{draft.arrivalMaxAccuracyMeters} m
            </span>
            <span className="font-mono font-semibold text-slate-500 dark:text-slate-400">
              {draft.arrivalRequiredFixes} consecutive fixes
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 py-1">
            {/* Pickup Zone Ring */}
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 p-3 flex flex-col items-center text-center gap-2 shadow-2xs">
              <div className="w-16 h-16 rounded-full border-2 border-dashed border-emerald-500/60 bg-emerald-50 dark:bg-emerald-950/30 flex items-center justify-center">
                <div className="w-8 h-8 rounded-full bg-[#1F2B6D] border-2 border-white flex items-center justify-center shadow-2xs">
                  <MapPin className="w-3.5 h-3.5 text-emerald-300" />
                </div>
              </div>
              <div>
                <p className="text-[11px] font-bold text-[#1F2B6D] dark:text-white">Pickup Zone</p>
                <p className="text-[11px] font-mono text-emerald-700 dark:text-emerald-300">
                  {draft.pickupGeofenceMeters} m radius
                </p>
              </div>
            </div>

            {/* Drop-off Zone Ring */}
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 p-3 flex flex-col items-center text-center gap-2 shadow-2xs">
              <div className="w-16 h-16 rounded-full border-2 border-dashed border-[#1F2B6D]/40 dark:border-blue-400/50 bg-blue-50/80 dark:bg-blue-950/30 flex items-center justify-center">
                <div className="w-8 h-8 rounded-full bg-[#1F2B6D] border-2 border-white flex items-center justify-center shadow-2xs">
                  <MapPin className="w-3.5 h-3.5 text-white" />
                </div>
              </div>
              <div>
                <p className="text-[11px] font-bold text-[#1F2B6D] dark:text-white">Drop-off Zone</p>
                <p className="text-[11px] font-mono text-[#1F2B6D] dark:text-blue-300">
                  {draft.dropGeofenceMeters} m radius
                </p>
              </div>
            </div>
          </div>

          {/* Consecutive GPS Fix Sequence */}
          <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 px-3 py-2 flex items-center justify-between gap-2 text-[11px] shadow-2xs">
            <span className="text-slate-600 dark:text-slate-300 font-medium">Arrival lock gate</span>
            <div className="flex items-center gap-1">
              {Array.from({ length: Math.min(Math.max(draft.arrivalRequiredFixes, 1), 6) }, (_, idx) => (
                <span
                  key={idx}
                  className="w-4 h-4 rounded-full bg-[#1F2B6D]/[0.08] dark:bg-blue-500/20 border border-[#1F2B6D]/30 dark:border-blue-400/40 text-[9px] font-mono font-bold text-[#1F2B6D] dark:text-blue-300 flex items-center justify-center"
                >
                  {idx + 1}
                </span>
              ))}
              {draft.arrivalRequiredFixes > 6 && (
                <span className="text-[10px] font-mono text-slate-500">
                  +{draft.arrivalRequiredFixes - 6}
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Sanity Warnings (Rendered only when draft values conflict) */}
      {warnings.length > 0 && (
        <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 p-2.5 space-y-1">
          {warnings.map((msg) => (
            <div key={msg} className="flex items-start gap-2 text-[11px] text-amber-800 dark:text-amber-300 font-medium">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600" />
              <span>{msg}</span>
            </div>
          ))}
        </div>
      )}

      {/* Real Computed Telemetry Readout */}
      <SpecList>
        <SpecRow
          icon={<Clock className="w-3.5 h-3.5" />}
          label="Broadcast / Expiry"
          value={`${maxWaveSeconds}s / ${expirySeconds}s`}
          valueClassName="font-mono"
        />
        <SpecRow
          icon={<Car className="w-3.5 h-3.5" />}
          label="Driver Attempt Cap"
          value={`${draft.dispatchMaxAttemptedDrivers} max drivers`}
          valueClassName="font-mono"
        />
        <SpecRow
          icon={<ShieldAlert className="w-3.5 h-3.5" />}
          label="Free Cancel / Fee"
          value={`${draft.cancellationGraceMinutes} min · ${currencyPrefix}${draft.defaultCancellationFee}`}
          valueClassName="font-mono"
        />
        <SpecRow
          icon={<Clock className="w-3.5 h-3.5" />}
          label="Scheduled Lead / Window"
          value={`≥${draft.scheduledMinLeadMinutes}m · ${draft.scheduledMaxAdvanceDays}d max`}
          valueClassName="font-mono"
        />
        <SpecRow
          icon={<Wallet className="w-3.5 h-3.5" />}
          label="Min Wallet Balance"
          value={`${currencyPrefix}${draft.commissionMinOnlineBalance}`}
          valueClassName="font-mono text-[#1F2B6D] dark:text-blue-400"
          highlight
        />
      </SpecList>
    </div>
  )
}

export default RideDispatchPreview