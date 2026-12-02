import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bell,
  CheckCircle2,
  Clock,
  FileText,
  History,
  Radio,
  Send,
  ShieldAlert,
  Smartphone,
  Users,
} from 'lucide-react'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { Button } from '@/shared/components/ui/Button'
import { SuccessModal } from '@/shared/components/SuccessModal'
import { EXECUTIVE_OUTLINE_BTN_CLASS } from '@/shared/components/executive'
import { useAuthStore } from '@/store/auth.store'
import { hasPermission } from '@/infrastructure/permissions'
import {
  PushMessageContentFields,
  PushScheduleFields,
  PushTargetingFields,
  usePushComposeForm,
} from '../components/PushModals'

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
      <PageWrapper className="space-y-4 pt-1.5 pb-6 px-4 sm:px-6 max-w-screen-2xl mx-auto w-full text-left">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/communications/push/history')}
            className="p-2 -ml-1 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
            title="Back to Push History"
          >
            <ArrowLeft className="w-5 h-5 text-[#1F2B6D] dark:text-slate-200" strokeWidth={2.2} />
          </button>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#1F2B6D] dark:text-white leading-tight">
              Compose Push Notification
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5 leading-tight">
              Send or schedule a targeted push campaign across riders and drivers.
            </p>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-12 text-center space-y-3 shadow-sm">
          <ShieldAlert className="w-10 h-10 text-amber-500 mx-auto" />
          <h3 className="text-base font-bold text-[#1F2B6D] dark:text-white">
            Permission Required
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            You do not have permission (`communications:write`) to compose push notifications.
          </p>
        </div>
      </PageWrapper>
    )
  }

  const userIdsCount = form.userIdsText.split(/[\s,]+/).filter(Boolean).length
  const audienceShort =
    form.targetMode === 'all'
      ? 'All Users'
      : form.targetMode === 'roles'
        ? `${form.rolesText.split(',').filter((x) => x.trim()).length || 0} Role(s)`
        : `${userIdsCount} User(s)`

  const audienceFull =
    form.targetMode === 'all'
      ? 'All registered riders & drivers'
      : form.targetMode === 'roles'
        ? `Roles: ${form.rolesText || 'None specified'}`
        : `${userIdsCount} explicit user UUID${userIdsCount === 1 ? '' : 's'}`

  const scheduledDisplay =
    form.scheduleMode && form.scheduledAtLocal
      ? new Date(form.scheduledAtLocal).toLocaleString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })
      : 'Immediate dispatch'

  const isPreviewReady = Boolean(form.title.trim() && form.body.trim())

  return (
    <PageWrapper className="pt-1.5 sm:pt-2 pb-4 sm:pb-6 px-4 sm:px-6 max-w-screen-2xl mx-auto w-full text-left">
      {/* Header matching Pricing Create / Wizard screens */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3 sm:mb-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/communications/push/history')}
            className="p-2 -ml-1 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
            title="Back to Push History"
          >
            <ArrowLeft className="w-5 h-5 text-[#1F2B6D] dark:text-slate-200" strokeWidth={2.2} />
          </button>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#1F2B6D] dark:text-white leading-tight">
              Compose Push Notification
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5 leading-tight">
              Configure broadcast message copy, audience targeting, and delivery timing across mobile apps.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigate('/communications/push/history')}
          className={EXECUTIVE_OUTLINE_BTN_CLASS}
        >
          <History className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
          <span>Push History</span>
        </button>
      </div>

      <form onSubmit={form.handleSubmit} className="space-y-3 sm:space-y-3.5 text-left">
        {form.error && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2.5 text-xs sm:text-sm text-rose-800 dark:bg-rose-950/40 dark:border-rose-900/60 dark:text-rose-300">
            <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold block">Validation / Dispatch Error:</span>
              <p className="mt-0.5 leading-relaxed">{form.error}</p>
            </div>
          </div>
        )}

        {/* Main 2-Column Responsive Layout matching FareRuleWizardForm & SurgeRuleWizardForm */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 lg:gap-4 items-start">
          {/* Left Column (8 Cols): 3 Structured Configuration Cards */}
          <div className="lg:col-span-8 space-y-2.5 sm:space-y-3">
            {/* CARD 1: Message Content */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-xl sm:rounded-2xl p-3.5 sm:p-4 shadow-sm space-y-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                  <Bell className="w-4 h-4 text-[#1F2B6D] dark:text-blue-400" strokeWidth={2} />
                </div>
                <div>
                  <h3 className="text-xs sm:text-sm font-bold text-[#1F2B6D] dark:text-white leading-tight">
                    1. Message Content
                  </h3>
                  <p className="text-[11px] text-slate-400 dark:text-slate-400 mt-0.5 leading-tight">
                    Optionally link an approved push template or author custom campaign copy.
                  </p>
                </div>
              </div>

              <PushMessageContentFields {...form} />
            </div>

            {/* CARD 2: Audience Targeting */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-xl sm:rounded-2xl p-3.5 sm:p-4 shadow-sm space-y-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                  <Users className="w-4 h-4 text-[#1F2B6D] dark:text-blue-400" strokeWidth={2} />
                </div>
                <div>
                  <h3 className="text-xs sm:text-sm font-bold text-[#1F2B6D] dark:text-white leading-tight">
                    2. Audience Targeting
                  </h3>
                  <p className="text-[11px] text-slate-400 dark:text-slate-400 mt-0.5 leading-tight">
                    Define whether to broadcast globally, filter by role, or target specific user accounts.
                  </p>
                </div>
              </div>

              <PushTargetingFields {...form} />
            </div>

            {/* CARD 3: Delivery Schedule */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-xl sm:rounded-2xl p-3.5 sm:p-4 shadow-sm space-y-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                  <Clock className="w-4 h-4 text-[#1F2B6D] dark:text-blue-400" strokeWidth={2} />
                </div>
                <div>
                  <h3 className="text-xs sm:text-sm font-bold text-[#1F2B6D] dark:text-white leading-tight">
                    3. Delivery Schedule
                  </h3>
                  <p className="text-[11px] text-slate-400 dark:text-slate-400 mt-0.5 leading-tight">
                    Dispatch immediately or queue this push campaign for a scheduled window.
                  </p>
                </div>
              </div>

              <PushScheduleFields {...form} />
            </div>
          </div>

          {/* Right Column (4 Cols): Live Mobile Preview & Preflight Info matching FareRulePreviewCard */}
          <div className="lg:col-span-4 space-y-2.5 sm:space-y-3">
            {/* 1. Broadcast Preview Card */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-xl sm:rounded-2xl p-3.5 sm:p-4 shadow-sm space-y-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                  <Smartphone className="w-4 h-4 text-[#1F2B6D] dark:text-blue-400" strokeWidth={2} />
                </div>
                <div>
                  <h3 className="text-xs sm:text-sm font-bold text-[#1F2B6D] dark:text-white leading-tight">
                    Broadcast Preview
                  </h3>
                  <p className="text-[11px] text-slate-400 dark:text-slate-400 mt-0.5 leading-tight">
                    Real-time mobile banner mockup and audience summary.
                  </p>
                </div>
              </div>

              <div className="w-full bg-[#1F2B6D] text-white text-xs sm:text-[13px] font-bold py-2 px-3 rounded-xl text-center shadow-xs tracking-wide">
                {!isPreviewReady
                  ? 'Enter Title & Body to Preview'
                  : form.scheduleMode
                    ? 'Scheduled Broadcast Preview'
                    : 'Immediate Broadcast Preview'}
              </div>

              {/* 3-Col Summary Bar */}
              <div className="grid grid-cols-3 gap-1.5 p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 text-center">
                <div className="space-y-0.5">
                  <div className="flex items-center justify-center text-[#1F2B6D] dark:text-blue-400">
                    <Users className="h-3.5 w-3.5" />
                  </div>
                  <span className="block text-xs font-extrabold text-[#1F2B6D] dark:text-white leading-tight truncate px-1">
                    {audienceShort}
                  </span>
                  <span className="block text-[10px] text-slate-500 font-medium">Audience</span>
                </div>

                <div className="space-y-0.5 border-x border-slate-200/60 dark:border-slate-700/60">
                  <div className="flex items-center justify-center text-[#1F2B6D] dark:text-blue-400">
                    <Radio className="h-3.5 w-3.5" />
                  </div>
                  <span className="block text-xs font-extrabold text-[#1F2B6D] dark:text-white font-mono leading-tight">
                    PUSH
                  </span>
                  <span className="block text-[10px] text-slate-500 font-medium">Channel</span>
                </div>

                <div className="space-y-0.5">
                  <div className="flex items-center justify-center text-[#1F2B6D] dark:text-blue-400">
                    <Clock className="h-3.5 w-3.5" />
                  </div>
                  <span className="block text-xs font-extrabold text-[#1F2B6D] dark:text-white leading-tight">
                    {form.scheduleMode ? 'Scheduled' : 'Instant'}
                  </span>
                  <span className="block text-[10px] text-slate-500 font-medium">Timing</span>
                </div>
              </div>

              {/* Mobile Push Card Mockup */}
              <div className="p-3.5 rounded-xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/90 dark:border-slate-700 space-y-2 shadow-2xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-5 h-5 rounded-md bg-[#1F2B6D] text-white text-[10px] font-extrabold flex items-center justify-center">
                      Z
                    </div>
                    <span className="text-[11px] font-bold text-[#1F2B6D] dark:text-blue-300 uppercase tracking-wider">
                      Zaroorat
                    </span>
                  </div>
                  <span className="text-[10.5px] font-mono text-slate-400">
                    {form.scheduleMode && form.scheduledTime ? form.scheduledTime : 'now'}
                  </span>
                </div>
                <p className="text-xs sm:text-[13px] font-bold text-slate-900 dark:text-white leading-snug">
                  {form.title.trim() || 'Notification headline preview'}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                  {form.body.trim() ||
                    'Your mobile notification message preview will update live as you type.'}
                </p>
              </div>

              {/* Itemized Summary Lines */}
              <div className="pt-1 border-t border-slate-100 dark:border-slate-800 space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400 font-medium">Targeting</span>
                  <span className="font-semibold text-[#1F2B6D] dark:text-white text-right">
                    {audienceFull}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400 font-medium">Template</span>
                  <span className="font-mono font-semibold text-slate-800 dark:text-slate-200 text-right">
                    {form.selectedTemplate?.eventKey || 'Custom payload'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400 font-medium">Dispatch</span>
                  <span className="font-mono font-semibold text-slate-800 dark:text-slate-200 text-right">
                    {scheduledDisplay}
                  </span>
                </div>
              </div>

              {/* Template catalog link matching FareRulePreviewCard */}
              <div className="p-2.5 sm:p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-400">
                <div className="w-4 h-4 rounded-full bg-slate-200 dark:bg-slate-700 text-[#1F2B6D] dark:text-slate-200 flex items-center justify-center shrink-0 text-[10px] font-bold mt-0.5">
                  i
                </div>
                <div className="space-y-0.5 leading-tight">
                  <p>Reusable event templates ensure consistent variable formatting.</p>
                  <button
                    type="button"
                    onClick={() => navigate('/communications/templates')}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#1F2B6D] dark:text-blue-400 underline hover:no-underline cursor-pointer"
                  >
                    <FileText className="h-3 w-3" />
                    <span>Manage Push Templates</span>
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
              </div>
            </div>

            {/* 2. Quick Info Card matching FareRulePreviewCard */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-xl sm:rounded-2xl p-3.5 sm:p-4 shadow-sm space-y-2.5">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-4 h-4 text-[#1F2B6D] dark:text-blue-400" strokeWidth={2} />
                </div>
                <h4 className="text-xs sm:text-sm font-bold text-[#1F2B6D] dark:text-white leading-tight">
                  Quick Info
                </h4>
              </div>

              <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400 shrink-0 mt-0.5" strokeWidth={2} />
                  <span className="leading-snug">
                    Delivery conversion metrics are tracked live under Push History.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400 shrink-0 mt-0.5" strokeWidth={2} />
                  <span className="leading-snug">
                    Scheduled pushes use idempotency keys to guard against duplicate sends.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400 shrink-0 mt-0.5" strokeWidth={2} />
                  <span className="leading-snug">
                    Failed broadcasts can be retried in one click from Push History.
                  </span>
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Bottom Action Footer Bar matching Pricing Create Forms */}
        <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200/80 dark:border-slate-800 mt-2.5 sm:mt-3">
          <Button
            type="button"
            variant="outline"
            size="md"
            onClick={() => navigate('/communications/push/history')}
            className="text-xs sm:text-sm font-bold px-5 h-10 rounded-xl cursor-pointer"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="md"
            loading={form.isPending}
            disabled={form.isPending}
            className="text-xs sm:text-sm font-bold px-7 h-10 rounded-xl shadow-sm cursor-pointer bg-[#1F2B6D] hover:bg-[#182255] text-white"
          >
            <Send className="w-4 h-4 mr-1.5" />
            <span>
              {form.scheduleMode
                ? form.isPending
                  ? 'Scheduling…'
                  : 'Schedule Push Broadcast'
                : form.isPending
                  ? 'Sending…'
                  : 'Send Broadcast Now'}
            </span>
          </Button>
        </div>
      </form>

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
