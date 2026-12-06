import React from 'react'
import {
  ArrowUpRight,
  Calendar,
  Car,
  CheckCircle2,
  Clock,
  FileText,
  Hash,
  Phone,
  ShieldAlert,
  UserCheck,
  XCircle,
} from 'lucide-react'
import { Modal } from '@/shared/components/ui/Modal'
import { Button } from '@/shared/components/ui/Button'

export interface OverviewApplicationPreviewItem {
  id: string
  name: string
  phone: string
  photo?: string
  appId: string
  submittedDate: string
  submittedTime: string
  documents: string
  status: 'under_review' | 'pending_docs' | 'approved' | 'rejected'
  statusLabel: string
  avatarInitial: string
  vehicleType?: string
  registrationPlate?: string
  isApprovedDriver: boolean
}

export interface OverviewActivityPreviewItem {
  id: string
  driverId?: string
  driverCode?: string
  time: string
  admin: string
  adminInitial: string
  action: string
  actionType: 'verified' | 'rejected' | 'submitted' | 'moved'
  driver: string
  details: string
  targetRoute?: string
  targetLabel?: string
}

interface ApplicationQuickViewModalProps {
  application: OverviewApplicationPreviewItem | null
  onClose: () => void
  onNavigateTarget: (path: string) => void
}

const APP_STATUS_BADGE: Record<OverviewApplicationPreviewItem['status'], string> = {
  under_review: 'bg-[#FFF4EB] text-[#D97706] dark:bg-amber-950/30 dark:text-amber-400',
  pending_docs: 'bg-[#FFF4EB] text-[#D97706] dark:bg-amber-950/30 dark:text-amber-400',
  approved: 'bg-[#E8FAF0] text-[#10B981] dark:bg-emerald-950/30 dark:text-emerald-400',
  rejected: 'bg-[#FEE2E2] text-[#EF4444] dark:bg-rose-950/30 dark:text-rose-400',
}

const ACTIVITY_STATUS_BADGE: Record<OverviewActivityPreviewItem['actionType'], string> = {
  verified: 'bg-[#E8FAF0] text-[#10B981] dark:bg-emerald-950/30 dark:text-emerald-400',
  moved: 'bg-[#EFF6FF] text-[#2563EB] dark:bg-blue-950/30 dark:text-blue-400',
  rejected: 'bg-[#FEE2E2] text-[#EF4444] dark:bg-rose-950/30 dark:text-rose-400',
  submitted: 'bg-[#F1F5F9] text-[#334155] dark:bg-slate-800 dark:text-slate-300',
}

