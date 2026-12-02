import React, { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { InfoCard, InfoCardGrid } from '@/shared/components/InfoCard'
import { StatusBadge } from '@/shared/components/StatusBadge'
import { Button } from '@/shared/components/ui/Button'
import { formatExecutiveTimestamp } from '@/shared/components/executive'
import {
  CardTable,
  CardThead,
  CardTh,
  CardTbody,
  CardTr,
  CardTd,
  CardTableButton,
} from '@/shared/components/ui/CardTable'
import { ActionDropdown } from '@/modules/driver-management/components/ActionDropdown'
import {
  AlertTriangle,
  Ban,
  Calendar,
  Car,
  Eye,
  Hexagon,
  Layers,
  PauseCircle,
  RefreshCw,
  Repeat,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react'
import { useRidersOverview } from '../hooks'
import { CustomerLtvCard, formatInrAmount } from '../components'
import type { CustomerLtvMetric } from '../types'

interface DonutSlice {
  label: string
  count: number
  color: string
  percent: number
}

function calcPercent(count: number, total: number): number {
  if (!total || total <= 0) return 0
  return Math.round((count / total) * 100)
}

function formatPhone(phone?: string): string {
  if (!phone) return '—'
  const clean = phone.trim()
  if (clean.startsWith('+91') && clean.length >= 12) {
    const rest = clean.slice(3)
    return `+91 ${rest.slice(0, 5)} ${rest.slice(5)}`
  }
  if (clean.length === 10) {
    return `+91 ${clean.slice(0, 5)} ${clean.slice(5)}`
  }
  return clean
}

function getInitials(name?: string): string {
  if (!name?.trim()) return 'CU'
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

function renderDonutSlices(slices: DonutSlice[], total: number) {
  const radius = 39
  const circumference = 2 * Math.PI * radius
  const strokeWidth = 9.5

  const activeSlices = total > 0 ? slices.filter((s) => s.count > 0) : []
  if (activeSlices.length === 0) {
    return (
      <circle
        cx="50"
        cy="50"
        r={radius}
        stroke="#E2E8F0"
        strokeWidth={strokeWidth}
        fill="transparent"
      />
    )
  }

  if (activeSlices.length === 1) {
    return (
      <circle
        cx="50"
        cy="50"
        r={radius}
        stroke={activeSlices[0].color}
        strokeWidth={strokeWidth}
        fill="transparent"
        className="transition-all duration-500"
      />
    )
  }

  const sliceSum = activeSlices.reduce((sum, s) => sum + s.count, 0)
  const baseTotal = sliceSum > 0 ? sliceSum : total
  const gap = 2.5
  let accumulatedArc = 0

  return activeSlices.map((slice) => {
    const fraction = slice.count / baseTotal
    const arcLength = fraction * circumference
    const visibleDash = Math.max(1, arcLength - gap)
    const strokeDasharray = `${visibleDash} ${circumference - visibleDash}`
    const strokeDashoffset = -accumulatedArc
    accumulatedArc += arcLength

    return (
      <circle
        key={slice.label}
        cx="50"
        cy="50"
        r={radius}
        stroke={slice.color}
        strokeWidth={strokeWidth}
        strokeDasharray={strokeDasharray}
        strokeDashoffset={strokeDashoffset}
        fill="transparent"
        className="transition-all duration-500"
      />
    )
  })
}

export const CustomersOverviewPage: React.FC = () => {
  const navigate = useNavigate()
  const [ltvMetric, setLtvMetric] = useState<CustomerLtvMetric>('gmv')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [lastUpdated, setLastUpdated] = useState(() => formatExecutiveTimestamp())

  const queryParams =
    startDate || endDate
      ? {
          ...(startDate ? { startDate } : {}),
          ...(endDate ? { endDate } : {}),
        }
      : undefined

  const { data: overview, isLoading, isFetching, isError, refetch } = useRidersOverview(queryParams)

  useEffect(() => {
    if (overview) {
      setLastUpdated(formatExecutiveTimestamp())
    }
  }, [overview])

  const counts = overview?.counts
  const isUnavailable = isError && !overview
  const totalCustomers = counts?.totalCustomers ?? 0
  const activeCustomers = counts?.activeCustomers ?? 0
  const suspendedCustomers = counts?.suspendedCustomers ?? 0
  const blockedCustomers = counts?.blockedCustomers ?? 0
  const phoneVerifiedCustomers = counts?.phoneVerifiedCustomers ?? 0
  const customersWithRides = counts?.customersWithRides ?? 0
  const repeatCustomers = counts?.repeatCustomers ?? 0
  const pendingDeletionRequests = counts?.pendingDeletionRequests ?? 0
  const unverifiedPhoneCustomers = Math.max(0, totalCustomers - phoneVerifiedCustomers)
  const restrictedCustomers = suspendedCustomers + blockedCustomers

  const recentCustomers = overview?.recentCustomers ?? []
  const upcomingDeletions = overview?.upcomingDeletions ?? []

  // Funnel Bar Chart Data (100% real backend cohort metrics)
  const funnelBars = useMemo(
    () => [
      { topLabel: 'Total', bottomLabel: 'Customers', value: totalCustomers, color: '#1B2A6B' },
      { topLabel: 'Phone', bottomLabel: 'Verified', value: phoneVerifiedCustomers, color: '#2563EB' },
      { topLabel: 'Booked', bottomLabel: '1+ Ride', value: customersWithRides, color: '#FAC033' },
      { topLabel: 'Repeat', bottomLabel: '(2+ Rides)', value: repeatCustomers, color: '#00C48C' },
      { topLabel: 'Suspended', bottomLabel: '/ Blocked', value: restrictedCustomers, color: '#F05252' },
    ],
    [totalCustomers, phoneVerifiedCustomers, customersWithRides, repeatCustomers, restrictedCustomers],
  )

  const maxBarValue = useMemo(() => {
    const maxVal = Math.max(...funnelBars.map((b) => b.value), 1)
    if (maxVal <= 5) return 5
    if (maxVal <= 10) return 10
    if (maxVal <= 25) return 25
    return Math.ceil(maxVal / 5) * 5
  }, [funnelBars])

  const yAxisTicks = useMemo(() => {
    const step = maxBarValue / 5
    return [maxBarValue, Math.round(step * 4), Math.round(step * 3), Math.round(step * 2), Math.round(step), 0]
  }, [maxBarValue])

  const getBarHeightPercent = (val: number) => {
    if (!val || val <= 0) return 0
    return Math.min(100, Math.max(8, Math.round((val / maxBarValue) * 100)))
  }

  // Donut 1: Customer Ride Engagement
  const engagementSlices = useMemo<DonutSlice[]>(() => {
    const singleRide = Math.max(0, customersWithRides - repeatCustomers)
    const zeroRides = Math.max(0, totalCustomers - customersWithRides)
    return [
      { label: 'Repeat (2+ rides)', count: repeatCustomers, color: '#00C48C', percent: calcPercent(repeatCustomers, totalCustomers) },
      { label: 'Single-Ride', count: singleRide, color: '#1B2A6B', percent: calcPercent(singleRide, totalCustomers) },
      { label: 'No Bookings Yet', count: zeroRides, color: '#FAC033', percent: calcPercent(zeroRides, totalCustomers) },
    ]
  }, [totalCustomers, customersWithRides, repeatCustomers])

  // Donut 2: Customer Account Status
  const statusSlices = useMemo<DonutSlice[]>(
    () => [
      { label: 'Active', count: activeCustomers, color: '#00C48C', percent: calcPercent(activeCustomers, totalCustomers) },
      { label: 'Suspended', count: suspendedCustomers, color: '#F77D2C', percent: calcPercent(suspendedCustomers, totalCustomers) },
      { label: 'Blocked', count: blockedCustomers, color: '#F05252', percent: calcPercent(blockedCustomers, totalCustomers) },
    ],
    [activeCustomers, suspendedCustomers, blockedCustomers, totalCustomers],
  )

  const donutCards = [
    {
      title: 'Customer Ride Engagement',
      centerLabel: 'Customers',
      slices: engagementSlices,
    },
    {
      title: 'Customer Account Status',
      centerLabel: 'Total Accounts',
      slices: statusSlices,
    },
  ]

  const periodBadgeLabel =
    startDate && endDate
      ? `${startDate} to ${endDate}`
      : startDate
        ? `From ${startDate}`
        : endDate
          ? `Until ${endDate}`
          : 'All time'

  const alertRows = [
    {
      title: 'Blocked Accounts',
      subtitle: 'Permanent platform restrictions',
      count: blockedCustomers,
      bgClass: 'bg-rose-50/80 dark:bg-rose-950/20 hover:bg-rose-100/60',
      titleClass: 'text-rose-600 dark:text-rose-400',
      countClass: 'text-rose-600 dark:text-rose-400',
      icon: <Ban className="w-[18px] h-[18px] text-rose-500 shrink-0" />,
      to: '/riders?status=blocked',
    },
    {
      title: 'Pending Deletions',
      subtitle: 'Scheduled erasure in grace period',
      count: pendingDeletionRequests,
      bgClass: 'bg-orange-50/80 dark:bg-amber-950/20 hover:bg-orange-100/60',
      titleClass: 'text-[#1F2B6D] dark:text-slate-100',
      countClass: 'text-orange-500 dark:text-orange-400',
      icon: (
        <div className="w-[18px] h-[18px] rounded-full bg-orange-500 text-white flex items-center justify-center shrink-0 font-bold text-[11px]">
          !
        </div>
      ),
      to: '/riders/deletion-requests',
    },
    {
      title: 'Suspended Accounts',
      subtitle: 'Temporary compliance holds',
      count: suspendedCustomers,
      bgClass: 'bg-amber-50/50 dark:bg-yellow-950/20 hover:bg-amber-100/60',
      titleClass: 'text-[#1F2B6D] dark:text-slate-100',
      countClass: 'text-amber-500 dark:text-amber-400',
      icon: <ShieldAlert className="w-[18px] h-[18px] text-amber-400 shrink-0" fill="currentColor" />,
      to: '/riders?status=suspended',
    },
    {
      title: 'Unverified Phone Accounts',
      subtitle: 'Pending phone OTP verification',
      count: unverifiedPhoneCustomers,
      bgClass: 'bg-blue-50/80 dark:bg-blue-950/20 hover:bg-blue-100/60',
      titleClass: 'text-[#1F2B6D] dark:text-slate-100',
      countClass: 'text-[#1F2B6D] dark:text-blue-400',
      icon: <ShieldCheck className="w-[18px] h-[18px] text-blue-500 shrink-0" fill="currentColor" />,
      to: '/riders',
    },
  ]

  const quickActions = [
    {
      title: 'Customers Directory',
      subtitle: 'Search all accounts',
      icon: <Users className="w-[18px] h-[18px]" strokeWidth={2} />,
      to: '/riders',
    },
    {
      title: 'Deletion Queue',
      subtitle: 'Track erasure requests',
      icon: <ShieldAlert className="w-[18px] h-[18px]" strokeWidth={2} />,
      to: '/riders/deletion-requests',
    },
    {
      title: 'Suspended List',
      subtitle: 'Review held accounts',
      icon: <PauseCircle className="w-[18px] h-[18px]" strokeWidth={2} />,
      to: '/riders?status=suspended',
    },
    {
      title: 'Blocked List',
      subtitle: 'Restricted profiles',
      icon: <Ban className="w-[18px] h-[18px]" strokeWidth={2} />,
      to: '/riders?status=blocked',
    },
  ]

  return (
    <PageWrapper>
      <div className="space-y-6">
        {/* ─── Top Header Matching Driver Management Overview Style ─────────── */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#1F2B6D] dark:text-white">
              Customer Overview
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Complete view of customer cohort engagement, account status, Customer Lifetime Value (LTV), and deletion compliance.
            </p>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-xs text-slate-500 dark:text-slate-400 hidden sm:inline">
              Last updated {lastUpdated}
            </span>
            <button
              type="button"
              onClick={() => {
                void refetch()
                setLastUpdated(formatExecutiveTimestamp())
              }}
              title="Refresh data"
              className="p-2 border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition shadow-2xs cursor-pointer"
            >
              <RefreshCw
                className={`w-4 h-4 ${isFetching ? 'animate-spin text-[#1F2B6D]' : ''}`}
              />
            </button>
            <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm text-xs font-semibold text-slate-700 dark:text-slate-300">
              <Calendar className="w-4 h-4 text-slate-400" />
              <span>{periodBadgeLabel}</span>
            </div>
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={() => navigate('/riders')}
              icon={<Users className="w-4 h-4" />}
            >
              Customers Directory
            </Button>
          </div>
        </div>

        {isError && !overview && (
          <div
            data-testid="customers-overview-error"
            className="p-4 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50/80 dark:bg-rose-950/30 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2.5 text-xs text-rose-700 dark:text-rose-300">
              <AlertTriangle className="w-4 h-4 flex-shrink-0" />
              <span>Failed to load customer overview metrics. Please verify connection and retry.</span>
            </div>
            <button
              type="button"
              onClick={() => void refetch()}
              className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {/* ─── SECTION 1: Top 5 Metric Cards (Single-Color Brand Navy) ─────── */}
        <InfoCardGrid className="grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5">
          <InfoCard
            label="Total Customers"
            value={isUnavailable ? '—' : totalCustomers}
            icon={Users}
            variant="blue"
            loading={isLoading}
            subtitle={
              isUnavailable
                ? 'Unavailable'
                : `${calcPercent(phoneVerifiedCustomers, totalCustomers)}% phone verified (${phoneVerifiedCustomers})`
            }
          />
          <InfoCard
            label="Active Accounts"
            value={isUnavailable ? '—' : activeCustomers}
            icon={UserCheck}
            variant="blue"
            loading={isLoading}
            subtitle={
              isUnavailable ? 'Unavailable' : `${calcPercent(activeCustomers, totalCustomers)}% of customer base`
            }
          />
          <InfoCard
            label="Repeat Customers"
            value={isUnavailable ? '—' : repeatCustomers}
            icon={Repeat}
            variant="blue"
            loading={isLoading}
            subtitle={
              isUnavailable ? 'Unavailable' : `${calcPercent(repeatCustomers, customersWithRides)}% of booking riders`
            }
          />
          <InfoCard
            label="Completed Trips"
            value={isUnavailable ? '—' : overview?.ltv?.completedRides ?? 0}
            icon={Car}
            variant="blue"
            loading={isLoading}
            subtitle={isUnavailable ? 'Unavailable' : `${formatInrAmount(overview?.ltv?.totalGmv ?? 0)} customer GMV`}
          />
          <InfoCard
            label="Pending Deletions"
            value={isUnavailable ? '—' : pendingDeletionRequests}
            icon={ShieldAlert}
            variant="blue"
            loading={isLoading}
            subtitle={isUnavailable ? 'Unavailable' : 'Requests in grace period'}
            onClick={() => navigate('/riders/deletion-requests')}
          />
        </InfoCardGrid>

        {/* ─── SECTION 2: Visualizations (Funnel Bar Chart & 2 Donut Charts) ─ */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5 sm:gap-4">
          {/* 1. Customer Engagement Funnel Bar Chart */}
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/90 dark:border-slate-800 p-3.5 sm:p-4 shadow-sm flex flex-col justify-between">
            <div className="flex items-center justify-between pb-1 mb-1.5">
              <div className="flex items-center gap-2">
                <div className="w-5.5 h-5.5 rounded-full bg-[#1B2A6B] text-white flex items-center justify-center shrink-0 shadow-2xs">
                  <Layers className="w-3 h-3" />
                </div>
                <h3 className="text-sm sm:text-[15px] font-bold text-[#1B2A6B] dark:text-white">
                  Customer Engagement Funnel
                </h3>
              </div>
              <span className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400">
                {isUnavailable ? 'Unavailable' : 'All accounts'}
              </span>
            </div>

            <div className="mt-1">
              <div className="relative h-28 sm:h-30 flex items-end">
                <div className="absolute inset-0 flex flex-col justify-between pointer-events-none pb-0.5">
                  {yAxisTicks.map((val) => (
                    <div key={val} className="flex items-center w-full">
                      <span className="w-5 text-[10px] sm:text-[10.5px] font-medium text-slate-400 text-left shrink-0">
                        {isUnavailable ? '—' : val}
                      </span>
                      <div className="flex-1 border-b border-slate-100 dark:border-slate-800/90" />
                    </div>
                  ))}
                </div>

                <div className="relative z-10 w-full flex items-end justify-between pl-6 pr-1.5 h-full pb-0.5">
                  {funnelBars.map((bar) => (
                    <div key={`${bar.topLabel}-${bar.bottomLabel}`} className="flex flex-col items-center h-full justify-end group">
                      <span className="text-[11px] sm:text-xs font-bold text-[#1B2A6B] dark:text-white mb-1 transition-transform group-hover:scale-110">
                        {isUnavailable ? '—' : bar.value}
                      </span>
                      {!isUnavailable && bar.value > 0 ? (
                        <div
                          className="w-9 sm:w-10 md:w-11 rounded-t-[3px] shadow-2xs transition-all duration-500"
                          style={{ height: `${getBarHeightPercent(bar.value)}%`, backgroundColor: bar.color }}
                        />
                      ) : (
                        <div className="w-9 sm:w-10 md:w-11 h-1 bg-slate-100 dark:bg-slate-800 rounded-t-[2px]" />
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-between items-start pl-6 pr-1.5 mt-2 text-[10px] sm:text-[10.5px] font-medium text-slate-500 dark:text-slate-400 text-center leading-tight">
                {funnelBars.map((bar) => (
                  <div key={`${bar.topLabel}-label`} className="w-9 sm:w-10 md:w-11">
                    <span>{bar.topLabel}</span>
                    <br />
                    <span>{bar.bottomLabel}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* 2 & 3. SVG Donut Charts */}
          {donutCards.map((chart) => (
            <div
              key={chart.title}
              className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/90 dark:border-slate-800 p-3.5 sm:p-4 shadow-sm flex flex-col justify-between"
            >
              <div className="flex items-center justify-between mb-2 sm:mb-2.5">
                <h3 className="text-sm sm:text-[15px] font-bold text-[#1B2A6B] dark:text-white">
                  {chart.title}
                </h3>
              </div>

              <div className="flex items-center justify-between gap-3 sm:gap-4 my-auto">
                <div className="relative w-32 h-32 sm:w-[136px] sm:h-[136px] flex items-center justify-center shrink-0">
                  <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                    {renderDonutSlices(chart.slices, isUnavailable ? 0 : totalCustomers)}
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center select-none pointer-events-none -translate-y-0.5">
                    <span className="text-2xl sm:text-[26px] font-extrabold text-[#1B2A6B] dark:text-white leading-none">
                      {isUnavailable ? '—' : totalCustomers}
                    </span>
                    <span className="text-[10px] sm:text-[10.5px] text-slate-400 font-medium mt-1">
                      {isUnavailable ? 'Unavailable' : chart.centerLabel}
                    </span>
                  </div>
                </div>

                <div className="flex-1 space-y-2 sm:space-y-2.5">
                  {chart.slices.map((item) => (
                    <div key={item.label} className="flex items-center justify-between py-0.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                        <span className="text-xs sm:text-[12.5px] font-medium text-slate-700 dark:text-slate-300 truncate">
                          {item.label}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 shrink-0 pl-1.5">
                        <span className="text-xs sm:text-[13px] font-bold text-slate-900 dark:text-white min-w-[18px] text-right">
                          {isUnavailable ? '—' : item.count}
                        </span>
                        <span className="text-[11px] sm:text-xs text-slate-400 dark:text-slate-400 font-normal w-7 text-right">
                          {isUnavailable ? '—' : `${item.percent}%`}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* ─── SECTION 3: Customer LTV (Total GMV / Commission / GST + IST Range) ─ */}
        <CustomerLtvCard
          ltv={overview?.ltv}
          selectedMetric={ltvMetric}
          onMetricChange={setLtvMetric}
          cohortNote={isUnavailable ? 'Unavailable' : `${totalCustomers} customers`}
          subtitle="Aggregate customer financial contribution across completed rides."
          isLoading={isLoading}
          isFetching={isFetching}
          isError={isError}
          onRetry={() => void refetch()}
          dateFilter={{
            startDate,
            endDate,
            onRangeChange: (start, end) => {
              setStartDate(start)
              setEndDate(end)
            },
            onReset: () => {
              setStartDate('')
              setEndDate('')
            },
          }}
        />

        {/* ─── SECTION 4: Main 8 / 4 Split Grid (Recent Signups, Deletions, Alerts, Quick Actions) ─ */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left Column (8 cols): Tables */}
          <div className="lg:col-span-8 space-y-6 flex flex-col">
            {/* Table 1: Recent Customer Signups */}
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-sm overflow-hidden flex flex-col">
              <div className="px-5 py-4 flex items-center justify-between bg-white dark:bg-slate-900 z-10">
                <div className="flex items-center gap-2.5">
                  <Hexagon className="w-[18px] h-[18px] text-[#1F2B6D] dark:text-[#8B93D9]" strokeWidth={2.5} />
                  <h3 className="text-[15px] font-bold text-[#1F2B6D] dark:text-white leading-tight">
                    Recent Customer Signups
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/riders')}
                  className="text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400 cursor-pointer"
                >
                  View All
                </button>
              </div>

              <CardTable>
                <CardThead>
                  <tr>
                    <CardTh>Customer</CardTh>
                    <CardTh>Customer ID</CardTh>
                    <CardTh>Joined On</CardTh>
                    <CardTh>Trips & GMV</CardTh>
                    <CardTh>Status</CardTh>
                    <CardTh className="text-center">Actions</CardTh>
                  </tr>
                </CardThead>
                <CardTbody>
                  {recentCustomers.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-slate-400">
                        {isLoading ? 'Loading recent customers…' : 'No registered customers yet'}
                      </td>
                    </tr>
                  )}
                  {recentCustomers.map((customer) => {
                    const joinedDate = new Date(customer.joinedAt)
                    const dateStr = isNaN(joinedDate.getTime())
                      ? '—'
                      : joinedDate.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
                    const timeStr = isNaN(joinedDate.getTime())
                      ? ''
                      : joinedDate.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })

                    return (
                      <CardTr key={customer.id} onClick={() => navigate(`/riders/${customer.id}`)}>
                        <CardTd>
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-[#DBEAFE] text-[#1D4ED8] dark:bg-blue-950/40 dark:text-blue-300 font-bold text-[12.5px] flex items-center justify-center shrink-0">
                              {getInitials(customer.fullName)}
                            </div>
                            <div>
                              <p className="font-semibold text-slate-900 dark:text-slate-100">{customer.fullName}</p>
                              <p className="text-[11.5px] text-slate-500 font-medium">{formatPhone(customer.mobileNumber)}</p>
                            </div>
                          </div>
                        </CardTd>

                        <CardTd className="font-mono text-xs font-medium text-slate-600 dark:text-slate-300">
                          {customer.riderId}
                        </CardTd>

                        <CardTd>
                          <p className="font-semibold text-slate-700 dark:text-slate-200">{dateStr}</p>
                          {timeStr && <p className="text-[11.5px] text-slate-400">{timeStr}</p>}
                        </CardTd>

                        <CardTd>
                          <p className="font-bold text-[#1F2B6D] dark:text-[#8B93D9]">
                            {formatInrAmount(customer.ltv?.totalGmv ?? 0)}
                          </p>
                          <p className="text-[11.5px] text-slate-400">
                            {customer.totalRides} {customer.totalRides === 1 ? 'trip' : 'trips'}
                          </p>
                        </CardTd>

                        <CardTd>
                          <StatusBadge status={customer.riderStatus} />
                        </CardTd>

                        <CardTd className="text-center" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-center gap-2">
                            <CardTableButton
                              variant="outline"
                              onClick={() => navigate(`/riders/${customer.id}`)}
                            >
                              Manage
                            </CardTableButton>
                            <ActionDropdown
                              actions={[
                                {
                                  label: 'View Profile',
                                  icon: <Eye className="w-3.5 h-3.5" />,
                                  onClick: () => navigate(`/riders/${customer.id}`),
                                },
                              ]}
                            />
                          </div>
                        </CardTd>
                      </CardTr>
                    )
                  })}
                </CardTbody>
              </CardTable>
            </div>

            {/* Table 2: Upcoming Account Deletions */}
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-sm overflow-hidden flex flex-col flex-1">
              <div className="px-5 py-4 flex items-center justify-between bg-white dark:bg-slate-900 z-10">
                <div className="flex items-center gap-2.5">
                  <Hexagon className="w-[18px] h-[18px] text-[#1F2B6D] dark:text-[#8B93D9]" strokeWidth={2.5} />
                  <h3 className="text-[15px] font-bold text-[#1F2B6D] dark:text-white leading-tight">
                    Upcoming Account Deletions
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/riders/deletion-requests')}
                  className="text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400 cursor-pointer"
                >
                  View All
                </button>
              </div>

              <CardTable>
                <CardThead>
                  <tr>
                    <CardTh>Customer</CardTh>
                    <CardTh>Customer ID</CardTh>
                    <CardTh>Requested On</CardTh>
                    <CardTh>Scheduled Erasure</CardTh>
                    <CardTh>Status</CardTh>
                    <CardTh className="text-center">Action</CardTh>
                  </tr>
                </CardThead>
                <CardTbody>
                  {upcomingDeletions.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-slate-400">
                        No pending customer account deletion requests
                      </td>
                    </tr>
                  )}
                  {upcomingDeletions.map((req) => (
                    <CardTr key={req.id} onClick={() => navigate(`/riders/${req.userId}`)}>
                      <CardTd>
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-full bg-orange-100 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300 text-[10px] font-bold flex items-center justify-center shrink-0">
                            {getInitials(req.fullName)}
                          </div>
                          <div>
                            <p className="font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                              {req.fullName}
                            </p>
                            <p className="text-[11px] text-slate-500">{formatPhone(req.mobileNumber)}</p>
                          </div>
                        </div>
                      </CardTd>

                      <CardTd className="font-mono text-xs text-slate-600 dark:text-slate-300">
                        {req.riderId}
                      </CardTd>

                      <CardTd className="text-slate-500 font-medium whitespace-nowrap">
                        {new Date(req.requestedAt).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </CardTd>

                      <CardTd className="font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap">
                        {new Date(req.scheduledFor).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </CardTd>

                      <CardTd>
                        <StatusBadge status={req.status} />
                      </CardTd>

                      <CardTd className="text-center" onClick={(e) => e.stopPropagation()}>
                        <CardTableButton
                          variant="outline"
                          onClick={() => navigate(`/riders/${req.userId}`)}
                        >
                          Manage
                        </CardTableButton>
                      </CardTd>
                    </CardTr>
                  ))}
                </CardTbody>
              </CardTable>
            </div>
          </div>

          {/* Right Column (4 cols): Compliance & Risk Alerts + Quick Actions */}
          <div className="lg:col-span-4 space-y-6 flex flex-col">
            {/* Customer Compliance & Risk Alerts */}
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-sm overflow-hidden flex flex-col">
              <div className="px-5 py-4 flex items-center justify-between bg-white dark:bg-slate-900 z-10">
                <h3 className="text-[15px] font-bold text-[#1F2B6D] dark:text-white leading-tight">
                  Customer Compliance Alerts
                </h3>
                <button
                  type="button"
                  onClick={() => navigate('/riders/deletion-requests')}
                  className="text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400 cursor-pointer"
                >
                  View All
                </button>
              </div>

              <div className="p-5 pt-2">
                <div className="space-y-3">
                  {alertRows.map((alert) => (
                    <div
                      key={alert.title}
                      onClick={() => navigate(alert.to)}
                      className={`flex items-center justify-between p-3.5 rounded-xl transition-colors cursor-pointer ${alert.bgClass}`}
                    >
                      <div className="flex items-center gap-4">
                        {alert.icon}
                        <div>
                          <p className={`text-xs font-bold ${alert.titleClass}`}>{alert.title}</p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">{alert.subtitle}</p>
                        </div>
                      </div>
                      <span className={`text-base sm:text-lg font-bold ${alert.countClass}`}>
                        {isUnavailable ? '—' : alert.count}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Quick Actions 2x2 Grid Card */}
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/90 dark:border-slate-800 p-4 shadow-sm">
              <h3 className="text-sm font-bold text-[#1F2B6D] dark:text-white mb-3 leading-none">
                Quick Actions
              </h3>
              <div className="grid grid-cols-2 gap-2.5">
                {quickActions.map((qa) => (
                  <button
                    key={qa.title}
                    type="button"
                    onClick={() => navigate(qa.to)}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-[#1F2B6D]/40 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-all flex items-center gap-2.5 bg-white dark:bg-slate-900 cursor-pointer text-left shadow-2xs"
                  >
                    <div className="w-9 h-9 rounded-lg bg-[#1F2B6D]/[0.07] dark:bg-slate-800 flex items-center justify-center flex-shrink-0 text-[#1F2B6D] dark:text-blue-400">
                      {qa.icon}
                    </div>
                    <div className="min-w-0">
                      <p className="text-[12.5px] font-bold text-[#1F2B6D] dark:text-slate-100 leading-tight">
                        {qa.title}
                      </p>
                      <p className="text-[11px] text-slate-400 leading-tight truncate">
                        {qa.subtitle}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </PageWrapper>
  )
}

export default CustomersOverviewPage
