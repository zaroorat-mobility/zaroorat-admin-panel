import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, Bell, Clock, History, Send, ShieldAlert, Users } from 'lucide-react'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { SuccessModal } from '@/shared/components/SuccessModal'
import {
  ExecutivePageHeader,
  SectionCard,
  SpecList,
  SpecRow,
  EXECUTIVE_OUTLINE_BTN_CLASS,
  EXECUTIVE_PAGE_WRAPPER_CLASS,
  EXECUTIVE_PRIMARY_BTN_CLASS,
} from '@/shared/components/executive'
import { useAuthStore } from '@/store/auth.store'
import { hasPermission } from '@/infrastructure/permissions'
import { PushComposeFormFields, usePushComposeForm } from '../components'

export const PushComposePage: React.FC = () => {
  const navigate = useNavigate()
  const canWrite = hasPermission(useAuthStore((s) => s.user), 'communications:write')
  const [completedNotice, setCompletedNotice] = useState<{
    mode: 'sent' | 'scheduled'
    title: string
  } | null>(null)

  const form = usePushComposeForm({
    onSuccess: (mode, title) => setCompletedNotice({ mode, title }),
  })

  if (!canWrite) {
    return (
      <PageWrapper className={EXECUTIVE_PAGE_WRAPPER_CLASS}>
        <ExecutivePageHeader
          title="Compose Push Notification"
          description="Send or schedule a broadcast push to riders, drivers, or specific users."
          backTo="/communications/push/history"
          backTitle="Back to Push History"
        />
        <SectionCard bodyClassName="p-12 text-center space-y-3">
          <ShieldAlert className="w-10 h-10 text-amber-500 mx-auto" />
          <h3 className="text-base font-bold text-[#1F2B6D] dark:text-white">
            Permission Required
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            You do not have permission to send push notifications.
          </p>
        </SectionCard>
      </PageWrapper>
    )
  }

  const targetingPreview =
    form.targetMode === 'all'
      ? 'All registered platform users'
      : form.targetMode === 'roles'
        ? `Roles: ${form.rolesText || 'None'}`
        : `${form.userIdsText.split(/[\s,]+/).filter(Boolean).length} targeted user IDs`

  return (
    <PageWrapper className={EXECUTIVE_PAGE_WRAPPER_CLASS}>
      <ExecutivePageHeader
        title="Compose Push Notification"
        description="Send or schedule a broadcast push campaign to riders, drivers, or targeted user accounts."
        backTo="/communications/push/history"
        backTitle="Back to Push History"
        actions={
          <button
            type="button"
            onClick={() => navigate('/communications/push/history')}
            className={EXECUTIVE_OUTLINE_BTN_CLASS}
          >
            <History className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
            <span>Push History</span>
          </button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <form onSubmit={form.handleSubmit} className="lg:col-span-7">
          <SectionCard
            title="Campaign Configuration"
            subtitle="Author message copy, select audience criteria, and optionally schedule delivery."
            icon={<Send className="w-[18px] h-[18px]" />}
            bodyClassName="p-5 sm:p-6 space-y-4 text-xs"
          >
            <PushComposeFormFields {...form} />

            <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => navigate('/communications/push/history')}
                className={EXECUTIVE_OUTLINE_BTN_CLASS}
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>View History</span>
              </button>
              <button type="submit" disabled={form.isPending} className={EXECUTIVE_PRIMARY_BTN_CLASS}>
                <Send className="w-4 h-4" />
                <span>
                  {form.scheduleMode
                    ? form.isPending
                      ? 'Scheduling…'
                      : 'Schedule Push'
                    : form.isPending
                      ? 'Sending…'
                      : 'Send Now'}
                </span>
              </button>
            </div>
          </SectionCard>
        </form>

        <div className="lg:col-span-5 space-y-4">
          <SectionCard
            title="Live Broadcast Preview"
            subtitle="Real-time summary of payload and targeting before dispatch."
            icon={<Bell className="w-[18px] h-[18px]" />}
            bodyClassName="p-4 sm:p-5 space-y-4"
          >
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span className="font-bold text-[#1F2B6D] dark:text-blue-400 uppercase tracking-wider">
                  ZAROORAT PUSH
                </span>
                <span>{form.scheduleMode && form.scheduledAtLocal ? 'Scheduled' : 'Now'}</span>
              </div>
              <p className="text-sm font-bold text-[#1F2B6D] dark:text-white">
                {form.title.trim() || 'Notification title preview'}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {form.body.trim() || 'Message body copy will appear here as you compose.'}
              </p>
            </div>

            <SpecList>
              <SpecRow
                icon={<Users className="w-3.5 h-3.5" />}
                label="Audience Scope"
                value={targetingPreview}
              />
              <SpecRow
                icon={<Clock className="w-3.5 h-3.5" />}
                label="Dispatch Timing"
                value={
                  form.scheduleMode && form.scheduledAtLocal
                    ? new Date(form.scheduledAtLocal).toLocaleString('en-IN')
                    : 'Immediate delivery'
                }
                valueClassName="font-mono"
              />
            </SpecList>
          </SectionCard>
        </div>
      </div>

      <SuccessModal
        isOpen={Boolean(completedNotice)}
        onClose={() => {
          setCompletedNotice(null)
          navigate('/communications/push/history')
        }}
        title={
          completedNotice?.mode === 'scheduled'
            ? 'Push Notification Scheduled'
            : 'Push Notification Sent'
        }
        message={`Campaign "${completedNotice?.title ?? ''}" has been ${
          completedNotice?.mode === 'scheduled' ? 'scheduled for dispatch' : 'queued for delivery'
        }.`}
        primaryButtonText="View Push History"
        onPrimaryAction={() => {
          setCompletedNotice(null)
          navigate('/communications/push/history')
        }}
        secondaryButtonText="Send Another"
        onSecondaryAction={() => {
          setCompletedNotice(null)
          form.resetForm()
        }}
      />
    </PageWrapper>
  )
}

export default PushComposePage
