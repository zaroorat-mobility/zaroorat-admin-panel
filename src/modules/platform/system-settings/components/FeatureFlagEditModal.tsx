import React, { useEffect, useRef, useState } from 'react'
import { Check, Flag } from 'lucide-react'
import { Button } from '@/shared/components/ui/Button'
import { Modal } from '@/shared/components/ui/Modal'
import { ConfirmationModal } from '@/shared/components/ConfirmationModal'
import { StatusPill } from '@/shared/components/executive'
import type { FeatureFlagDraftItem } from './FeatureFlagsPreview'
import type { FeatureFlag, FeatureFlagStatus } from '@/modules/platform/system-settings/types'

export interface FeatureFlagEditModalProps {
  isOpen: boolean
  draft: FeatureFlagDraftItem | null
  meta: FeatureFlag | null
  prerequisites: string[]
  dependents: string[]
  isPending?: boolean
  onClose: () => void
  onSubmit: (key: string, status: FeatureFlagStatus, rollout: number) => void
}

export const FeatureFlagEditModal: React.FC<FeatureFlagEditModalProps> = ({
  isOpen,
  draft,
  meta,
  prerequisites,
  dependents,
  isPending = false,
  onClose,
  onSubmit,
}) => {
  const wasOpenRef = useRef(false)
  const [localStatus, setLocalStatus] = useState<FeatureFlagStatus>('OFF')
  const [localRollout, setLocalRollout] = useState<number>(0)
  const [confirmOpen, setConfirmOpen] = useState(false)

  useEffect(() => {
    const justOpened = isOpen && !wasOpenRef.current
    wasOpenRef.current = isOpen
    if (!justOpened || !draft) return
    setLocalStatus(draft.status)
    setLocalRollout(
      draft.status === 'ON'
        ? 100
        : draft.status === 'OFF'
          ? 0
          : Math.min(99, Math.max(1, Number(draft.rolloutPercentage) || 50)),
    )
    setConfirmOpen(false)
  }, [isOpen, draft])

  const effectiveRollout =
    localStatus === 'ON' ? 100 : localStatus === 'OFF' ? 0 : Math.min(99, Math.max(1, localRollout))

  const handleConfirm = () => {
    setConfirmOpen(false)
    if (draft) {
      onSubmit(draft.key, localStatus, effectiveRollout)
    }
  }

  const handleClose = () => {
    if (!isPending) onClose()
  }

  if (!draft) return null

  const flagName = meta?.name ?? draft.key
  const willChange =
    localStatus !== draft.status ||
    effectiveRollout !== Number(draft.rolloutPercentage)

  const selectStatus = (status: FeatureFlagStatus) => {
    setLocalStatus(status)
    if (status === 'ON') setLocalRollout(100)
    else if (status === 'OFF') setLocalRollout(0)
    else if (localRollout <= 0 || localRollout >= 100) setLocalRollout(25)
  }

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={handleClose}
        size="md"
        icon={<Flag className="w-5 h-5" />}
        title={flagName}
        subtitle={meta?.description ?? `Toggle ${draft.key}`}
        footer={
          <div className="flex items-center justify-between w-full gap-3">
            <div className="hidden sm:block text-xs text-slate-500 dark:text-slate-400">
              Dependencies auto-resolve on deploy.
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
                disabled={isPending || !willChange}
                onClick={() => setConfirmOpen(true)}
                icon={<Check className="w-4 h-4" />}
              >
                Apply
              </Button>
            </div>
          </div>
        }
      >
        <div className="space-y-4 text-left">
          {/* Flag Key */}
          <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 px-4 py-3">
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-0.5">Flag Key</p>
            <p className="text-xs font-mono font-bold text-[#1F2B6D] dark:text-white">
              {draft.key}
            </p>
          </div>

          {/* Status Mode & Rollout */}
          <div className="space-y-3 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-bold text-[#1F2B6D] dark:text-white">Flag Mode</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Enable globally, roll out to a percentage, or disable completely
                </p>
              </div>
              <StatusPill
                label={localStatus === 'PARTIAL' ? `PARTIAL (${effectiveRollout}%)` : localStatus}
                tone={
                  localStatus === 'ON' ? 'emerald' : localStatus === 'PARTIAL' ? 'amber' : 'slate'
                }
                showDot={false}
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              {(['OFF', 'PARTIAL', 'ON'] as const).map((mode) => {
                const active = localStatus === mode
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => selectStatus(mode)}
                    className={`py-2 px-3 rounded-lg text-xs font-bold border transition cursor-pointer ${
                      active
                        ? 'bg-[#1F2B6D] text-white border-[#1F2B6D] shadow-2xs'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700/60'
                    }`}
                  >
                    {mode}
                  </button>
                )
              })}
            </div>

            {localStatus === 'PARTIAL' && (
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <label
                    htmlFor="feature-flag-rollout-input"
                    className="font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Rollout Percentage
                  </label>
                  <span className="font-mono font-bold text-[#1F2B6D] dark:text-blue-400">
                    {effectiveRollout}%
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <input
                    id="feature-flag-rollout-range"
                    type="range"
                    min={1}
                    max={99}
                    value={effectiveRollout}
                    onChange={(e) => setLocalRollout(Number(e.target.value))}
                    className="flex-1 accent-[#1F2B6D] cursor-pointer"
                  />
                  <input
                    id="feature-flag-rollout-input"
                    type="number"
                    min={1}
                    max={99}
                    value={effectiveRollout}
                    onChange={(e) => {
                      const val = Math.min(99, Math.max(1, Number(e.target.value) || 1))
                      setLocalRollout(val)
                    }}
                    className="w-16 h-8 px-2 text-xs font-mono font-bold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Dependencies */}
          {(prerequisites.length > 0 || dependents.length > 0) && (
            <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 px-4 py-3 space-y-2.5">
              {prerequisites.length > 0 && (
                <div>
                  <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                    Requires ({prerequisites.length})
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {prerequisites.map((k) => (
                      <span
                        key={k}
                        className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800"
                      >
                        {k}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {dependents.length > 0 && (
                <div>
                  <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                    Dependents ({dependents.length})
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {dependents.map((k) => (
                      <span
                        key={k}
                        className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800"
                      >
                        {k}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </Modal>

      <ConfirmationModal
        isOpen={confirmOpen}
        title={`${
          localStatus === 'ON'
            ? 'Enable'
            : localStatus === 'PARTIAL'
              ? `Roll Out (${effectiveRollout}%)`
              : 'Disable'
        } ${flagName}?`}
        description={
          localStatus === 'ON'
            ? `This will enable ${draft.key} for 100% of traffic. Required prerequisites will be auto-enabled on deploy.`
            : localStatus === 'PARTIAL'
              ? `This will stage ${draft.key} for ${effectiveRollout}% of eligible traffic on deploy.`
              : `This will disable ${draft.key}. Active dependents will be auto-disabled on deploy.`
        }
        confirmText={
          localStatus === 'ON'
            ? 'Enable Flag'
            : localStatus === 'PARTIAL'
              ? 'Stage Partial Rollout'
              : 'Disable Flag'
        }
        cancelText="Go Back"
        variant={localStatus === 'OFF' ? 'warning' : 'info'}
        loading={isPending}
        onConfirm={handleConfirm}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  )
}

export default FeatureFlagEditModal
