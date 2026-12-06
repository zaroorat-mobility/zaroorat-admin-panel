import React, { useEffect, useMemo, useRef, useState } from 'react'
import { RefreshCw, Download, FileSpreadsheet, FileText, ChevronDown, DollarSign, Landmark } from 'lucide-react'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { Button } from '@/shared/components/ui/Button'
import { PillTabs } from '@/shared/components/executive/ExecutiveTabs'
import { useAuthStore } from '@/store/auth.store'
import { useDashboardFilterStore, formatDateRangeDisplay } from '@/store/dashboardFilter.store'
import { useTranslation } from '@/store/i18n.store'
import { hasPermission, roleDisplayName } from '@/infrastructure/permissions'
import {
  useDashboardOverview,
  useDashboardFinancials,
  useDashboardAnalytics,
  useDashboardFinancialAnalytics,
  useLiveDrivers,
  useDashboardActivity,
  useDashboardHealth,
  errorStatus,
} from '../hooks'
import { useDashboardRealtime } from '../realtime'
import type { AnalyticsRange } from '../types'
import { exportDashboardExcel, exportDashboardPdf } from '../utils/dashboardExport'
import {
  OperationalKpis,
  FinancialKpis,
  PlatformRevenueAreaChart,
  GrossRideValueAreaChart,
  RideStatusDonutChart,
  RidesByHourBarChart,
  LiveOperationsMapSection,
  LiveDriversTable,
  RecentActivityTimeline,
  SystemHealthSection,
  RealtimeStatusBadge,
  ExistingRoleDashboardResolver,
  LazyFinancialOperationsDashboard,
  RoleModulesSection,
} from '../components'

