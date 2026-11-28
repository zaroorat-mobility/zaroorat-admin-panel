import React, { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  useDispute,
  useAssignDispute,
  useUpdateDisputeStatus,
  useResolveDispute,
  useCloseDispute,
} from '../../hooks'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { SuccessModal } from '@/shared/components/SuccessModal'
import {
  DisputeStatusBadge,
  DisputeTimeline,
  FareComparisonCard,
  ResolveDisputeModal,
} from '../components'
import { CreateRefundModal } from '@/modules/financial-operations/refunds/components'
import { ResolutionModal } from '@/modules/operations/complaints/components/ResolutionModal'
import { useQuery } from '@tanstack/react-query'
import { OperationsService } from '@/modules/operations/services'
import { AuditLogService } from '@/modules/audit-log/services'
import { RefundService } from '@/modules/financial-operations/refunds'
import {
  FinancePageHeader,
  FinanceSectionCard,
  FinanceSpecList,
  FinanceSpecRow,
  FinanceStatusPill,
  FinanceUnderlineTabs,
  FINANCE_OUTLINE_BTN_CLASS,
  FINANCE_PAGE_WRAPPER_CLASS,
  FINANCE_PRIMARY_BTN_CLASS,
  formatFinanceTimestamp,
  formatStatusLabel,
  type FinanceTabItem,
} from '../../components'
import {
  Activity,
  ArrowLeft,
  CheckCircle,
  Clock,
  CreditCard,
  Eye,
  FileText,
  History,
  Plus,
  Scale,
  Shield,
  ShieldAlert,
  UserCheck,
} from 'lucide-react'
import type { DisputeResolutionType, DisputeStatus } from '../types'

type DisputeTab = 'overview' | 'ride' | 'fare' | 'payment' | 'timeline' | 'audit'

