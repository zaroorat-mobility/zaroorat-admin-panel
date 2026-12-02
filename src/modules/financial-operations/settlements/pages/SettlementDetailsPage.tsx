import React, { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useSettlement, useUpdateSettlementStatus } from '../hooks'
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
  const [activeTab, setActiveTab] = useState<Tab>('overview')
  const [lastUpdated, setLastUpdated] = useState(() => formatFinanceTimestamp())
  const [pendingStatus, setPendingStatus] = useState<'pending' | 'processing' | 'completed' | null>(
    null,
  )
  const [completedStatus, setCompletedStatus] = useState<string | null>(null)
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

  const { data: batch, isLoading, isFetching, refetch } = useSettlement(id!)
  const updateStatus = useUpdateSettlementStatus()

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
    updateStatus.mutate(
      { id: batch.id, status: next },
      {
        onSuccess: () => {
          setPendingStatus(null)
          setCompletedStatus(next)
          void refetch()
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
            {batch.status === 'draft' && (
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
            {batch.status === 'pending' && (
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
            {batch.status === 'processing' && (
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
                  onInitiatePayout={(drv) => {
                    if (!drv.settlementId) return
                    setInitiateTarget({
                      driverId: drv.driverId,
                      driverName: drv.driverName,
                      settlementId: drv.settlementId,
                      ...(drv.bankAccount?.id ? { bankAccountId: drv.bankAccount.id } : {}),
                      ...(bankLabel ? { bankLabel } : {}),
                      amount: drv.netPayable,
                    })
                  }}
                  onConfirmPayout={(drv) => {
                    if (!drv.payout) return
                    setConfirmTarget({
                      id: drv.payout.id,
                      driverName: drv.driverName,
                      amount: drv.payout.amount,
                      ...(bankLabel ? { bankLabel } : {}),
                    })
                  }}
                  onFailPayout={(drv) => {
                    if (!drv.payout) return
                    setFailTarget({
                      id: drv.payout.id,
                      driverName: drv.driverName,
                      amount: drv.payout.amount,
                    })
                  }}
                />
              )
            })}
          </div>
        </div>
      )}

      {activeTab === 'transactions' && (
        <FinanceSectionCard
          title="Reconciled Ride Transactions"
          subtitle="Ride-level payouts and direct collection reports."
          icon={<CreditCard className="w-[18px] h-[18px]" />}
          bodyClassName="p-8 text-center text-xs text-slate-400"
        >
          <CreditCard className="h-9 w-9 mx-auto mb-2.5 opacity-40 text-slate-500" />
          <p className="text-sm font-bold text-[#1F2B6D] dark:text-white">
            Reconciled Ride Transactions
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Inspect individual ride ledger captures in the{' '}
            <button
              type="button"
              onClick={() => navigate('/financial-operations/transactions')}
              className="font-bold text-[#1F2B6D] dark:text-blue-400 hover:underline cursor-pointer"
            >
              Transaction Ledger
            </button>
            .
          </p>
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
          title="Settlement Audit Logs"
          subtitle="Compliance trail for batch state changes."
          icon={<History className="w-[18px] h-[18px]" />}
          bodyClassName="p-8 text-center text-xs text-slate-400"
        >
          <FileText className="h-9 w-9 mx-auto mb-2.5 opacity-40 text-slate-500" />
          <p className="text-sm font-bold text-[#1F2B6D] dark:text-white">
            Audit Logs Reconciled
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Every state change is logged in the{' '}
            <button
              type="button"
              onClick={() => navigate('/financial-operations/audit-logs')}
              className="font-bold text-[#1F2B6D] dark:text-blue-400 hover:underline cursor-pointer"
            >
              Finance Audit Trail
            </button>
            .
          </p>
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
