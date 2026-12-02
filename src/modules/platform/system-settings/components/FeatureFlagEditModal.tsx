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
  const [localEnabled, setLocalEnabled] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)

  useEffect(() => {
    const justOpened = isOpen && !wasOpenRef.current
    wasOpenRef.current = isOpen
    if (!justOpened || !draft) return
    setLocalEnabled(draft.status === 'ON' || draft.status === 'PARTIAL')
    setConfirmOpen(false)
  }, [isOpen, draft])

  const handleConfirm = () => {
    setConfirmOpen(false)
    if (draft) {
      const nextStatus: FeatureFlagStatus = localEnabled ? 'ON' : 'OFF'
      const nextRollout = localEnabled ? 100 : 0
      onSubmit(draft.key, nextStatus, nextRollout)
    }
  }

  const handleClose = () => {
    if (!isPending) onClose()
  }

  if (!draft) return null

  const flagName = meta?.name ?? draft.key
  const wasEnabled = draft.status === 'ON' || draft.status === 'PARTIAL'
  const willChange = localEnabled !== wasEnabled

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

          {/* Toggle */}
          <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-4">
            <div>
              <p className="text-xs font-bold text-[#1F2B6D] dark:text-white">Flag Status</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Enable or disable this flag for all users
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <StatusPill
                label={localEnabled ? 'ON' : 'OFF'}
                tone={localEnabled ? 'emerald' : 'slate'}
                showDot={false}
              />
              <button
                type="button"
                role="switch"
                aria-label={`Toggle ${flagName}`}
                aria-checked={localEnabled}
                onClick={() => setLocalEnabled((prev) => !prev)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  localEnabled
                    ? 'bg-[#1F2B6D]'
                    : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ease-in-out ${
                    localEnabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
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
        title={`${localEnabled ? 'Enable' : 'Disable'} ${flagName}?`}
        description={
          localEnabled
            ? `This will enable ${draft.key} for all users. Required prerequisites will be auto-enabled on deploy.`
            : `This will disable ${draft.key}. Active dependents will be auto-disabled on deploy.`
        }
        confirmText={localEnabled ? 'Enable Flag' : 'Disable Flag'}
        cancelText="Go Back"
        variant={localEnabled ? 'info' : 'warning'}
        loading={isPending}
        onConfirm={handleConfirm}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  )
}

export default FeatureFlagEditModal