export const DisputeDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState<DisputeTab>('overview')
  const [lastUpdated, setLastUpdated] = useState(() => formatFinanceTimestamp())

  const [isResolveModalOpen, setIsResolveModalOpen] = useState(false)
  const [isCloseModalOpen, setIsCloseModalOpen] = useState(false)
  const [isCreateRefundOpen, setIsCreateRefundOpen] = useState(false)
  const [successNotice, setSuccessNotice] = useState<{
    title: string
    message: string
  } | null>(null)

  const { data: dispute, isLoading, isFetching, isError, refetch } = useDispute(id || '')

  const { mutate: assignDispute, isPending: isAssigning } = useAssignDispute()
  const { mutate: updateStatus, isPending: isUpdatingStatus } = useUpdateDisputeStatus()
  const { mutate: resolveDispute, isPending: isResolving } = useResolveDispute()
  const { mutate: closeDispute, isPending: isClosing } = useCloseDispute()

  const rideId = dispute?.rideId || ''
  const { data: ride } = useQuery({
    queryKey: ['financial', 'dispute-ride', rideId],
    queryFn: () => OperationsService.getRideById(rideId),
    enabled: !!rideId,
  })

  const { data: auditsRes, refetch: refetchAudits } = useQuery({
    queryKey: ['financial', 'dispute-audits', id],
    queryFn: () => AuditLogService.getAuditLogs({ search: id }),
    enabled: !!id,
  })
  const linkedAudits = auditsRes?.data || []

  const { data: refundsRes, refetch: refetchRefunds } = useQuery({
    queryKey: ['financial', 'dispute-refunds', id],
    queryFn: () => RefundService.getRefunds(),
    enabled: !!id,
  })
  const linkedRefund = (refundsRes?.data || []).find((r) => r.disputeId === id)

  const handleRefresh = async () => {
    await Promise.allSettled([refetch(), refetchAudits()])
    setLastUpdated(formatFinanceTimestamp())
  }

  if (isLoading) {
    return (
      <PageWrapper className={FINANCE_PAGE_WRAPPER_CLASS}>
        <div className="flex items-center justify-center p-16 text-xs text-[#1F2B6D] dark:text-slate-300 font-semibold animate-pulse">
          Loading dispute details…
        </div>
      </PageWrapper>
    )
  }

  if (isError || !dispute) {
    return (
      <PageWrapper className={FINANCE_PAGE_WRAPPER_CLASS}>
        <FinanceSectionCard bodyClassName="p-12 text-center space-y-3">
          <ShieldAlert className="w-10 h-10 text-amber-500 mx-auto" />
          <h3 className="text-base font-bold text-[#1F2B6D] dark:text-white">
            Dispute Record Not Found
          </h3>
          <button
            type="button"
            onClick={() => navigate('/financial-operations/disputes')}
            className={FINANCE_OUTLINE_BTN_CLASS}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Disputes</span>
          </button>
        </FinanceSectionCard>
      </PageWrapper>
    )
  }

  const handleAssign = () => {
    assignDispute(
      { id: dispute.id, agentName: 'Support Agent A' },
      { onSuccess: () => void refetch() },
    )
  }

  const handleUpdateStatus = (newStatus: DisputeStatus) => {
    updateStatus(
      {
        id: dispute.id,
        status: newStatus,
        notes: 'Investigating fare telemetry and UPI transaction status.',
      },
      { onSuccess: () => void refetch() },
    )
  }

  const handleConfirmResolve = (payload: {
    resolutionType: DisputeResolutionType
    adjustmentAmount?: number
    notes: string
  }) => {
    resolveDispute(
      {
        id: dispute.id,
        resolutionType: payload.resolutionType,
        notes: payload.notes,
        adjustmentAmount: payload.adjustmentAmount,
      },
      {
        onSuccess: () => {
          setIsResolveModalOpen(false)
          setSuccessNotice({
            title: 'Dispute Resolved',
            message: `Dispute #${dispute.id} has been resolved as "${payload.resolutionType}".`,
          })
          void refetch()
        },
      },
    )
  }

  const handleConfirmClose = (notes: string) => {
    closeDispute(
      { id: dispute.id, notes },
      {
        onSuccess: () => {
          setIsCloseModalOpen(false)
          setSuccessNotice({
            title: 'Dispute Ticket Closed',
            message: `Dispute #${dispute.id} has been locked and closed.`,
          })
          void refetch()
        },
      },
    )
  }

  const tabs: FinanceTabItem[] = [
    { id: 'overview', label: 'Overview', icon: FileText },
    { id: 'ride', label: 'Ride Details', icon: Activity },
    { id: 'fare', label: 'Fare Comparison', icon: Scale },
    { id: 'payment', label: 'Payment Status', icon: CreditCard },
    { id: 'timeline', label: 'Timeline', icon: Clock, count: dispute.timeline.length },
    { id: 'audit', label: 'Audit Trail', icon: History, count: linkedAudits.length },
  ]

  return (
    <PageWrapper className={FINANCE_PAGE_WRAPPER_CLASS}>
      <FinancePageHeader
        title={`Dispute #${dispute.id}`}
        description="Investigate fare estimates vs. final charges, review uncollected cash claims, and resolve payment adjustments."
        backTo="/financial-operations/disputes"
        backTitle="Back to Disputes"
        badge={<DisputeStatusBadge status={dispute.status} />}
        lastUpdated={lastUpdated}
        onRefresh={handleRefresh}
        isRefreshing={isFetching}
        actions={
          <>
            {dispute.status === 'open' && (
              <button
                type="button"
                onClick={handleAssign}
                disabled={isAssigning}
                className={FINANCE_PRIMARY_BTN_CLASS}
              >
                <UserCheck className="w-4 h-4" />
                <span>{isAssigning ? 'Assigning…' : 'Assign to Me'}</span>
              </button>
            )}

            {dispute.status === 'assigned' && (
              <button
                type="button"
                onClick={() => handleUpdateStatus('investigating')}
                disabled={isUpdatingStatus}
                className="bg-amber-600 hover:bg-amber-700 active:scale-[0.98] text-white px-4 py-2 rounded-[10px] text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 shadow-sm transition cursor-pointer disabled:opacity-50"
              >
                <Clock className="w-4 h-4" />
                <span>Start Investigation</span>
              </button>
            )}

            {dispute.status === 'investigating' && (
              <button
                type="button"
                onClick={() => handleUpdateStatus('pending_approval')}
                disabled={isUpdatingStatus}
                className="bg-purple-600 hover:bg-purple-700 active:scale-[0.98] text-white px-4 py-2 rounded-[10px] text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 shadow-sm transition cursor-pointer disabled:opacity-50"
              >
                <Shield className="w-4 h-4" />
                <span>Request Approval</span>
              </button>
            )}

            {['assigned', 'investigating', 'pending_approval'].includes(dispute.status) && (
              <button
                type="button"
                onClick={() => setIsResolveModalOpen(true)}
                className="bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white px-4 py-2 rounded-[10px] text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 shadow-sm transition cursor-pointer"
              >
                <CheckCircle className="w-4 h-4" />
                <span>Resolve Dispute</span>
              </button>
            )}

            {dispute.status === 'resolved' && (
              <button
                type="button"
                onClick={() => setIsCloseModalOpen(true)}
                className={FINANCE_PRIMARY_BTN_CLASS}
              >
                <CheckCircle className="w-4 h-4" />
                <span>Close Ticket</span>
              </button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column (8 Cols) */}
        <div className="lg:col-span-8 space-y-4">
          <FinanceUnderlineTabs
            tabs={tabs}
            activeTab={activeTab}
            onChange={(next) => setActiveTab(next as DisputeTab)}
          />

          {activeTab === 'overview' && (
            <FinanceSectionCard
              title="Dispute Overview"
              subtitle="Incident justification, financial metrics, and submitter details."
              icon={<FileText className="w-[18px] h-[18px]" />}
              bodyClassName="p-4 sm:p-5 space-y-5"
            >
              <div className="space-y-1.5">
                <h4 className="text-xs font-bold text-[#1F2B6D] dark:text-white">
                  Dispute Incident Reason
                </h4>
                <p className="p-3.5 bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 rounded-xl leading-relaxed text-xs text-slate-700 dark:text-slate-200 font-medium">
                  &ldquo;{dispute.reason}&rdquo;
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FinanceSpecList>
                  <FinanceSpecRow
                    label="Dispute Type"
                    value={formatStatusLabel(dispute.type)}
                  />
                  <FinanceSpecRow
                    label="Disputed Amount"
                    value={`₹${dispute.amount.toFixed(2)}`}
                    valueClassName="font-mono"
                  />
                  <FinanceSpecRow
                    label="Requested Adjustment"
                    value={`₹${(dispute.requestedAmount || dispute.amount).toFixed(2)}`}
                    valueClassName="font-mono text-[#1F2B6D] dark:text-blue-400"
                  />
                </FinanceSpecList>

                <FinanceSpecList>
                  <FinanceSpecRow label="Rider / Passenger" value={dispute.riderName} />
                  <FinanceSpecRow label="Driver / Partner" value={dispute.driverName} />
                  <FinanceSpecRow
                    label="Logged At"
                    value={new Date(dispute.createdAt).toLocaleString('en-IN')}
                    valueClassName="font-mono"
                  />
                </FinanceSpecList>
              </div>
            </FinanceSectionCard>
          )}

          {activeTab === 'ride' && (
            <FinanceSectionCard
              title="Associated Ride Telemetry"
              subtitle="Parameters of the trip booking corresponding to this dispute."
              icon={<Activity className="w-[18px] h-[18px]" />}
              headerRight={
                ride && (
                  <button
                    type="button"
                    onClick={() => navigate(`/operations/ride-monitor/${ride.id}`)}
                    className={FINANCE_OUTLINE_BTN_CLASS}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>View Master Ride</span>
                  </button>
                )
              }
              bodyClassName="p-4 sm:p-5"
            >
              {ride ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FinanceSpecList>
                    <FinanceSpecRow
                      label="Ride ID"
                      value={`#${ride.id}`}
                      valueClassName="font-mono"
                    />
                    <FinanceSpecRow label="Pickup Location" value={ride.pickupLocation} />
                    <FinanceSpecRow label="Drop Location" value={ride.dropLocation} />
                  </FinanceSpecList>
                  <FinanceSpecList>
                    <FinanceSpecRow
                      label="Distance Travelled"
                      value={`${ride.distance} km`}
                      valueClassName="font-mono"
                    />
                    <FinanceSpecRow
                      label="Trip Duration"
                      value={`${ride.duration} mins`}
                      valueClassName="font-mono"
                    />
                    <FinanceSpecRow
                      label="Ride Status"
                      value={<FinanceStatusPill label={formatStatusLabel(ride.status)} tone="blue" />}
                    />
                  </FinanceSpecList>
                </div>
              ) : (
                <div className="text-slate-400 text-xs py-6 text-center">
                  No ride is linked to this dispute.
                </div>
              )}
            </FinanceSectionCard>
          )}

          {activeTab === 'fare' &&
            (ride ? (
              <FareComparisonCard ride={ride} />
            ) : (
              <FinanceSectionCard bodyClassName="p-8 text-center text-xs text-slate-400">
                Estimate-vs-final breakdown requires an associated ride record.
              </FinanceSectionCard>
            ))}

          {activeTab === 'payment' && (
            <FinanceSectionCard
              title="Transaction Payment Status"
              subtitle="Audit details for ride transaction collection and settlement."
              icon={<CreditCard className="w-[18px] h-[18px]" />}
              bodyClassName="p-4 sm:p-5"
            >
              {ride ? (
                <FinanceSpecList>
                  <FinanceSpecRow
                    label="Collection Status"
                    value={
                      <FinanceStatusPill
                        label={formatStatusLabel(ride.paymentStatus)}
                        tone={ride.paymentStatus === 'completed' ? 'emerald' : 'amber'}
                      />
                    }
                  />
                  <FinanceSpecRow
                    label="Settlement Status"
                    value={dispute.status === 'resolved' ? 'Resolved / Adjusted' : 'Pending Review'}
                  />
                  <FinanceSpecRow
                    label="Payment Method"
                    value={ride.paymentMethod.toUpperCase()}
                    valueClassName="font-mono"
                  />
                  <FinanceSpecRow
                    label="Transaction Reference"
                    value={`TXN-${ride.id.toUpperCase()}-890`}
                    valueClassName="font-mono"
                  />
                </FinanceSpecList>
              ) : (
                <div className="text-slate-400 text-xs py-6 text-center">
                  Payment records require a linked ride.
                </div>
              )}
            </FinanceSectionCard>
          )}

          {activeTab === 'timeline' && (
            <FinanceSectionCard
              title="Dispute Progression Timeline"
              subtitle="Chronological log of agent assignments, reviews, and resolutions."
              icon={<Clock className="w-[18px] h-[18px]" />}
              bodyClassName="p-4 sm:p-5"
            >
              <DisputeTimeline timeline={dispute.timeline} />
            </FinanceSectionCard>
          )}

          {activeTab === 'audit' && (
            <FinanceSectionCard
              title={`Audit Action Logs (${linkedAudits.length})`}
              subtitle={`Sensitive events captured for dispute #${dispute.id}.`}
              icon={<History className="w-[18px] h-[18px]" />}
              bodyClassName="p-4 sm:p-5"
            >
              {linkedAudits.length === 0 ? (
                <div className="text-slate-400 text-xs py-6 text-center">
                  No specific audit trail entries for this dispute.
                </div>
              ) : (
                <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 font-semibold text-slate-500 dark:text-slate-400">
                        <th className="p-3 text-center w-28">Time</th>
                        <th className="p-3 text-left w-36">Operator</th>
                        <th className="p-3 text-left">Action Details</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                      {linkedAudits.map((log: any) => (
                        <tr key={log.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                          <td className="p-3 text-center font-mono text-[11px] text-slate-400">
                            {new Date(log.timestamp).toLocaleTimeString('en-IN')}
                          </td>
                          <td className="p-3 font-bold text-[#1F2B6D] dark:text-white">
                            {log.actor}
                          </td>
                          <td className="p-3">
                            {log.action}.{' '}
                            <span className="text-slate-400 font-mono text-[11px]">{log.notes}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </FinanceSectionCard>
          )}
        </div>

        {/* Right Column (4 Cols): Status Tracker & Resolution */}
        <div className="lg:col-span-4 space-y-4">
          <FinanceSectionCard
            title="Dispute Status Tracker"
            subtitle="Assignment status and operational summary."
            icon={<Shield className="w-[18px] h-[18px]" />}
            bodyClassName="p-4 sm:p-5 space-y-4"
          >
            <FinanceSpecList>
              <FinanceSpecRow
                label="Ticket Status"
                value={<DisputeStatusBadge status={dispute.status} />}
              />
              <FinanceSpecRow
                label="Assigned Agent"
                value={
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold">
                    {dispute.assignedTo || 'Unassigned'}
                  </span>
                }
              />
              {dispute.assignedAt && (
                <FinanceSpecRow
                  label="Assigned At"
                  value={new Date(dispute.assignedAt).toLocaleTimeString('en-IN')}
                  valueClassName="font-mono"
                />
              )}
              <FinanceSpecRow
                label="Last Update"
                value={new Date(dispute.updatedAt).toLocaleTimeString('en-IN')}
                valueClassName="font-mono"
              />
            </FinanceSpecList>

            {dispute.resolutionType && (
              <div className="p-3.5 bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-900 rounded-xl space-y-2 text-xs">
                <p className="font-bold text-[#1F2B6D] dark:text-white">Resolution Details</p>
                <div className="flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Resolution:</span>
                  <strong className="text-emerald-600 dark:text-emerald-400">
                    {dispute.resolutionType}
                  </strong>
                </div>
                {dispute.adjustmentAmount !== undefined && (
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Adjustment:</span>
                    <strong className="font-mono text-[#1F2B6D] dark:text-white">
                      ₹{dispute.adjustmentAmount.toFixed(2)}
                    </strong>
                  </div>
                )}
                {dispute.resolutionNotes && (
                  <p className="text-slate-600 dark:text-slate-300 italic pt-1 border-t border-emerald-200/60 dark:border-emerald-900/50">
                    &ldquo;{dispute.resolutionNotes}&rdquo;
                  </p>
                )}
              </div>
            )}

            {dispute.status === 'resolved' && (
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                <p className="font-bold text-xs text-[#1F2B6D] dark:text-white">
                  Linked Refund Request
                </p>
                {linkedRefund ? (
                  <div className="p-3 bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 rounded-xl flex items-center justify-between gap-2">
                    <div className="space-y-0.5 text-xs">
                      <p className="font-bold text-[#1F2B6D] dark:text-white font-mono">
                        {linkedRefund.refundId}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Status:{' '}
                        <span className="font-bold text-emerald-600 dark:text-emerald-400 uppercase">
                          {linkedRefund.status}
                        </span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate(`/financial-operations/refunds/${linkedRefund.id}`)}
                      className={FINANCE_OUTLINE_BTN_CLASS}
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>View</span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      Create a refund request if a wallet credit or gateway reversal is required.
                    </p>
                    <button
                      type="button"
                      onClick={() => setIsCreateRefundOpen(true)}
                      className={`${FINANCE_PRIMARY_BTN_CLASS} w-full`}
                    >
                      <Plus className="w-4 h-4" />
                      <span>Create Refund Request</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </FinanceSectionCard>
        </div>
      </div>

      <ResolveDisputeModal
        isOpen={isResolveModalOpen}
        isSubmitting={isResolving}
        defaultAmount={dispute.requestedAmount || dispute.amount}
        onClose={() => setIsResolveModalOpen(false)}
        onConfirm={handleConfirmResolve}
      />

      <ResolutionModal
        isOpen={isCloseModalOpen}
        onCancel={() => setIsCloseModalOpen(false)}
        onConfirm={handleConfirmClose}
        title="Close Dispute Ticket"
        description="Verify you have logged all adjustments and resolution steps. Closing will lock this transaction record."
        confirmText="Close Dispute"
        loading={isClosing}
      />

      <CreateRefundModal
        isOpen={isCreateRefundOpen}
        initialRideId={dispute.rideId}
        initialDisputeId={dispute.id}
        initialSource="dispute"
        initialAmount={dispute.amount}
        initialReason={dispute.reason}
        onClose={() => setIsCreateRefundOpen(false)}
        onCreated={(created) => {
          setSuccessNotice({
            title: 'Refund Request Created',
            message: `Refund${created?.refundId ? ` #${created.refundId}` : ''} linked to Dispute #${dispute.id} has been submitted.`,
          })
          void Promise.allSettled([refetch(), refetchRefunds()])
        }}
      />

      <SuccessModal
        isOpen={Boolean(successNotice)}
        onClose={() => setSuccessNotice(null)}
        title={successNotice?.title}
        message={successNotice?.message}
        primaryButtonText="Continue"
        onPrimaryAction={() => setSuccessNotice(null)}
      />
    </PageWrapper>
  )
}

export default DisputeDetailsPage