export const DashboardPage: React.FC = () => {
  const [analyticsRange, setAnalyticsRange] = useState<AnalyticsRange>('7d')
  const [financeTab, setFinanceTab] = useState<'overview' | 'operations'>('overview')
  const [exportMenuOpen, setExportMenuOpen] = useState(false)
  const [exportingFormat, setExportingFormat] = useState<'pdf' | 'xlsx' | null>(null)
  const [exportError, setExportError] = useState<string | null>(null)
  const exportMenuRef = useRef<HTMLDivElement>(null)

  const user = useAuthStore((state) => state.user)
  const { preset, startDate, endDate } = useDashboardFilterStore()
  const { t, language } = useTranslation()

  const dateRange = useMemo(
    () => (preset === 'today' ? undefined : { startDate, endDate }),
    [preset, startDate, endDate],
  )

  useEffect(() => {
    if (!exportMenuOpen) return
    const handlePointer = (event: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(event.target as Node)) {
        setExportMenuOpen(false)
      }
    }
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setExportMenuOpen(false)
    }
    document.addEventListener('mousedown', handlePointer)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('mousedown', handlePointer)
      document.removeEventListener('keydown', handleKey)
    }
  }, [exportMenuOpen])

  const canReadOps = hasPermission(user, 'operations:read')
  const canReadFinance = hasPermission(user, 'finance:read')
  const canReadDrivers = hasPermission(user, 'drivers:read')
  const hasAnyDashboardDomain = canReadOps || canReadFinance

  // One socket for the page; the server grants rooms from operations:read / finance:read / drivers:read.
  // Its hints invalidate specific queries (see realtime.ts); nothing is ever read from it.
  const realtime = useDashboardRealtime(canReadOps || canReadFinance || canReadDrivers)

  // Real React Query data hooks; each exposes isForbidden (missing permission or backend 403)
  const overview = useDashboardOverview(dateRange)
  const financials = useDashboardFinancials(dateRange)
  const financialAnalytics = useDashboardFinancialAnalytics(analyticsRange, dateRange)
  const analytics = useDashboardAnalytics(dateRange)
  // 200 = backend maximum, so the map is not silently cut at the default 50
  const liveDrivers = useLiveDrivers({ limit: 200 })
  const activity = useDashboardActivity({ limit: 7, ...(dateRange ?? {}) })
  const health = useDashboardHealth()

  // Coordinated manual refresh; forbidden sections are skipped (the request would only 403)
  const handleRefreshAll = () => {
    for (const q of [overview, financials, financialAnalytics, analytics, liveDrivers, activity, health]) {
      if (!q.isForbidden) q.refetch()
    }
  }

  const handleExport = async (format: 'pdf' | 'xlsx') => {
    setExportError(null)
    setExportingFormat(format)
    setExportMenuOpen(false)
    try {
      const payload = {
        startDate,
        endDate,
        analyticsRange,
        overview: overview.data,
        financials: financials.data,
        financialAnalytics: financialAnalytics.data,
        analytics: analytics.data,
        liveDrivers: liveDrivers.data,
        activities: activity.data?.activities,
        health: health.data,
      }
      if (format === 'pdf') {
        await exportDashboardPdf(payload)
      } else {
        await exportDashboardExcel(payload)
      }
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Failed to generate dashboard report.')
    } finally {
      setExportingFormat(null)
    }
  }

  // Revenue and ride-value series (finance:read)
  const financialAnalyticsState = {
    isLoading: financialAnalytics.isLoading,
    isError: financialAnalytics.isError,
    isForbidden: financialAnalytics.isForbidden,
    errorStatus: errorStatus(financialAnalytics.error),
    onRetry: financialAnalytics.refetch,
  }

  // Today's ride outcomes and rides by hour (operations:read)
  const analyticsState = {
    isLoading: analytics.isLoading,
    isError: analytics.isError,
    isForbidden: analytics.isForbidden,
    errorStatus: errorStatus(analytics.error),
    onRetry: analytics.refetch,
  }

  const liveDriversState = {
    isLoading: liveDrivers.isLoading,
    isError: liveDrivers.isError,
    isForbidden: liveDrivers.isForbidden,
    errorStatus: errorStatus(liveDrivers.error),
    onRetry: liveDrivers.refetch,
  }

  // Custom / single-domain roles without operations:read or finance:read render their exact existing module dashboard
  if (!hasAnyDashboardDomain) {
    return <ExistingRoleDashboardResolver user={user} />
  }

  return (
    <PageWrapper className="max-w-[1720px] w-full">
      {/* ─── DASHBOARD HEADER ────────────────────────────────────────────── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200/80 dark:border-slate-800 pb-5 text-left">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">
              {t('dashboard.title')}
            </h1>
            {user?.role && (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200 border border-slate-200/80 dark:border-slate-700">
                {roleDisplayName(user.role)}
              </span>
            )}
            {preset !== 'today' && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#1F2B6D]/10 text-[#1F2B6D] dark:bg-blue-950/60 dark:text-blue-200">
                {formatDateRangeDisplay(startDate, endDate, language)}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {t('dashboard.subtitle')}
          </p>
          <div className="mt-1.5">
            <RealtimeStatusBadge state={realtime} />
          </div>
        </div>

        {/* Header Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Refresh Button */}
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefreshAll}
            loading={overview.isFetching || financials.isFetching}
            className="text-xs font-semibold"
            title="Refresh dashboard metrics"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 mr-1 ${overview.isFetching || financials.isFetching ? 'animate-spin' : ''}`}
            />
            {overview.isFetching || financials.isFetching ? t('dashboard.refreshing') : t('dashboard.refresh')}
          </Button>

          {/* Export Report Dropdown (PDF + Excel, no window.print()) */}
          <div className="relative" ref={exportMenuRef}>
            <Button
              variant="primary"
              size="sm"
              loading={exportingFormat !== null}
              aria-haspopup="menu"
              aria-expanded={exportMenuOpen}
              onClick={() => setExportMenuOpen((prev) => !prev)}
              className="text-xs font-bold shadow-xs bg-[#1F2B6D] hover:bg-[#192359] text-white"
            >
              <Download className="h-3.5 w-3.5 mr-1.5" />
              {t('dashboard.exportReport')}
              <ChevronDown className="h-3.5 w-3.5 ml-1" />
            </Button>

            {exportMenuOpen && (
              <div
                role="menu"
                aria-label="Export Dashboard Report Format"
                className="absolute right-0 mt-1.5 w-52 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-lg py-1.5 z-50"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => handleExport('pdf')}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-left text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  <FileText className="h-4 w-4 text-rose-600 dark:text-rose-400 flex-shrink-0" />
                  <span>{t('dashboard.exportPdf')}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => handleExport('xlsx')}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-left text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  <FileSpreadsheet className="h-4 w-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
                  <span>{t('dashboard.exportExcel')}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {exportError && (
        <div
          role="alert"
          className="mt-3 rounded-lg border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 px-3 py-2 text-xs text-rose-800 dark:text-rose-200 flex items-center justify-between"
        >
          <span>{exportError}</span>
          <button
            type="button"
            onClick={() => setExportError(null)}
            className="font-semibold underline ml-4"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="space-y-6 pt-5 text-left">
        {/* Finance-only role can toggle directly into the full existing FinancialDashboardPage */}
        {!canReadOps && canReadFinance && (
          <div className="pt-1">
            <PillTabs
              tabs={[
                { id: 'overview', label: 'Financial Overview', icon: DollarSign },
                { id: 'operations', label: 'Financial Operations Dashboard', icon: Landmark },
              ]}
              activeTab={financeTab}
              onChange={(id) => setFinanceTab(id as 'overview' | 'operations')}
            />
          </div>
        )}

        {!canReadOps && canReadFinance && financeTab === 'operations' ? (
          <LazyFinancialOperationsDashboard />
        ) : (
          <>
            {/* ─── SECTION A: OPERATIONAL KPIS ─────────────────────────────────── */}
            {canReadOps && (
              <section aria-label="Operational KPIs">
                <OperationalKpis
                  overview={overview.data}
                  isLoading={overview.isLoading}
                  isError={overview.isError}
                  isForbidden={overview.isForbidden}
                  errorStatus={errorStatus(overview.error)}
                  onRetry={overview.refetch}
                />
              </section>
            )}

            {/* ─── SECTION B: FINANCIAL KPIS ───────────────────────────────────── */}
            {canReadFinance && (
              <section aria-label="Financial KPIs">
                <FinancialKpis
                  financials={financials.data}
                  isLoading={financials.isLoading}
                  isError={financials.isError}
                  isForbidden={financials.isForbidden}
                  errorStatus={errorStatus(financials.error)}
                  onRetry={financials.refetch}
                />
              </section>
            )}

            {/* ─── SECTION C: ANALYTICS & STATUS DISTRIBUTION ──────────────────── */}
            {canReadOps && canReadFinance && (
              <section aria-label="Operational Analytics" className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                <PlatformRevenueAreaChart
                  data={financialAnalytics.data?.platformRevenueTrend}
                  range={analyticsRange}
                  onRangeChange={setAnalyticsRange}
                  {...financialAnalyticsState}
                />
                <GrossRideValueAreaChart
                  data={financialAnalytics.data?.grossRideValueTrend}
                  range={analyticsRange}
                  onRangeChange={setAnalyticsRange}
                  {...financialAnalyticsState}
                />
                <RideStatusDonutChart
                  distribution={analytics.data?.rideStatusDistribution}
                  {...analyticsState}
                />
              </section>
            )}

            {!canReadOps && canReadFinance && (
              <section aria-label="Financial Analytics" className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <PlatformRevenueAreaChart
                  data={financialAnalytics.data?.platformRevenueTrend}
                  range={analyticsRange}
                  onRangeChange={setAnalyticsRange}
                  {...financialAnalyticsState}
                />
                <GrossRideValueAreaChart
                  data={financialAnalytics.data?.grossRideValueTrend}
                  range={analyticsRange}
                  onRangeChange={setAnalyticsRange}
                  {...financialAnalyticsState}
                />
              </section>
            )}

            {canReadOps && !canReadFinance && (
              <section aria-label="Operational Analytics" className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <RideStatusDonutChart
                  distribution={analytics.data?.rideStatusDistribution}
                  {...analyticsState}
                />
                <RidesByHourBarChart
                  data={analytics.data?.ridesByHour}
                  {...analyticsState}
                />
              </section>
            )}

            {/* ─── SECTION D: LIVE OPERATIONS MAP, DRIVERS & ACTIVITY ───────────── */}
            {canReadOps && (
              <section aria-label="Live Telemetry" className="grid grid-cols-1 xl:grid-cols-[3.6fr_5.8fr_2.6fr] gap-4 items-stretch">
                <div className="h-full flex flex-col min-w-0">
                  <LiveOperationsMapSection
                    drivers={liveDrivers.data?.drivers}
                    onlineCount={liveDrivers.data?.onlineCount}
                    onTripCount={liveDrivers.data?.onTripCount}
                    busyCount={liveDrivers.data?.busyCount}
                    breakCount={liveDrivers.data?.breakCount}
                    offlineCount={liveDrivers.data?.offlineCount}
                    gpsStaleAfterSec={liveDrivers.data?.gpsStaleAfterSec}
                    dataUpdatedAt={liveDrivers.dataUpdatedAt || undefined}
                    dateRange={dateRange}
                    {...liveDriversState}
                  />
                </div>

                <div className="h-full flex flex-col min-w-0">
                  <LiveDriversTable
                    drivers={liveDrivers.data?.drivers}
                    onlineCount={liveDrivers.data?.onlineCount}
                    {...liveDriversState}
                  />
                </div>

                <div className="h-full flex flex-col min-w-0">
                  <RecentActivityTimeline
                    activities={activity.data?.activities}
                    isLoading={activity.isLoading}
                    isError={activity.isError}
                    isForbidden={activity.isForbidden}
                    errorStatus={errorStatus(activity.error)}
                    onRetry={activity.refetch}
                  />
                </div>
              </section>
            )}

            {/* ─── SECTION E: SYSTEM HEALTH & HOURLY PATTERNS ──────────────────── */}
            {canReadOps && canReadFinance && (
              <section aria-label="System Infrastructure & Hourly Pattern" className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
                <div className="xl:col-span-8 flex flex-col">
                  <SystemHealthSection
                    health={health.data}
                    isLoading={health.isLoading}
                    isError={health.isError}
                    isForbidden={health.isForbidden}
                    errorStatus={errorStatus(health.error)}
                    onRetry={health.refetch}
                  />
                </div>
                <div className="xl:col-span-4 flex flex-col">
                  <RidesByHourBarChart
                    data={analytics.data?.ridesByHour}
                    {...analyticsState}
                  />
                </div>
              </section>
            )}

            {canReadOps && !canReadFinance && (
              <section aria-label="System Infrastructure">
                <SystemHealthSection
                  health={health.data}
                  isLoading={health.isLoading}
                  isError={health.isError}
                  isForbidden={health.isForbidden}
                  errorStatus={errorStatus(health.error)}
                  onRetry={health.refetch}
                />
              </section>
            )}

            {/* ─── SECTION F: ROLE WORKSPACE SHORTCUTS ────────────────────────── */}
            {(!canReadOps || !canReadFinance) && (
              <RoleModulesSection user={user} compact={hasAnyDashboardDomain} />
            )}
          </>
        )}
      </div>
    </PageWrapper>
  )
}

export default DashboardPage
