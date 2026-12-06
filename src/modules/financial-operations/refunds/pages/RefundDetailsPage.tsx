import React, { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useAuthStore } from '@/store/auth.store'
import { hasPermission } from '@/infrastructure/permissions'
import { useRefund, useStartRefundReview } from '../hooks'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { SuccessModal } from '@/shared/components/SuccessModal'
import {
  RefundStatusBadge,
  RefundTimeline,
  RefundSummaryCard,
  RefundApprovalPanel,
  RefundFinancialBreakdown,
  RefundAmountCard,
  RefundReviewModal,
  RefundProcessModal,
} from '../components'
import { useQuery } from '@tanstack/react-query'
import { OperationsService } from '@/modules/operations/services'
import { FinancialService } from '@/modules/financial-operations/services'
import { AuditLogService } from '@/modules/audit-log/services'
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
  Clock,
  CreditCard,
  DollarSign,
  Eye,
  FileText,
  History,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react'

type RefundTab = 'overview' | 'ride' | 'dispute' | 'financials' | 'timeline' | 'audit'

export const RefundDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const canProcessRefunds =
    hasPermission(user, 'finance:execute') || hasPermission(user, 'refunds:process_any')
  const [activeTab, setActiveTab] = useState<RefundTab>('overview')
  const [lastUpdated, setLastUpdated] = useState(() => formatFinanceTimestamp())
  const [isReviewOpen, setIsReviewOpen] = useState(false)
  const [isProcessOpen, setIsProcessOpen] = useState(false)
  const [actionError, setActionError] = useState('')
  const [successNotice, setSuccessNotice] = useState<{ title: string; message: string } | null>(
    null,
  )

  const { data: request, isLoading, isFetching, isError, refetch } = useRefund(id || '')
  const { mutate: startReview, isPending: isStartingReview } = useStartRefundReview()

  const rideId = request?.rideId || ''
  const { data: ride, isError: isRideError } = useQuery({
    queryKey: ['financial', 'refund-ride-details', rideId],
    queryFn: () => OperationsService.getRideById(rideId),
    enabled: !!rideId,
  })

  const disputeId = request?.disputeId || ''
  const { data: dispute, isError: isDisputeError } = useQuery({
    queryKey: ['financial', 'refund-dispute-details', disputeId],
    queryFn: () => FinancialService.getDisputeById(disputeId),
    enabled: !!disputeId,
  })

  const {
    data: auditsRes,
    isError: isAuditsError,
    refetch: refetchAudits,
  } = useQuery({
    queryKey: ['financial', 'refund-audits', id],
    queryFn: () => AuditLogService.getAuditLogs({ search: id }),
    enabled: !!id,
  })
  const linkedAudits = auditsRes?.data || []

  const handleRefresh = async () => {
    await Promise.allSettled([refetch(), refetchAudits()])
    setLastUpdated(formatFinanceTimestamp())
  }

  if (isLoading) {
    return (
      <PageWrapper className={FINANCE_PAGE_WRAPPER_CLASS}>
        <div className="flex items-center justify-center p-16 text-xs text-[#1F2B6D] dark:text-slate-300 font-semibold animate-pulse">
          Loading refund request details…
        </div>
      </PageWrapper>
    )
  }

  if (isError || !request) {
    return (
      <PageWrapper className={FINANCE_PAGE_WRAPPER_CLASS}>
        <FinanceSectionCard bodyClassName="p-12 text-center space-y-3">
          <ShieldAlert className="w-10 h-10 text-amber-500 mx-auto" />
          <h3 className="text-base font-bold text-[#1F2B6D] dark:text-white">
            Refund Request Not Found
          </h3>
          <button
            type="button"
            onClick={() => navigate('/financial-operations/refunds')}
            className={FINANCE_OUTLINE_BTN_CLASS}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Refunds</span>
          </button>
        </FinanceSectionCard>
      </PageWrapper>
    )
  }

  const handleStartReview = () => {
    setActionError('')
    startReview(
      { id: request.id },
      {
        onSuccess: () => {
          void refetch()
          setIsReviewOpen(true)
        },
        onError: (err) => {
          const maybe = err as {
            response?: { data?: { error?: { message?: string }; message?: string } }
            message?: string
          }
          setActionError(
            maybe?.response?.data?.error?.message ||
              maybe?.response?.data?.message ||
              (err instanceof Error ? err.message : 'Failed to start review.'),
          )
        },
      },
    )
  }

  const tabs: FinanceTabItem[] = [
    { id: 'overview', label: 'Overview', icon: FileText },
    ...(request.rideId ? [{ id: 'ride', label: 'Ride Details', icon: Activity }] : []),
    ...(request.disputeId ? [{ id: 'dispute', label: 'Dispute Context', icon: ShieldAlert }] : []),
    { id: 'financials', label: 'Financials', icon: DollarSign },
    { id: 'timeline', label: 'Timeline', icon: Clock, count: request.timeline.length },
    { id: 'audit', label: 'Audit Trail', icon: History, count: linkedAudits.length },
  ]

  return (
    <PageWrapper className={FINANCE_PAGE_WRAPPER_CLASS}>
      <FinancePageHeader
        title={`Refund #${request.refundId}`}
        description={
          request.rideId
            ? 'Review ride-linked refund approval, workflow history, and gateway status.'
            : 'Verify driver commission recharge or subscription plan reversal and Razorpay refund settlement.'
        }
        backTo="/financial-operations/refunds"
        backTitle="Back to Refunds"
        badge={<RefundStatusBadge status={request.status} />}
        lastUpdated={lastUpdated}
        onRefresh={handleRefresh}
        isRefreshing={isFetching}
        actions={
          <>
            {canProcessRefunds && request.status === 'requested' && (
              <button
                type="button"
                onClick={handleStartReview}
                disabled={isStartingReview}
                className={FINANCE_PRIMARY_BTN_CLASS}
              >
                <Clock className="w-4 h-4" />
                <span>{isStartingReview ? 'Starting…' : 'Start Review'}</span>
              </button>
            )}

            {canProcessRefunds && request.status === 'under_review' && (
              <button
                type="button"
                onClick={() => setIsReviewOpen(true)}
                className="bg-amber-600 hover:bg-amber-700 active:scale-[0.98] text-white px-4 py-2 rounded-[10px] text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 shadow-sm transition cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Submit Approval Decision</span>
              </button>
            )}

            {canProcessRefunds && ['approved', 'processing', 'failed'].includes(request.status) && (
              <button
                type="button"
                onClick={() => setIsProcessOpen(true)}
                className="bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white px-4 py-2 rounded-[10px] text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 shadow-sm transition cursor-pointer"
              >
                <CreditCard className="w-4 h-4" />
                <span>
                  {request.status === 'failed' ? 'Retry Gateway Refund' : 'Process Gateway Refund'}
                </span>
              </button>
            )}
          </>
        }
      />

      {actionError && (
        <div
          role="alert"
          className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-xs font-semibold text-rose-700 dark:text-rose-300"
        >
          {actionError}
        </div>
      )}

      <RefundAmountCard
        requestedAmount={request.requestedAmount}
        approvedAmount={request.approvedAmount}
        status={request.status}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 space-y-4">
          <FinanceUnderlineTabs
            tabs={tabs}
            activeTab={activeTab}
            onChange={(next) => setActiveTab(next as RefundTab)}
          />

          {activeTab === 'overview' && (
            <FinanceSectionCard
              title="Refund Request Overview"
              subtitle="Justification notes, refund parameters, and processing tier."
              icon={<FileText className="w-[18px] h-[18px]" />}
              bodyClassName="p-4 sm:p-5 space-y-5"
            >
              <div className="space-y-1.5">
                <h4 className="text-xs font-bold text-[#1F2B6D] dark:text-white">
                  Refund Justification Reason
                </h4>
                <p className="p-3.5 bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 rounded-xl leading-relaxed text-xs text-slate-700 dark:text-slate-200 font-medium">
                  &ldquo;{request.reason}&rdquo;
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FinanceSpecList>
                  <FinanceSpecRow
                    label="Refund Type"
                    value={formatStatusLabel(request.refundType)}
                  />
                  <FinanceSpecRow
                    label="Requested Amount"
                    value={`₹${request.requestedAmount.toFixed(2)}`}
                    valueClassName="font-mono"
                  />
                  {request.approvedAmount !== undefined && (
                    <FinanceSpecRow
                      label="Approved Amount"
                      value={`₹${request.approvedAmount.toFixed(2)}`}
                      valueClassName="font-mono text-emerald-600 dark:text-emerald-400"
                    />
                  )}
                </FinanceSpecList>

                <FinanceSpecList>
                  <FinanceSpecRow
                    label={request.rideId ? 'Rider / Passenger' : 'Account Holder'}
                    value={request.accountHolderName || request.riderName}
                  />
                  {request.driverId && (
                    <FinanceSpecRow
                      label="Driver Partner"
                      value={
                        <button
                          type="button"
                          onClick={() =>
                            navigate(`/financial-operations/driver-statement/${request.driverId}`)
                          }
                          className="font-mono font-bold text-[#1F2B6D] dark:text-blue-400 hover:underline cursor-pointer"
                        >
                          {request.driverCode || request.driverId} → Statement
                        </button>
                      }
                    />
                  )}
                  {request.transactionId && (
                    <FinanceSpecRow
                      label="Gateway Transaction"
                      value={
                        <button
                          type="button"
                          onClick={() =>
                            navigate(`/financial-operations/transactions/${request.transactionId}`)
                          }
                          className="font-mono font-bold text-[#1F2B6D] dark:text-blue-400 hover:underline cursor-pointer"
                        >
                          {request.gatewayTxnId || request.transactionId}
                        </button>
                      }
                    />
                  )}
                  {request.purpose && (
                    <FinanceSpecRow
                      label="Payment Purpose"
                      value={formatStatusLabel(request.purpose)}
                    />
                  )}
                  <FinanceSpecRow
                    label="Approval Level"
                    value={request.approvalLevel ? `${request.approvalLevel.toUpperCase()} tier` : '—'}
                    valueClassName="font-mono"
                  />
                  <FinanceSpecRow
                    label="Origin Source"
                    value={request.refundSource ? formatStatusLabel(request.refundSource) : '—'}
                  />
                </FinanceSpecList>
              </div>
            </FinanceSectionCard>
          )}

          {activeTab === 'ride' && (
            <FinanceSectionCard
              title="Associated Ride"
              subtitle="Trip booking parameters corresponding to this refund claim."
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
                      label="Payment Status"
                      value={
                        <FinanceStatusPill
                          label={formatStatusLabel(ride.paymentStatus)}
                          tone={ride.paymentStatus === 'completed' ? 'emerald' : 'amber'}
                        />
                      }
                    />
                  </FinanceSpecList>
                </div>
              ) : isRideError ? (
                <div className="text-rose-500 text-xs py-6 text-center">
                  Failed to load linked ride details.
                </div>
              ) : (
                <div className="text-slate-400 text-xs py-6 text-center">No ride is linked.</div>
              )}
            </FinanceSectionCard>
          )}

          {activeTab === 'dispute' && (
            <FinanceSectionCard
              title="Linked Dispute Ticket"
              subtitle="Underlying payment dispute corresponding to this refund."
              icon={<ShieldAlert className="w-[18px] h-[18px]" />}
              headerRight={
                dispute && (
                  <button
                    type="button"
                    onClick={() => navigate(`/financial-operations/disputes/${dispute.id}`)}
                    className={FINANCE_OUTLINE_BTN_CLASS}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>View Dispute Ticket</span>
                  </button>
                )
              }
              bodyClassName="p-4 sm:p-5"
            >
              {dispute ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FinanceSpecList>
                    <FinanceSpecRow
                      label="Dispute ID"
                      value={`#${dispute.id}`}
                      valueClassName="font-mono"
                    />
                    <FinanceSpecRow
                      label="Dispute Status"
                      value={formatStatusLabel(dispute.status)}
                    />
                    <FinanceSpecRow
                      label="Dispute Type"
                      value={formatStatusLabel(dispute.type)}
                    />
                  </FinanceSpecList>
                  <FinanceSpecList>
                    <FinanceSpecRow
                      label="Disputed Amount"
                      value={`₹${dispute.amount.toFixed(2)}`}
                      valueClassName="font-mono"
                    />
                    <FinanceSpecRow label="Reason Summary" value={dispute.reason} />
                  </FinanceSpecList>
                </div>
              ) : isDisputeError ? (
                <div className="text-rose-500 text-xs py-6 text-center">
                  Failed to load associated payment dispute ticket.
                </div>
              ) : (
                <div className="text-slate-400 text-xs py-6 text-center">
                  No associated payment dispute ticket.
                </div>
              )}
            </FinanceSectionCard>
          )}

          {activeTab === 'financials' && (
            <RefundFinancialBreakdown request={request} ride={ride} />
          )}

          {activeTab === 'timeline' && (
            <FinanceSectionCard
              title="Refund Progression Timeline"
              subtitle="Audit timeline from request submission through settlement completion."
              icon={<Clock className="w-[18px] h-[18px]" />}
              bodyClassName="p-4 sm:p-5"
            >
              <RefundTimeline timeline={request.timeline} />
            </FinanceSectionCard>
          )}

          {activeTab === 'audit' && (
            <FinanceSectionCard
              title={`Audit Action Logs (${linkedAudits.length})`}
              subtitle={`Sensitive events captured for refund #${request.id}.`}
              icon={<History className="w-[18px] h-[18px]" />}
              bodyClassName="p-4 sm:p-5"
            >
              {isAuditsError ? (
                <div className="text-rose-500 text-xs py-6 text-center">
                  Failed to load audit trail entries.
                </div>
              ) : linkedAudits.length === 0 ? (
                <div className="text-slate-400 text-xs py-6 text-center">
                  No specific audit trail entries for this refund request.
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

        <div className="lg:col-span-4 space-y-4">
          <RefundSummaryCard request={request} />
          <RefundApprovalPanel request={request} />
        </div>
      </div>

      <RefundReviewModal
        request={isReviewOpen ? request : null}
        onClose={() => setIsReviewOpen(false)}
        onCompleted={(outcome) => {
          setSuccessNotice({
            title: outcome === 'approved' ? 'Refund Approved' : 'Refund Rejected',
            message: `Refund #${request.refundId} has been ${outcome === 'approved' ? 'approved and queued for gateway dispatch' : 'rejected'}.`,
          })
          void handleRefresh()
        }}
      />

      <RefundProcessModal
        request={isProcessOpen ? request : null}
        onClose={() => setIsProcessOpen(false)}
        onProcessingStarted={() => void handleRefresh()}
        onCompleted={() => {
          setSuccessNotice({
            title: 'Refund Settlement Completed',
            message: `Refund #${request.refundId} has been marked Completed.`,
          })
          void handleRefresh()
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

export default RefundDetailsPage
