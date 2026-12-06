import React from 'react'
import { Coins, Wallet, HandCoins } from 'lucide-react'
import { useTranslation } from '@/store/i18n.store'
import type { DashboardFinancials, DashboardErrorStatus } from '../types'
import {
  KpiSkeletonGrid,
  DashboardErrorCard,
  DashboardForbiddenCard,
  DashboardUnavailableCard,
  DeltaText,
} from './DashboardSkeletons'

interface FinancialKpisProps {
  financials?: DashboardFinancials
  isLoading?: boolean
  isError?: boolean
  isForbidden?: boolean
  errorStatus?: DashboardErrorStatus
  onRetry?: () => void
}

function formatFinancialDisplay(amount: number): string {
  const num = Number(amount)
  if (!Number.isFinite(num)) return '—'
  const formatted = new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 2,
  }).format(Math.abs(num))
  return num < 0 ? `-₹ ${formatted}` : `₹ ${formatted}`
}

export const FinancialKpis: React.FC<FinancialKpisProps> = ({
  financials,
  isLoading = false,
  isError = false,
  isForbidden = false,
  errorStatus,
  onRetry,
}) => {
  const { t } = useTranslation()

  if (isForbidden) {
    return <DashboardForbiddenCard title="Financial data unavailable" permission="finance:read" />
  }

  if (isLoading) {
    return <KpiSkeletonGrid count={3} columns="grid-cols-1 md:grid-cols-3" />
  }

  if (isError) {
    return (
      <DashboardErrorCard
        title="Financial metrics unavailable"
        message="Unable to load financial summaries. Please verify connection and retry."
        status={errorStatus}
        onRetry={onRetry}
      />
    )
  }

  if (!financials) {
    return <DashboardUnavailableCard title="Financial metrics unavailable" />
  }

  const rideCommission = financials.rideCommissionToday ?? financials.platformRevenueToday
  const gstAmount = typeof financials.gstAmountToday === 'number' ? financials.gstAmountToday : undefined
  const totalWithGst =
    gstAmount !== undefined
      ? Math.round((rideCommission + gstAmount) * 100) / 100
      : financials.platformRevenueToday
  const gstLabel =
    financials.gstRatePct != null ? `${t('dashboard.gst')} (${financials.gstRatePct}%)` : t('dashboard.gst')

  const cards = [
    {
      id: 'platform-revenue',
      label: t('dashboard.platformRevenue'),
      displayValue: formatFinancialDisplay(financials.platformRevenueToday),
      deltaPct: financials.platformRevenueChangePct,
      subtext:
        gstAmount !== undefined
          ? `${t('dashboard.rideCommission')}: ${formatFinancialDisplay(rideCommission)} + ${gstLabel}: ${formatFinancialDisplay(gstAmount)} = ${formatFinancialDisplay(totalWithGst)}`
          : `${t('dashboard.rideCommission')}: ${formatFinancialDisplay(rideCommission)}`,
      breakdown: {
        rideCommission,
        gstAmount,
        gstLabel,
        totalWithGst,
      },
      icon: Coins,
      badgeBg: 'bg-[#1F2B6D]',
    },
    {
      id: 'gross-ride-value',
      label: t('dashboard.grossRideValue'),
      displayValue: formatFinancialDisplay(financials.grossRideValueToday),
      deltaPct: financials.grossRideValueChangePct,
      subtext: 'Total ride value (paid directly to drivers)',
      icon: Wallet,
      badgeBg: 'bg-[#1F2B6D]',
    },
    {
      id: 'driver-ride-collections',
      label: t('dashboard.driverCollections'),
      displayValue: formatFinancialDisplay(financials.driverRideCollectionsToday),
      deltaPct: financials.driverRideCollectionsChangePct,
      subtext: t('dashboard.driverCollectionsSub'),
      icon: HandCoins,
      badgeBg: 'bg-[#1F2B6D]',
    },
  ]

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 w-full">
      {cards.map((c) => {
        const Icon = c.icon

        return (
          <div
            key={c.id}
            className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-sm relative overflow-hidden flex flex-col justify-between text-left select-none transition-all duration-200 hover:shadow-md"
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-4">
                <div
                  className={`w-[42px] h-[42px] rounded-full ${c.badgeBg} flex items-center justify-center text-white shadow-sm flex-shrink-0 [&_svg]:w-5 [&_svg]:h-5 [&_svg]:!text-white [&_svg]:!stroke-white`}
                >
                  <Icon className="w-5 h-5 text-white stroke-white" />
                </div>
                <div>
                  <div className="flex items-baseline gap-1.5 leading-none">
                    <p className="text-2xl font-extrabold text-[#1F2B6D] dark:text-white tracking-tight leading-none">
                      {c.displayValue}
                    </p>
                    <DeltaText pct={c.deltaPct} className="text-xs" />
                  </div>
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1">
                    {c.label}
                  </p>
                </div>
              </div>
            </div>

            {c.breakdown ? (
              <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                <span>
                  {t('dashboard.rideCommission')}:{' '}
                  <strong className="font-bold text-slate-900 dark:text-white">
                    {formatFinancialDisplay(c.breakdown.rideCommission)}
                  </strong>
                </span>
                <span>
                  {c.breakdown.gstLabel}:{' '}
                  <strong className="font-bold text-slate-900 dark:text-white">
                    {formatFinancialDisplay(c.breakdown.gstAmount)}
                  </strong>
                </span>
                <span>
                  Total:{' '}
                  <strong className="font-bold text-[#1F2B6D] dark:text-indigo-300">
                    {formatFinancialDisplay(c.breakdown.totalWithGst)}
                  </strong>
                </span>
              </div>
            ) : (
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <span className="truncate">{c.subtext}</span>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
export default FinancialKpis
