import React, { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Car, CheckCircle2, Eye, Navigation, Phone, User, XCircle } from 'lucide-react'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { ActionDropdown, type DropdownAction } from '@/modules/driver-management/components/ActionDropdown'
import {
  ExecutiveFilterBar,
  ExecutiveFilterSelect,
  ExecutivePageHeader,
  ExecutiveSearchInput,
  PillTabs,
  SectionCard,
  StatusPill,
  EXECUTIVE_PAGE_WRAPPER_CLASS,
  formatExecutiveTimestamp,
  formatStatusLabel,
  type ExecutiveTabItem,
} from '@/shared/components/executive'
import { useRides } from '../../hooks'
import { RideDetailsModal, RideStatusBadge, RideSummaryCard } from '../components'
import type { Ride } from '../types'

const LIVE_STATUSES = [
  'REQUESTED',
  'SEARCHING',
  'DRIVER_ASSIGNED',
  'DRIVER_ARRIVING',
  'DRIVER_ARRIVED',
  'OTP_VERIFIED',
  'IN_PROGRESS',
  'DRIVER_AT_DROPOFF',
  'PAYMENT_PENDING',
]

const CANCELLED_STATUSES = [
  'CANCELLED_BY_RIDER',
  'CANCELLED_BY_DRIVER',
  'NO_DRIVER_FOUND',
  'RIDER_NO_SHOW',
]

