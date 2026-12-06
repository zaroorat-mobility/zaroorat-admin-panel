import React, { useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Layers,
  Loader2,
  RotateCcw,
  Trash2,
} from 'lucide-react'
import { ConfirmationModal } from '@/shared/components/ConfirmationModal'
import { SuccessModal } from '@/shared/components/SuccessModal'
import { useToast } from '@/shared/context/toast'
import {
  DetailsModal,
  ExecutiveDetailsKpiCard,
  SpecList,
  SpecRow,
  EXECUTIVE_OUTLINE_BTN_CLASS,
  EXECUTIVE_PRIMARY_BTN_CLASS,
} from '@/shared/components/executive'
import { hasPermission } from '@/infrastructure/permissions'
import { useAuthStore } from '@/store/auth.store'
import { formatPlatformTimestamp, JsonPayloadViewer } from '../../components'
import { useJobDetail, useMutateJob } from '../hooks'

interface Props {
  queue: string
  jobId: string | null
  onClose: () => void
}

const JOB_BADGE_TONE: Record<string, 'emerald' | 'rose' | 'blue' | 'amber' | 'slate'> = {
  completed: 'emerald',
  failed: 'rose',
  active: 'blue',
  delayed: 'amber',
  waiting: 'slate',
}

export const JobDetailDrawer: React.FC<Props> = ({ queue, jobId, onClose }) => {
  const { error } = useToast()
  const { user } = useAuthStore()
  const canWrite = hasPermission(user, 'jobs:write')
  const { data: job, isLoading, isError } = useJobDetail(queue, jobId)
  const mutateMutation = useMutateJob()

  const [confirmAction, setConfirmAction] = useState<'retry' | 'remove' | null>(null)
  const [successNotice, setSuccessNotice] = useState<{ title: string; message: string } | null>(
    null,
  )

  const handleConfirmAction = () => {
    if (!jobId || !confirmAction) return
    const action = confirmAction
    mutateMutation.mutate(
      { queue, jobId, action },
      {
        onSuccess: () => {
          setConfirmAction(null)
          if (action === 'remove') {
            onClose()
            setSuccessNotice({
              title: 'Job Removed',
              message: `Job ${jobId} has been removed from queue "${queue}".`,
            })
          } else {
            setSuccessNotice({
              title: 'Job Queued for Retry',
              message: `Job ${jobId} was re-queued on "${queue}".`,
            })
          }
        },
        onError: (err) => {
          setConfirmAction(null)
          error(
            action === 'remove' ? 'Remove Failed' : 'Retry Failed',
            err instanceof Error
              ? err.message
              : `Unable to ${action} job ${jobId}. Please try again.`,
          )
        },
      },
    )
  }

  return (
    <>
      <DetailsModal
        isOpen={Boolean(jobId) && !confirmAction && !successNotice}
        onClose={onClose}
        badge={<Layers className="w-4 h-4" />}
        title={job ? `Job · ${job.name}` : `Job ${jobId ?? ''}`}
        subtitle={`Queue: ${queue}${job?.id ? ` · ID ${job.id}` : ''}`}
        statusBadges={
          job
            ? [
                {
                  label: job.status.toUpperCase(),
                  tone: JOB_BADGE_TONE[job.status.toLowerCase()] ?? 'slate',
                },
              ]
            : []
        }
        maxWidthClass="max-w-2xl"
        footerActions={
          canWrite && job ? (
            <>
              {job.status === 'failed' && (
                <button
                  type="button"
                  disabled={mutateMutation.isPending}
                  onClick={() => setConfirmAction('retry')}
                  className={EXECUTIVE_PRIMARY_BTN_CLASS}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Retry Job</span>
                </button>
              )}
              <button
                type="button"
                disabled={mutateMutation.isPending}
                onClick={() => setConfirmAction('remove')}
                className={`${EXECUTIVE_OUTLINE_BTN_CLASS} text-rose-600 border-rose-200 hover:bg-rose-50 dark:border-rose-900/50 dark:text-rose-400`}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Remove Job</span>
              </button>
            </>
          ) : undefined
        }
      >
        {isLoading && (
          <div className="py-10 flex items-center justify-center gap-2 text-xs font-semibold text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin text-[#1F2B6D]" />
            <span>Loading job telemetry...</span>
          </div>
        )}
        {isError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/20 p-4 text-xs font-semibold text-rose-700 dark:text-rose-300">
            Failed to load job details from queue backend.
          </div>
        )}
        {job && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <ExecutiveDetailsKpiCard
                highlighted
                icon={<Layers className="w-3.5 h-3.5" />}
                label="Queue"
                value={job.queue}
              />
              <ExecutiveDetailsKpiCard
                mono={false}
                icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                label="Job Status"
                value={job.status.toUpperCase()}
              />
              <ExecutiveDetailsKpiCard
                icon={<Clock className="w-3.5 h-3.5" />}
                label="Attempts Made"
                value={job.attemptsMade}
              />
            </div>

            <SpecList>
              <SpecRow label="Job ID" value={job.id} valueClassName="font-mono text-[11px]" />
              <SpecRow label="Handler Name" value={job.name} />
              <SpecRow
                label="Created"
                value={formatPlatformTimestamp(job.timestamp)}
                valueClassName="font-mono text-[11px]"
              />
              <SpecRow
                label="Processed On"
                value={formatPlatformTimestamp(job.processedOn)}
                valueClassName="font-mono text-[11px]"
              />
              <SpecRow
                label="Finished On"
                value={formatPlatformTimestamp(job.finishedOn)}
                valueClassName="font-mono text-[11px]"
              />
            </SpecList>

            {job.failedReason && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/30 dark:border-rose-900/50 p-4 space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-bold text-rose-700 dark:text-rose-300">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>Failure Reason</span>
                </div>
                <p className="text-xs text-rose-700 dark:text-rose-200 font-mono break-words leading-relaxed">
                  {job.failedReason}
                </p>
              </div>
            )}

            {/* The server returns only allowlisted fields; null means this queue's payload is withheld (auth-otp carries codes). */}
            <JsonPayloadViewer
              title="Allowlisted Job Payload"
              data={job.data}
              emptyMessage="Payload is withheld for security reasons on this queue."
            />
          </>
        )}
      </DetailsModal>

      <ConfirmationModal
        isOpen={Boolean(confirmAction)}
        title={confirmAction === 'retry' ? 'Retry Failed Job?' : 'Remove Job from Queue?'}
        description={
          confirmAction === 'retry'
            ? `This moves job ${jobId} back to the waiting queue for immediate worker reprocessing.`
            : `Removing job ${jobId} permanently deletes its state and payload from BullMQ.`
        }
        itemName={job ? `${job.name} (${job.id})` : jobId ?? undefined}
        confirmText={confirmAction === 'retry' ? 'Retry Job' : 'Remove Job'}
        variant={confirmAction === 'remove' ? 'danger' : 'info'}
        loading={mutateMutation.isPending}
        onConfirm={handleConfirmAction}
        onCancel={() => setConfirmAction(null)}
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

export default JobDetailDrawer
