import React from 'react'
import {
  CheckCircle2,
  Flag,
  GitBranch,
  Info,
  Link2,
  SlidersHorizontal,
  ToggleLeft,
} from 'lucide-react'
import { SpecList, SpecRow, StatusPill } from '@/shared/components/executive'
import type { FeatureFlag, FeatureFlagStatus } from '@/modules/platform/system-settings/types'

export type FeatureFlagDraftItem = Pick<
  FeatureFlag,
  'key' | 'status' | 'rolloutPercentage' | 'isActive'
>

export type FeatureFlagsPreviewMode = 'inspector' | 'summary'

interface FeatureFlagsPreviewProps {
  drafts: FeatureFlagDraftItem[]
  selectedDraft: FeatureFlagDraftItem | null
  selectedMeta?: FeatureFlag | null
  prerequisites: string[]
  dependents: string[]
  changedCount: number
  mode: FeatureFlagsPreviewMode
  onModeChange: (mode: FeatureFlagsPreviewMode) => void
  onSelectKey: (key: string) => void
}

function statusTone(status: FeatureFlagStatus): 'emerald' | 'amber' | 'slate' {
  if (status === 'ON') return 'emerald'
  if (status === 'PARTIAL') return 'amber'
  return 'slate'
}

/**
 * Interactive right-hand Feature Flag rollout & dependency graph preview synced with drafts.
 */
