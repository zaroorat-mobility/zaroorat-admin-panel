import React, { useEffect, useState } from 'react'
import {
  AlertCircle,
  Bell,
  Calendar,
  Edit2,
  FileText,
  Hash,
  Mail,
  Tag,
} from 'lucide-react'
import {
  DetailsModal,
  ExecutiveDetailsKpiCard,
  FormModal,
  SpecList,
  SpecRow,
  EXECUTIVE_INPUT_CLASS,
  EXECUTIVE_OUTLINE_BTN_CLASS,
  EXECUTIVE_TEXTAREA_CLASS,
} from '@/shared/components/executive'
import type { NotificationChannel, NotificationTemplate, TemplateInput } from '../types'

const CHANNELS: NotificationChannel[] = ['PUSH', 'SMS', 'EMAIL', 'IN_APP', 'WHATSAPP']

type TemplateFormState = {
  eventKey: string
  channel: NotificationChannel
  subject: string
  body: string
  variables: string
  isActive: boolean
}

const emptyForm = (): TemplateFormState => ({
  eventKey: '',
  channel: 'PUSH',
  subject: '',
  body: '',
  variables: '',
  isActive: true,
})

function extractErrMsg(err: unknown): string {
  return (
    (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error
      ?.message ??
    (err as Error)?.message ??
    'Failed to save template'
  )
}

interface TemplateFormModalProps {
  isOpen: boolean
  initialTemplate: NotificationTemplate | null
  isPending: boolean
  onClose: () => void
  onSubmit: (payload: TemplateInput, editingId: string | null) => Promise<void>
}

export const TemplateFormModal: React.FC<TemplateFormModalProps> = ({
  isOpen,
  initialTemplate,
  isPending,
  onClose,
  onSubmit,
}) => {
  const [form, setForm] = useState<TemplateFormState>(emptyForm())
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!isOpen) return
    setError(null)
    if (initialTemplate) {
      setForm({
        eventKey: initialTemplate.eventKey,
        channel: initialTemplate.channel,
        subject: initialTemplate.subject ?? '',
        body: initialTemplate.body,
        variables: initialTemplate.variables.join(', '),
        isActive: initialTemplate.isActive,
      })
    } else {
      setForm(emptyForm())
    }
  }, [isOpen, initialTemplate])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!form.eventKey.trim() || !form.body.trim()) {
      setError('Event key and message body are required.')
      return
    }
    try {
      await onSubmit(
        {
          eventKey: form.eventKey.trim(),
          channel: form.channel,
          subject: form.subject.trim() || null,
          body: form.body.trim(),
          variables: form.variables
            .split(',')
            .map((v) => v.trim())
            .filter(Boolean),
          isActive: form.isActive,
        },
        initialTemplate?.id ?? null,
      )
    } catch (err) {
      setError(extractErrMsg(err))
    }
  }

  return (
    <FormModal
      isOpen={isOpen}
      onClose={onClose}
      icon={<FileText className="w-5 h-5" />}
      title={initialTemplate ? 'Edit Notification Template' : 'Create Notification Template'}
      subtitle="Configure multi-channel event messaging templates and dynamic variables."
      onSubmit={(e) => void handleSubmit(e)}
      submitLabel={isPending ? 'Saving…' : initialTemplate ? 'Update Template' : 'Create Template'}
      isSubmitting={isPending}
      submitDisabled={!form.eventKey.trim() || !form.body.trim()}
    >
      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 font-semibold flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="space-y-1.5">
        <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
          Event Key <span className="text-rose-500">*</span>
        </label>
        <input
          required
          value={form.eventKey}
          onChange={(e) => setForm({ ...form, eventKey: e.target.value })}
          placeholder="e.g. ride.completed"
          className={`${EXECUTIVE_INPUT_CLASS} font-mono`}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
            Delivery Channel <span className="text-rose-500">*</span>
          </label>
          <select
            value={form.channel}
            onChange={(e) => setForm({ ...form, channel: e.target.value as NotificationChannel })}
            className={EXECUTIVE_INPUT_CLASS}
          >
            {CHANNELS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
            Template Status
          </label>
          <select
            value={form.isActive ? 'true' : 'false'}
            onChange={(e) => setForm({ ...form, isActive: e.target.value === 'true' })}
            className={EXECUTIVE_INPUT_CLASS}
          >
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </select>
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
          Subject Line (Optional)
        </label>
        <input
          value={form.subject}
          onChange={(e) => setForm({ ...form, subject: e.target.value })}
          placeholder="Optional notification title or email subject..."
          className={EXECUTIVE_INPUT_CLASS}
        />
      </div>

      <div className="space-y-1.5">
        <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
          Template Body <span className="text-rose-500">*</span>
        </label>
        <textarea
          required
          rows={4}
          value={form.body}
          onChange={(e) => setForm({ ...form, body: e.target.value })}
          placeholder="Hi {{riderName}}, your ride {{rideCode}} is confirmed."
          className={EXECUTIVE_TEXTAREA_CLASS}
        />
      </div>

      <div className="space-y-1.5">
        <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
          Variables (Comma-separated)
        </label>
        <input
          value={form.variables}
          onChange={(e) => setForm({ ...form, variables: e.target.value })}
          placeholder="riderName, rideCode, driverName"
          className={`${EXECUTIVE_INPUT_CLASS} font-mono`}
        />
      </div>
    </FormModal>
  )
}

