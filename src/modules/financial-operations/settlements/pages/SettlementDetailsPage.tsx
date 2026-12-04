import React, { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useAuthStore } from '@/store/auth.store'
import { hasPermission } from '@/infrastructure/permissions'
import { useSettlement, useUpdateSettlementStatus } from '../hooks'
import { useTransactions, useFinanceAuditLogs } from '../../transactions/hooks'
import {
  SettlementStatusBadge,
  SettlementSummaryCard,
  DriverPayoutCard,
  SettlementTimeline,
} from '../components'
import { ConfirmPayoutModal, FailPayoutModal, InitiatePayoutModal } from '../../payouts'
import type { DriverSettlement } from '../types'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { ConfirmationModal } from '@/shared/components/ConfirmationModal'
import { InfoCard, InfoCardGrid } from '@/shared/components/InfoCard'
import { PageLoader } from '@/shared/components/loaders'
import { SuccessModal } from '@/shared/components/SuccessModal'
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
  type FinanceTabItem,
} from '../../components'
import {
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Clock,
  CreditCard,
  DollarSign,
  FileText,
  History,
  Landmark,
  Play,
  SlidersHorizontal,
  TrendingDown,
  TrendingUp,
  Users,
} from 'lucide-react'

type Tab = 'overview' | 'drivers' | 'transactions' | 'adjustments' | 'timeline' | 'audit'

