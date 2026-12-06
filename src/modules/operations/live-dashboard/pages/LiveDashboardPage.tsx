import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Activity,
  AlertTriangle,
  Car,
  CheckCircle,
  Clock,
  Map as MapIcon,
  MapPin,
  Phone,
  User,
  Users,
  XCircle,
} from 'lucide-react'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { InfoCard, InfoCardGrid } from '@/shared/components/InfoCard'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { LiveMap } from '@/shared/components/maps/LiveMap'
import { resolveRoutePath } from '@/shared/utils/polyline'
import {
  ExecutiveFilterBar,
  ExecutivePageHeader,
  ExecutiveSearchInput,
  PillTabs,
  SectionCard,
  StatusPill,
  EXECUTIVE_OUTLINE_BTN_CLASS,
  EXECUTIVE_PAGE_WRAPPER_CLASS,
  formatExecutiveTimestamp,
  formatStatusLabel,
  type ExecutiveTabItem,
  type StatusPillTone,
} from '@/shared/components/executive'
import {
  useActiveRides,
  useLiveAlerts,
  useLiveDrivers,
  useLiveMap,
  useLiveSummary,
} from '../../hooks'
import { ActiveRideDetailsModal } from '../../ride-monitor/components'
import type { BackendActiveRide, BackendLiveDriver } from '../../api'

const getActiveRideTone = (status: string): StatusPillTone => {
  if (status === 'IN_PROGRESS') return 'emerald'
  if (status === 'DRIVER_ARRIVING' || status === 'DRIVER_ARRIVED') return 'amber'
  if (status === 'SEARCHING' || status === 'REQUESTED') return 'blue'
  return 'slate'
}

const getDriverTone = (status: string): StatusPillTone => {
  if (status === 'ONLINE') return 'emerald'
  if (status === 'ON_TRIP' || status === 'BUSY') return 'amber'
  if (status === 'OFFLINE') return 'rose'
  return 'slate'
}

