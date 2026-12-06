import React, { useState, useMemo } from 'react'
import {
  Car,
  CheckCircle2,
  XCircle,
  Clock,
  Navigation,
  Star,
  ChevronDown,
  Eye,
  Banknote,
  Users,
  X,
  MapPin,
  Hexagon,
} from 'lucide-react'
import type { DriverDetails } from '../types'
import {
  CardTable,
  CardThead,
  CardTh,
  CardTbody,
  CardTr,
  CardTd,
  CardTableButton,
} from '@/shared/components/ui/CardTable'

export interface DriverRidesPerformanceTabProps {
  driver: DriverDetails
}

export interface RideRecord {
  id: string
  sequenceNumber: number
  dateTime: string
  rideId: string
  service: 'Cab' | 'Auto' | 'Bike' | 'Carpool'
  pickupLocation: string
  dropLocation: string
  fare: string
  distanceKm?: number
  durationMin?: number
  status: 'Completed' | 'Cancelled'
  riderName?: string
  riderPhone?: string
  cancellationReason?: string
  paymentMethod?: string
}

export const DriverRidesPerformanceTab: React.FC<DriverRidesPerformanceTabProps> = ({ driver }) => {
  const [trendRange, setTrendRange] = useState<'7D' | '30D' | '90D'>('30D')
  const [serviceRange, setServiceRange] = useState<'7D' | '30D' | '90D' | '1Y'>('30D')
  const [earningsRange, setEarningsRange] = useState<'7D' | '30D' | '90D'>('30D')
  const [viewingRide, setViewingRide] = useState<RideRecord | null>(null)
  const [showAllRides, setShowAllRides] = useState(false)

  // ── Metrics Calculation (Strictly from Real Driver Record) ────────────────
  const allRides: RideRecord[] = useMemo(() => {
    return (driver.recentRides ?? []).map((r, index) => ({
      id: r.id,
      sequenceNumber: index + 1,
      dateTime: r.dateTime,
      rideId: r.rideId,
      service: r.service,
      pickupLocation: r.pickupLocation,
      dropLocation: r.dropLocation,
      fare: r.fare,
      distanceKm: r.distanceKm,
      durationMin: r.durationMin,
      status: r.status,
      riderName: r.riderName,
      riderPhone: r.riderPhone,
      cancellationReason: r.cancellationReason,
      paymentMethod: r.paymentMethod,
    }))
  }, [driver.recentRides])

  const totalRides = Number(driver.totalTrips ?? 0)
  const completedRidesFromList = allRides.filter((r) => r.status === 'Completed').length
  const cancelledRidesFromList = allRides.filter((r) => r.status === 'Cancelled').length
  const completedRidesDisplay =
    totalRides === 0 ? 0 : allRides.length > 0 ? completedRidesFromList : '—'
  const cancelledRidesDisplay =
    totalRides === 0 ? 0 : allRides.length > 0 ? cancelledRidesFromList : '—'
  const completionRate =
    allRides.length > 0
      ? `${((completedRidesFromList / allRides.length) * 100).toFixed(1)}%`
      : totalRides === 0
        ? '0%'
        : '—'
  const cancellationRate =
    allRides.length > 0
      ? `${((cancelledRidesFromList / allRides.length) * 100).toFixed(1)}%`
      : totalRides === 0
        ? '0%'
        : '—'

  const ridesWithDuration = allRides.filter((r) => typeof r.durationMin === 'number' && r.durationMin > 0)
  const avgDuration =
    ridesWithDuration.length > 0
      ? `${Math.round(ridesWithDuration.reduce((sum, r) => sum + (r.durationMin || 0), 0) / ridesWithDuration.length)} min`
      : '—'

  const ridesWithDistance = allRides.filter((r) => typeof r.distanceKm === 'number' && r.distanceKm > 0)
  const totalDistanceStr =
    ridesWithDistance.length > 0
      ? `${ridesWithDistance.reduce((sum, r) => sum + (r.distanceKm || 0), 0).toFixed(1)} km`
      : totalRides === 0
        ? '0 km'
        : '—'

  const driverRating =
    driver.ratingAvg != null && Number(driver.ratingAvg) > 0
      ? Number(driver.ratingAvg).toFixed(1)
      : '—'
  const totalReviewsCount = driver.recentReviews?.length ?? 0

  // Service breakdown derived from actual ride records (never synthetic %)
  const serviceDistribution = useMemo(() => {
    const counts = {
      Cab: allRides.filter((r) => r.service === 'Cab').length,
      Auto: allRides.filter((r) => r.service === 'Auto').length,
      Bike: allRides.filter((r) => r.service === 'Bike').length,
      Carpool: allRides.filter((r) => r.service === 'Carpool').length,
    }
    const base = allRides.length
    const pct = (count: number) => (base > 0 ? Math.round((count / base) * 100) : 0)
    return [
      { name: 'Cab', count: counts.Cab, pct: pct(counts.Cab), color: '#1F2B6D' },
      { name: 'Auto', count: counts.Auto, pct: pct(counts.Auto), color: '#2563EB' },
      { name: 'Bike', count: counts.Bike, pct: pct(counts.Bike), color: '#38BDF8' },
      { name: 'Carpool', count: counts.Carpool, pct: pct(counts.Carpool), color: '#8B5CF6' },
    ]
  }, [allRides])

  // Real earnings lookup by selected window (null when backend has no data)
  const selectedEarnings = useMemo(() => {
    if (earningsRange === '7D') return driver.earningsWeek ?? null
    if (earningsRange === '30D') return driver.earningsMonth ?? null
    return driver.earningsMonth ?? driver.earningsToday ?? null
  }, [earningsRange, driver.earningsToday, driver.earningsWeek, driver.earningsMonth])

  const recentRides: RideRecord[] = useMemo(() => {
    return showAllRides ? allRides : allRides.slice(0, 5)
  }, [allRides, showAllRides])

  return (
    <div className="w-full space-y-5 text-left">
      {/* ─── 1. Top 6 Metric KPI Row (Consistent with Geographic Management Design) ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5">
        {/* KPI 1: Total Rides */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-sm relative overflow-hidden flex flex-col justify-between">
          <div className="flex items-center gap-3">
            <div className="w-[42px] h-[42px] rounded-full bg-[#1F2B6D] flex items-center justify-center text-white shadow-sm flex-shrink-0">
              <Car className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 truncate">
                Total Rides
              </p>
              <p className="text-2xl font-extrabold text-[#1F2B6D] dark:text-white tracking-tight leading-none mt-0.5">
                {totalRides}
              </p>
            </div>
          </div>
          <p className="text-[11px] text-slate-400 font-medium mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800">
            Assigned lifetime trips
          </p>
        </div>

        {/* KPI 2: Completed Rides */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-sm relative overflow-hidden flex flex-col justify-between">
          <div className="flex items-center gap-3">
            <div className="w-[42px] h-[42px] rounded-full bg-[#1F2B6D] flex items-center justify-center text-white shadow-sm flex-shrink-0">
              <CheckCircle2 className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 truncate">
                Completed Rides
              </p>
              <p className="text-2xl font-extrabold text-[#1F2B6D] dark:text-white tracking-tight leading-none mt-0.5">
                {completedRidesDisplay}
              </p>
            </div>
          </div>
          <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800">
            {completionRate} <span className="text-slate-400 font-normal">completion rate</span>
          </p>
        </div>

        {/* KPI 3: Cancelled Rides */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-sm relative overflow-hidden flex flex-col justify-between">
          <div className="flex items-center gap-3">
            <div className="w-[42px] h-[42px] rounded-full bg-rose-500 flex items-center justify-center text-white shadow-sm flex-shrink-0">
              <XCircle className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 truncate">
                Cancelled Rides
              </p>
              <p className="text-2xl font-extrabold text-[#1F2B6D] dark:text-white tracking-tight leading-none mt-0.5">
                {cancelledRidesDisplay}
              </p>
            </div>
          </div>
          <p className="text-[11px] text-rose-500 font-semibold mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800">
            {cancellationRate} <span className="text-slate-400 font-normal">cancellation rate</span>
          </p>
        </div>

        {/* KPI 4: Avg Ride Duration */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-sm relative overflow-hidden flex flex-col justify-between">
          <div className="flex items-center gap-3">
            <div className="w-[42px] h-[42px] rounded-full bg-[#1F2B6D] flex items-center justify-center text-white shadow-sm flex-shrink-0">
              <Clock className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 truncate">
                Avg. Ride Duration
              </p>
              <p className="text-2xl font-extrabold text-[#1F2B6D] dark:text-white tracking-tight leading-none mt-0.5">
                {avgDuration}
              </p>
            </div>
          </div>
          <p className="text-[11px] text-slate-400 font-medium mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800">
            From recorded trips
          </p>
        </div>

        {/* KPI 5: Total Distance */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-sm relative overflow-hidden flex flex-col justify-between">
          <div className="flex items-center gap-3">
            <div className="w-[42px] h-[42px] rounded-full bg-[#1F2B6D] flex items-center justify-center text-white shadow-sm flex-shrink-0">
              <Navigation className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 truncate">
                Total Distance
              </p>
              <p className="text-2xl font-extrabold text-[#1F2B6D] dark:text-white tracking-tight leading-none mt-0.5">
                {totalDistanceStr}
              </p>
            </div>
          </div>
          <p className="text-[11px] text-slate-400 font-medium mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800">
            From recorded trips
          </p>
        </div>

        {/* KPI 6: Driver Rating */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-sm relative overflow-hidden flex flex-col justify-between">
          <div className="flex items-center gap-3">
            <div className="w-[42px] h-[42px] rounded-full bg-[#1F2B6D] flex items-center justify-center text-white shadow-sm flex-shrink-0">
              <Star className="w-5 h-5 text-amber-400 fill-amber-400" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 truncate">
                Driver Rating
              </p>
              <p className="text-2xl font-extrabold text-[#1F2B6D] dark:text-white tracking-tight leading-none mt-0.5">
                {driverRating}{' '}
                <span className="text-xs font-normal text-slate-400">
                  ({totalReviewsCount} reviews)
                </span>
              </p>
            </div>
          </div>
          <p className="text-[11px] text-slate-400 font-medium mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800">
            Average passenger rating
          </p>
        </div>
      </div>

      {/* ─── 2. Main Two-Column Layout ────────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* ── LEFT COLUMN (Col 8 on lg, Col 8 on xl): Trends & Recent Rides ─── */}
        <div className="lg:col-span-8 space-y-5">
          {/* Card 1: Ride Trends */}
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-sm overflow-hidden flex flex-col">
            <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900">
              <div className="flex items-center gap-2.5">
                <Hexagon className="w-[18px] h-[18px] text-[#1F2B6D] dark:text-[#8B93D9]" strokeWidth={2.5} />
                <div>
                  <h3 className="text-[15px] font-bold text-[#1F2B6D] dark:text-white leading-tight">
                    Ride Trends
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Completed and cancelled rides over time.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-4 flex-wrap">
                {/* Legend */}
                <div className="flex items-center gap-3 text-xs">
                  <span className="flex items-center gap-1.5 font-medium text-slate-600 dark:text-slate-300">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#2563EB]" />
                    Completed Rides
                  </span>
                  <span className="flex items-center gap-1.5 font-medium text-slate-600 dark:text-slate-300">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#EF4444]" />
                    Cancelled Rides
                  </span>
                </div>

                {/* Range Dropdown */}
                <div className="relative">
                  <select
                    value={trendRange}
                    onChange={(e) => setTrendRange(e.target.value as any)}
                    className="text-xs font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg pl-3 pr-7 py-1 text-slate-700 dark:text-slate-200 focus:outline-none appearance-none shadow-2xs cursor-pointer"
                  >
                    <option value="7D">Last 7 Days</option>
                    <option value="30D">Last 30 Days</option>
                    <option value="90D">Last 90 Days</option>
                  </select>
                  <ChevronDown className="w-3 h-3 text-slate-500 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>
            </div>

            {/* Trend Status */}
            <div className="p-6 text-center text-xs text-slate-400">
              {allRides.length > 0 ? (
                <p>
                  Showing {allRides.length} recorded trip{allRides.length === 1 ? '' : 's'} ({completedRidesFromList} completed, {cancelledRidesFromList} cancelled).
                </p>
              ) : (
                <p>No trip history available yet to plot ride trends.</p>
              )}
            </div>
          </div>

          {/* Card 2: Recent Rides Table */}
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-sm overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 bg-white dark:bg-slate-900">
              <div className="flex items-center gap-2.5">
                <Hexagon className="w-[18px] h-[18px] text-[#1F2B6D] dark:text-[#8B93D9]" strokeWidth={2.5} />
                <div>
                  <h3 className="text-[15px] font-bold text-[#1F2B6D] dark:text-white leading-tight">
                    Recent Rides
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Latest rides completed by this driver.
                  </p>
                </div>
              </div>

              {allRides.length > 5 && (
                <button
                  type="button"
                  onClick={() => setShowAllRides(!showAllRides)}
                  className="bg-[#1F2B6D] hover:bg-[#182258] active:scale-[0.98] text-white px-3.5 py-1.5 rounded-[10px] text-xs font-semibold flex items-center gap-1.5 shadow-sm transition cursor-pointer"
                >
                  {showAllRides ? 'Show Less' : 'View All Rides'}
                </button>
              )}
            </div>

            <CardTable containerClassName="overflow-x-auto xl:overflow-x-hidden">
              <CardThead>
                <CardTr>
                  <CardTh className="w-8 px-2 py-2.5 text-center text-[11px] font-semibold text-slate-500 whitespace-nowrap">#</CardTh>
                  <CardTh className="px-2 py-2.5 text-[11px] font-semibold text-slate-500 whitespace-nowrap">Date & Time</CardTh>
                  <CardTh className="px-2 py-2.5 text-[11px] font-semibold text-slate-500 whitespace-nowrap">Ride ID</CardTh>
                  <CardTh className="px-2 py-2.5 text-[11px] font-semibold text-slate-500 whitespace-nowrap">Service</CardTh>
                  <CardTh className="px-2 py-2.5 text-[11px] font-semibold text-slate-500 whitespace-nowrap">Pickup Location</CardTh>
                  <CardTh className="px-2 py-2.5 text-[11px] font-semibold text-slate-500 whitespace-nowrap">Drop Location</CardTh>
                  <CardTh className="px-2 py-2.5 text-center text-[11px] font-semibold text-slate-500 whitespace-nowrap" title="Fare (Paid by Customer)">Fare</CardTh>
                  <CardTh className="px-2 py-2.5 text-center text-[11px] font-semibold text-slate-500 whitespace-nowrap">Status</CardTh>
                  <CardTh className="px-2 py-2.5 text-center w-14 text-[11px] font-semibold text-slate-500 whitespace-nowrap">Actions</CardTh>
                </CardTr>
              </CardThead>

              <CardTbody>
                {recentRides.length === 0 ? (
                  <CardTr>
                    <CardTd colSpan={9} className="text-center py-8 text-slate-400 text-xs">
                      No rides recorded for this driver yet.
                    </CardTd>
                  </CardTr>
                ) : (
                  recentRides.map((ride) => (
                  <CardTr key={ride.id}>
                    <CardTd className="w-8 px-2 py-2 text-center font-medium text-slate-400 text-xs">
                      {ride.sequenceNumber}
                    </CardTd>
                    <CardTd className="px-2 py-2 whitespace-nowrap font-medium text-[11px] text-slate-700 dark:text-slate-300">
                      {ride.dateTime}
                    </CardTd>
                    <CardTd className="px-2 py-2 whitespace-nowrap font-mono font-bold text-[11px] text-[#1F2B6D] dark:text-blue-400">
                      {ride.rideId}
                    </CardTd>
                    <CardTd className="px-2 py-2 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 font-semibold text-[11px] text-slate-700 dark:text-slate-200">
                        <Car className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
                        {ride.service}
                      </span>
                    </CardTd>
                    <CardTd className="px-2 py-2 text-[11px] max-w-[100px] xl:max-w-[125px] truncate text-slate-700 dark:text-slate-300" title={ride.pickupLocation}>
                      {ride.pickupLocation}
                    </CardTd>
                    <CardTd className="px-2 py-2 text-[11px] max-w-[100px] xl:max-w-[125px] truncate text-slate-700 dark:text-slate-300" title={ride.dropLocation}>
                      {ride.dropLocation}
                    </CardTd>
                    <CardTd className="px-2 py-2 text-center font-semibold text-xs text-slate-800 dark:text-slate-100 whitespace-nowrap">
                      {ride.fare}
                    </CardTd>
                    <CardTd className="px-2 py-2 text-center whitespace-nowrap">
                      {ride.status === 'Completed' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#ECFDF5] text-emerald-700 border border-emerald-200/80 dark:bg-emerald-950/40 dark:text-emerald-400">
                          <CheckCircle2 className="w-2.5 h-2.5" /> Completed
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200/80 dark:bg-rose-950/40 dark:text-rose-400">
                          <XCircle className="w-2.5 h-2.5" /> Cancelled
                        </span>
                      )}
                    </CardTd>
                    <CardTd className="px-2 py-2 text-center whitespace-nowrap w-14">
                      <CardTableButton
                        variant="outline"
                        size="sm"
                        onClick={() => setViewingRide(ride)}
                        className="px-2 py-0.5 text-[10.5px]"
                      >
                        <Eye className="w-3 h-3" />
                        <span>View</span>
                      </CardTableButton>
                    </CardTd>
                  </CardTr>
                  ))
                )}
              </CardTbody>
            </CardTable>
          </div>
        </div>

        {/* ── RIGHT COLUMN (Col 4 on lg, Col 4 on xl): Distribution & Earnings ── */}
        <div className="lg:col-span-4 space-y-5">
          {/* Card 1: Service-wise Rides (Donut Chart) */}
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-sm overflow-hidden flex flex-col">
            <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-white dark:bg-slate-900">
              <div className="flex items-center gap-2.5">
                <Hexagon className="w-[18px] h-[18px] text-[#1F2B6D] dark:text-[#8B93D9]" strokeWidth={2.5} />
                <div>
                  <h3 className="text-[15px] font-bold text-[#1F2B6D] dark:text-white leading-tight">
                    Service-wise Rides
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">Distribution of rides by service type.</p>
                </div>
              </div>

              {/* Range Pills */}
              <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg text-[11px] font-bold">
                {(['7D', '30D', '90D', '1Y'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setServiceRange(r)}
                    className={`px-2 py-0.5 rounded-md transition cursor-pointer ${
                      serviceRange === r
                        ? 'bg-[#1F2B6D] text-white shadow-2xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            {/* Donut Chart SVG */}
            <div className="p-5 space-y-4">
              <div className="flex items-center justify-center py-2">
                <div className="relative w-44 h-44 flex items-center justify-center">
                  <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120">
                    <circle
                      cx="60"
                      cy="60"
                      r="48"
                      stroke="#F1F5F9"
                      className="dark:stroke-slate-800"
                      strokeWidth="15"
                      fill="none"
                    />
                    {(() => {
                      const circumference = 2 * Math.PI * 48
                      let cumulativeOffset = 0
                      return serviceDistribution.map((item) => {
                        if (item.pct <= 0) return null
                        const segmentLength = (item.pct / 100) * circumference
                        const offset = -cumulativeOffset
                        cumulativeOffset += segmentLength
                        return (
                          <circle
                            key={item.name}
                            cx="60"
                            cy="60"
                            r="48"
                            stroke={item.color}
                            strokeWidth="15"
                            strokeDasharray={`${segmentLength.toFixed(2)} ${circumference.toFixed(2)}`}
                            strokeDashoffset={offset.toFixed(2)}
                            fill="none"
                          />
                        )
                      })
                    })()}
                  </svg>

                  {/* Donut Center */}
                  <div className="absolute text-center flex flex-col items-center">
                    <span className="text-2xl font-extrabold text-[#1F2B6D] dark:text-white leading-none">
                      {totalRides}
                    </span>
                    <span className="text-[10.5px] font-semibold text-slate-400 mt-1">Total Rides</span>
                  </div>
                </div>
              </div>

              {/* Breakdown List */}
              <div className="space-y-2.5 pt-1">
                {serviceDistribution.map((item) => (
                  <div key={item.name} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                      <span className="font-semibold text-slate-700 dark:text-slate-300">{item.name}</span>
                    </div>
                    <span className="font-bold text-slate-900 dark:text-white">
                      {item.count} <span className="text-slate-400 font-normal">({item.pct}%)</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Card 2: Earnings Overview (Driver) */}
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-sm overflow-hidden flex flex-col">
            <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-white dark:bg-slate-900">
              <div className="flex items-center gap-2.5">
                <Hexagon className="w-[18px] h-[18px] text-[#1F2B6D] dark:text-[#8B93D9]" strokeWidth={2.5} />
                <div>
                  <h3 className="text-[15px] font-bold text-[#1F2B6D] dark:text-white leading-tight">
                    Earnings Overview (Driver)
                  </h3>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Estimated view based on completed rides. Customers pay drivers directly.
                  </p>
                </div>
              </div>

              <div className="relative">
                <select
                  value={earningsRange}
                  onChange={(e) => setEarningsRange(e.target.value as any)}
                  className="text-xs font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg pl-2.5 pr-6 py-1 text-slate-700 dark:text-slate-200 focus:outline-none appearance-none shadow-2xs cursor-pointer"
                >
                  <option value="7D">7D</option>
                  <option value="30D">30D</option>
                  <option value="90D">90D</option>
                </select>
                <ChevronDown className="w-3 h-3 text-slate-400 absolute right-1.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            <div className="p-5 grid grid-cols-2 gap-3">
              {/* Box 1: Total Completed Rides */}
              <div className="p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 text-[#1F2B6D] dark:text-indigo-400 flex items-center justify-center shrink-0">
                  <Users className="w-5 h-5 text-[#1F2B6D] dark:text-indigo-400" />
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-slate-400">Total Rides</p>
                  <p className="text-xl font-extrabold text-[#1F2B6D] dark:text-white leading-none mt-1">
                    {totalRides}
                  </p>
                </div>
              </div>

              {/* Box 2: Recorded Earnings */}
              <div className="p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <Banknote className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-slate-400">Recorded Earnings</p>
                  <p className="text-xl font-extrabold text-slate-900 dark:text-white leading-none mt-1">
                    {selectedEarnings != null
                      ? `₹ ${Number(selectedEarnings).toLocaleString('en-IN')}`
                      : '—'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── Custom Ride Details Modal (Consistent Theme & Popup) ─────────────── */}
      {viewingRide && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 animate-in fade-in duration-150"
        >
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-lg w-full overflow-hidden text-left animate-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="px-6 py-4 bg-[#1F2B6D] text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center">
                  <Car className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="font-bold text-base leading-tight">Ride Details</h3>
                  <p className="text-xs text-blue-200 mt-0.5">
                    Ride ID: <span className="font-mono font-bold">{viewingRide.rideId}</span> • {viewingRide.service}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewingRide(null)}
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <p className="text-xs text-slate-500 font-medium">Status & Date</p>
                  <p className="font-bold text-slate-800 dark:text-white mt-0.5">{viewingRide.dateTime}</p>
                </div>
                {viewingRide.status === 'Completed' ? (
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#ECFDF5] text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400">
                    Completed
                  </span>
                ) : (
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/40 dark:text-rose-400">
                    Cancelled
                  </span>
                )}
              </div>

              <div className="p-3.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-800/30 space-y-2.5 text-xs">
                <div className="flex items-start gap-2">
                  <MapPin className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase">Pickup Location</span>
                    <p className="font-semibold text-slate-800 dark:text-slate-100">{viewingRide.pickupLocation}</p>
                  </div>
                </div>
                <div className="border-l-2 border-dashed border-slate-200 dark:border-slate-700 ml-2 h-3" />
                <div className="flex items-start gap-2">
                  <MapPin className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase">Drop Location</span>
                    <p className="font-semibold text-slate-800 dark:text-slate-100">{viewingRide.dropLocation}</p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30">
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Rider</span>
                  <p className="font-bold text-slate-800 dark:text-slate-100 mt-0.5">{viewingRide.riderName || 'Verified Rider'}</p>
                  <p className="text-slate-400 font-mono text-[11px]">{viewingRide.riderPhone || '—'}</p>
                </div>

                <div className="p-3 rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30">
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Trip Metrics</span>
                  <p className="font-bold text-slate-800 dark:text-slate-100 mt-0.5">
                    {viewingRide.distanceKm} km • {viewingRide.durationMin} mins
                  </p>
                  <p className="text-slate-400 text-[11px]">Payment: {viewingRide.paymentMethod || 'Cash'}</p>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-3.5 bg-slate-50 dark:bg-slate-800/80 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end">
              <button
                type="button"
                onClick={() => setViewingRide(null)}
                className="bg-[#1F2B6D] hover:bg-[#182258] text-white px-4 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer shadow-sm"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
