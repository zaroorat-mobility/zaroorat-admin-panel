import React, { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useTransaction, useFinanceAuditLogs } from '../hooks'
import { SHOW_LEGACY_PAYOUT_SURFACES } from '../../navigation'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { InfoCard, InfoCardGrid } from '@/shared/components/InfoCard'
import { PageLoader } from '@/shared/components/loaders'
import { TransactionStatusBadge, PaymentMethodBadge, TransactionTimeline } from '../components'
import {
  FinancePageHeader,
  FinanceSectionCard,
  FinanceSpecList,
  FinanceSpecRow,
  FinanceStatusPill,
  FinanceUnderlineTabs,
  FINANCE_OUTLINE_BTN_CLASS,
  FINANCE_PAGE_WRAPPER_CLASS,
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
  Landmark,
  Layers,
  Scale,
  ShieldAlert,
  TrendingDown,
} from 'lucide-react'

type Tab =
  | 'overview'
  | 'financials'
  | 'reconciliation'
  | 'ride'
  | 'refunds'
  | 'disputes'
  | 'settlements'
  | 'timeline'
  | 'audit'

export const TransactionDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState<Tab>('overview')
  const [lastUpdated, setLastUpdated] = useState(() => formatFinanceTimestamp())

  const { data: txn, isLoading, isFetching, isError, refetch } = useTransaction(id!)
  const {
    data: auditLogsRes,
    isError: isAuditError,
    refetch: refetchAudits,
  } = useFinanceAuditLogs({ search: id, limit: 20 })
  const logs =
    auditLogsRes?.data?.filter(
      (l) =>
        l.entityId === txn?.id ||
        l.entityId === txn?.entityId ||
        l.entityId === txn?.transactionId ||
        (txn?.transactionId ? l.notes?.includes(txn.transactionId) : false),
    ) || []

  const handleRefresh = async () => {
    await Promise.allSettled([refetch(), refetchAudits()])
    setLastUpdated(formatFinanceTimestamp())
  }

  if (isLoading) return <PageLoader />
  if (isError || !txn) {
    return (
      <PageWrapper className={FINANCE_PAGE_WRAPPER_CLASS}>
        <FinanceSectionCard bodyClassName="p-12 text-center space-y-3">
          <ShieldAlert className="w-10 h-10 text-amber-500 mx-auto" />
          <h3 className="text-base font-bold text-[#1F2B6D] dark:text-white">
            Transaction Not Found
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            We could not locate this transaction ledger entry.
          </p>
          <button
            type="button"
            onClick={() => navigate('/financial-operations/transactions')}
            className={FINANCE_OUTLINE_BTN_CLASS}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Ledger</span>
          </button>
        </FinanceSectionCard>
      </PageWrapper>
    )
  }

  const isRideTxn = Boolean(txn.rideId || txn.fareBreakdown)
  const showLegacySettlementTab = SHOW_LEGACY_PAYOUT_SURFACES || Boolean(txn.linkedSettlement)
  const tabs: FinanceTabItem[] = [
    { id: 'overview', label: 'Overview', icon: FileText },
    ...(isRideTxn ? [{ id: 'financials', label: 'Fare Breakdown', icon: DollarSign }] : []),
    { id: 'reconciliation', label: 'Reconciliation', icon: Scale },
    ...(isRideTxn ? [{ id: 'ride', label: 'Ride Details', icon: Activity }] : []),
    { id: 'refunds', label: 'Refunds', icon: TrendingDown },
    { id: 'disputes', label: 'Disputes', icon: ShieldAlert },
    ...(showLegacySettlementTab
      ? [{ id: 'settlements', label: 'Settlements', icon: Landmark }]
      : []),
    { id: 'timeline', label: 'Timeline', icon: Clock },
    { id: 'audit', label: 'Audit Trail', icon: History, count: logs.length },
  ]

  return (
    <PageWrapper className={FINANCE_PAGE_WRAPPER_CLASS}>
      <FinancePageHeader
        title={`Transaction ${txn.transactionId}`}
        description={`Gateway Ref: ${txn.gatewayReference || 'None'} · Date: ${new Date(txn.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}`}
        backTo="/financial-operations/transactions"
        backTitle="Back to Transaction Ledger"
        badge={<TransactionStatusBadge status={txn.status} />}
        lastUpdated={lastUpdated}
        onRefresh={handleRefresh}
        isRefreshing={isFetching}
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            {txn.linkedRefundId ? (
              <button
                type="button"
                onClick={() => navigate(`/financial-operations/refunds/${txn.linkedRefundId}`)}
                className={FINANCE_OUTLINE_BTN_CLASS}
              >
                <Eye className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
                <span>View Linked Refund</span>
              </button>
            ) : txn.status === 'captured' &&
              !isRideTxn &&
              [
                'DRIVER_COMMISSION_RECHARGE',
                'DRIVER_SUBSCRIPTION_PAYMENT',
                'DRIVER_WALLET_RECHARGE',
              ].includes(txn.purpose || txn.type) ? (
              <button
                type="button"
                onClick={() =>
                  navigate(
                    `/financial-operations/refunds/create?transactionId=${encodeURIComponent(
                      txn.id,
                    )}&amount=${encodeURIComponent(String(txn.amountCaptured))}&source=manual`,
                  )
                }
                className={FINANCE_OUTLINE_BTN_CLASS}
              >
                <DollarSign className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
                <span>Create Gateway Refund</span>
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => navigate('/financial-operations/transactions')}
              className={FINANCE_OUTLINE_BTN_CLASS}
            >
              <ArrowLeft className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
              <span>Back to Ledger</span>
            </button>
          </div>
        }
      />

      {/* Top Financial KPI Summary */}
      <InfoCardGrid cols={5} className="gap-3.5 w-full min-w-0">
        {isRideTxn ? (
          <InfoCard
            label="Ride Fare"
            value={`₹${txn.rideFare.toFixed(2)}`}
            icon={CreditCard}
            variant="blue"
            subtitle={`Gateway: ${txn.paymentGateway ? txn.paymentGateway.toUpperCase() : 'None'}`}
          />
        ) : (
          <InfoCard
            label="Order Amount"
            value={`₹${txn.amountCharged.toFixed(2)}`}
            icon={CreditCard}
            variant="blue"
            subtitle={`Gateway: ${txn.paymentGateway ? txn.paymentGateway.toUpperCase() : 'None'}`}
          />
        )}
        {isRideTxn ? (
          <InfoCard
            label="Charged Amount"
            value={`₹${txn.amountCharged.toFixed(2)}`}
            icon={DollarSign}
            variant="blue"
            subtitle="Sent to gateway"
          />
        ) : (
          <InfoCard
            label="PG Fee + Tax"
            value={`₹${((txn.gatewayFee ?? 0) + (txn.gatewayTax ?? 0)).toFixed(2)}`}
            icon={DollarSign}
            variant="blue"
            subtitle={`Fee ₹${(txn.gatewayFee ?? 0).toFixed(2)} · GST ₹${(txn.gatewayTax ?? 0).toFixed(2)}`}
          />
        )}
        <InfoCard
          label="Captured Amount"
          value={`₹${txn.amountCaptured.toFixed(2)}`}
          icon={Layers}
          variant="blue"
          subtitle="Settled by PG"
        />
        <InfoCard
          label="Refund Impact"
          value={`-₹${txn.refundAmount.toFixed(2)}`}
          icon={TrendingDown}
          variant="blue"
          subtitle="Disbursed reversals"
        />
        <InfoCard
          label="Variance Difference"
          value={`₹${txn.variance.toFixed(2)}`}
          icon={Scale}
          variant="blue"
          subtitle={
            showLegacySettlementTab
              ? `Settlement impact: ₹${txn.settlementImpact.toFixed(2)}`
              : `Purpose: ${formatStatusLabel(txn.purpose || txn.type)}`
          }
        />
      </InfoCardGrid>

      <FinanceUnderlineTabs
        tabs={tabs}
        activeTab={activeTab}
        onChange={(next) => setActiveTab(next as Tab)}
      />

      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-5">
            <FinanceSectionCard
              title="Gateway Details"
              subtitle="Payment instrument and gateway correlation attributes."
              icon={<CreditCard className="w-[18px] h-[18px]" />}
              bodyClassName="p-4 sm:p-5"
            >
              <FinanceSpecList>
                <FinanceSpecRow
                  label="Gateway ID"
                  value={txn.paymentGateway ? txn.paymentGateway.toUpperCase() : 'None'}
                  valueClassName="font-mono"
                />
                <FinanceSpecRow
                  label="Gateway Reference"
                  value={txn.gatewayReference || '—'}
                  valueClassName="font-mono"
                />
                <FinanceSpecRow
                  label="Gateway Status"
                  value={txn.gatewayStatus || '—'}
                  valueClassName="font-mono"
                />
                <FinanceSpecRow
                  label="Payment Method"
                  value={<PaymentMethodBadge method={txn.paymentMethod} />}
                />
                {txn.purpose && (
                  <FinanceSpecRow
                    label="Purpose"
                    value={formatStatusLabel(txn.purpose)}
                  />
                )}
                {txn.accountHolderName && (
                  <FinanceSpecRow
                    label="Account Holder"
                    value={txn.accountHolderName}
                  />
                )}
                {txn.driverId && (
                  <FinanceSpecRow
                    label="Driver Partner"
                    value={
                      <button
                        type="button"
                        onClick={() =>
                          navigate(`/financial-operations/driver-statement/${txn.driverId}`)
                        }
                        className="font-mono font-bold text-[#1F2B6D] dark:text-blue-400 hover:underline cursor-pointer"
                      >
                        {txn.driverCode || txn.driverId} → Statement
                      </button>
                    }
                  />
                )}
                <FinanceSpecRow
                  label="Direction"
                  value={txn.direction.toUpperCase()}
                  valueClassName="font-mono"
                />
                <FinanceSpecRow label="Currency" value={txn.currency} valueClassName="font-mono" />
              </FinanceSpecList>
            </FinanceSectionCard>
          </div>

          <div className="lg:col-span-7">
            <FinanceSectionCard
              title="Gateway Performance Stats"
              subtitle="Capture latency, retry counts, and gateway error telemetry."
              icon={<Activity className="w-[18px] h-[18px]" />}
              bodyClassName="p-4 sm:p-5"
            >
              <FinanceSpecList>
                <FinanceSpecRow
                  label="Response Latency"
                  value={
                    txn.gatewayResponseTimeMs
                      ? `${(txn.gatewayResponseTimeMs / 1000).toFixed(2)}s`
                      : 'N/A'
                  }
                  valueClassName="font-mono"
                />
                <FinanceSpecRow
                  label="Collection Time"
                  value={
                    txn.collectionTimeMs ? `${(txn.collectionTimeMs / 1000).toFixed(2)}s` : 'N/A'
                  }
                  valueClassName="font-mono"
                />
                <FinanceSpecRow
                  label="Retry Attempts"
                  value={`${txn.retryAttempts ?? 0} attempts`}
                  valueClassName="font-mono"
                />
                <FinanceSpecRow
                  label="Error Code"
                  value={txn.gatewayErrorCode || 'None'}
                  valueClassName="font-mono"
                />
                <FinanceSpecRow
                  label="Error Description"
                  value={txn.gatewayErrorMessage || 'None'}
                />
              </FinanceSpecList>
            </FinanceSectionCard>
          </div>
        </div>
      )}

      {activeTab === 'financials' && (
        <FinanceSectionCard
          title="Ride Fare Component Breakdown"
          subtitle="Authoritative fare components recorded on ride_fares."
          icon={<DollarSign className="w-[18px] h-[18px]" />}
          bodyClassName="p-4 sm:p-5"
        >
          {txn.fareBreakdown ? (
            <FinanceSpecList>
              <FinanceSpecRow
                label="Base Ride Fare"
                value={`₹${txn.fareBreakdown.baseFare.toFixed(2)}`}
                valueClassName="font-mono"
              />
              <FinanceSpecRow
                label="Distance Charge"
                value={`₹${txn.fareBreakdown.distanceFare.toFixed(2)}`}
                valueClassName="font-mono"
              />
              <FinanceSpecRow
                label="Time Charge"
                value={`₹${txn.fareBreakdown.timeFare.toFixed(2)}`}
                valueClassName="font-mono"
              />
              <FinanceSpecRow
                label="Waiting Charge"
                value={`₹${txn.fareBreakdown.waitingCharge.toFixed(2)}`}
                valueClassName="font-mono"
              />
              <FinanceSpecRow
                label="Surge Amount"
                value={`₹${txn.fareBreakdown.surgeAmount.toFixed(2)}`}
                valueClassName="font-mono"
              />
              <FinanceSpecRow
                label="Tolls & Platform Fee"
                value={`₹${(txn.fareBreakdown.tollAmount + txn.fareBreakdown.platformFee).toFixed(2)}`}
                valueClassName="font-mono"
              />
              <FinanceSpecRow
                label="Taxes / GST"
                value={`₹${txn.fareBreakdown.taxAmount.toFixed(2)}`}
                valueClassName="font-mono"
              />
              <FinanceSpecRow
                label="Discounts"
                value={`-₹${txn.fareBreakdown.discountAmount.toFixed(2)}`}
                valueClassName="font-mono text-emerald-600 dark:text-emerald-400"
              />
              <FinanceSpecRow
                highlight
                label="Total Ride Fare"
                value={`₹${txn.fareBreakdown.totalFare.toFixed(2)}`}
                valueClassName="font-mono text-[#1F2B6D] dark:text-blue-400 text-sm"
              />
            </FinanceSpecList>
          ) : (
            <div className="text-center py-8 text-xs text-slate-400">
              <DollarSign className="h-8 w-8 mx-auto mb-2 opacity-40 text-slate-500" />
              <p>
                No itemized ride_fares record is attached to this transaction
                {txn.purpose ? ` (${formatStatusLabel(txn.purpose)})` : ''}.
              </p>
            </div>
          )}
        </FinanceSectionCard>
      )}

      {activeTab === 'reconciliation' && (
        <FinanceSectionCard
          title="Comparative Variance Ledger"
          subtitle={
            isRideTxn
              ? 'Side-by-side validation across expected fare, gateway capture, refunds, and payouts.'
              : 'Side-by-side validation across gateway order amount, capture, processor fees, and refunds.'
          }
          icon={<Scale className="w-[18px] h-[18px]" />}
          bodyClassName="p-4 sm:p-5"
        >
          <FinanceSpecList>
            <FinanceSpecRow
              label={isRideTxn ? 'Ride Fare Expected' : 'Order / Intent Amount'}
              value={`₹${(isRideTxn ? txn.rideFare : txn.amountCharged).toFixed(2)}`}
              valueClassName="font-mono"
            />
            {isRideTxn && (
              <FinanceSpecRow
                label="Amount Sent to PG"
                value={`₹${txn.amountCharged.toFixed(2)}`}
                valueClassName="font-mono"
              />
            )}
            <FinanceSpecRow
              label="Amount Captured by PG"
              value={`₹${txn.amountCaptured.toFixed(2)}`}
              valueClassName="font-mono"
            />
            {!isRideTxn && (
              <FinanceSpecRow
                label="Razorpay Fee + Tax"
                value={`₹${((txn.gatewayFee ?? 0) + (txn.gatewayTax ?? 0)).toFixed(2)} (Fee ₹${(txn.gatewayFee ?? 0).toFixed(2)} · GST ₹${(txn.gatewayTax ?? 0).toFixed(2)})`}
                valueClassName="font-mono"
              />
            )}
            <FinanceSpecRow
              label="Refund Amount Processed"
              value={`-₹${txn.refundAmount.toFixed(2)}`}
              valueClassName="font-mono text-rose-600 dark:text-rose-400"
            />
            {showLegacySettlementTab ? (
              <FinanceSpecRow
                label="Driver Settlement Impact"
                value={`₹${txn.settlementImpact.toFixed(2)}`}
                valueClassName="font-mono text-emerald-600 dark:text-emerald-400"
              />
            ) : (
              <FinanceSpecRow
                label="Purpose / Holder"
                value={`${formatStatusLabel(txn.purpose || txn.type)}${txn.accountHolderName ? ` · ${txn.accountHolderName}` : ''}`}
              />
            )}
            <FinanceSpecRow
              label="Variance Status"
              value={
                <FinanceStatusPill
                  label={formatStatusLabel(txn.varianceStatus)}
                  tone={txn.varianceStatus === 'matched' ? 'emerald' : 'amber'}
                />
              }
            />
            <FinanceSpecRow
              highlight
              label="Reconciliation Variance Deviation"
              value={`₹${txn.variance.toFixed(2)}`}
              valueClassName={`font-mono text-sm ${
                txn.variance !== 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-[#1F2B6D] dark:text-blue-400'
              }`}
            />
          </FinanceSpecList>
        </FinanceSectionCard>
      )}

      {activeTab === 'ride' && (
        <FinanceSectionCard
          title="Linked Ride Information"
          subtitle="Master trip, passenger, and driver references associated with this capture."
          icon={<Activity className="w-[18px] h-[18px]" />}
          bodyClassName="p-4 sm:p-5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200/80 dark:border-slate-800 space-y-2">
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold">
                Ride Reference
              </p>
              <p className="font-mono font-bold text-sm text-[#1F2B6D] dark:text-white">
                {txn.rideId || 'None'}
              </p>
              {txn.rideId && (
                <button
                  type="button"
                  onClick={() => navigate(`/operations/ride-monitor/${txn.rideId}`)}
                  className="text-xs font-bold text-[#1F2B6D] dark:text-blue-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>View Ride Monitor</span>
                  <Activity className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200/80 dark:border-slate-800 space-y-2">
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold">
                Rider / Passenger
              </p>
              <p className="font-mono font-bold text-sm text-[#1F2B6D] dark:text-white">
                {txn.riderId || 'None'}
              </p>
              <button
                type="button"
                onClick={() => navigate('/riders')}
                className="text-xs font-bold text-[#1F2B6D] dark:text-blue-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <span>View Customers</span>
                <Landmark className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200/80 dark:border-slate-800 space-y-2">
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold">
                Driver Partner
              </p>
              <p className="font-mono font-bold text-sm text-[#1F2B6D] dark:text-white">
                {txn.driverId || 'None'}
              </p>
              <button
                type="button"
                onClick={() =>
                  navigate(
                    txn.driverId
                      ? `/financial-operations/driver-statement/${txn.driverId}`
                      : '/driver-management/drivers',
                  )
                }
                className="text-xs font-bold text-[#1F2B6D] dark:text-blue-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <span>{txn.driverId ? 'View Driver Statement' : 'View Drivers'}</span>
                <Landmark className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </FinanceSectionCard>
      )}

      {activeTab === 'refunds' && (
        <FinanceSectionCard
          title="Linked Refund Requests"
          subtitle="Associated refund requests linked to this payment transaction."
          icon={<TrendingDown className="w-[18px] h-[18px]" />}
          bodyClassName="p-4 sm:p-5 space-y-3"
        >
          {(txn.linkedRefunds?.length ?? 0) === 0 ? (
            <div className="text-center py-8 text-xs text-slate-400">
              <Landmark className="h-8 w-8 mx-auto mb-2 opacity-40 text-slate-500" />
              <p>No refund requests linked to this ledger capture.</p>
            </div>
          ) : (
            txn.linkedRefunds!.map((refItem) => (
              <div
                key={refItem.id}
                className="border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex justify-between items-center bg-slate-50/70 dark:bg-slate-800/40"
              >
                <div>
                  <p className="text-sm font-bold text-[#1F2B6D] dark:text-white font-mono">
                    {refItem.refundId}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Category: {formatStatusLabel(refItem.refundType || 'refund')} · Workflow:{' '}
                    {formatStatusLabel(refItem.status)} · Gateway: {refItem.gatewayStatus}
                  </p>
                </div>
                <div className="text-right">
                  <span className="font-mono text-sm font-bold text-rose-600 dark:text-rose-400 block">
                    -₹{refItem.amount.toFixed(2)}
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate(`/financial-operations/refunds/${refItem.id}`)}
                    className="text-xs font-bold text-[#1F2B6D] dark:text-blue-400 hover:underline mt-1 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>View Details</span>
                    <Eye className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </FinanceSectionCard>
      )}

      {activeTab === 'disputes' && (
        <FinanceSectionCard
          title="Linked Dispute Claims"
          subtitle="Payment dispute tickets opened against this ride/transaction."
          icon={<ShieldAlert className="w-[18px] h-[18px]" />}
          bodyClassName="p-4 sm:p-5 space-y-3"
        >
          {(txn.linkedDisputes?.length ?? 0) === 0 ? (
            <div className="text-center py-8 text-xs text-slate-400">
              <ShieldAlert className="h-8 w-8 mx-auto mb-2 opacity-40 text-slate-500" />
              <p>No active disputes recorded for this transaction.</p>
            </div>
          ) : (
            txn.linkedDisputes!.map((disp) => (
              <div
                key={disp.id}
                className="border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex justify-between items-center bg-slate-50/70 dark:bg-slate-800/40"
              >
                <div>
                  <p className="text-sm font-bold text-[#1F2B6D] dark:text-white font-mono">
                    {disp.disputeCode}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Type: {formatStatusLabel(disp.type)} · Status: {formatStatusLabel(disp.status)}
                  </p>
                </div>
                <div className="text-right">
                  <span className="font-mono text-sm font-bold text-rose-600 dark:text-rose-400 block">
                    ₹{disp.amount.toFixed(2)} disputed
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate(`/financial-operations/disputes/${disp.id}`)}
                    className="text-xs font-bold text-[#1F2B6D] dark:text-blue-400 hover:underline mt-1 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>View Details</span>
                    <Eye className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </FinanceSectionCard>
      )}

      {activeTab === 'settlements' && (
        <FinanceSectionCard
          title="Settlement Payout References"
          subtitle="Driver settlement batch and payout status covering this transaction period."
          icon={<Landmark className="w-[18px] h-[18px]" />}
          bodyClassName="p-4 sm:p-5"
        >
          {!txn.linkedSettlement ? (
            <div className="text-center py-8 text-xs text-slate-400">
              <Landmark className="h-8 w-8 mx-auto mb-2 opacity-40 text-slate-500" />
              <p>No settlement batch has been generated for this transaction yet.</p>
            </div>
          ) : (
            <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex justify-between items-center bg-slate-50/70 dark:bg-slate-800/40">
              <div>
                <p className="text-sm font-bold text-[#1F2B6D] dark:text-white font-mono">
                  {txn.linkedSettlement.batchNumber
                    ? `Settlement Batch: ${txn.linkedSettlement.batchNumber}`
                    : `Settlement ID: ${txn.linkedSettlement.settlementId}`}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Settlement Status: {formatStatusLabel(txn.linkedSettlement.settlementStatus)}
                  {txn.linkedSettlement.payoutStatus
                    ? ` · Payout Status: ${formatStatusLabel(txn.linkedSettlement.payoutStatus)}`
                    : ''}
                  {txn.linkedSettlement.payoutReference
                    ? ` · UTR: ${txn.linkedSettlement.payoutReference}`
                    : ''}
                </p>
              </div>
              <div className="text-right">
                <span className="font-mono text-sm font-bold text-emerald-600 dark:text-emerald-400 block">
                  ₹{txn.settlementImpact.toFixed(2)} payout impact
                </span>
                <button
                  type="button"
                  onClick={() =>
                    navigate(
                      txn.linkedSettlement?.batchId
                        ? `/financial-operations/settlements/${txn.linkedSettlement.batchId}`
                        : '/financial-operations/settlements',
                    )
                  }
                  className="text-xs font-bold text-[#1F2B6D] dark:text-blue-400 hover:underline mt-1 inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>View Settlement</span>
                  <Eye className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </FinanceSectionCard>
      )}

      {activeTab === 'timeline' && (
        <FinanceSectionCard
          title="Chronological Lifecycle Timeline"
          subtitle="Step-by-step gateway authorization and settlement progression."
          icon={<Clock className="w-[18px] h-[18px]" />}
          bodyClassName="p-4 sm:p-5"
        >
          <TransactionTimeline txn={txn} />
        </FinanceSectionCard>
      )}

      {activeTab === 'audit' && (
        <FinanceSectionCard
          title={`Ledger Event Logs (${logs.length})`}
          subtitle="Operator audits and compliance events linked to this transaction."
          icon={<History className="w-[18px] h-[18px]" />}
          bodyClassName="p-4 sm:p-5"
        >
          {isAuditError ? (
            <div className="text-center py-8 text-xs text-rose-600 dark:text-rose-400">
              <p>Failed to load transaction audit trail.</p>
            </div>
          ) : logs.length === 0 ? (
            <div className="text-center py-8 text-xs text-slate-400">
              <FileText className="h-8 w-8 mx-auto mb-2 opacity-40 text-slate-500" />
              <p>No transaction-specific audit events found.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {logs.map((log, index) => (
                <div key={index} className="flex justify-between items-start gap-4 py-3 first:pt-0 last:pb-0">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <FinanceStatusPill
                        label={formatStatusLabel(log.severity)}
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
    </PageWrapper>
  )
}

export default TransactionDetailsPage
