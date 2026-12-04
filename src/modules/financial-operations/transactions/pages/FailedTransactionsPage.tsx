import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useFailedMetrics } from '../hooks'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { InfoCard, InfoCardGrid } from '@/shared/components/InfoCard'
import {
  FinancePageHeader,
  FinanceSectionCard,
  FINANCE_OUTLINE_BTN_CLASS,
  FINANCE_PAGE_WRAPPER_CLASS,
  formatFinanceTimestamp,
} from '../../components'
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Ban,
  Clock,
  CreditCard,
  ShieldAlert,
} from 'lucide-react'

export const FailedTransactionsPage: React.FC = () => {
  const navigate = useNavigate()
  const [lastUpdated, setLastUpdated] = useState(() => formatFinanceTimestamp())
  const { data: metrics, isLoading, isFetching, isError, refetch } = useFailedMetrics()

  const handleRefresh = async () => {
    await refetch()
    setLastUpdated(formatFinanceTimestamp())
  }

  const reasons = metrics?.reasons || []
  const trends = metrics?.trends || []

  return (
    <PageWrapper className={FINANCE_PAGE_WRAPPER_CLASS}>
      <FinancePageHeader
        title="Gateway Failures Analyzer"
        description="Troubleshoot payment gateway timeouts, bank declines, insufficient funds, and OTP expiration trends."
        backTo="/financial-operations/transactions"
        backTitle="Back to Transaction Ledger"
        lastUpdated={lastUpdated}
        onRefresh={handleRefresh}
        isRefreshing={isFetching}
        actions={
          <button
            type="button"
            onClick={() => navigate('/financial-operations/transactions')}
            className={FINANCE_OUTLINE_BTN_CLASS}
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
            <span>Back to Ledger</span>
          </button>
        }
      />

      {isError && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 flex items-center justify-between gap-3 text-xs text-rose-700 dark:text-rose-300"
        >
          <span className="font-semibold">
            Failed to load gateway failure metrics. Please retry to verify live error codes.
          </span>
          <button
            type="button"
            onClick={() => void refetch()}
            className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold shrink-0 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      <InfoCardGrid cols={5} className="gap-3.5 w-full min-w-0">
        <InfoCard
          label="Failed Today"
          value={metrics?.totalFailedToday || 0}
          icon={Clock}
          variant="blue"
          loading={isLoading}
          subtitle="Last 24 hours"
        />
        <InfoCard
          label="Gateway Timeouts"
          value={metrics?.gatewayTimeouts || 0}
          icon={Activity}
          variant="blue"
          loading={isLoading}
          subtitle="Upstream PG latency"
        />
        <InfoCard
          label="OTP Failures"
          value={metrics?.otpFailures || 0}
          icon={ShieldAlert}
          variant="blue"
          loading={isLoading}
          subtitle="Expired or invalid OTP"
        />
        <InfoCard
          label="Insufficient Funds"
          value={metrics?.insufficientFunds || 0}
          icon={CreditCard}
          variant="blue"
          loading={isLoading}
          subtitle="Customer balance declined"
        />
        <InfoCard
          label="Bank Declines"
          value={metrics?.bankDeclines || 0}
          icon={Ban}
          variant="blue"
          loading={isLoading}
          subtitle="Issuer rejection codes"
        />
      </InfoCardGrid>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch w-full min-w-0">
        <div className="lg:col-span-8 flex">
          <FinanceSectionCard
            title="FAILURE REASONS DISTRIBUTION"
            subtitle="Breakdown of declined authorizations by gateway error code."
            icon={<AlertTriangle className="w-[18px] h-[18px]" strokeWidth={2} />}
            bodyClassName="p-4 sm:p-5 space-y-4"
          >
            {isLoading ? (
              <div className="py-10 text-center text-xs text-slate-400">
                Loading failure breakdown…
              </div>
            ) : reasons.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">
                No gateway failure reasons recorded.
              </div>
            ) : (
              reasons.map((r, idx) => (
                <div key={idx} className="space-y-1.5">
                  <div className="flex justify-between items-center text-xs gap-2">
                    <span className="font-bold text-[#1F2B6D] dark:text-white">
                      {r.reason}{' '}
                      <span className="font-mono text-[11px] font-semibold text-slate-400">
                        ({r.code})
                      </span>
                    </span>
                    <span className="font-mono text-xs font-bold text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {r.count} errors ({r.percent}%)
                    </span>
                  </div>
                  <div className="w-full bg-slate-100 dark:bg-slate-800 h-2.5 rounded-full overflow-hidden">
                    <div
                      className="bg-rose-500 h-full rounded-full transition-all duration-500"
                      style={{ width: `${Math.min(100, Math.max(0, r.percent))}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </FinanceSectionCard>
        </div>

        <div className="lg:col-span-4 flex">
          <FinanceSectionCard
            title="FAILURE TRENDS"
            subtitle="Summary counts across reporting windows."
            icon={<Clock className="w-[18px] h-[18px]" strokeWidth={2} />}
            bodyClassName="p-4 sm:p-5 flex flex-col justify-between gap-4"
          >
            {isLoading ? (
              <div className="py-10 text-center text-xs text-slate-400">
                Loading trends…
              </div>
            ) : trends.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">
                No trend data available.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {trends.map((t, idx) => (
                  <div
                    key={idx}
                    className="flex justify-between items-center py-3 first:pt-0 last:pb-0 text-xs"
                  >
                    <span className="text-slate-600 dark:text-slate-300 font-semibold">
                      {t.label}
                    </span>
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900 font-mono text-xs font-bold">
                      {t.count} failed
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
              Monitor failed captures directly in the{' '}
              <button
                type="button"
                onClick={() => navigate('/financial-operations/transactions')}
                className="font-bold text-[#1F2B6D] dark:text-blue-400 hover:underline cursor-pointer"
              >
                Transactions Ledger
              </button>{' '}
              for retry telemetry.
            </div>
          </FinanceSectionCard>
        </div>
      </div>
    </PageWrapper>
  )
}

export default FailedTransactionsPage