export const LiveDashboardPage: React.FC = () => {
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState<'rides' | 'drivers' | 'map' | 'alerts'>('rides')
  const [search, setSearch] = useState('')
  const [refreshInterval, setRefreshInterval] = useState<number>(15000)
  const [lastUpdated, setLastUpdated] = useState(() => formatExecutiveTimestamp())
  const [detailRide, setDetailRide] = useState<BackendActiveRide | null>(null)

  const pollConfig: { refetchInterval: number | false } = {
    refetchInterval: refreshInterval > 0 ? refreshInterval : false,
  }

  const {
    data: summary,
    isError: isSummaryError,
    refetch: refetchSummary,
    isFetching: isFetchingSummary,
  } = useLiveSummary(undefined, pollConfig)
  const {
    data: activeRidesData,
    isLoading: isLoadingRides,
    isError: isRidesError,
    refetch: refetchRides,
  } = useActiveRides({ search, limit: 50 }, pollConfig)
  const {
    data: driversData,
    isLoading: isLoadingDrivers,
    isError: isDriversError,
    refetch: refetchDrivers,
  } = useLiveDrivers({ search, limit: 50 }, pollConfig)
  const {
    data: alertsData,
    isError: isAlertsError,
    refetch: refetchAlerts,
  } = useLiveAlerts(undefined, pollConfig)
  const {
    data: mapData,
    isError: isMapError,
    refetch: refetchMap,
  } = useLiveMap(undefined, pollConfig)

  const handleRefreshAll = async () => {
    await Promise.allSettled([
      refetchSummary(),
      refetchRides(),
      refetchDrivers(),
      refetchAlerts(),
      refetchMap(),
    ])
    setLastUpdated(formatExecutiveTimestamp())
  }

  const activeRides = activeRidesData?.data || []
  const drivers = driversData?.data || []
  const alerts = alertsData || []

  const rideColumns: DataTableColumn<BackendActiveRide>[] = [
    {
      key: 'rideCode',
      label: 'Ride ID / Code',
      align: 'left',
      render: (val: string, row) => (
        <div>
          <span className="font-mono font-bold text-[#1F2B6D] dark:text-blue-400 text-xs">
            {val || row.id.slice(0, 8)}
          </span>
          <div className="text-[11px] text-slate-500 font-mono">
            {new Date(row.bookingTime).toLocaleTimeString('en-IN')}
          </div>
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      align: 'center',
      render: (val: string) => (
        <StatusPill
          label={formatStatusLabel(val)}
          tone={getActiveRideTone(val)}
          pulse={val === 'SEARCHING'}
        />
      ),
    },
    {
      key: 'customer',
      label: 'Customer',
      align: 'left',
      render: (_: unknown, row) => (
        <div className="space-y-0.5 text-xs text-left">
          <div className="font-bold text-[#1F2B6D] dark:text-white flex items-center gap-1.5">
            <User className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            <span>{row.customer.fullName || 'Customer'}</span>
          </div>
          <div className="text-[11px] text-slate-500 font-mono flex items-center gap-1">
            <Phone className="h-3 w-3 text-slate-400 shrink-0" />
            <span>{row.customer.phone}</span>
          </div>
        </div>
      ),
    },
    {
      key: 'driver',
      label: 'Driver & Vehicle',
      align: 'left',
      render: (_: unknown, row) => (
        <div className="space-y-0.5 text-xs text-left">
          {row.driver ? (
            <>
              <div className="font-bold text-slate-800 dark:text-white flex items-center gap-1.5">
                <Car className="h-3.5 w-3.5 text-[#1F2B6D] dark:text-blue-400 shrink-0" />
                <span>{row.driver.fullName}</span>
              </div>
              <div className="text-[11px] text-slate-500 font-mono">
                {row.vehicle.licensePlate || 'N/A'} · {row.vehicle.typeName || row.vehicle.typeCode}
              </div>
            </>
          ) : (
            <StatusPill label="Searching Driver" tone="amber" pulse />
          )}
        </div>
      ),
    },
    {
      key: 'pickup',
      label: 'Route',
      align: 'left',
      render: (_: unknown, row) => (
        <div className="space-y-1 text-[11px] max-w-[220px]">
          <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
            <MapPin className="h-3 w-3 text-emerald-500 shrink-0" />
            <span className="truncate">{row.pickup.address}</span>
          </div>
          <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
            <MapPin className="h-3 w-3 text-rose-500 shrink-0" />
            <span className="truncate">{row.drop.address}</span>
          </div>
        </div>
      ),
    },
    {
      key: 'elapsedMinutes',
      label: 'Duration / Wait',
      align: 'center',
      render: (val: number, row) => (
        <div className="text-xs text-center font-mono">
          <div className="font-semibold text-slate-800 dark:text-slate-200">{val} min elapsed</div>
          {row.waitTimeMin > 5 && (
            <div className="text-[11px] text-rose-600 dark:text-rose-400 font-bold flex items-center justify-center gap-0.5">
              <AlertTriangle className="h-3 w-3" />
              <span>{row.waitTimeMin}m wait</span>
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'center',
      render: (_: unknown, row) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            setDetailRide(row)
          }}
          className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[#1F2B6D] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition shadow-2xs cursor-pointer"
        >
          View
        </button>
      ),
    },
  ]

  const driverColumns: DataTableColumn<BackendLiveDriver>[] = [
    {
      key: 'driverNumber',
      label: 'Driver ID',
      align: 'left',
      render: (val: string, row) => (
        <div>
          <span className="font-mono font-bold text-[#1F2B6D] dark:text-blue-400 text-xs">
            {val || row.id.slice(0, 8)}
          </span>
          <div className="font-semibold text-xs text-slate-800 dark:text-white">{row.fullName}</div>
        </div>
      ),
    },
    {
      key: 'phoneNumber',
      label: 'Contact',
      align: 'left',
      render: (val: string) => (
        <span className="font-mono text-xs text-slate-500 dark:text-slate-400">{val}</span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      align: 'center',
      render: (val: string) => (
        <StatusPill label={formatStatusLabel(val)} tone={getDriverTone(val)} />
      ),
    },
    {
      key: 'vehicle',
      label: 'Vehicle',
      align: 'left',
      render: (_: unknown, row) => (
        <div className="text-xs">
          <div className="font-semibold font-mono text-slate-800 dark:text-slate-200">
            {row.vehicle?.licensePlate || 'N/A'}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            {row.vehicle?.model || ''} ({row.vehicle?.type || 'Standard'})
          </div>
        </div>
      ),
    },
    {
      key: 'location',
      label: 'Live GPS',
      align: 'left',
      render: (_: unknown, row) => (
        <div className="text-xs font-mono">
          {row.location ? (
            <div>
              <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                {row.location.lat.toFixed(4)}, {row.location.lng.toFixed(4)}
              </span>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {row.location.speedKmh ? `${Math.round(row.location.speedKmh)} km/h · ` : ''}
                {new Date(row.location.updatedAt).toLocaleTimeString('en-IN')}
              </div>
            </div>
          ) : (
            <span className="text-slate-400 italic font-sans">No GPS signal</span>
          )}
        </div>
      ),
    },
    {
      key: 'currentRide',
      label: 'Active Ride',
      align: 'center',
      render: (_: unknown, row) =>
        row.currentRide ? (
          <button
            type="button"
            onClick={() => navigate(`/operations/ride-monitor/${row.currentRide?.id}`)}
            className="text-xs font-mono font-bold text-[#1F2B6D] dark:text-blue-400 hover:underline cursor-pointer"
          >
            {row.currentRide.rideCode}
          </button>
        ) : (
          <span className="text-xs text-slate-400">Idle</span>
        ),
    },
  ]

  const tabs: ExecutiveTabItem[] = [
    { id: 'rides', label: 'Active Rides', count: activeRides.length, icon: Activity },
    { id: 'drivers', label: 'Driver Fleet', count: drivers.length, icon: Users },
    { id: 'map', label: 'Live Map', icon: MapIcon },
    { id: 'alerts', label: 'Alerts & Delays', count: alerts.length, icon: AlertTriangle },
  ]

  return (
    <PageWrapper className={EXECUTIVE_PAGE_WRAPPER_CLASS}>
      <ExecutivePageHeader
        title="Live Operations Dashboard"
        description="Real-time monitoring of ongoing rides, online driver fleet telemetry, live map, and delay alerts."
        liveIndicator={refreshInterval > 0}
        lastUpdated={lastUpdated}
        onRefresh={() => void handleRefreshAll()}
        isRefreshing={isFetchingSummary}
        actions={
          <select
            value={refreshInterval}
            onChange={(e) => setRefreshInterval(Number(e.target.value))}
            aria-label="Polling interval"
            className="h-9 text-xs font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-3 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#1F2B6D]/20 shadow-2xs cursor-pointer"
          >
            <option value={5000}>Poll: 5s</option>
            <option value={15000}>Poll: 15s</option>
            <option value={30000}>Poll: 30s</option>
            <option value={0}>Pause Auto-Refresh</option>
          </select>
        }
      />

      <InfoCardGrid cols={6} className="gap-3.5 w-full min-w-0">
        <InfoCard
          label="Active Rides"
          value={summary?.activeRidesCount ?? 0}
          icon={Activity}
          variant="blue"
          subtitle={`${summary?.inProgressCount ?? 0} in-progress · ${summary?.assignedCount ?? 0} assigned`}
        />
        <InfoCard
          label="Searching Requests"
          value={summary?.searchingRequestsCount ?? 0}
          icon={Clock}
          variant="blue"
          subtitle="Matching in progress"
        />
        <InfoCard
          label="Long Wait Alerts"
          value={summary?.longWaitCount ?? 0}
          icon={AlertTriangle}
          variant="blue"
          subtitle="> 5 min without match"
        />
        <InfoCard
          label="Online Drivers"
          value={summary?.onlineDriversCount ?? 0}
          icon={Users}
          variant="blue"
          subtitle={`${summary?.availableDriversCount ?? 0} available · ${summary?.busyDriversCount ?? 0} busy`}
        />
        <InfoCard
          label="Completed Today"
          value={summary?.completedTodayCount ?? 0}
          icon={CheckCircle}
          variant="blue"
          subtitle="Past 24h successful"
        />
        <InfoCard
          label="Cancelled Today"
          value={summary?.cancelledTodayCount ?? 0}
          icon={XCircle}
          variant="blue"
          subtitle="Customer / driver / timeout"
        />
      </InfoCardGrid>

      {isSummaryError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 px-4 py-3 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between gap-3"
        >
          <span>Live operational KPIs could not be loaded. Check connectivity and retry.</span>
          <button
            type="button"
            onClick={() => void handleRefreshAll()}
            className="font-semibold underline cursor-pointer shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      <PillTabs
        tabs={tabs}
        activeTab={activeTab}
        onChange={(tab) => setActiveTab(tab as typeof activeTab)}
      />

      {activeTab === 'rides' && (
        <>
          <ExecutiveFilterBar hasActiveFilters={Boolean(search.trim())} onReset={() => setSearch('')}>
            <ExecutiveSearchInput
              label="Search Active Rides"
              value={search}
              onChange={setSearch}
              placeholder="Search ride code, customer, driver, or plate..."
              className="lg:col-span-12"
            />
          </ExecutiveFilterBar>

          <SectionCard
            title={`ACTIVE RIDES (${activeRides.length})`}
            subtitle="Click any trip row to open quick telemetry modal or launch investigation."
            icon={<Activity className="w-[18px] h-[18px]" strokeWidth={2} />}
          >
            <DataTable
              data={activeRides}
              columns={rideColumns}
              compact={true}
              isLoading={isLoadingRides}
              isError={isRidesError}
              onRetry={() => void refetchRides()}
              hideToolbar={true}
              selectable={false}
              className="border-0 shadow-none rounded-none bg-transparent"
              onRowClick={(row) => setDetailRide(row)}
              resultLabel="active rides"
            />
          </SectionCard>
        </>
      )}

      {activeTab === 'drivers' && (
        <>
          <ExecutiveFilterBar hasActiveFilters={Boolean(search.trim())} onReset={() => setSearch('')}>
            <ExecutiveSearchInput
              label="Search Online Fleet"
              value={search}
              onChange={setSearch}
              placeholder="Search driver number, name, phone, or license plate..."
              className="lg:col-span-12"
            />
          </ExecutiveFilterBar>

          <SectionCard
            title={`LIVE DRIVER FLEET (${drivers.length})`}
            subtitle="Real-time GPS coordinates, active booking state, and driver telemetry."
            icon={<Users className="w-[18px] h-[18px]" strokeWidth={2} />}
          >
            <DataTable
              data={drivers}
              columns={driverColumns}
              compact={true}
              isLoading={isLoadingDrivers}
              isError={isDriversError}
              onRetry={() => void refetchDrivers()}
              hideToolbar={true}
              selectable={false}
              className="border-0 shadow-none rounded-none bg-transparent"
              resultLabel="drivers"
            />
          </SectionCard>
        </>
      )}

      {activeTab === 'map' && (
        <SectionCard
          title="LIVE OPERATIONS MAP"
          subtitle="Active rides, pickup/drop pins, and online driver fleet telemetry."
          icon={<MapIcon className="w-[18px] h-[18px]" strokeWidth={2} />}
          headerRight={
            <StatusPill
              label={`${mapData?.rides.length ?? 0} Rides · ${mapData?.drivers.length ?? 0} Drivers`}
              tone="blue"
            />
          }
          bodyClassName="p-4 sm:p-5"
        >
          {isMapError ? (
            <div className="py-12 text-center space-y-2 text-xs text-rose-600 dark:text-rose-400">
              <p>Live fleet telemetry map data failed to load.</p>
              <button
                type="button"
                onClick={() => void refetchMap()}
                className={EXECUTIVE_OUTLINE_BTN_CLASS}
              >
                Retry Map Load
              </button>
            </div>
          ) : (
            <LiveMap
              height="520px"
              showRecenter={true}
              routes={(mapData?.rides ?? []).map((r) => ({
                id: r.id,
                pickup: { lat: r.pickup.lat, lng: r.pickup.lng, label: r.pickup.address },
                drop: { lat: r.drop.lat, lng: r.drop.lng, label: r.drop.address },
                driverLocation: r.driverLocation
                  ? { lat: r.driverLocation.lat, lng: r.driverLocation.lng }
                  : null,
                path: resolveRoutePath({ path: r.path, encodedPolyline: r.encodedPolyline }),
                isFallback: r.isStraightLineFallback,
              }))}
              markers={(mapData?.drivers ?? []).map((d) => ({
                id: d.id,
                lat: d.lat,
                lng: d.lng,
                label: d.name,
                kind: 'driver' as const,
                vehicleType: d.vehicleType ?? undefined,
                iconUrl: d.vehicleIconUrl ?? undefined,
                details: [
                  formatStatusLabel(d.status),
                  ...(d.vehicleType ? [`Vehicle: ${d.vehicleType}`] : []),
                  ...(d.phone ? [d.phone] : []),
                ],
              }))}
            />
          )}
        </SectionCard>
      )}

      {activeTab === 'alerts' && (
        <SectionCard
          title={`OPERATIONAL ALERTS & DELAYS (${alerts.length})`}
          subtitle="Long-wait searches, matching bottlenecks, and stalled payment triggers."
          icon={<AlertTriangle className="w-[18px] h-[18px]" strokeWidth={2} />}
          bodyClassName="p-4 sm:p-5 space-y-3"
        >
          {isAlertsError ? (
            <div className="py-10 text-center text-xs text-rose-600 dark:text-rose-400 space-y-2">
              <p>Unable to load operational delay alerts.</p>
              <button
                type="button"
                onClick={() => void refetchAlerts()}
                className={EXECUTIVE_OUTLINE_BTN_CLASS}
              >
                Retry
              </button>
            </div>
          ) : alerts.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              No active operational alerts or delays detected.
            </div>
          ) : (
            alerts.map((alert) => (
              <div
                key={alert.id}
                className="p-4 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-sm text-[#1F2B6D] dark:text-white">
                      {alert.title}
                    </span>
                    <StatusPill
                      label={formatStatusLabel(alert.severity)}
                      tone={
                        alert.severity === 'CRITICAL'
                          ? 'rose'
                          : alert.severity === 'HIGH'
                            ? 'amber'
                            : 'blue'
                      }
                      pulse={alert.severity === 'CRITICAL'}
                    />
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{alert.message}</p>
                  <p className="text-[11px] text-slate-400 font-mono">
                    {new Date(alert.timestamp).toLocaleTimeString('en-IN')}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    navigate(
                      alert.entityType === 'ride'
                        ? `/operations/ride-monitor/${alert.entityId}`
                        : '/operations/dispatch',
                    )
                  }
                  className={EXECUTIVE_OUTLINE_BTN_CLASS}
                >
                  <span>{alert.entityType === 'ride' ? 'View Ride' : 'Dispatch Console'}</span>
                </button>
              </div>
            ))
          )}
        </SectionCard>
      )}

      <ActiveRideDetailsModal
        activeRide={detailRide}
        onClose={() => setDetailRide(null)}
        onInvestigate={(id) => navigate(`/operations/ride-monitor/${id}`)}
      />
    </PageWrapper>
  )
}

export default LiveDashboardPage
