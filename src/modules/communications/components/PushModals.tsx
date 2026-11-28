import React, { useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  RefreshCw,
  Send,
  Users,
} from 'lucide-react'
import {
  DetailsModal,
  ExecutiveDetailsKpiCard,
  FormModal,
  SpecList,
  SpecRow,
  EXECUTIVE_INPUT_CLASS,
  EXECUTIVE_TEXTAREA_CLASS,
  formatStatusLabel,
  type DetailsBadge,
} from '@/shared/components/executive'
import { useSchedulePush, useSendPush, useTemplates } from '../hooks'
import type { BroadcastStatus, PushBroadcast } from '../types'

export type PushTargetMode = 'all' | 'roles' | 'users'

function pushErrMsg(err: unknown): string {
  return (
    (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error
      ?.message ??
    (err as Error)?.message ??
    'Failed to send push notification'
  )
}

interface UsePushComposeFormOptions {
  resetTrigger?: unknown
  onSuccess?: (mode: 'sent' | 'scheduled', title: string) => void
}

export function usePushComposeForm({
  resetTrigger,
  onSuccess,
}: UsePushComposeFormOptions = {}) {
  const { data: templatesData } = useTemplates({ channel: 'PUSH', isActive: 'true', limit: 100 })
  const sendPush = useSendPush()
  const schedulePush = useSchedulePush()
  // Preserve one idempotency key per draft across retries until scheduled successfully.
  const scheduleKey = useRef(crypto.randomUUID())

  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [templateId, setTemplateId] = useState('')
  const [targetMode, setTargetMode] = useState<PushTargetMode>('all')
  const [rolesText, setRolesText] = useState('rider,driver')
  const [userIdsText, setUserIdsText] = useState('')
  const [scheduleMode, setScheduleMode] = useState(false)
  const [scheduledAtLocal, setScheduledAtLocal] = useState('')
  const [error, setError] = useState<string | null>(null)

  const resetForm = () => {
    setTitle('')
    setBody('')
    setTemplateId('')
    setTargetMode('all')
    setRolesText('rider,driver')
    setUserIdsText('')
    setScheduleMode(false)
    setScheduledAtLocal('')
    setError(null)
    scheduleKey.current = crypto.randomUUID()
  }

  useEffect(() => {
    if (resetTrigger !== undefined) {
      resetForm()
    }
  }, [resetTrigger])

  const buildTargeting = () => {
    if (targetMode === 'all') return { all: true }
    if (targetMode === 'roles') {
      return {
        roles: rolesText
          .split(',')
          .map((r) => r.trim())
          .filter(Boolean),
      }
    }
    return {
      userIds: userIdsText
        .split(/[\s,]+/)
        .map((id) => id.trim())
        .filter(Boolean),
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    const trimmedTitle = title.trim()
    const payload = {
      title: trimmedTitle,
      body: body.trim(),
      targeting: buildTargeting(),
      ...(templateId ? { templateId } : {}),
    }

    const onError = (err: unknown) => setError(pushErrMsg(err))

    if (scheduleMode) {
      if (!scheduledAtLocal) {
        setError('Scheduled time is required.')
        return
      }
      schedulePush.mutate(
        {
          data: { ...payload, scheduledAt: new Date(scheduledAtLocal).toISOString() },
          idempotencyKey: scheduleKey.current,
        },
        {
          onSuccess: () => {
            scheduleKey.current = crypto.randomUUID()
            onSuccess?.('scheduled', trimmedTitle)
          },
          onError,
        },
      )
    } else {
      sendPush.mutate(payload, {
        onSuccess: () => onSuccess?.('sent', trimmedTitle),
        onError,
      })
    }
  }

  return {
    templates: templatesData?.data ?? [],
    title,
    setTitle,
    body,
    setBody,
    templateId,
    setTemplateId,
    targetMode,
    setTargetMode,
    rolesText,
    setRolesText,
    userIdsText,
    setUserIdsText,
    scheduleMode,
    setScheduleMode,
    scheduledAtLocal,
    setScheduledAtLocal,
    error,
    isPending: sendPush.isPending || schedulePush.isPending,
    resetForm,
    handleSubmit,
  }
}

type PushComposeFormFieldsProps = Omit<
  ReturnType<typeof usePushComposeForm>,
  'handleSubmit' | 'isPending' | 'resetForm'
>

export const PushComposeFormFields: React.FC<PushComposeFormFieldsProps> = ({
  templates,
  title,
  setTitle,
  body,
  setBody,
  templateId,
  setTemplateId,
  targetMode,
  setTargetMode,
  rolesText,
  setRolesText,
  userIdsText,
  setUserIdsText,
  scheduleMode,
  setScheduleMode,
  scheduledAtLocal,
  setScheduledAtLocal,
  error,
}) => (
  <>
    {error && (
      <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 font-semibold flex items-center gap-2">
        <AlertCircle className="h-4 w-4 shrink-0" />
        <span>{error}</span>
      </div>
    )}

    <div className="space-y-1.5">
      <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
        Notification Title <span className="text-rose-500">*</span>
      </label>
      <input
        required
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="e.g. Weekend Bonus Unlocked"
        className={EXECUTIVE_INPUT_CLASS}
      />
    </div>

    <div className="space-y-1.5">
      <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
        Message Body <span className="text-rose-500">*</span>
      </label>
      <textarea
        required
        rows={4}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder="Write the push notification copy shown on mobile devices..."
        className={EXECUTIVE_TEXTAREA_CLASS}
      />
    </div>

    <div className="space-y-1.5">
      <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
        Push Template (Optional)
      </label>
      <select
        value={templateId}
        onChange={(e) => setTemplateId(e.target.value)}
        className={EXECUTIVE_INPUT_CLASS}
      >
        <option value="">Custom message (no linked template)</option>
        {templates.map((t) => (
          <option key={t.id} value={t.id}>
            {t.eventKey}
          </option>
        ))}
      </select>
    </div>

    <div className="space-y-3 border border-slate-200/90 dark:border-slate-800 rounded-xl p-4 bg-slate-50/70 dark:bg-slate-800/30">
      <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
        Audience Targeting
      </label>
      <div className="flex flex-wrap gap-2">
        {(['all', 'roles', 'users'] as PushTargetMode[]).map((mode) => (
          <button
            key={mode}
            type="button"
            onClick={() => setTargetMode(mode)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold uppercase transition cursor-pointer ${
              targetMode === mode
                ? 'bg-[#1F2B6D] text-white shadow-sm'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            {mode}
          </button>
        ))}
      </div>
      {targetMode === 'roles' && (
        <input
          value={rolesText}
          onChange={(e) => setRolesText(e.target.value)}
          placeholder="rider, driver"
          className={EXECUTIVE_INPUT_CLASS}
        />
      )}
      {targetMode === 'users' && (
        <textarea
          value={userIdsText}
          onChange={(e) => setUserIdsText(e.target.value)}
          placeholder="User UUIDs separated by comma or newline"
          rows={3}
          className={`${EXECUTIVE_TEXTAREA_CLASS} font-mono`}
        />
      )}
    </div>

    <div className="flex items-center gap-2.5 pt-1">
      <input
        id="push-schedule-mode"
        type="checkbox"
        checked={scheduleMode}
        onChange={(e) => setScheduleMode(e.target.checked)}
        className="w-4 h-4 rounded border-slate-300 text-[#1F2B6D] focus:ring-[#1F2B6D] cursor-pointer"
      />
      <label
        htmlFor="push-schedule-mode"
        className="text-xs font-semibold text-[#1F2B6D] dark:text-slate-200 cursor-pointer"
      >
        Schedule broadcast for a future time
      </label>
    </div>

    {scheduleMode && (
      <div className="space-y-1.5">
        <label className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 flex items-center gap-1.5">
          <Clock className="h-3.5 w-3.5" />
          <span>Scheduled Dispatch Time</span>
          <span className="text-rose-500">*</span>
        </label>
        <input
          type="datetime-local"
          required={scheduleMode}
          value={scheduledAtLocal}
          onChange={(e) => setScheduledAtLocal(e.target.value)}
          className={`${EXECUTIVE_INPUT_CLASS} [color-scheme:light]`}
        />
      </div>
    )}
  </>
)

interface PushComposeModalProps {
  isOpen: boolean
  onClose: () => void
  onCompleted?: (mode: 'sent' | 'scheduled', title: string) => void
}

export const PushComposeModal: React.FC<PushComposeModalProps> = ({
  isOpen,
  onClose,
  onCompleted,
}) => {
  const form = usePushComposeForm({
    resetTrigger: isOpen,
    onSuccess: (mode, title) => {
      onClose()
      onCompleted?.(mode, title)
    },
  })

  return (
    <FormModal
      isOpen={isOpen}
      onClose={onClose}
      icon={<Send className="w-5 h-5" />}
      title="Compose Push Broadcast"
      subtitle="Send immediately or schedule a targeted push campaign across mobile apps."
      submitLabel={
        form.scheduleMode
          ? form.isPending
            ? 'Scheduling…'
            : 'Schedule Push'
          : form.isPending
            ? 'Sending…'
            : 'Send Broadcast Now'
      }
      isSubmitting={form.isPending}
      onSubmit={form.handleSubmit}
    >
      <PushComposeFormFields {...form} />
    </FormModal>
  )
}

export function formatPushTargeting(broadcast: PushBroadcast): string {
  const t = broadcast.targeting
  if (!t) return '—'
  if (t.all) return 'All users'
  if (t.roles?.length) return `Roles: ${t.roles.join(', ')}`
  if (t.userIds?.length) return `${t.userIds.length} user(s)`
  return '—'
}

const getBroadcastTone = (status: BroadcastStatus): DetailsBadge['tone'] => {
  if (status === 'SENT') return 'emerald'
  if (status === 'FAILED') return 'rose'
  if (status === 'SCHEDULED' || status === 'SENDING') return 'amber'
  return 'slate'
}

interface PushBroadcastDetailsModalProps {
  broadcast: PushBroadcast | null
  canWrite: boolean
  isRetrying?: boolean
  onClose: () => void
  onRetry?: (broadcast: PushBroadcast) => void
}

export const PushBroadcastDetailsModal: React.FC<PushBroadcastDetailsModalProps> = ({
  broadcast,
  canWrite,
  isRetrying = false,
  onClose,
  onRetry,
}) => {
  if (!broadcast) return null

  const successRate =
    broadcast.totalRecipients > 0
      ? Math.round((broadcast.sentCount / broadcast.totalRecipients) * 100)
      : 0

  return (
    <DetailsModal
      isOpen={Boolean(broadcast)}
      onClose={onClose}
      badge={<Send className="w-4 h-4" />}
      title={broadcast.title}
      subtitle={`Push broadcast targeting ${formatPushTargeting(broadcast)}.`}
      statusBadges={[
        { label: formatStatusLabel(broadcast.status), tone: getBroadcastTone(broadcast.status) },
        { label: broadcast.channel, tone: 'blue' },
      ]}
      footerActions={
        canWrite && broadcast.status === 'FAILED' && onRetry ? (
          <button
            type="button"
            disabled={isRetrying}
            onClick={() => {
              onClose()
              onRetry(broadcast)
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold shadow-sm transition cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry Broadcast</span>
          </button>
        ) : undefined
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <ExecutiveDetailsKpiCard
          highlighted
          icon={<Users className="w-3.5 h-3.5" />}
          label="Recipients Reached"
          value={`${broadcast.sentCount}/${broadcast.totalRecipients}`}
          sublabel="Dispatched pushes"
        />
        <ExecutiveDetailsKpiCard
          icon={<AlertCircle className="w-3.5 h-3.5" />}
          label="Failed Deliveries"
          value={broadcast.failedCount}
          sublabel="Gateway bounces or errors"
        />
        <ExecutiveDetailsKpiCard
          icon={<CheckCircle2 className="w-3.5 h-3.5" />}
          label="Delivery Rate"
          value={`${successRate}%`}
          sublabel={formatStatusLabel(broadcast.status)}
        />
      </div>

      <SpecList>
        <SpecRow
          icon={<Send className="w-4 h-4" />}
          label="Notification Body"
          value={
            <span className="font-medium text-slate-600 dark:text-slate-300">
              {broadcast.body}
            </span>
          }
        />
        <SpecRow
          icon={<Users className="w-4 h-4" />}
          label="Audience Targeting"
          value={formatPushTargeting(broadcast)}
        />
        <SpecRow
          icon={<Calendar className="w-4 h-4" />}
          label="Created At"
          value={new Date(broadcast.createdAt).toLocaleString('en-IN')}
          valueClassName="font-mono"
        />
        {broadcast.scheduledAt && (
          <SpecRow
            icon={<Clock className="w-4 h-4" />}
            label="Scheduled For"
            value={new Date(broadcast.scheduledAt).toLocaleString('en-IN')}
            valueClassName="font-mono"
          />
        )}
        {broadcast.sentAt && (
          <SpecRow
            icon={<CheckCircle2 className="w-4 h-4" />}
            label="Dispatched At"
            value={new Date(broadcast.sentAt).toLocaleString('en-IN')}
            valueClassName="font-mono"
          />
        )}
        {broadcast.failureReason && (
          <SpecRow
            highlight
            icon={<AlertCircle className="w-4 h-4 text-rose-500" />}
            label="Failure Reason"
            value={broadcast.failureReason}
            valueClassName="text-rose-600 dark:text-rose-400"
          />
        )}
      </SpecList>
    </DetailsModal>
  )
}