export const FeatureFlagsPreview: React.FC<FeatureFlagsPreviewProps> = ({
  drafts,
  selectedDraft,
  selectedMeta,
  prerequisites,
  dependents,
  changedCount,
  mode,
  onModeChange,
  onSelectKey,
}) => {
  const total = drafts.length
  const onCount = drafts.filter((d) => d.status === 'ON').length
  const partialCount = drafts.filter((d) => d.status === 'PARTIAL').length
  const offCount = total - onCount - partialCount
  const activeCount = onCount + partialCount

  const draftByKey = new Map(drafts.map((d) => [d.key, d]))

  const onPct = total > 0 ? Math.round((onCount / total) * 100) : 0
  const partialPct = total > 0 ? Math.round((partialCount / total) * 100) : 0

  return (
    <div className="w-full bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-sm p-4 space-y-3.5 select-none text-left">
      {/* Header matching Platform Studio Interactive Preview */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <h3 className="text-xs sm:text-sm font-bold text-[#1F2B6D] dark:text-white">
            Interactive Preview
          </h3>
          <span
            title="Live runtime rollout traffic split & dependency graph synced with your draft flags"
            className="text-slate-400 hover:text-[#1F2B6D] cursor-help"
          >
            <Info className="w-3.5 h-3.5" />
          </span>
        </div>
        <StatusPill
          label={`${activeCount}/${total} Active`}
          tone={activeCount > 0 ? 'emerald' : 'slate'}
        />
      </div>

      {/* Mode Switcher */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => onModeChange('inspector')}
          className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
            mode === 'inspector'
              ? 'bg-[#1F2B6D] text-white shadow-sm'
              : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
          <span>Flag Inspector</span>
        </button>
        <button
          type="button"
          onClick={() => onModeChange('summary')}
          className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
            mode === 'summary'
              ? 'bg-[#1F2B6D] text-white shadow-sm'
              : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
          }`}
        >
          <GitBranch className="w-3.5 h-3.5 shrink-0" />
          <span>Runtime Coverage</span>
        </button>
      </div>

      {/* Executive Light-Theme Simulation Viewport */}
      {mode === 'inspector' ? (
        selectedDraft ? (
          <div className="rounded-2xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/90 dark:border-slate-700/80 p-4 space-y-3.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#1F2B6D] dark:text-white leading-snug">
                  {selectedMeta?.name ?? selectedDraft.key}
                </p>
                <p className="text-[10px] font-mono text-slate-500 dark:text-blue-300 truncate mt-0.5">
                  {selectedDraft.key}
                </p>
              </div>
              <StatusPill
                label={selectedDraft.status}
                tone={statusTone(selectedDraft.status)}
                showDot={false}
              />
            </div>

            {selectedMeta?.description && (
              <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                {selectedMeta.description}
              </p>
            )}

            {/* Traffic Rollout Meter */}
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 p-3 space-y-2 shadow-2xs">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-600 dark:text-slate-300 font-medium">
                  Traffic Rollout Gate
                </span>
                <span className="font-mono font-bold text-[#1F2B6D] dark:text-emerald-300">
                  {selectedDraft.status === 'OFF' ? 0 : selectedDraft.rolloutPercentage}% enabled
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    selectedDraft.status === 'ON'
                      ? 'bg-[#1F2B6D]'
                      : selectedDraft.status === 'PARTIAL'
                        ? 'bg-amber-500'
                        : 'bg-slate-400'
                  }`}
                  style={{
                    width: `${
                      selectedDraft.status === 'OFF' ? 0 : selectedDraft.rolloutPercentage
                    }%`,
                  }}
                />
              </div>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                {selectedDraft.status === 'OFF'
                  ? 'All traffic routes through legacy/default fallback path.'
                  : selectedDraft.status === 'ON'
                    ? '100% of matching requests execute this capability.'
                    : `${selectedDraft.rolloutPercentage}% canary traffic enabled; ${
                        100 - selectedDraft.rolloutPercentage
                      }% remains on fallback.`}
              </p>
            </div>

            {/* Dependency Chain Visualization */}
            <div className="space-y-2">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Dependency Links
              </p>
              {prerequisites.length === 0 && dependents.length === 0 ? (
                <div className="rounded-xl bg-white/80 dark:bg-slate-900/60 border border-dashed border-slate-300 dark:border-slate-700 px-3 py-2.5 text-[11px] text-slate-500 dark:text-slate-400">
                  Standalone capability — no prerequisite or dependent flags.
                </div>
              ) : (
                <div className="space-y-2">
                  {prerequisites.length > 0 && (
                    <div className="space-y-1">
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                        <Link2 className="w-3 h-3" />
                        Requires ({prerequisites.length})
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {prerequisites.map((reqKey) => {
                          const req = draftByKey.get(reqKey)
                          const isReqActive = req?.status === 'ON' || req?.status === 'PARTIAL'
                          return (
                            <button
                              key={reqKey}
                              type="button"
                              onClick={() => onSelectKey(reqKey)}
                              className={`px-2 py-0.5 rounded-md font-mono text-[10px] border transition cursor-pointer ${
                                isReqActive
                                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[#1F2B6D]/40'
                              }`}
                            >
                              {reqKey}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  )}

                  {dependents.length > 0 && (
                    <div className="space-y-1">
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                        <GitBranch className="w-3 h-3" />
                        Unlocks / Required By ({dependents.length})
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {dependents.map((depKey) => {
                          const dep = draftByKey.get(depKey)
                          const isDepActive = dep?.status === 'ON' || dep?.status === 'PARTIAL'
                          return (
                            <button
                              key={depKey}
                              type="button"
                              onClick={() => onSelectKey(depKey)}
                              className={`px-2 py-0.5 rounded-md font-mono text-[10px] border transition cursor-pointer ${
                                isDepActive
                                  ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800 text-[#1F2B6D] dark:text-blue-300'
                                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[#1F2B6D]/40'
                              }`}
                            >
                              {depKey}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="rounded-2xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/90 dark:border-slate-700/80 p-6 text-center text-xs text-slate-500 dark:text-slate-400">
            Select any feature flag row to inspect rollout traffic and dependencies.
          </div>
        )
      ) : (
        <div className="rounded-2xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/90 dark:border-slate-700/80 p-4 space-y-3.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-bold text-[#1F2B6D] dark:text-blue-300">
              Runtime Distribution
            </span>
            <span className="font-mono text-slate-500 dark:text-slate-400">
              {total} total flags
            </span>
          </div>

          {/* Stacked Progress Bar */}
          <div className="h-3 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden flex">
            {onCount > 0 && (
              <div
                className="bg-emerald-500 h-full transition-all"
                style={{ width: `${onPct}%` }}
                title={`Full ON: ${onCount}`}
              />
            )}
            {partialCount > 0 && (
              <div
                className="bg-amber-500 h-full transition-all"
                style={{ width: `${partialPct}%` }}
                title={`Partial: ${partialCount}`}
              />
            )}
          </div>

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 p-2.5 shadow-2xs">
              <p className="text-base font-extrabold font-mono text-emerald-600 dark:text-emerald-400 leading-none">
                {onCount}
              </p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">Full ON</p>
            </div>
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 p-2.5 shadow-2xs">
              <p className="text-base font-extrabold font-mono text-amber-600 dark:text-amber-400 leading-none">
                {partialCount}
              </p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">Partial</p>
            </div>
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 p-2.5 shadow-2xs">
              <p className="text-base font-extrabold font-mono text-slate-600 dark:text-slate-300 leading-none">
                {offCount}
              </p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">Off</p>
            </div>
          </div>
        </div>
      )}

      {/* Real Telemetry Readout */}
      <SpecList>
        <SpecRow
          icon={<Flag className="w-3.5 h-3.5" />}
          label="Total Runtime Flags"
          value={total}
          valueClassName="font-mono"
        />
        <SpecRow
          icon={<CheckCircle2 className="w-3.5 h-3.5" />}
          label="Full Rollout (100%)"
          value={`${onCount} enabled`}
          valueClassName="font-mono"
        />
        <SpecRow
          icon={<ToggleLeft className="w-3.5 h-3.5" />}
          label="Disabled (OFF)"
          value={`${offCount} inactive`}
          valueClassName="font-mono"
        />
        <SpecRow
          icon={<SlidersHorizontal className="w-3.5 h-3.5" />}
          label="Draft Modifications"
          value={changedCount === 0 ? 'None' : `${changedCount} pending save`}
          valueClassName="font-mono text-[#1F2B6D] dark:text-blue-400"
          highlight={changedCount > 0}
        />
      </SpecList>
    </div>
  )
}

export default FeatureFlagsPreview