export const SettlementDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const canExecuteSettlements = hasPermission(user, 'finance:execute')
  const canExecutePayouts =
    hasPermission(user, 'finance:execute') || hasPermission(user, 'payouts:execute')
  const [activeTab, setActiveTab] = useState<Tab>('overview')
  const [lastUpdated, setLastUpdated] = useState(() => formatFinanceTimestamp())
  const [pendingStatus, setPendingStatus] = useState<'pending' | 'processing' | 'completed' | null>(
    null,
  )
  const [completedStatus, setCompletedStatus] = useState<string | null>(null)
  const [statusError, setStatusError] = useState<string | null>(null)
  const [initiateTarget, setInitiateTarget] = useState<{
    driverId: string
    driverName: string
    settlementId: string
    bankAccountId?: string
    bankLabel?: string
    amount: number
  } | null>(null)
  const [confirmTarget, setConfirmTarget] = useState<{
    id: string
    driverName: string
    amount: number
    bankLabel?: string
  } | null>(null)
  const [failTarget, setFailTarget] = useState<{
    id: string
    driverName: string
    amount: number
  } | null>(null)

  const { data: batch, isLoading, isFetching, isError: isBatchError, refetch } = useSettlement(id!)
  const updateStatus = useUpdateSettlementStatus()

  const periodFrom = batch?.periodStart
    ? new Date(`${batch.periodStart}T00:00:00.000`).toISOString()
    : undefined
  const periodTo = batch?.periodEnd
    ? new Date(`${batch.periodEnd}T23:59:59.999`).toISOString()
    : undefined

  const {
    data: periodTxnsRes,
    isLoading: isTxnsLoading,
    isError: isTxnsError,
    refetch: refetchTxns,
  } = useTransactions({
    from: periodFrom,
    to: periodTo,
    limit: 20,
  })
  const {
    data: batchAuditsRes,
    isLoading: isAuditsLoading,
    isError: isAuditsError,
    refetch: refetchAudits,
  } = useFinanceAuditLogs({
    module: 'settlements',
    search: batch?.batchNumber,
    limit: 20,
  })
  const periodTxns = periodTxnsRes?.data ?? []
  const batchAudits = batchAuditsRes?.data ?? []

  const handleRefresh = async () => {
    await refetch()
    setLastUpdated(formatFinanceTimestamp())
  }

  if (isLoading) {
    return (
      <div className="flex justify-center py-32">
        <PageLoader />
      </div>
    )
  }

  if (isBatchError) {
    return (
      <PageWrapper className={FINANCE_PAGE_WRAPPER_CLASS}>
        <FinanceSectionCard bodyClassName="p-12 text-center space-y-3">
          <Landmark className="w-10 h-10 text-rose-500 mx-auto" />
          <h3 className="text-base font-bold text-[#1F2B6D] dark:text-white">
            Failed to Load Settlement Batch
          </h3>
          <div className="flex justify-center gap-2">
            <button
              type="button"
              onClick={() => void refetch()}
              className={FINANCE_PRIMARY_BTN_CLASS}
            >
              Retry
            </button>
            <button
              type="button"
              onClick={() => navigate('/financial-operations/settlements')}
              className={FINANCE_OUTLINE_BTN_CLASS}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Settlements</span>
            </button>
          </div>
        </FinanceSectionCard>
      </PageWrapper>
    )
  }

  if (!batch) {
    return (
      <PageWrapper className={FINANCE_PAGE_WRAPPER_CLASS}>
        <FinanceSectionCard bodyClassName="p-12 text-center space-y-3">
          <Landmark className="w-10 h-10 text-amber-500 mx-auto" />
          <h3 className="text-base font-bold text-[#1F2B6D] dark:text-white">
            Settlement Batch Not Found
          </h3>
          <button
            type="button"
            onClick={() => navigate('/financial-operations/settlements')}
            className={FINANCE_OUTLINE_BTN_CLASS}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Settlements</span>
          </button>
        </FinanceSectionCard>
      </PageWrapper>
    )
  }

  const handleConfirmStatusChange = () => {
    if (!pendingStatus) return
    const next = pendingStatus
    setStatusError(null)
    updateStatus.mutate(
      { id: batch.id, status: next },
      {
        onSuccess: () => {
          setPendingStatus(null)
          setCompletedStatus(next)
          void refetch()
        },
        onError: (err) => {
          setPendingStatus(null)
          setStatusError(
            err instanceof Error ? err.message : 'Failed to update settlement status.',
          )
        },
      },
    )
  }

  const tabs: FinanceTabItem[] = [
    { id: 'overview', label: 'Overview', icon: FileText },
    { id: 'drivers', label: 'Drivers', icon: Users, count: batch.totalDrivers },
    { id: 'transactions', label: 'Transactions', icon: CreditCard },
    { id: 'adjustments', label: 'Adjustments', icon: SlidersHorizontal, count: batch.adjustments.length },
    { id: 'timeline', label: 'Timeline', icon: Clock, count: batch.timeline.length },
    { id: 'audit', label: 'Audit Trail', icon: History },
  ]

  return (
    <PageWrapper className={FINANCE_PAGE_WRAPPER_CLASS}>
      <FinancePageHeader
        title={batch.batchNumber}
        description={`Settlement period: ${batch.periodStart} → ${batch.periodEnd}`}
        backTo="/financial-operations/settlements"
        backTitle="Back to Settlements"
        badge={<SettlementStatusBadge status={batch.status} />}
        lastUpdated={lastUpdated}
        onRefresh={handleRefresh}
        isRefreshing={isFetching}
        actions={
          <>
            <button
              type="button"
              onClick={() => navigate('/financial-operations/settlements')}
              className={FINANCE_OUTLINE_BTN_CLASS}
            >
              <ArrowLeft className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
              <span>Back</span>
            </button>
            {canExecuteSettlements && batch.status === 'draft' && (
              <button
                type="button"
                onClick={() => setPendingStatus('pending')}
                disabled={updateStatus.isPending}
                className={FINANCE_PRIMARY_BTN_CLASS}
              >
                <ChevronRight className="w-4 h-4" />
                <span>Submit for Approval</span>
              </button>
            )}
            {canExecuteSettlements && batch.status === 'pending' && (
              <button
                type="button"
                onClick={() => setPendingStatus('processing')}
                disabled={updateStatus.isPending}
                className={FINANCE_PRIMARY_BTN_CLASS}
              >
                <Play className="w-4 h-4" />
                <span>Start Processing</span>
              </button>
            )}
            {canExecuteSettlements && batch.status === 'processing' && (
              <button
                type="button"
                onClick={() => setPendingStatus('completed')}
                disabled={updateStatus.isPending}
                className="bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white px-4 py-2 rounded-[10px] text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 shadow-sm transition cursor-pointer disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Mark Completed</span>
              </button>
            )}
          </>
        }
      />

      {statusError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 px-4 py-3 text-xs font-semibold text-rose-700 dark:text-rose-300"
        >
          {statusError}
        </div>
      )}

      <InfoCardGrid cols={5} className="gap-3.5 w-full min-w-0">
        <InfoCard
          label="Gross Earnings"
          value={`₹${batch.totalGrossAmount.toLocaleString('en-IN')}`}
          icon={DollarSign}
          variant="blue"
          subtitle={`${batch.totalDrivers} driver partners`}
        />
        <InfoCard
          label="Commission Deducted"
          value={`-₹${batch.totalCommission.toLocaleString('en-IN')}`}
          icon={TrendingDown}
          variant="blue"
          subtitle="Platform fee recovery"
        />
        <InfoCard
          label="Refund Adjustments"
          value={`-₹${batch.totalRefundAdjustments.toLocaleString('en-IN')}`}
          icon={SlidersHorizontal}
          variant="blue"
          subtitle="Reversal deductions"
        />
        <InfoCard
          label="Bonuses & Incentives"
          value={`+₹${batch.totalBonuses.toLocaleString('en-IN')}`}
          icon={TrendingUp}
          variant="blue"
          subtitle="Driver reward credits"
        />
        <InfoCard
          label="Net Driver Payable"
          value={`₹${batch.totalNetPayable.toLocaleString('en-IN')}`}
          icon={Landmark}
          variant="blue"
          subtitle="Total batch payout"
        />
      </InfoCardGrid>

      <FinanceUnderlineTabs
        tabs={tabs}
        activeTab={activeTab}
        onChange={(next) => setActiveTab(next as Tab)}
      />

      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-4">
            <SettlementSummaryCard batch={batch} />
          </div>
          <div className="lg:col-span-8">
            <FinanceSectionCard
              title="Financial Reconciliation Summary"
              subtitle="Consolidated earnings, deductions, bonuses, and net disbursement."
              icon={<Landmark className="w-[18px] h-[18px]" />}
              bodyClassName="p-4 sm:p-5"
            >
              <FinanceSpecList>
                <FinanceSpecRow
                  label="Total Gross Earnings"
                  value={`₹${batch.totalGrossAmount.toLocaleString('en-IN')}`}
                  valueClassName="font-mono"
                />
                <FinanceSpecRow
                  label="Platform Commission Deducted"
                  value={`-₹${batch.totalCommission.toLocaleString('en-IN')}`}
                  valueClassName="font-mono text-rose-600 dark:text-rose-400"
                />
                <FinanceSpecRow
                  label="Refund Adjustments"
                  value={`-₹${batch.totalRefundAdjustments.toLocaleString('en-IN')}`}
                  valueClassName="font-mono text-amber-600 dark:text-amber-400"
                />
                <FinanceSpecRow
                  label="Penalties Applied"
                  value={`-₹${batch.totalPenalties.toLocaleString('en-IN')}`}
                  valueClassName="font-mono text-rose-600 dark:text-rose-400"
                />
                <FinanceSpecRow
                  label="Bonuses & Incentives"
                  value={`+₹${batch.totalBonuses.toLocaleString('en-IN')}`}
                  valueClassName="font-mono text-emerald-600 dark:text-emerald-400"
                />
                <FinanceSpecRow
                  highlight
                  label="Net Driver Payable"
                  value={`₹${batch.totalNetPayable.toLocaleString('en-IN')}`}
                  valueClassName="font-mono text-[#1F2B6D] dark:text-blue-400 text-sm"
                />
              </FinanceSpecList>
            </FinanceSectionCard>
          </div>
        </div>
      )}

      {activeTab === 'drivers' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {batch.drivers.map((d: DriverSettlement) => {
              const bankLabel = d.bankAccount
                ? `${d.bankAccount.bankName} ••••${d.bankAccount.last4 ?? 'XXXX'} (${d.bankAccount.ifscCode})`
                : undefined
              return (
                <DriverPayoutCard
                  key={d.driverId}
                  driver={d}
                  onViewLedger={(dId) => navigate(`/financial-operations/settlements/drivers/${dId}`)}
                  onInitiatePayout={
                    canExecutePayouts
                      ? (drv) => {
                          if (!drv.settlementId) return
                          setInitiateTarget({
                            driverId: drv.driverId,
                            driverName: drv.driverName,
                            settlementId: drv.settlementId,
                            ...(drv.bankAccount?.id ? { bankAccountId: drv.bankAccount.id } : {}),
                            ...(bankLabel ? { bankLabel } : {}),
                            amount: drv.netPayable,
                          })
                        }
                      : undefined
                  }
                  onConfirmPayout={
                    canExecutePayouts
                      ? (drv) => {
                          if (!drv.payout) return
                          setConfirmTarget({
                            id: drv.payout.id,
                            driverName: drv.driverName,
                            amount: drv.payout.amount,
                            ...(bankLabel ? { bankLabel } : {}),
                          })
                        }
                      : undefined
                  }
                  onFailPayout={
                    canExecutePayouts
                      ? (drv) => {
                          if (!drv.payout) return
                          setFailTarget({
                            id: drv.payout.id,
                            driverName: drv.driverName,
                            amount: drv.payout.amount,
                          })
                        }
                      : undefined
                  }
                />
              )
            })}
          </div>
        </div>
      )}

      {activeTab === 'transactions' && (
        <FinanceSectionCard
          title={`Reconciled Period Transactions (${periodTxnsRes?.meta?.totalCount ?? periodTxns.length})`}
          subtitle={`Ledger captures recorded between ${batch.periodStart} and ${batch.periodEnd}.`}
          icon={<CreditCard className="w-[18px] h-[18px]" />}
          bodyClassName="p-4 sm:p-5"
        >
          {isTxnsLoading ? (
            <div className="py-8 text-center text-xs text-slate-400">Loading transactions...</div>
          ) : isTxnsError ? (
            <div className="py-8 text-center space-y-2 text-xs text-rose-600 dark:text-rose-400">
              <p>Failed to load period transactions.</p>
              <button
                type="button"
                onClick={() => void refetchTxns()}
                className={FINANCE_OUTLINE_BTN_CLASS}
              >
                Retry
              </button>
            </div>
          ) : periodTxns.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              <CreditCard className="h-8 w-8 mx-auto mb-2 opacity-40 text-slate-500" />
              <p>No ledger transactions found in this settlement period.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {periodTxns.map((txn) => (
                <div
                  key={txn.id}
                  onClick={() => navigate(`/financial-operations/transactions/${txn.id}`)}
                  className="flex items-center justify-between gap-4 py-2.5 px-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer transition"
                >
                  <div className="min-w-0">
                    <p className="font-mono text-xs font-bold text-[#1F2B6D] dark:text-blue-400">
                      {txn.transactionId}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {txn.type} · {txn.paymentGateway || '—'} ·{' '}
                      {new Date(txn.createdAt).toLocaleString('en-IN')}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <FinanceStatusPill
                      label={txn.status.replace(/_/g, ' ')}
                      tone={
                        txn.status === 'captured'
                          ? 'emerald'
                          : txn.status === 'failed'
                            ? 'rose'
                            : 'slate'
                      }
                    />
                    <span className="font-mono text-xs font-bold text-slate-800 dark:text-slate-100">
                      ₹{txn.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </FinanceSectionCard>
      )}

      {activeTab === 'adjustments' && (
        <FinanceSectionCard
          title={`Manual Adjustments (${batch.adjustments.length})`}
          subtitle="Supplementary additions or deductions applied to this batch."
          icon={<SlidersHorizontal className="w-[18px] h-[18px]" />}
          bodyClassName="p-4 sm:p-5"
        >
          {batch.adjustments.length === 0 ? (
            <div className="text-center py-8 text-slate-400 text-xs">
              <SlidersHorizontal className="h-9 w-9 mx-auto mb-2.5 opacity-40" />
              <p className="text-sm font-bold text-[#1F2B6D] dark:text-white">
                No Manual Adjustments
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                No supplementary additions or deductions have been applied to this batch.
              </p>
            </div>
          ) : (
            <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-left">
                    {['Driver', 'Type', 'Reason', 'Amount', 'Applied At'].map((h) => (
                      <th
                        key={h}
                        className="px-4 py-2.5 font-semibold text-slate-500 dark:text-slate-400"
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {batch.adjustments.map((adj) => (
                    <tr key={adj.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                      <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                        {adj.driverName}
                      </td>
                      <td className="px-4 py-3">
                        <FinanceStatusPill
                          label={adj.type === 'addition' ? 'Addition' : 'Deduction'}
                          tone={adj.type === 'addition' ? 'emerald' : 'rose'}
                        />
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{adj.reason}</td>
                      <td className="px-4 py-3 font-mono font-bold text-slate-900 dark:text-white">
                        ₹{adj.amount.toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-3 text-slate-500 font-mono text-[11px]">
                        {new Date(adj.appliedAt).toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </FinanceSectionCard>
      )}

      {activeTab === 'timeline' && (
        <FinanceSectionCard
          title="Settlement Batch Timeline"
          subtitle="Chronological log of batch creation, approvals, and payouts."
          icon={<Clock className="w-[18px] h-[18px]" />}
          bodyClassName="p-4 sm:p-5"
        >
          <SettlementTimeline events={batch.timeline} />
        </FinanceSectionCard>
      )}

      {activeTab === 'audit' && (
        <FinanceSectionCard
          title={`Settlement Audit Logs (${batchAuditsRes?.meta?.totalCount ?? batchAudits.length})`}
          subtitle="Compliance trail for batch state changes and payout actions."
          icon={<History className="w-[18px] h-[18px]" />}
          bodyClassName="p-4 sm:p-5"
        >
          {isAuditsLoading ? (
            <div className="py-8 text-center text-xs text-slate-400">Loading audit logs...</div>
          ) : isAuditsError ? (
            <div className="py-8 text-center space-y-2 text-xs text-rose-600 dark:text-rose-400">
              <p>Failed to load settlement audit trail.</p>
              <button
                type="button"
                onClick={() => void refetchAudits()}
                className={FINANCE_OUTLINE_BTN_CLASS}
              >
                Retry
              </button>
            </div>
          ) : batchAudits.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              <FileText className="h-8 w-8 mx-auto mb-2 opacity-40 text-slate-500" />
              <p>No audit log entries recorded for {batch.batchNumber} yet.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {batchAudits.map((log) => (
                <div key={log.id} className="flex justify-between items-start gap-4 py-3 first:pt-0 last:pb-0">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <FinanceStatusPill
                        label={log.severity}
                        tone={
                          log.severity === 'critical'
                            ? 'rose'
                            : log.severity === 'warning'
                              ? 'amber'
                              : 'blue'
                        }
                      />
                      <span className="font-bold text-xs text-[#1F2B6D] dark:text-white">
                        {log.action.replace(/_/g, ' ')}
                      </span>
                    </div>
                    {log.notes && (
                      <p className="text-xs text-slate-600 dark:text-slate-300">{log.notes}</p>
                    )}
                    <p className="text-[11px] text-slate-400 font-mono">
                      Operator: {log.user}
                      {log.ipAddress ? ` · IP: ${log.ipAddress}` : ''}
                    </p>
                  </div>
                  <span className="font-mono text-[11px] text-slate-400 whitespace-nowrap">
                    {new Date(log.createdAt).toLocaleString('en-IN')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </FinanceSectionCard>
      )}

      <ConfirmationModal
        isOpen={Boolean(pendingStatus)}
        onCancel={() => setPendingStatus(null)}
        onConfirm={handleConfirmStatusChange}
        loading={updateStatus.isPending}
        title={
          pendingStatus === 'completed'
            ? 'Complete Settlement Batch'
            : pendingStatus === 'processing'
              ? 'Start Batch Processing'
              : 'Submit Batch for Approval'
        }
        itemName={batch.batchNumber}
        description={
          <span>
            Confirm transitioning this settlement batch to{' '}
            <strong className="uppercase">{pendingStatus}</strong> status.
          </span>
        }
        confirmText="Confirm Transition"
        variant={pendingStatus === 'completed' ? 'warning' : 'info'}
      />

      <SuccessModal
        isOpen={Boolean(completedStatus)}
        onClose={() => setCompletedStatus(null)}
        title="Settlement Status Updated"
        message={`Batch ${batch.batchNumber} has been updated to ${completedStatus?.toUpperCase()} status.`}
        primaryButtonText="Continue"
        onPrimaryAction={() => setCompletedStatus(null)}
      />

      <InitiatePayoutModal
        isOpen={Boolean(initiateTarget)}
        onClose={() => setInitiateTarget(null)}
        initialValues={initiateTarget}
      />
      <ConfirmPayoutModal payout={confirmTarget} onClose={() => setConfirmTarget(null)} />
      <FailPayoutModal payout={failTarget} onClose={() => setFailTarget(null)} />
    </PageWrapper>
  )
}

export default SettlementDetailsPage