interface TemplateDetailsModalProps {
  template: NotificationTemplate | null
  canWrite: boolean
  onClose: () => void
  onEdit: (template: NotificationTemplate) => void
}

export const TemplateDetailsModal: React.FC<TemplateDetailsModalProps> = ({
  template,
  canWrite,
  onClose,
  onEdit,
}) => {
  if (!template) return null

  return (
    <DetailsModal
      isOpen={Boolean(template)}
      onClose={onClose}
      badge={<Bell className="w-4 h-4" />}
      title={template.eventKey}
      subtitle={`Multi-channel message configuration for ${template.channel} delivery.`}
      statusBadges={[
        {
          label: template.isActive ? 'Active' : 'Inactive',
          tone: template.isActive ? 'emerald' : 'slate',
        },
        { label: template.channel, tone: 'blue' },
      ]}
      footerActions={
        canWrite ? (
          <button
            type="button"
            onClick={() => {
              onClose()
              onEdit(template)
            }}
            className={EXECUTIVE_OUTLINE_BTN_CLASS}
          >
            <Edit2 className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
            <span>Edit Template</span>
          </button>
        ) : undefined
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <ExecutiveDetailsKpiCard
          highlighted
          mono={false}
          icon={<Mail className="w-3.5 h-3.5" />}
          label="Channel"
          value={template.channel}
          sublabel={template.isActive ? 'Currently live' : 'Paused'}
        />
        <ExecutiveDetailsKpiCard
          icon={<Hash className="w-3.5 h-3.5" />}
          label="Template Variables"
          value={template.variables.length}
          sublabel={template.variables.length ? 'Dynamic placeholders' : 'Static content'}
        />
        <ExecutiveDetailsKpiCard
          mono={false}
          icon={<Calendar className="w-3.5 h-3.5" />}
          label="Last Updated"
          value={new Date(template.updatedAt).toLocaleDateString('en-IN')}
          sublabel={new Date(template.updatedAt).toLocaleTimeString('en-IN')}
        />
      </div>

      <SpecList>
        <SpecRow
          icon={<Tag className="w-4 h-4" />}
          label="Event Key"
          value={template.eventKey}
          valueClassName="font-mono"
        />
        {template.subject && (
          <SpecRow
            icon={<FileText className="w-4 h-4" />}
            label="Subject Line"
            value={template.subject}
          />
        )}
        <SpecRow
          icon={<FileText className="w-4 h-4" />}
          label="Template Body"
          value={
            <span className="font-medium text-slate-600 dark:text-slate-300">
              {template.body}
            </span>
          }
        />
        <SpecRow
          icon={<Hash className="w-4 h-4" />}
          label="Supported Variables"
          value={
            template.variables.length > 0 ? (
              <div className="flex flex-wrap gap-1.5 sm:justify-end">
                {template.variables.map((v) => (
                  <span
                    key={v}
                    className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-[11px]"
                  >
                    {`{{${v}}}`}
                  </span>
                ))}
              </div>
            ) : (
              'None'
            )
          }
        />
        <SpecRow
          icon={<Calendar className="w-4 h-4" />}
          label="Created At"
          value={new Date(template.createdAt).toLocaleString('en-IN')}
          valueClassName="font-mono"
        />
      </SpecList>
    </DetailsModal>
  )
}
