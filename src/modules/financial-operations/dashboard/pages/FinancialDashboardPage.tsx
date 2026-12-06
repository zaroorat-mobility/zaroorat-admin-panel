import React, { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useDashboardStats, useFinanceAuditLogs, useTransactions } from '../../transactions/hooks'
import { useSettlements } from '../../settlements/hooks'
import { useSettlementFailures } from '../../monetization/hooks'
import { SHOW_LEGACY_PAYOUT_SURFACES } from '../../navigation'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { InfoCard, InfoCardGrid } from '@/shared/components/InfoCard'
import { SuccessModal } from '@/shared/components/SuccessModal'
import {
  CardTable,
  CardThead,
  CardTh,
  CardTbody,
  CardTr,
  CardTd,
  CardTableButton,
} from '@/shared/components/ui/CardTable'
import {
  FinancePageHeader,
  FinanceSectionCard,
  FinanceStatusPill,
  FINANCE_OUTLINE_BTN_CLASS,
  FINANCE_PAGE_WRAPPER_CLASS,
  FINANCE_PRIMARY_BTN_CLASS,
  formatFinanceTimestamp,
} from '../../components'
import {
  TransactionStatusBadge,
  PaymentMethodBadge,
  TransactionDetailsModal,
} from '../../transactions/components'
import {
  GenerateSettlementModal,
  SettlementDetailsModal,
  SettlementStatusBadge,
} from '../../settlements/components'
import type { Transaction } from '../../transactions/types'
import type { SettlementBatch } from '../../settlements/types'
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Calendar,
  Clock,
  CreditCard,
  DollarSign,
  Eye,
  FileText,
  Landmark,
  Percent,
  Receipt,
  RefreshCw,
  Scale,
  Search,
  ShieldAlert,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import { PaymentLookupModal } from '../../review-cases'

type DatePreset = 'all' | 'today' | '7d' | '30d' | 'custom'

function toStartIso(dateStr: string): string | undefined {
  if (!dateStr) return undefined
  const d = new Date(`${dateStr}T00:00:00.000`)
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString()
}

function toEndIso(dateStr: string): string | undefined {
  if (!dateStr) return undefined
  const d = new Date(`${dateStr}T23:59:59.999`)
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString()
}

