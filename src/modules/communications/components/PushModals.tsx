import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  Bell,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  FileText,
  Globe,
  Hash,
  Info,
  RefreshCw,
  Send,
  ShieldCheck,
  Users,
} from 'lucide-react'
import {
  DetailsModal,
  ExecutiveDetailsKpiCard,
  FormModal,
  SpecList,
  SpecRow,
  formatStatusLabel,
  type DetailsBadge,
} from '@/shared/components/executive'
import DatePicker from '@/shared/components/ui/DatePicker'
import { useSchedulePush, useSendPush, useTemplates } from '../hooks'
import type { BroadcastStatus, NotificationTemplate, PushBroadcast } from '../types'

export type PushTargetMode = 'all' | 'roles' | 'users'

const WIZARD_INPUT_CLASS =
  'w-full h-10 px-3 border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1F2B6D]/20 focus:border-[#1F2B6D] shadow-2xs transition'

const WIZARD_TEXTAREA_CLASS =
  'w-full p-3 border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100 placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1F2B6D]/20 focus:border-[#1F2B6D] shadow-2xs transition'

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
  const [scheduledDate, setScheduledDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [scheduledTime, setScheduledTime] = useState('12:00')
  const [error, setError] = useState<string | null>(null)

  const templates = templatesData?.data ?? []

  const selectedTemplate: NotificationTemplate | null = useMemo(
    () => templates.find((t) => t.id === templateId) ?? null,
    [templates, templateId],
  )

  const scheduledAtLocal =
    scheduledDate && scheduledTime ? `${scheduledDate}T${scheduledTime}` : ''

  const handleTemplateSelect = (nextId: string) => {
    setTemplateId(nextId)
    const found = templates.find((t) => t.id === nextId)
    if (found) {
      if (!title.trim()) {
        setTitle(found.subject || found.eventKey)
      }
      if (!body.trim()) {
        setBody(found.body)
      }
    }
  }

  const toggleRoleChip = (role: 'rider' | 'driver') => {
    const current = rolesText
      .split(',')
      .map((r) => r.trim().toLowerCase())
      .filter(Boolean)
    const next = current.includes(role)
      ? current.filter((r) => r !== role)
      : [...current, role]
    setRolesText(next.join(','))
  }

  const resetForm = () => {
    setTitle('')
    setBody('')
    setTemplateId('')
    setTargetMode('all')
    setRolesText('rider,driver')
    setUserIdsText('')
    setScheduleMode(false)
    setScheduledDate(new Date().toISOString().slice(0, 10))
    setScheduledTime('12:00')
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
    const trimmedBody = body.trim()

    if (!trimmedTitle) {
      setError('Notification title is required.')
      return
    }
    if (!trimmedBody) {
      setError('Message body is required.')
      return
    }

    const targeting = buildTargeting()
    if (targetMode === 'roles' && !targeting.roles?.length) {
      setError('Select or enter at least one target role (rider, driver).')
      return
    }
    if (targetMode === 'users' && !targeting.userIds?.length) {
      setError('Provide at least one target User ID.')
      return
    }

    const payload = {
      title: trimmedTitle,
      body: trimmedBody,
      targeting,
      ...(templateId ? { templateId } : {}),
    }

    const onError = (err: unknown) => setError(pushErrMsg(err))

    if (scheduleMode) {
      if (!scheduledDate || !scheduledTime) {
        setError('Both scheduled date and time are required.')
        return
      }
      const parsed = new Date(`${scheduledDate}T${scheduledTime}`)
      if (Number.isNaN(parsed.getTime())) {
        setError('Invalid scheduled date or time.')
        return
      }
      schedulePush.mutate(
        {
          data: { ...payload, scheduledAt: parsed.toISOString() },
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
    templates,
    selectedTemplate,
    title,
    setTitle,
    body,
    setBody,
    templateId,
    setTemplateId: handleTemplateSelect,
    targetMode,
    setTargetMode,
    rolesText,
    setRolesText,
    toggleRoleChip,
    userIdsText,
    setUserIdsText,
    scheduleMode,
    setScheduleMode,
    scheduledDate,
    setScheduledDate,
    scheduledTime,
    setScheduledTime,
    scheduledAtLocal,
    error,
    isPending: sendPush.isPending || schedulePush.isPending,
    resetForm,
    handleSubmit,
  }
}

export type PushComposeFormState = ReturnType<typeof usePushComposeForm>

export const PushMessageContentFields: React.FC<
  Pick<
    PushComposeFormState,
    'templates' | 'selectedTemplate' | 'templateId' | 'setTemplateId' | 'title' | 'setTitle' | 'body' | 'setBody'
  >
> = ({ templates, selectedTemplate, templateId, setTemplateId, title, setTitle, body, setBody }) => (
  <div className="space-y-3.5">
    <div className="space-y-1">
      <label className="text-[11px] sm:text-xs font-semibold text-slate-700 dark:text-slate-300 block">
        Push Template <span className="text-slate-400 font-normal">(optional)</span>
      </label>
      <div className="relative">
        <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
          <FileText className="h-4 w-4" />
        </div>
        <select
          value={templateId}
          onChange={(e) => setTemplateId(e.target.value)}
          className={`${WIZARD_INPUT_CLASS} pl-9 pr-8 appearance-none cursor-pointer`}
        >
          <option value="">Custom broadcast message (no linked template)</option>
          {templates.map((t) => (
            <option key={t.id} value={t.id}>
              {t.eventKey}
            </option>
          ))}
        </select>
        <div className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
          <ChevronDown className="h-4 w-4" />
        </div>
      </div>
      {selectedTemplate && selectedTemplate.variables.length > 0 && (
        <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-0.5">
          Available variables:{' '}
          <span className="font-mono font-semibold text-[#1F2B6D] dark:text-blue-400">
            {selectedTemplate.variables.map((v) => `{{${v}}}`).join(', ')}
          </span>
        </p>
      )}
    </div>

    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <label className="text-[11px] sm:text-xs font-semibold text-slate-700 dark:text-slate-300 block">
          Notification Title <span className="text-rose-500">*</span>
        </label>
        <span className="text-[10.5px] font-mono text-slate-400">{title.length}/80</span>
      </div>
      <div className="relative">
        <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
          <Bell className="h-4 w-4" />
        </div>
        <input
          required
          maxLength={80}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. Weekend Bonus Unlocked for Active Partners"
          className={`${WIZARD_INPUT_CLASS} pl-9`}
        />
      </div>
    </div>

    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <label className="text-[11px] sm:text-xs font-semibold text-slate-700 dark:text-slate-300 block">
          Message Body <span className="text-rose-500">*</span>
        </label>
        <span className="text-[10.5px] font-mono text-slate-400">{body.length} chars</span>
      </div>
      <textarea
        required
        rows={4}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder="Write clear, concise notification copy displayed on mobile devices..."
        className={WIZARD_TEXTAREA_CLASS}
      />
    </div>
  </div>
)

export const PushTargetingFields: React.FC<
  Pick<
    PushComposeFormState,
    'targetMode' | 'setTargetMode' | 'rolesText' | 'setRolesText' | 'toggleRoleChip' | 'userIdsText' | 'setUserIdsText'
  >
> = ({
  targetMode,
  setTargetMode,
  rolesText,
  setRolesText,
  toggleRoleChip,
  userIdsText,
  setUserIdsText,
}) => {
  const activeRoles = rolesText
    .split(',')
    .map((r) => r.trim().toLowerCase())
    .filter(Boolean)
  const userIdsCount = userIdsText.split(/[\s,]+/).filter(Boolean).length

  const modes: Array<{
    id: PushTargetMode
    label: string
    desc: string
    icon: React.ReactNode
  }> = [
    {
      id: 'all',
      label: 'All Users',
      desc: 'Broadcast to all riders & drivers',
      icon: <Globe className="w-4 h-4" />,
    },
    {
      id: 'roles',
      label: 'Role Cohorts',
      desc: 'Filter by rider / driver role',
      icon: <Users className="w-4 h-4" />,
    },
    {
      id: 'users',
      label: 'Specific IDs',
      desc: 'Target explicit account UUIDs',
      icon: <Hash className="w-4 h-4" />,
    },
  ]

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {modes.map((m) => {
          const selected = targetMode === m.id
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => setTargetMode(m.id)}
              className={`p-3 rounded-xl border text-left flex items-start gap-2.5 transition cursor-pointer ${
                selected
                  ? 'border-2 border-[#1F2B6D] bg-[#1F2B6D]/5 text-[#1F2B6D] dark:bg-[#1F2B6D]/15 dark:border-blue-400 dark:text-blue-300 shadow-2xs'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600'
              }`}
            >
              <div
                className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                  selected
                    ? 'bg-[#1F2B6D] text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                }`}
              >
                {m.icon}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold leading-tight">{m.label}</p>
                <p className="text-[10.5px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                  {m.desc}
                </p>
              </div>
            </button>
          )
        })}
      </div>

      {targetMode === 'all' && (
        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-400">
          <Info className="w-4 h-4 text-[#1F2B6D] dark:text-blue-400 shrink-0 mt-0.5" />
          <p className="leading-snug">
            All active rider and driver accounts with registered push tokens will receive this
            campaign.
          </p>
        </div>
      )}

      {targetMode === 'roles' && (
        <div className="border border-slate-200/90 dark:border-slate-800 rounded-xl p-3.5 bg-slate-50/50 dark:bg-slate-950/40 space-y-2.5">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <span className="text-[11px] sm:text-xs font-semibold text-slate-700 dark:text-slate-300">
              Select Role Cohorts <span className="text-rose-500">*</span>
            </span>
            <div className="flex items-center gap-1.5">
              {(['rider', 'driver'] as const).map((role) => {
                const isOn = activeRoles.includes(role)
                return (
                  <button
                    key={role}
                    type="button"
                    onClick={() => toggleRoleChip(role)}
                    className={`px-3 py-1 rounded-lg text-[11px] font-bold capitalize transition cursor-pointer ${
                      isOn
                        ? 'bg-[#1F2B6D] text-white shadow-2xs'
                        : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {role}s
                  </button>
                )
              })}
            </div>
          </div>
          <input
            value={rolesText}
            onChange={(e) => setRolesText(e.target.value)}
            placeholder="rider, driver"
            className={WIZARD_INPUT_CLASS}
          />
        </div>
      )}

      {targetMode === 'users' && (
        <div className="border border-slate-200/90 dark:border-slate-800 rounded-xl p-3.5 bg-slate-50/50 dark:bg-slate-950/40 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] sm:text-xs font-semibold text-slate-700 dark:text-slate-300">
              Recipient User IDs <span className="text-rose-500">*</span>
            </span>
            <span className="text-[10.5px] font-mono font-bold text-[#1F2B6D] dark:text-blue-400">
              {userIdsCount} ID{userIdsCount === 1 ? '' : 's'} detected
            </span>
          </div>
          <textarea
            value={userIdsText}
            onChange={(e) => setUserIdsText(e.target.value)}
            placeholder="Paste User UUIDs separated by comma or newline"
            rows={3}
            className={`${WIZARD_TEXTAREA_CLASS} font-mono`}
          />
        </div>
      )}
    </div>
  )
}

export const PushScheduleFields: React.FC<
  Pick<
    PushComposeFormState,
    | 'scheduleMode'
    | 'setScheduleMode'
    | 'scheduledDate'
    | 'setScheduledDate'
    | 'scheduledTime'
    | 'setScheduledTime'
  >
> = ({
  scheduleMode,
  setScheduleMode,
  scheduledDate,
  setScheduledDate,
  scheduledTime,
  setScheduledTime,
}) => (
  <div className="space-y-3">
    <div className="border border-slate-200/90 dark:border-slate-800 rounded-xl p-3 sm:p-3.5 bg-slate-50/50 dark:bg-slate-950/40 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            role="switch"
            aria-checked={scheduleMode}
            onClick={() => setScheduleMode(!scheduleMode)}
            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full transition-colors duration-200 ease-in-out focus:outline-none ${
              scheduleMode ? 'bg-[#1F2B6D]' : 'bg-slate-300 dark:bg-slate-700'
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out mt-0.5 ml-0.5 ${
                scheduleMode ? 'translate-x-4' : 'translate-x-0'
              }`}
            />
          </button>
          <div>
            <span className="text-xs sm:text-[13px] font-bold text-[#1F2B6D] dark:text-slate-100 block leading-tight">
              Schedule Broadcast for Future Dispatch
            </span>
            <p className="text-[11px] text-slate-400 mt-0.5 leading-tight">
              {scheduleMode
                ? 'Campaign will remain queued until the scheduled dispatch window.'
                : 'Off by default — broadcast enters immediate delivery upon submission.'}
            </p>
          </div>
        </div>

        <span
          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${
            scheduleMode
              ? 'bg-[#1F2B6D]/10 text-[#1F2B6D] dark:bg-blue-950/40 dark:text-blue-300'
              : 'bg-[#E8FAF0] text-[#10B981] dark:bg-emerald-950/20 dark:text-emerald-400'
          }`}
        >
          {scheduleMode ? 'Scheduled' : 'Immediate'}
        </span>
      </div>

      {scheduleMode && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div className="space-y-1">
            <label className="text-[11px] sm:text-xs font-semibold text-slate-700 dark:text-slate-300 block">
              Dispatch Date <span className="text-rose-500">*</span>
            </label>
            <DatePicker
              value={scheduledDate}
              onChange={setScheduledDate}
              placeholder="Select date"
              iconPosition="left"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[11px] sm:text-xs font-semibold text-slate-700 dark:text-slate-300 block">
              Dispatch Time (Local) <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
                <Clock className="h-4 w-4" />
              </div>
              <input
                type="time"
                required={scheduleMode}
                value={scheduledTime}
                onChange={(e) => setScheduledTime(e.target.value)}
                className={`${WIZARD_INPUT_CLASS} pl-9 font-mono`}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  </div>
)

type PushComposeFormFieldsProps = Pick<
  PushComposeFormState,
  | 'templates'
  | 'selectedTemplate'
  | 'templateId'
  | 'setTemplateId'
  | 'title'
  | 'setTitle'
  | 'body'
  | 'setBody'
  | 'targetMode'
  | 'setTargetMode'
  | 'rolesText'
  | 'setRolesText'
  | 'toggleRoleChip'
  | 'userIdsText'
  | 'setUserIdsText'
  | 'scheduleMode'
  | 'setScheduleMode'
  | 'scheduledDate'
  | 'setScheduledDate'
  | 'scheduledTime'
  | 'setScheduledTime'
  | 'error'
>

export const PushComposeFormFields: React.FC<PushComposeFormFieldsProps> = (props) => (
  <>
    {props.error && (
      <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 font-semibold flex items-center gap-2 text-xs">
        <AlertCircle className="h-4 w-4 shrink-0" />
        <span>{props.error}</span>
      </div>
    )}
    <PushMessageContentFields {...props} />
    <PushTargetingFields {...props} />
    <PushScheduleFields {...props} />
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
      maxWidthClass="max-w-2xl"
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
          icon={<ShieldCheck className="w-4 h-4" />}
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