export const ApplicationQuickViewModal: React.FC<ApplicationQuickViewModalProps> = ({
  application,
  onClose,
  onNavigateTarget,
}) => {
  if (!application) return null

  const targetPath = application.isApprovedDriver
    ? `/driver-management/drivers/${application.id}`
    : `/driver-management/applications/${application.id}`
  const targetLabel = application.isApprovedDriver ? 'Open Driver Profile' : 'Open Full Review'

  return (
    <Modal
      isOpen={Boolean(application)}
      onClose={onClose}
      size="md"
      icon={<FileText className="w-5 h-5" />}
      title="Driver Application Details"
      subtitle={`Application ID: ${application.appId}`}
      footer={
        <>
          <Button type="button" variant="outline" size="md" onClick={onClose}>
            Close
          </Button>
          <Button
            type="button"
            variant="primary"
            size="md"
            onClick={() => {
              onClose()
              onNavigateTarget(targetPath)
            }}
            icon={<ArrowUpRight className="w-4 h-4" />}
          >
            {targetLabel}
          </Button>
        </>
      }
    >
      <div className="space-y-4 text-left">
        {/* Identity Header Card */}
        <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80">
          <div className="flex items-center gap-3 min-w-0">
            {application.photo ? (
              <img
                src={application.photo}
                alt={application.name}
                className="w-11 h-11 rounded-full object-cover shrink-0 shadow-2xs"
              />
            ) : (
              <div className="w-11 h-11 rounded-full bg-[#1F2B6D] text-white font-bold text-sm flex items-center justify-center shrink-0">
                {application.avatarInitial}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#1F2B6D] dark:text-white truncate">
                {application.name}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-0.5">
                <Phone className="w-3 h-3 shrink-0" />
                <span>{application.phone}</span>
              </p>
            </div>
          </div>
          <span
            className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold shrink-0 ${APP_STATUS_BADGE[application.status]}`}
          >
            {application.statusLabel}
          </span>
        </div>

        {/* Metadata Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="p-3 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/70">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Hash className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
              Application ID
            </span>
            <p className="mt-1 text-xs font-bold font-mono text-[#1F2B6D] dark:text-white">
              {application.appId}
            </p>
          </div>

          <div className="p-3 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/70">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
              Submitted On
            </span>
            <p className="mt-1 text-xs font-bold text-slate-900 dark:text-slate-100">
              {application.submittedDate} · {application.submittedTime}
            </p>
          </div>

          <div className="p-3 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/70">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
              Documents Submitted
            </span>
            <p className="mt-1 text-xs font-bold text-slate-900 dark:text-slate-100">
              {application.documents}
            </p>
          </div>

          <div className="p-3 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/70">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Car className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
              Vehicle Details
            </span>
            <p className="mt-1 text-xs font-bold text-slate-900 dark:text-slate-100 capitalize">
              {application.vehicleType || 'Not assigned'}
              {application.registrationPlate ? ` · ${application.registrationPlate}` : ''}
            </p>
          </div>
        </div>
      </div>
    </Modal>
  )
}

interface ActivityQuickViewModalProps {
  activity: OverviewActivityPreviewItem | null
  onClose: () => void
  onNavigateTarget: (path: string) => void
}

export const ActivityQuickViewModal: React.FC<ActivityQuickViewModalProps> = ({
  activity,
  onClose,
  onNavigateTarget,
}) => {
  if (!activity) return null

  const ActionIcon =
    activity.actionType === 'verified'
      ? CheckCircle2
      : activity.actionType === 'rejected'
        ? XCircle
        : activity.actionType === 'moved'
          ? Clock
          : ShieldAlert

  return (
    <Modal
      isOpen={Boolean(activity)}
      onClose={onClose}
      size="md"
      icon={<UserCheck className="w-5 h-5" />}
      title="Verification & Activity Details"
      subtitle={`Recorded at ${activity.time}`}
      footer={
        <>
          <Button type="button" variant="outline" size="md" onClick={onClose}>
            Close
          </Button>
          {activity.targetRoute && activity.targetLabel && (
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={() => {
                const route = activity.targetRoute!
                onClose()
                onNavigateTarget(route)
              }}
              icon={<ArrowUpRight className="w-4 h-4" />}
            >
              {activity.targetLabel}
            </Button>
          )}
        </>
      }
    >
      <div className="space-y-4 text-left">
        {/* Action & Admin Header */}
        <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-full bg-[#1F2B6D] text-white text-xs font-bold flex items-center justify-center shrink-0">
              {activity.adminInitial || 'AD'}
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Performed By
              </p>
              <p className="text-sm font-bold text-[#1F2B6D] dark:text-white truncate">
                {activity.admin}
              </p>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold shrink-0 ${ACTIVITY_STATUS_BADGE[activity.actionType]}`}
          >
            <ActionIcon className="w-3.5 h-3.5" />
            {activity.action}
          </span>
        </div>

        {/* Driver & Timestamp */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="p-3 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/70">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Driver Partner
            </span>
            <p className="mt-1 text-xs font-bold text-[#1F2B6D] dark:text-white">
              {activity.driver}
            </p>
            {activity.driverCode && (
              <p className="mt-0.5 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                {activity.driverCode}
              </p>
            )}
          </div>

          <div className="p-3 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/70">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Timestamp
            </span>
            <p className="mt-1 text-xs font-bold text-slate-900 dark:text-slate-100">
              {activity.time}
            </p>
          </div>
        </div>

        {/* Full Audit Details */}
        <div className="p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/70 space-y-1">
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Verification / Audit Notes
          </span>
          <p className="text-xs text-slate-700 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
            {activity.details}
          </p>
        </div>
      </div>
    </Modal>
  )
}