function localDateInput(offsetDays = 0): string {
  const d = new Date()
  d.setDate(d.getDate() + offsetDays)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export const FinancialDashboardPage: React.FC = () => {
  const navigate = useNavigate()
  const [lastUpdated, setLastUpdated] = useState(() => formatFinanceTimestamp())
  const [datePreset, setDatePreset] = useState<DatePreset>('all')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [selectedTxn, setSelectedTxn] = useState<Transaction | null>(null)
  const [selectedBatch, setSelectedBatch] = useState<SettlementBatch | null>(null)
  const [isGenerateSettlementOpen, setIsGenerateSettlementOpen] = useState(false)
  const [isLookupOpen, setIsLookupOpen] = useState(false)
  const [createdBatch, setCreatedBatch] = useState<{ batch: SettlementBatch; count: number } | null>(
    null,
  )

  const handlePresetChange = (preset: DatePreset) => {
    setDatePreset(preset)
    if (preset === 'all') {
      setFromDate('')
      setToDate('')
    } else if (preset === 'today') {
      const today = localDateInput(0)
      setFromDate(today)
      setToDate(today)
    } else if (preset === '7d') {
      setFromDate(localDateInput(-6))
      setToDate(localDateInput(0))
    } else if (preset === '30d') {
      setFromDate(localDateInput(-29))
      setToDate(localDateInput(0))
    }
  }

  const dateParams = useMemo(() => {
    const from = toStartIso(fromDate)
    const to = toEndIso(toDate)
    if (!from && !to) return undefined
    return { ...(from ? { from } : {}), ...(to ? { to } : {}) }
  }, [fromDate, toDate])

  const dateQueryString = useMemo(() => {
    const sp = new URLSearchParams()
    if (fromDate) sp.set('from', fromDate)
    if (toDate) sp.set('to', toDate)
    const str = sp.toString()
    return str ? `?${str}` : ''
  }, [fromDate, toDate])

  const razorpayFeeLink = useMemo(() => {
    const sp = new URLSearchParams()
    sp.set('gateway', 'razorpay')
    if (fromDate) sp.set('from', fromDate)
    if (toDate) sp.set('to', toDate)
    return `/financial-operations/transactions?${sp.toString()}`
  }, [fromDate, toDate])

  const makePurposeLink = (purpose: string) => {
    const sp = new URLSearchParams()
    sp.set('purpose', purpose)
    if (fromDate) sp.set('from', fromDate)
    if (toDate) sp.set('to', toDate)
    return `/financial-operations/transactions?${sp.toString()}`
  }

  const {
    data: stats,
    isLoading: isStatsLoading,
    isFetching: isStatsFetching,
    isError: isStatsError,
    refetch: refetchStats,
  } = useDashboardStats(dateParams)
  const {
    data: auditLogsRes,
    isFetching: isLogsFetching,
    isError: isLogsError,
    refetch: refetchLogs,
  } = useFinanceAuditLogs({ limit: 6 })
  const {
    data: transactionsRes,
    isLoading: isTxnsLoading,
    isFetching: isTxnsFetching,
    isError: isTxnsError,
    refetch: refetchTxns,
  } = useTransactions({ limit: 5, page: 1, ...(dateParams ?? {}) })
  const {
    data: settlementsRes,
    isLoading: isSettlementsLoading,
    isFetching: isSettlementsFetching,
    isError: isSettlementsError,
    refetch: refetchSettlements,
  } = useSettlements(SHOW_LEGACY_PAYOUT_SURFACES ? { limit: 5, page: 1 } : undefined, SHOW_LEGACY_PAYOUT_SURFACES)
  const {
    data: failuresRes,
    isLoading: isFailuresLoading,
    isFetching: isFailuresFetching,
    isError: isFailuresError,
    refetch: refetchFailures,
  } = useSettlementFailures({ status: 'OPEN', limit: 5, page: 1 })

  const isRefreshing =
    isStatsFetching ||
    isLogsFetching ||
    isTxnsFetching ||
    (SHOW_LEGACY_PAYOUT_SURFACES ? isSettlementsFetching : isFailuresFetching)

  const handleRefresh = async () => {
    await Promise.allSettled([
      refetchStats(),
      refetchLogs(),
      refetchTxns(),
      ...(SHOW_LEGACY_PAYOUT_SURFACES ? [refetchSettlements()] : [refetchFailures()]),
    ])
    setLastUpdated(formatFinanceTimestamp())
  }

  const rev = stats?.revenue
  const act = stats?.actions
  const hlth = stats?.health

  const recentTxns = (transactionsRes?.data ?? []).slice(0, 5)
  const recentBatches = (settlementsRes?.data ?? []).slice(0, 5)
  const recentFailures = (failuresRes?.data ?? []).slice(0, 5)
  const recentLogs = (auditLogsRes?.data ?? []).slice(0, 5)

  const exceptionItems = useMemo(
    () => [
      ...(SHOW_LEGACY_PAYOUT_SURFACES
        ? [
            {
              key: 'initiated-payouts',
              label: 'Payouts Awaiting UTR',
              subtitle: `₹${(rev?.pendingPayoutsAmount ?? 0).toLocaleString('en-IN')} waiting bank transfer confirmation`,
              count: act?.initiatedPayouts ?? 0,
              path: '/financial-operations/payouts?status=INITIATED',
              icon: <Landmark className="w-4 h-4 text-[#1F2B6D] dark:text-blue-400" />,
            },
            {
              key: 'pending-bank-verifications',
              label: 'Pending Bank Verifications',
              subtitle: 'Driver bank accounts awaiting KYC verification',
              count: act?.pendingBankVerifications ?? 0,
              path: '/driver-management/drivers',
              icon: <Landmark className="w-4 h-4 text-[#1F2B6D] dark:text-blue-400" />,
            },
            {
              key: 'failed-payouts',
              label: 'Failed Bank Payouts',
              subtitle: 'Bank transfers that did not complete',
              count: act?.failedPayouts ?? 0,
              path: '/financial-operations/payouts?status=FAILED',
              icon: <AlertTriangle className="w-4 h-4 text-[#1F2B6D] dark:text-blue-400" />,
            },
          ]
        : []),
      {
        key: 'pending-fee-recoveries',
        label: 'Pending Fee Recoveries',
        subtitle: `₹${(rev?.pendingFeeRecoveriesAmount ?? 0).toLocaleString('en-IN')} uncollected commission & GST dues`,
        count: act?.pendingFeeRecoveries ?? 0,
        path: '/financial-operations/monetization?tab=recoveries',
        icon: <Wallet className="w-4 h-4 text-[#1F2B6D] dark:text-blue-400" />,
      },
      {
        key: 'blocked-commission-drivers',
        label: 'Blocked Zero-Balance Drivers',
        subtitle: 'Commission drivers needing wallet recharge before taking rides',
        count: rev?.blockedCommissionDriversCount ?? 0,
        path: '/financial-operations/monetization?tab=wallets',
        icon: <Wallet className="w-4 h-4 text-[#1F2B6D] dark:text-blue-400" />,
      },
      {
        key: 'review-cases',
        label: 'Stuck / Mismatched Payments',
        subtitle: `${(rev?.suspenseBalance ?? 0) > 0 ? `₹${(rev?.suspenseBalance ?? 0).toLocaleString('en-IN')} held in suspense · ` : ''}Needs operator review`,
        count: act?.openReviewCases ?? 0,
        path: '/financial-operations/reconciliation?tab=review-cases',
        icon: <AlertTriangle className="w-4 h-4 text-[#1F2B6D] dark:text-blue-400" />,
      },
      {
        key: 'transactions-stuck',
        label: 'Transactions In-Flight',
        subtitle: 'Payments awaiting gateway settlement confirmation',
        count: act?.transactionsStuck ?? 0,
        path: '/financial-operations/transactions?status=processing',
        icon: <Clock className="w-4 h-4 text-[#1F2B6D] dark:text-blue-400" />,
      },
      {
        key: 'parked-webhooks',
        label: 'Parked Payment Webhooks',
        subtitle: 'Gateway webhooks unmatched or parked for review',
        count: act?.parkedWebhooks ?? 0,
        path: '/financial-operations/reconciliation?tab=review-cases',
        icon: <AlertTriangle className="w-4 h-4 text-[#1F2B6D] dark:text-blue-400" />,
      },
      {
        key: 'dead-letters',
        label: 'Failed Sync Events',
        subtitle: 'Background events ready for retry',
        count: act?.deadLetterEvents ?? 0,
        path: '/financial-operations/audit-logs?tab=dead-letters',
        icon: <RefreshCw className="w-4 h-4 text-[#1F2B6D] dark:text-blue-400" />,
      },
      {
        key: 'failed',
        label: 'Failed Transactions',
        subtitle: 'PG timeouts, declines & errors',
        count: act?.failedTransactions ?? 0,
        path: '/financial-operations/failed-transactions',
        icon: <AlertTriangle className="w-4 h-4 text-[#1F2B6D] dark:text-blue-400" />,
      },
      {
        key: 'disputes',
        label: 'Open Disputes & Chargebacks',
        subtitle: `${act?.openChargebacks ?? 0} gateway chargebacks · fare claims`,
        count: (act?.openDisputes ?? 0) + (act?.openChargebacks ?? 0),
        path: '/financial-operations/disputes',
        icon: <ShieldAlert className="w-4 h-4 text-[#1F2B6D] dark:text-blue-400" />,
      },
      {
        key: 'refunds',
        label: 'Refunds Pending Review',
        subtitle: 'Awaiting support/finance review',
        count: act?.refundsPendingReview ?? 0,
        path: '/financial-operations/refunds',
        icon: <RefreshCw className="w-4 h-4 text-[#1F2B6D] dark:text-blue-400" />,
      },
      {
        key: 'settlement-variances',
        label: 'Collection Variances',
        subtitle: 'Non-captured transactions with pending balance',
        count: act?.settlementVariances ?? 0,
        path: '/financial-operations/reconciliation?variance=true',
        icon: <Scale className="w-4 h-4 text-[#1F2B6D] dark:text-blue-400" />,
      },
      {
        key: 'unreconciled',
        label: 'Unreconciled Variances',
        subtitle: 'Transactions pending audit',
        count: act?.unreconciledTransactions ?? 0,
        path: '/financial-operations/reconciliation',
        icon: <Scale className="w-4 h-4 text-[#1F2B6D] dark:text-blue-400" />,
      },
    ],
    [act, rev],
  )

  const activeAlerts = useMemo(
    () => exceptionItems.filter((item) => item.count > 0),
    [exceptionItems],
  )

  const healthMetrics = [
    {
      label: 'PG Capture Success Rate',
      value: hlth?.successRate ?? 0,
      barClass: 'bg-[#1F2B6D] dark:bg-blue-500',
      description: 'Successful captured vs total attempts',
    },
    SHOW_LEGACY_PAYOUT_SURFACES
      ? {
          label: 'Settlement Success Rate',
          value: hlth?.settlementSuccessRate ?? 0,
          barClass: 'bg-emerald-500',
          description: 'Completed driver batch payouts',
        }
      : {
          label: 'Commission Wallet Coverage',
          value:
            (rev?.commissionWalletCount ?? 0) > 0
              ? Math.round(
                  (((rev?.commissionWalletCount ?? 0) -
                    (rev?.blockedCommissionDriversCount ?? 0)) /
                    Math.max(1, rev?.commissionWalletCount ?? 1)) *
                    1000,
                ) / 10
              : 100,
          barClass: 'bg-emerald-500',
          description: 'Commission wallets funded above ₹0 to accept rides',
        },
    {
      label: 'Refund Ratio',
      value: hlth?.refundRatio ?? 0,
      barClass: 'bg-amber-500',
      description: 'Refund claims vs captured transactions',
    },
    {
      label: 'Dispute Ratio',
      value: hlth?.disputeRatio ?? 0,
      barClass: 'bg-rose-500',
      description: 'Payment disputes vs total transactions',
    },
  ]

  return (
    <PageWrapper className={FINANCE_PAGE_WRAPPER_CLASS}>
      {/* ─── 1. Executive Header ───────────────────────────────────────────── */}
      <FinancePageHeader
        title="Financial Operations Dashboard"
        description="Monitor revenue velocity, liability pipelines, gateway health, and critical variance exception queues."
        liveIndicator={true}
        lastUpdated={lastUpdated}
        onRefresh={handleRefresh}
        isRefreshing={isRefreshing}
        actions={
          <>
            <button
              type="button"
              onClick={() => setIsLookupOpen(true)}
              className={FINANCE_OUTLINE_BTN_CLASS}
            >
              <Search className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
              <span>Find a Payment</span>
            </button>
            {SHOW_LEGACY_PAYOUT_SURFACES ? (
              <button
                type="button"
                onClick={() => navigate('/financial-operations/payouts')}
                className={FINANCE_OUTLINE_BTN_CLASS}
              >
                <Landmark className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
                <span>Driver Payouts</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate('/financial-operations/monetization?tab=wallets')}
                className={FINANCE_OUTLINE_BTN_CLASS}
              >
                <Wallet className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
                <span>Commission Wallets</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate('/financial-operations/reconciliation')}
              className={FINANCE_OUTLINE_BTN_CLASS}
            >
              <Scale className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
              <span>Payment Checks</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/financial-operations/audit-logs')}
              className={FINANCE_PRIMARY_BTN_CLASS}
            >
              <FileText className="w-4 h-4" />
              <span>Audit & Events</span>
            </button>
          </>
        }
      />

      {/* ─── 1b. Date Range Filter Bar ────────────────────────────────────── */}
      {isStatsError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 px-4 py-3 flex items-center justify-between gap-3 text-xs font-semibold text-rose-700 dark:text-rose-300"
        >
          <span>Failed to load live dashboard metrics. Please retry or check your connection.</span>
          <button
            type="button"
            onClick={() => void refetchStats()}
            className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-xs">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1F2B6D] dark:text-white mr-1">
            <Calendar className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
            <span>Reporting Window:</span>
          </span>
          {(
            [
              { id: 'all', label: 'All Time' },
              { id: 'today', label: 'Today' },
              { id: '7d', label: 'Last 7 Days' },
              { id: '30d', label: 'Last 30 Days' },
            ] as const
          ).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => handlePresetChange(p.id)}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                datePreset === p.id
                  ? 'bg-[#1F2B6D] text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            From
          </label>
          <input
            type="date"
            aria-label="Dashboard From Date"
            value={fromDate}
            onChange={(e) => {
              setDatePreset('custom')
              setFromDate(e.target.value)
            }}
            className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-800 dark:text-slate-100"
          />
          <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            To
          </label>
          <input
            type="date"
            aria-label="Dashboard To Date"
            value={toDate}
            onChange={(e) => {
              setDatePreset('custom')
              setToDate(e.target.value)
            }}
            className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-800 dark:text-slate-100"
          />
          {(fromDate || toDate) && (
            <button
              type="button"
              onClick={() => handlePresetChange('all')}
              className="text-xs font-semibold text-[#1F2B6D] dark:text-blue-400 hover:underline px-1.5 cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* ─── 2. Core Executive KPI Cards (Clickable) ──────────────────────── */}
      <InfoCardGrid cols={6} className="gap-3.5 w-full min-w-0">
        <InfoCard
          label="Gross Transaction Value"
          value={`₹${(rev?.gtv ?? 0).toLocaleString('en-IN')}`}
          icon={DollarSign}
          variant="blue"
          loading={isStatsLoading}
          subtitle={`Today ₹${(rev?.todayCollection ?? 0).toLocaleString('en-IN')} · 7d ₹${(rev?.weeklyCollection ?? 0).toLocaleString('en-IN')} · 30d ₹${(rev?.monthlyCollection ?? 0).toLocaleString('en-IN')}`}
          onClick={() => navigate(`/financial-operations/transactions${dateQueryString}`)}
          clickHint="Click to View"
        />
        {SHOW_LEGACY_PAYOUT_SURFACES ? (
          <>
            <InfoCard
              label="Net Revenue"
              value={`₹${(rev?.netRevenue ?? 0).toLocaleString('en-IN')}`}
              icon={TrendingUp}
              variant="blue"
              loading={isStatsLoading}
              subtitle="GTV minus resolved refunds"
              onClick={() => navigate(`/financial-operations/transactions${dateQueryString}`)}
              clickHint="Click to View"
            />
            <InfoCard
              label="Pending Settlements"
              value={`₹${(rev?.outstandingSettlements ?? 0).toLocaleString('en-IN')}`}
              icon={Landmark}
              variant="blue"
              loading={isStatsLoading}
              subtitle={`₹${(rev?.pendingPayoutsAmount ?? 0).toLocaleString('en-IN')} awaiting UTR (${act?.initiatedPayouts ?? 0})`}
              onClick={() => navigate('/financial-operations/settlements')}
              clickHint="Click to View"
            />
          </>
        ) : (
          <>
            <InfoCard
              label="Commission Recharges"
              value={`₹${(rev?.commissionRechargeGtv ?? 0).toLocaleString('en-IN')}`}
              icon={Wallet}
              variant="blue"
              loading={isStatsLoading}
              subtitle="Prepaid driver wallet top-ups"
              onClick={() => navigate(makePurposeLink('DRIVER_COMMISSION_RECHARGE'))}
              clickHint="Click to View"
            />
            <InfoCard
              label="Subscription Revenue"
              value={`₹${(rev?.subscriptionRevenueGtv ?? 0).toLocaleString('en-IN')}`}
              icon={CreditCard}
              variant="blue"
              loading={isStatsLoading}
              subtitle="Driver plan purchases via gateway"
              onClick={() => navigate(makePurposeLink('DRIVER_SUBSCRIPTION_PAYMENT'))}
              clickHint="Click to View"
            />
          </>
        )}
        <InfoCard
          label="Outstanding Refunds"
          value={`₹${(rev?.outstandingRefunds ?? 0).toLocaleString('en-IN')}`}
          icon={RefreshCw}
          variant="blue"
          loading={isStatsLoading}
          subtitle={`${act?.refundsPendingReview ?? 0} awaiting approval/payout`}
          onClick={() => navigate('/financial-operations/refunds')}
          clickHint="Click to View"
        />
        <InfoCard
          label={SHOW_LEGACY_PAYOUT_SURFACES ? 'Open Disputes' : 'Disputes & Chargebacks'}
          value={`₹${((rev?.openDisputesValue ?? 0) + (SHOW_LEGACY_PAYOUT_SURFACES ? 0 : (rev?.openChargebacksValue ?? 0))).toLocaleString('en-IN')}`}
          icon={ShieldAlert}
          variant="blue"
          loading={isStatsLoading}
          subtitle={`${act?.openDisputes ?? 0} disputes · ${act?.openChargebacks ?? 0} chargebacks`}
          onClick={() => navigate('/financial-operations/disputes')}
          clickHint="Click to View"
        />
        <InfoCard
          label="PG Success Rate"
          value={`${hlth?.successRate ?? 0}%`}
          icon={Activity}
          variant="blue"
          loading={isStatsLoading}
          subtitle={`Refund ${hlth?.refundRatio ?? 0}% · Dispute ${hlth?.disputeRatio ?? 0}%`}
          onClick={() => navigate(`/financial-operations/transactions${dateQueryString}`)}
          clickHint="Click to View"
        />
      </InfoCardGrid>

      {/* ─── 2b. Ledger Revenue, Tax, Gateway Fees & Net Collection ───────── */}
      <InfoCardGrid cols={4} className="gap-3.5 w-full min-w-0">
        <InfoCard
          label="Total Commission Earned"
          value={`₹${(rev?.totalCommissionEarned ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          icon={Percent}
          variant="blue"
          loading={isStatsLoading}
          subtitle="Authoritative platform commission ledger"
          onClick={() => navigate(`/financial-operations/commissions${dateQueryString}`)}
          clickHint="Click to View"
        />
        <InfoCard
          label="Total GST"
          value={`₹${(rev?.totalGst ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          icon={Receipt}
          variant="blue"
          loading={isStatsLoading}
          subtitle={`Ledger ₹${(rev?.ledgerGst ?? 0).toLocaleString('en-IN')} · Ride Tax ₹${(rev?.unpostedRideGst ?? 0).toLocaleString('en-IN')}`}
          onClick={() => navigate(`/financial-operations/gst${dateQueryString}`)}
          clickHint="Click to View"
        />
        <InfoCard
          label="Total Razorpay Platform Fee"
          value={`₹${(rev?.totalRazorpayFee ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          icon={CreditCard}
          variant="blue"
          loading={isStatsLoading}
          subtitle={`Incl. GST on MDR: ₹${(rev?.totalRazorpayTax ?? 0).toLocaleString('en-IN')} · ${rev?.razorpayFeeTxnCount ?? 0} txns`}
          onClick={() => navigate(razorpayFeeLink)}
          clickHint="Click to View"
        />
        {SHOW_LEGACY_PAYOUT_SURFACES ? (
          <InfoCard
            label="Total Driver Wallet Balance"
            value={`₹${(rev?.totalDriverWalletBalance ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
            icon={Wallet}
            variant="blue"
            loading={isStatsLoading}
            subtitle={`${rev?.driverWalletCount ?? 0} earnings wallets · Hold ₹${(rev?.totalDriverWalletLocked ?? 0).toLocaleString('en-IN')}`}
            onClick={() => navigate('/financial-operations/driver-wallets')}
            clickHint="Click to View"
          />
        ) : (
          <InfoCard
            label="Net Gateway Revenue"
            value={`₹${(rev?.netRevenue ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
            icon={TrendingUp}
            variant="blue"
            loading={isStatsLoading}
            subtitle="Captured recharges & plans minus refunds"
            onClick={() => navigate(`/financial-operations/transactions${dateQueryString}`)}
            clickHint="Click to View"
          />
        )}
      </InfoCardGrid>

      {/* ─── 2c. Driver Monetization, Recoveries & Ledger Suspense ───────── */}
      <InfoCardGrid cols={4} className="gap-3.5 w-full min-w-0">
        <InfoCard
          label="Prepaid Commission Wallets"
          value={`₹${(rev?.totalCommissionWalletAvailable ?? rev?.totalCommissionWalletBalance ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          icon={Wallet}
          variant="blue"
          loading={isStatsLoading}
          subtitle={`${rev?.commissionWalletCount ?? 0} accounts · Hold ₹${(rev?.totalCommissionWalletReserved ?? 0).toLocaleString('en-IN')} · ${rev?.blockedCommissionDriversCount ?? 0} zero-bal`}
          onClick={() => navigate('/financial-operations/monetization?tab=wallets')}
          clickHint="Click to View"
        />
        <InfoCard
          label="Pending Fee Recoveries"
          value={`₹${(rev?.pendingFeeRecoveriesAmount ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          icon={AlertTriangle}
          variant="blue"
          loading={isStatsLoading}
          subtitle={`${act?.pendingFeeRecoveries ?? 0} open commission/GST dues`}
          onClick={() => navigate('/financial-operations/monetization?tab=recoveries')}
          clickHint="Click to View"
        />
        <InfoCard
          label="Active Driver Subscriptions"
          value={rev?.activeSubscriptionsCount ?? 0}
          icon={CreditCard}
          variant="blue"
          loading={isStatsLoading}
          subtitle={`${rev?.expiringSubscriptionsCount ?? 0} expiring within 72h`}
          onClick={() => navigate('/financial-operations/monetization?tab=subscriptions')}
          clickHint="Click to View"
        />
        <InfoCard
          label="Suspense & Ledger Health"
          value={`₹${(rev?.suspenseBalance ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          icon={Scale}
          variant="blue"
          loading={isStatsLoading}
          subtitle={`${act?.openReviewCases ?? 0} open review cases · ${act?.parkedWebhooks ?? 0} parked webhooks`}
          onClick={() => navigate('/financial-operations/reconciliation?tab=system-health')}
          clickHint="Click to View"
        />
      </InfoCardGrid>

      {/* ─── 3. Live Exception Readiness Strip ─────────────────────────────── */}
      {activeAlerts.length > 0 && (
        <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/40 rounded-xl px-4 py-2.5 flex items-center flex-wrap gap-x-5 gap-y-2 text-xs w-full min-w-0">
          <div className="flex items-center gap-1.5 font-bold text-amber-900 dark:text-amber-300 shrink-0">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <span>Action Required ({activeAlerts.length})</span>
          </div>
          <div className="flex items-center flex-wrap gap-x-4 gap-y-1.5 text-amber-800 dark:text-amber-200 font-medium">
            {activeAlerts.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => navigate(item.path)}
                className="flex items-center gap-1.5 hover:underline cursor-pointer"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-amber-600 shrink-0" />
                <span>
                  {item.count} {item.label}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ─── 4. Main Two-Column Executive Layout ───────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start w-full min-w-0">
        {/* LEFT COLUMN (8 Cols): Preview Tables + Gateway Health */}
        <div className="lg:col-span-8 space-y-5 min-w-0 w-full">
          {/* Table 1: Recent Transactions */}
          <FinanceSectionCard
            title={`RECENT TRANSACTIONS (${transactionsRes?.meta?.totalCount ?? recentTxns.length})`}
            subtitle="Latest payment captures, gateway authorizations, and variance flags."
            icon={<CreditCard className="w-[18px] h-[18px]" strokeWidth={2} />}
            headerRight={
              <CardTableButton
                variant="outline"
                onClick={() => navigate('/financial-operations/transactions')}
                className="text-xs flex items-center gap-1 font-semibold"
              >
                <span>Manage</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </CardTableButton>
            }
            footer={
              <>
                <span className="text-slate-500 dark:text-slate-400">
                  {recentTxns.length > 0
                    ? `Showing 1–${recentTxns.length} of ${transactionsRes?.meta?.totalCount ?? recentTxns.length} transactions`
                    : 'No transactions recorded yet'}
                </span>
                <button
                  type="button"
                  onClick={() => navigate('/financial-operations/transactions')}
                  className="font-bold text-[#1F2B6D] dark:text-blue-400 hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <span>View All Transactions</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </>
            }
          >
            {isTxnsLoading ? (
              <div className="py-10 text-center text-xs text-slate-400">Loading recent transactions…</div>
            ) : isTxnsError ? (
              <div className="py-10 text-center space-y-2 text-xs text-rose-600 dark:text-rose-400">
                <p>Failed to load recent transactions.</p>
                <button
                  type="button"
                  onClick={() => void refetchTxns()}
                  className={FINANCE_OUTLINE_BTN_CLASS}
                >
                  Retry
                </button>
              </div>
            ) : recentTxns.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">No transaction records found.</div>
            ) : (
              <CardTable containerClassName="w-full overflow-x-auto no-scrollbar">
                <CardThead>
                  <tr>
                    <CardTh className="w-8 px-2 text-center">#</CardTh>
                    <CardTh className="px-3">Transaction ID</CardTh>
                    <CardTh className="px-2.5 text-center">Method</CardTh>
                    <CardTh className="px-2.5 text-center">Gateway</CardTh>
                    <CardTh className="px-2.5 text-right">Captured</CardTh>
                    <CardTh className="px-2.5 text-right">Variance</CardTh>
                    <CardTh className="px-2.5 text-center">Status</CardTh>
                    <CardTh className="px-2 text-center">Actions</CardTh>
                  </tr>
                </CardThead>
                <CardTbody>
                  {recentTxns.map((txn, idx) => (
                    <CardTr
                      key={txn.id}
                      onClick={() => setSelectedTxn(txn)}
                    >
                      <CardTd className="px-2 text-center font-semibold text-slate-500 dark:text-slate-400">
                        {idx + 1}
                      </CardTd>
                      <CardTd className="px-3">
                        <span className="font-mono font-bold text-[#1F2B6D] dark:text-blue-400 text-xs whitespace-nowrap">
                          {txn.transactionId}
                        </span>
                      </CardTd>
                      <CardTd className="px-2.5 text-center">
                        <PaymentMethodBadge method={txn.paymentMethod} />
                      </CardTd>
                      <CardTd className="px-2.5 text-center">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 capitalize">
                          {txn.paymentGateway || '—'}
                        </span>
                      </CardTd>
                      <CardTd className="px-2.5 text-right font-mono font-bold text-slate-900 dark:text-white text-xs whitespace-nowrap">
                        ₹{txn.amountCaptured.toFixed(2)}
                      </CardTd>
                      <CardTd className="px-2.5 text-right font-mono font-semibold text-xs whitespace-nowrap">
                        <span className={txn.variance !== 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-400'}>
                          ₹{txn.variance.toFixed(2)}
                        </span>
                      </CardTd>
                      <CardTd className="px-2.5 text-center">
                        <TransactionStatusBadge status={txn.status} />
                      </CardTd>
                      <CardTd className="px-2 text-center" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => navigate(`/financial-operations/transactions/${txn.id}`)}
                          title="Inspect Ledger"
                          className="p-1.5 text-slate-500 hover:text-[#1F2B6D] dark:hover:text-slate-200 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                      </CardTd>
                    </CardTr>
                  ))}
                </CardTbody>
              </CardTable>
            )}
          </FinanceSectionCard>

          {/* Table 2: Pending Fee Recoveries (Prepaid Model) OR Legacy Settlement Batches */}
          {SHOW_LEGACY_PAYOUT_SURFACES ? (
            <FinanceSectionCard
              title={`SETTLEMENT BATCHES (${settlementsRes?.meta?.totalCount ?? recentBatches.length})`}
              subtitle="Driver payout cycles, platform commissions, and net disbursement totals."
              icon={<Landmark className="w-[18px] h-[18px]" strokeWidth={2} />}
              headerRight={
                <CardTableButton
                  variant="outline"
                  onClick={() => navigate('/financial-operations/settlements')}
                  className="text-xs flex items-center gap-1 font-semibold"
                >
                  <span>Manage</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </CardTableButton>
              }
              footer={
                <>
                  <span className="text-slate-500 dark:text-slate-400">
                    {recentBatches.length > 0
                      ? `Showing 1–${recentBatches.length} of ${settlementsRes?.meta?.totalCount ?? recentBatches.length} settlement batches`
                      : 'No settlement batches generated yet'}
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate('/financial-operations/settlements')}
                    className="font-bold text-[#1F2B6D] dark:text-blue-400 hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <span>View All Settlements</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </>
              }
            >
              {isSettlementsLoading ? (
                <div className="py-10 text-center text-xs text-slate-400">Loading settlement batches…</div>
              ) : isSettlementsError ? (
                <div className="py-10 text-center space-y-2 text-xs text-rose-600 dark:text-rose-400">
                  <p>Failed to load settlement batches.</p>
                  <button
                    type="button"
                    onClick={() => void refetchSettlements()}
                    className={FINANCE_OUTLINE_BTN_CLASS}
                  >
                    Retry
                  </button>
                </div>
              ) : recentBatches.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-400">No settlement batches found.</div>
              ) : (
                <CardTable containerClassName="w-full overflow-x-auto no-scrollbar">
                  <CardThead>
                    <tr>
                      <CardTh className="w-8 px-2 text-center">#</CardTh>
                      <CardTh className="px-3">Batch Reference</CardTh>
                      <CardTh className="px-3">Period</CardTh>
                      <CardTh className="px-2 text-center">Drivers</CardTh>
                      <CardTh className="px-2.5 text-right">Net Payable</CardTh>
                      <CardTh className="px-2.5 text-center">Status</CardTh>
                      <CardTh className="px-2 text-center">Actions</CardTh>
                    </tr>
                  </CardThead>
                  <CardTbody>
                    {recentBatches.map((batch, idx) => (
                      <CardTr
                        key={batch.id}
                        onClick={() => setSelectedBatch(batch)}
                      >
                        <CardTd className="px-2 text-center font-semibold text-slate-500 dark:text-slate-400">
                          {idx + 1}
                        </CardTd>
                        <CardTd className="px-3">
                          <span className="font-mono font-bold text-[#1F2B6D] dark:text-blue-400 text-xs whitespace-nowrap">
                            {batch.batchNumber}
                          </span>
                        </CardTd>
                        <CardTd className="px-3 font-mono text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {batch.periodStart} → {batch.periodEnd}
                        </CardTd>
                        <CardTd className="px-2 text-center font-bold text-slate-700 dark:text-slate-200 text-xs">
                          {batch.totalDrivers}
                        </CardTd>
                        <CardTd className="px-2.5 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400 text-xs whitespace-nowrap">
                          ₹{batch.totalNetPayable.toLocaleString('en-IN')}
                        </CardTd>
                        <CardTd className="px-2.5 text-center">
                          <SettlementStatusBadge status={batch.status} />
                        </CardTd>
                        <CardTd className="px-2 text-center" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => navigate(`/financial-operations/settlements/${batch.id}`)}
                            title="Inspect Settlement Batch"
                            className="p-1.5 text-slate-500 hover:text-[#1F2B6D] dark:hover:text-slate-200 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                        </CardTd>
                      </CardTr>
                    ))}
                  </CardTbody>
                </CardTable>
              )}
            </FinanceSectionCard>
          ) : (
            <FinanceSectionCard
              title={`PENDING FEE RECOVERIES (${failuresRes?.meta?.totalCount ?? recentFailures.length})`}
              subtitle="Rides where commission or GST deduction could not be collected at completion."
              icon={<AlertTriangle className="w-[18px] h-[18px]" strokeWidth={2} />}
              headerRight={
                <CardTableButton
                  variant="outline"
                  onClick={() => navigate('/financial-operations/monetization?tab=recoveries')}
                  className="text-xs flex items-center gap-1 font-semibold"
                >
                  <span>Recover / Waive</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </CardTableButton>
              }
              footer={
                <>
                  <span className="text-slate-500 dark:text-slate-400">
                    {recentFailures.length > 0
                      ? `Showing 1–${recentFailures.length} of ${failuresRes?.meta?.totalCount ?? recentFailures.length} open dues`
                      : 'Zero pending commission or GST recovery dues'}
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate('/financial-operations/monetization?tab=recoveries')}
                    className="font-bold text-[#1F2B6D] dark:text-blue-400 hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <span>Open Recovery Queue</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </>
              }
            >
              {isFailuresLoading ? (
                <div className="py-10 text-center text-xs text-slate-400">Loading pending fee recoveries…</div>
              ) : isFailuresError ? (
                <div className="py-10 text-center space-y-2 text-xs text-rose-600 dark:text-rose-400">
                  <p>Failed to load pending fee recoveries.</p>
                  <button
                    type="button"
                    onClick={() => void refetchFailures()}
                    className={FINANCE_OUTLINE_BTN_CLASS}
                  >
                    Retry
                  </button>
                </div>
              ) : recentFailures.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-400">
                  All commission & GST deductions are collected cleanly.
                </div>
              ) : (
                <CardTable containerClassName="w-full overflow-x-auto no-scrollbar">
                  <CardThead>
                    <tr>
                      <CardTh className="w-8 px-2 text-center">#</CardTh>
                      <CardTh className="px-3">Driver</CardTh>
                      <CardTh className="px-2.5">Ride</CardTh>
                      <CardTh className="px-2.5 text-center">Fee Type</CardTh>
                      <CardTh className="px-2.5 text-right">Due</CardTh>
                      <CardTh className="px-2.5 text-right">Wallet Avail.</CardTh>
                      <CardTh className="px-2 text-center">Action</CardTh>
                    </tr>
                  </CardThead>
                  <CardTbody>
                    {recentFailures.map((f, idx) => (
                      <CardTr
                        key={f.id}
                        onClick={() => navigate('/financial-operations/monetization?tab=recoveries')}
                      >
                        <CardTd className="px-2 text-center font-semibold text-slate-500 dark:text-slate-400">
                          {idx + 1}
                        </CardTd>
                        <CardTd className="px-3">
                          <span className="font-bold text-[#1F2B6D] dark:text-white text-xs block truncate max-w-[140px]">
                            {f.driverName || f.driverCode || f.driverId.slice(0, 8)}
                          </span>
                          {f.driverCode && (
                            <span className="text-[10px] font-mono text-slate-400">{f.driverCode}</span>
                          )}
                        </CardTd>
                        <CardTd className="px-2.5 font-mono text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {f.rideCode || f.rideId.slice(0, 8)}
                        </CardTd>
                        <CardTd className="px-2.5 text-center">
                          <FinanceStatusPill
                            label={f.kind === 'GST_RECOVERY' ? 'GST' : 'Commission'}
                            tone={f.kind === 'GST_RECOVERY' ? 'amber' : 'rose'}
                            showDot={false}
                          />
                        </CardTd>
                        <CardTd className="px-2.5 text-right font-mono font-bold text-rose-600 dark:text-rose-400 text-xs whitespace-nowrap">
                          ₹{f.amount.toFixed(2)}
                        </CardTd>
                        <CardTd className="px-2.5 text-right font-mono text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          ₹{(f.currentAvailableBalance ?? 0).toFixed(2)}
                        </CardTd>
                        <CardTd className="px-2 text-center" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => navigate(`/financial-operations/driver-statement/${f.driverId}`)}
                            title="Inspect Driver Statement"
                            className="p-1.5 text-slate-500 hover:text-[#1F2B6D] dark:hover:text-slate-200 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                        </CardTd>
                      </CardTr>
                    ))}
                  </CardTbody>
                </CardTable>
              )}
            </FinanceSectionCard>
          )}

          {/* Card 3: Gateway & Transaction Health Rates */}
          <FinanceSectionCard
            title="TRANSACTION HEALTH & RATIO RATES"
            subtitle="Live payment gateway reliability, settlement completion, and claim ratios."
            icon={<Activity className="w-[18px] h-[18px]" strokeWidth={2} />}
            bodyClassName="p-4 sm:p-5"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {healthMetrics.map((metric) => (
                <div
                  key={metric.label}
                  className="p-3.5 rounded-xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#1F2B6D] dark:text-white">
                      {metric.label}
                    </span>
                    <span className="font-mono text-sm font-extrabold text-[#1F2B6D] dark:text-blue-400">
                      {metric.value}%
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${metric.barClass}`}
                      style={{ width: `${Math.min(100, Math.max(0, metric.value))}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {metric.description}
                  </p>
                </div>
              ))}
            </div>
          </FinanceSectionCard>
        </div>

        {/* RIGHT COLUMN (4 Cols): Quick Actions, Exception Queues & Activity Timeline */}
        <div className="lg:col-span-4 space-y-4 min-w-0 w-full">
          {/* Card 1: Quick Actions (2x2 Grid matching Geographic & GST pages) */}
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/90 dark:border-slate-800 p-4 shadow-sm space-y-3">
            <h3 className="text-sm font-bold text-[#1F2B6D] dark:text-white leading-none">
              Quick Actions
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => navigate('/financial-operations/transactions')}
                className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-[#1F2B6D]/40 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all flex items-center gap-2.5 bg-white dark:bg-slate-900 cursor-pointer text-left"
              >
                <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 text-[#1F2B6D] dark:text-blue-400">
                  <CreditCard className="w-[18px] h-[18px]" strokeWidth={2} />
                </div>
                <div className="min-w-0">
                  <p className="text-[12.5px] font-bold text-[#1F2B6D] dark:text-slate-100 leading-tight">
                    Transactions
                  </p>
                  <p className="text-[11px] text-slate-400 leading-tight truncate">
                    Inspect ledger
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => navigate('/financial-operations/disputes')}
                className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-[#1F2B6D]/40 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all flex items-center gap-2.5 bg-white dark:bg-slate-900 cursor-pointer text-left"
              >
                <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 text-[#1F2B6D] dark:text-blue-400">
                  <ShieldAlert className="w-[18px] h-[18px]" strokeWidth={2} />
                </div>
                <div className="min-w-0">
                  <p className="text-[12.5px] font-bold text-[#1F2B6D] dark:text-slate-100 leading-tight">
                    Disputes
                  </p>
                  <p className="text-[11px] text-slate-400 leading-tight truncate">
                    Resolve claims
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => navigate('/financial-operations/refunds')}
                className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-[#1F2B6D]/40 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all flex items-center gap-2.5 bg-white dark:bg-slate-900 cursor-pointer text-left"
              >
                <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 text-[#1F2B6D] dark:text-blue-400">
                  <RefreshCw className="w-[18px] h-[18px]" strokeWidth={2} />
                </div>
                <div className="min-w-0">
                  <p className="text-[12.5px] font-bold text-[#1F2B6D] dark:text-slate-100 leading-tight">
                    Refunds
                  </p>
                  <p className="text-[11px] text-slate-400 leading-tight truncate">
                    Review & issue refunds
                  </p>
                </div>
              </button>

              {SHOW_LEGACY_PAYOUT_SURFACES ? (
                <>
                  <button
                    type="button"
                    onClick={() => setIsGenerateSettlementOpen(true)}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-[#1F2B6D]/40 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all flex items-center gap-2.5 bg-white dark:bg-slate-900 cursor-pointer text-left"
                  >
                    <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 text-[#1F2B6D] dark:text-blue-400">
                      <Landmark className="w-[18px] h-[18px]" strokeWidth={2} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[12.5px] font-bold text-[#1F2B6D] dark:text-slate-100 leading-tight">
                        Run Settlement
                      </p>
                      <p className="text-[11px] text-slate-400 leading-tight truncate">
                        Calculate driver dues
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => navigate('/financial-operations/payouts')}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-[#1F2B6D]/40 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all flex items-center gap-2.5 bg-white dark:bg-slate-900 cursor-pointer text-left"
                  >
                    <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 text-[#1F2B6D] dark:text-blue-400">
                      <Wallet className="w-[18px] h-[18px]" strokeWidth={2} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[12.5px] font-bold text-[#1F2B6D] dark:text-slate-100 leading-tight">
                        Driver Payouts
                      </p>
                      <p className="text-[11px] text-slate-400 leading-tight truncate">
                        Pay & confirm UTR
                      </p>
                    </div>
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => navigate('/financial-operations/monetization?tab=recoveries')}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-[#1F2B6D]/40 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all flex items-center gap-2.5 bg-white dark:bg-slate-900 cursor-pointer text-left"
                  >
                    <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 text-[#1F2B6D] dark:text-blue-400">
                      <AlertTriangle className="w-[18px] h-[18px]" strokeWidth={2} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[12.5px] font-bold text-[#1F2B6D] dark:text-slate-100 leading-tight">
                        Fee Recoveries
                      </p>
                      <p className="text-[11px] text-slate-400 leading-tight truncate">
                        Collect / waive dues
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => navigate('/financial-operations/monetization?tab=recharge-packs')}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-[#1F2B6D]/40 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all flex items-center gap-2.5 bg-white dark:bg-slate-900 cursor-pointer text-left"
                  >
                    <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 text-[#1F2B6D] dark:text-blue-400">
                      <Wallet className="w-[18px] h-[18px]" strokeWidth={2} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[12.5px] font-bold text-[#1F2B6D] dark:text-slate-100 leading-tight">
                        Recharge Packs
                      </p>
                      <p className="text-[11px] text-slate-400 leading-tight truncate">
                        Configure top-up amounts
                      </p>
                    </div>
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => navigate('/financial-operations/monetization')}
                className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-[#1F2B6D]/40 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all flex items-center gap-2.5 bg-white dark:bg-slate-900 cursor-pointer text-left"
              >
                <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 text-[#1F2B6D] dark:text-blue-400">
                  <DollarSign className="w-[18px] h-[18px]" strokeWidth={2} />
                </div>
                <div className="min-w-0">
                  <p className="text-[12.5px] font-bold text-[#1F2B6D] dark:text-slate-100 leading-tight">
                    Wallets & Plans
                  </p>
                  <p className="text-[11px] text-slate-400 leading-tight truncate">
                    Recharges & dues
                  </p>
                </div>
              </button>
            </div>
          </div>

          {/* Card 2: Exception Action Queues */}
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/90 dark:border-slate-800 p-4 sm:p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-sm font-bold text-[#1F2B6D] dark:text-white leading-none">
                Exception Action Queues
              </h3>
              <button
                type="button"
                onClick={() => navigate('/financial-operations/reconciliation')}
                className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
              >
                Reconcile →
              </button>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {exceptionItems.map((item) => (
                <div
                  key={item.key}
                  onClick={() => navigate(item.path)}
                  className="flex items-center justify-between py-2.5 px-1.5 -mx-1.5 rounded-lg hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition cursor-pointer gap-2 min-w-0"
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                      {item.icon}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-bold text-[#1F2B6D] dark:text-white truncate">
                        {item.label}
                      </p>
                      <p className="text-[11px] text-slate-400 truncate mt-0.5">
                        {item.subtitle}
                      </p>
                    </div>
                  </div>
                  <FinanceStatusPill
                    label={String(item.count)}
                    tone={item.count > 0 ? 'rose' : 'emerald'}
                    showDot={false}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Card 3: Recent Financial Activity Timeline */}
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/90 dark:border-slate-800 p-4 sm:p-5 shadow-sm space-y-3 min-w-0 w-full overflow-hidden">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-sm font-bold text-[#1F2B6D] dark:text-white leading-none">
                Financial Changes Log
              </h3>
              <button
                type="button"
                onClick={() => navigate('/financial-operations/audit-logs')}
                className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
              >
                View All →
              </button>
            </div>

            {isLogsError ? (
              <div className="py-8 text-center space-y-2 text-xs text-rose-600 dark:text-rose-400">
                <p>Failed to load financial changes log.</p>
                <button
                  type="button"
                  onClick={() => void refetchLogs()}
                  className={FINANCE_OUTLINE_BTN_CLASS}
                >
                  Retry
                </button>
              </div>
            ) : recentLogs.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400 flex flex-col items-center gap-1.5">
                <Clock className="w-5 h-5 text-slate-300" />
                <span>No finance activity recorded yet.</span>
              </div>
            ) : (
              <div className="relative pl-5 space-y-3.5 pt-1 before:absolute before:left-2 before:top-2.5 before:bottom-2.5 before:w-0.5 before:bg-slate-200 dark:before:bg-slate-800 min-w-0">
                {recentLogs.map((log, idx) => (
                  <div
                    key={log.id || idx}
                    onClick={() => navigate('/financial-operations/audit-logs')}
                    className="relative space-y-0.5 min-w-0 p-1.5 -m-1.5 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/40 transition cursor-pointer"
                  >
                    <div
                      className={`absolute -left-[13px] top-2.5 w-2 h-2 rounded-full ring-4 ring-white dark:ring-slate-900 ${
                        log.severity === 'critical'
                          ? 'bg-rose-500'
                          : log.severity === 'warning'
                            ? 'bg-amber-500'
                            : 'bg-[#1F2B6D] dark:bg-blue-500'
                      }`}
                    />
                    <div className="flex items-start justify-between gap-2 min-w-0">
                      <p className="text-[12.5px] font-bold text-[#1F2B6D] dark:text-white leading-snug truncate">
                        {log.action.replace(/_/g, ' ')}
                      </p>
                      <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500 whitespace-nowrap shrink-0">
                        {new Date(log.createdAt).toLocaleTimeString('en-IN', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    {log.notes && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-normal line-clamp-2 break-words">
                        {log.notes}
                      </p>
                    )}
                    <p className="text-[10px] font-medium text-slate-400 dark:text-slate-500 truncate">
                      By: {log.user} · {log.correlationId}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <TransactionDetailsModal
        txn={selectedTxn}
        onClose={() => setSelectedTxn(null)}
        onViewDetails={(id) => navigate(`/financial-operations/transactions/${id}`)}
      />

      <SettlementDetailsModal
        batch={selectedBatch}
        onClose={() => setSelectedBatch(null)}
        onViewDetails={(id) => navigate(`/financial-operations/settlements/${id}`)}
      />

      <GenerateSettlementModal
        isOpen={isGenerateSettlementOpen}
        onClose={() => setIsGenerateSettlementOpen(false)}
        onCreated={(batch, count) => {
          setCreatedBatch({ batch, count })
          void handleRefresh()
        }}
      />

      <SuccessModal
        isOpen={Boolean(createdBatch)}
        onClose={() => setCreatedBatch(null)}
        title="Settlement Run Successful"
        message={`Settlement batch${createdBatch?.batch.batchNumber ? ` ${createdBatch.batch.batchNumber}` : ''} with ${createdBatch?.count ?? 0} drivers has been created in Draft status.`}
        primaryButtonText="Back to Overview"
        onPrimaryAction={() => setCreatedBatch(null)}
        secondaryButtonText={createdBatch?.batch.id ? 'Inspect Batch' : undefined}
        onSecondaryAction={
          createdBatch?.batch.id
            ? () => {
                const targetId = createdBatch.batch.id
                setCreatedBatch(null)
                navigate(`/financial-operations/settlements/${targetId}`)
              }
            : undefined
        }
      />
      <PaymentLookupModal
        isOpen={isLookupOpen}
        onClose={() => setIsLookupOpen(false)}
        onOpenReviewCase={() => navigate('/financial-operations/reconciliation?tab=review-cases')}
      />
    </PageWrapper>
  )
}

export default FinancialDashboardPage