export const RideMonitorPage: React.FC = () => {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [paymentFilter, setPaymentFilter] = useState('all')
  const [activeTab, setActiveTab] = useState<'live' | 'completed' | 'cancelled'>('live')
  const [lastUpdated, setLastUpdated] = useState(() => formatExecutiveTimestamp())
  const [detailRide, setDetailRide] = useState<Ride | null>(null)

  const { data, isLoading, isFetching, isError, refetch } = useRides({
    search: search.trim() || undefined,
    limit: 100,
  })
  const allRides = data?.data || []

  const handleRefresh = async () => {
    await refetch()
    setLastUpdated(formatExecutiveTimestamp())
  }

  const liveRides = useMemo(
    () => allRides.filter((r) => LIVE_STATUSES.includes(r.status)),
    [allRides],
  )
  const completedRides = useMemo(
    () => allRides.filter((r) => r.status === 'COMPLETED'),
    [allRides],
  )
  const cancelledRides = useMemo(
    () => allRides.filter((r) => CANCELLED_STATUSES.includes(r.status)),
    [allRides],
  )

  const rides = useMemo(() => {
    const byTab =
      activeTab === 'live'
        ? liveRides
        : activeTab === 'completed'
          ? completedRides
          : cancelledRides
    if (paymentFilter === 'all') return byTab
    return byTab.filter((r) => r.paymentStatus === paymentFilter)
  }, [activeTab, liveRides, completedRides, cancelledRides, paymentFilter])

  const columns: DataTableColumn<Ride>[] = [
    {
      key: 'id',
      label: 'Ride ID',
      sortable: true,
      align: 'left',
      render: (val: string, row) => (
        <div title={val}>
          <span className="font-mono font-bold text-[#1F2B6D] dark:text-blue-400 text-xs whitespace-nowrap">
            {row.rideCode || `#${val.slice(0, 8)}`}
          </span>
        </div>
      ),
    },
    {
      key: 'riderName',
      label: 'Rider / Passenger',
      align: 'left',
      render: (val: string, row) => (
        <div className="space-y-0.5 text-xs text-left">
          <div className="font-bold text-[#1F2B6D] dark:text-white flex items-center gap-1.5">
            <User className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            <span>{val}</span>
          </div>
          <div className="text-[11px] text-slate-500 font-mono flex items-center gap-1">
            <Phone className="h-3 w-3 text-slate-400 shrink-0" />
            <span>{row.riderMobile}</span>
          </div>
        </div>
      ),
    },
    {
      key: 'driverName',
      label: 'Driver / Vehicle',
      align: 'left',
      render: (val: string | undefined, row) => (
        <div className="space-y-0.5 text-xs text-left">
          {val ? (
            <>
              <div className="font-bold text-slate-800 dark:text-white flex items-center gap-1.5">
                <Car className="h-3.5 w-3.5 text-[#1F2B6D] dark:text-blue-400 shrink-0" />
                <span>{val}</span>
              </div>
              <div className="text-[11px] text-slate-500 font-mono uppercase">
                {row.vehiclePlate} · {row.vehicleType}
              </div>
            </>
          ) : (
            <StatusPill label="Searching Driver" tone="amber" pulse />
          )}
        </div>
      ),
    },
    {
      key: 'pickupLocation',
      label: 'Route Details',
      align: 'left',
      render: (_, row) => (
        <div className="space-y-1 text-left max-w-[210px] text-[11px]">
          <div className="flex gap-1.5 items-center text-slate-700 dark:text-slate-200">
            <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
            <span className="truncate">{row.pickupLocation}</span>
          </div>
          <div className="flex gap-1.5 items-center text-slate-500 dark:text-slate-400">
            <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
            <span className="truncate">{row.dropLocation}</span>
          </div>
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      align: 'center',
      render: (val, row) => (
        <div className="inline-flex flex-col items-center gap-1">
          <RideStatusBadge status={val} />
          {row.isScheduled && (
            <StatusPill
              label={
                row.scheduledFor
                  ? `Scheduled ${new Date(row.scheduledFor).toLocaleTimeString('en-IN', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}`
                  : 'Scheduled'
              }
              tone="blue"
              showDot={false}
            />
          )}
        </div>
      ),
    },
    {
      key: 'finalFare',
      label: 'Fare & Pay',
      sortable: true,
      align: 'right',
      render: (val: number, row) => (
        <div className="space-y-0.5 text-right">
          <div className="font-mono font-bold text-slate-900 dark:text-white text-xs">
            ₹{val.toFixed(2)}
          </div>
          <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            {row.paymentMethod} · {formatStatusLabel(row.paymentStatus)}
          </div>
        </div>
      ),
    },
    {
      key: 'createdAt',
      label: 'Created',
      sortable: true,
      align: 'center',
      render: (val: string) => (
        <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
          {new Date(val).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'center',
      render: (_, row) => {
        const dropActions: DropdownAction[] = [
          {
            label: 'Investigate Ride',
            icon: <Eye className="h-3.5 w-3.5" />,
            onClick: () => navigate(`/operations/ride-monitor/${row.id}`),
          },
        ]

        if (row.driverId) {
          dropActions.push({
            label: 'View Driver Profile',
            icon: <User className="h-3.5 w-3.5" />,
            onClick: () => navigate(`/driver-management/drivers/${row.driverId}`),
          })
        }

        dropActions.push({
          label: 'View Rider Profile',
          icon: <User className="h-3.5 w-3.5" />,
          onClick: () => navigate(`/riders/${row.riderId}`),
        })

        return (
          <div
            className="flex items-center justify-center gap-1.5"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setDetailRide(row)}
              className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[#1F2B6D] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition shadow-2xs cursor-pointer"
            >
              View
            </button>
            <ActionDropdown actions={dropActions} />
          </div>
        )
      },
    },
  ]

  const tabs: ExecutiveTabItem[] = [
    { id: 'live', label: 'Live Rides', count: liveRides.length, icon: Navigation },
    { id: 'completed', label: 'Completed Today', count: completedRides.length, icon: CheckCircle2 },
    { id: 'cancelled', label: 'Cancelled Today', count: cancelledRides.length, icon: XCircle },
  ]

  const hasFilters = Boolean(search.trim() || paymentFilter !== 'all')

  return (
    <PageWrapper className={EXECUTIVE_PAGE_WRAPPER_CLASS}>
      <ExecutivePageHeader
        title="Operations Control Center"
        description="Monitor active vehicle trips, dispatcher matching funnels, fare settlements, and live safety states."
        liveIndicator
        lastUpdated={lastUpdated}
        onRefresh={() => void handleRefresh()}
        isRefreshing={isFetching}
      />

      <RideSummaryCard rides={allRides} isLoading={isLoading} />

      <PillTabs
        tabs={tabs}
        activeTab={activeTab}
        onChange={(id) => setActiveTab(id as 'live' | 'completed' | 'cancelled')}
      />

      <ExecutiveFilterBar
        hasActiveFilters={hasFilters}
        onReset={() => {
          setSearch('')
          setPaymentFilter('all')
        }}
      >
        <ExecutiveFilterSelect
          label="Payment Status"
          value={paymentFilter}
          onChange={setPaymentFilter}
          options={[
            { value: 'all', label: 'All Payment States' },
            { value: 'completed', label: 'Completed' },
            { value: 'pending', label: 'Pending' },
            { value: 'failed', label: 'Failed' },
          ]}
          className="lg:col-span-4"
        />
        <ExecutiveSearchInput
          label="Search Rides"
          value={search}
          onChange={setSearch}
          placeholder="Search Ride ID, Rider, Driver, or Vehicle Plate..."
          className="lg:col-span-8"
        />
      </ExecutiveFilterBar>

      <SectionCard
        title={`RIDE TELEMETRY MONITOR (${rides.length})`}
        subtitle="Click any trip row to open quick inspection popup or launch full ride investigation."
        icon={<Navigation className="w-[18px] h-[18px]" strokeWidth={2} />}
      >
        <DataTable
          key={activeTab}
          columns={columns}
          data={rides}
          compact={true}
          isLoading={isLoading}
          isError={isError}
          onRetry={() => void refetch()}
          selectable={false}
          hideToolbar={true}
          className="border-0 shadow-none rounded-none bg-transparent"
          onRowClick={(row) => setDetailRide(row)}
          resultLabel="rides"
          pageSizeOptions={[10, 25, 50]}
        />
      </SectionCard>

      <RideDetailsModal
        ride={detailRide}
        onClose={() => setDetailRide(null)}
        onInvestigate={(id) => navigate(`/operations/ride-monitor/${id}`)}
        onViewDriver={(driverId) => navigate(`/driver-management/drivers/${driverId}`)}
        onViewRider={(riderId) => navigate(`/riders/${riderId}`)}
      />
    </PageWrapper>
  )
}

export default RideMonitorPage
