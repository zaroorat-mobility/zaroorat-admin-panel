import React, { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  CheckCircle,
  Clock,
  Compass,
  MapPin,
  Phone,
  Search,
  User,
  XCircle,
} from 'lucide-react'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { InfoCard, InfoCardGrid } from '@/shared/components/InfoCard'
import {
  ExecutiveFilterBar,
  ExecutivePageHeader,
  ExecutiveSearchInput,
  PillTabs,
  SectionCard,
  StatusPill,
  EXECUTIVE_PAGE_WRAPPER_CLASS,
  formatExecutiveTimestamp,
  formatStatusLabel,
  type ExecutiveTabItem,
  type StatusPillTone,
} from '@/shared/components/executive'
import { useDispatchRequest, useDispatchRequests } from '../../hooks'
import { DispatchDetailsModal } from '../components/DispatchDetailsModal'
import type { BackendDispatchRequestListItem } from '../../api'

const getDispatchTone = (status: string): StatusPillTone => {
  if (status === 'MATCHED') return 'emerald'
  if (status === 'SEARCHING' || status === 'CREATED') return 'amber'
  if (status === 'EXPIRED' || status === 'ABANDONED') return 'rose'
  return 'slate'
}

export const DispatchConsolePage: React.FC = () => {
  const navigate = useNavigate()
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [search, setSearch] = useState('')
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null)
  const [refreshInterval, setRefreshInterval] = useState<number>(15000)
  const [lastUpdated, setLastUpdated] = useState(() => formatExecutiveTimestamp())

  const {
    data: requestsData,
    isLoading: isLoadingRequests,
    isError,
    refetch: refetchRequests,
    isFetching: isFetchingRequests,
  } = useDispatchRequests(
    {
      status: statusFilter,
      search: search.trim() || undefined,
      limit: 50,
    },
    { refetchInterval: (refreshInterval > 0 ? refreshInterval : false) as number | false },
  )

  const { data: requestDetail, isLoading: isLoadingDetail } = useDispatchRequest(
    selectedRequestId || '',
  )

  const requests = requestsData?.data || []

  const handleRefresh = async () => {
    await refetchRequests()
    setLastUpdated(formatExecutiveTimestamp())
  }

  const searchingCount = useMemo(
    () => requests.filter((r) => r.status === 'SEARCHING' || r.status === 'CREATED').length,
    [requests],
  )
  const matchedCount = useMemo(
    () => requests.filter((r) => r.status === 'MATCHED').length,
    [requests],
  )
  const missedCount = useMemo(
    () => requests.filter((r) => r.status === 'EXPIRED' || r.status === 'ABANDONED').length,
    [requests],
  )
  const totalOffers = useMemo(
    () => requests.reduce((sum, r) => sum + r.totalOffersCount, 0),
    [requests],
  )

  const columns: DataTableColumn<BackendDispatchRequestListItem>[] = [
    {
      key: 'id',
      label: 'Request ID',
      align: 'left',
      render: (val: string, row) => (
        <div>
          <span className="font-mono font-bold text-[#1F2B6D] dark:text-blue-400 text-xs">
            {val.slice(0, 8)}
          </span>
          <div className="text-[11px] text-slate-500 font-mono">
            {new Date(row.createdAt).toLocaleTimeString('en-IN')}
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
          tone={getDispatchTone(val)}
          pulse={val === 'SEARCHING'}
        />
      ),
    },
    {
      key: 'customerName',
      label: 'Customer',
      align: 'left',
      render: (val: string, row) => (
        <div className="space-y-0.5 text-xs text-left">
          <div className="font-bold text-[#1F2B6D] dark:text-white flex items-center gap-1.5">
            <User className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            <span>{val}</span>
          </div>
          <div className="text-[11px] text-slate-500 font-mono flex items-center gap-1">
            <Phone className="h-3 w-3 text-slate-400 shrink-0" />
            <span>{row.customerPhone}</span>
          </div>
        </div>
      ),
    },
    {
      key: 'vehicleTypeName',
      label: 'Category',
      align: 'left',
      render: (val: string) => (
        <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">{val}</span>
      ),
    },
    {
      key: 'pickupAddress',
      label: 'Pickup / Drop',
      align: 'left',
      render: (val: string, row) => (
        <div className="space-y-1 text-[11px] max-w-[200px]">
          <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
            <MapPin className="h-3 w-3 text-emerald-500 shrink-0" />
            <span className="truncate">{val}</span>
          </div>
          <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
            <MapPin className="h-3 w-3 text-rose-500 shrink-0" />
            <span className="truncate">{row.dropAddress || 'Not specified'}</span>
          </div>
        </div>
      ),
    },
    {
      key: 'dispatchRoundsCount',
      label: 'Dispatch Rounds',
      align: 'center',
      render: (val: number, row) => (
        <div className="text-xs text-center font-mono">
          <span className="font-bold text-slate-800 dark:text-slate-200">{val} rounds</span>
          <div className="text-[11px] text-slate-500">{row.totalOffersCount} notified</div>
        </div>
      ),
    },
    {
      key: 'acceptedDriver',
      label: 'Assigned Driver / Ride',
      align: 'left',
      render: (_: unknown, row) =>
        row.acceptedDriver ? (
          <div className="text-xs space-y-0.5">
            <div className="font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
              <CheckCircle className="h-3.5 w-3.5 shrink-0" />
              <span>{row.acceptedDriver.fullName}</span>
            </div>
            {row.rideCode && (
              <div className="font-mono text-[11px] text-[#1F2B6D] dark:text-blue-400 font-bold">
                Ride: {row.rideCode}
              </div>
            )}
          </div>
        ) : (
          <span className="text-xs text-slate-400 italic">Unassigned</span>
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
            setSelectedRequestId(row.id)
          }}
          className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[#1F2B6D] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition shadow-2xs cursor-pointer"
        >
          View
        </button>
      ),
    },
  ]

  const tabs: ExecutiveTabItem[] = [
    { id: 'all', label: 'All Requests' },
    { id: 'SEARCHING', label: 'Searching' },
    { id: 'MATCHED', label: 'Matched / Assigned' },
    { id: 'EXPIRED', label: 'Expired (No Drivers)' },
    { id: 'ABANDONED', label: 'Abandoned' },
  ]

  const hasFilters = Boolean(search.trim() || statusFilter !== 'all')

  return (
    <PageWrapper className={EXECUTIVE_PAGE_WRAPPER_CLASS}>
      <ExecutivePageHeader
        title="Dispatch & Matching Console"
        description="Monitor algorithmic ride matching rounds, driver offer telemetry, and dispatch conversion outcomes."
        liveIndicator={refreshInterval > 0}
        lastUpdated={lastUpdated}
        onRefresh={() => void handleRefresh()}
        isRefreshing={isFetchingRequests}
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

      <InfoCardGrid cols={5} className="gap-3.5 w-full min-w-0">
        <InfoCard
          label="Dispatch Requests"
          value={requests.length}
          icon={Compass}
          variant="blue"
          loading={isLoadingRequests}
          subtitle="Active window records"
        />
        <InfoCard
          label="Searching"
          value={searchingCount}
          icon={Search}
          variant="amber"
          loading={isLoadingRequests}
          subtitle="Awaiting driver response"
        />
        <InfoCard
          label="Matched"
          value={matchedCount}
          icon={CheckCircle}
          variant="green"
          loading={isLoadingRequests}
          subtitle="Assigned to driver"
        />
        <InfoCard
          label="Expired / Abandoned"
          value={missedCount}
          icon={XCircle}
          variant="red"
          loading={isLoadingRequests}
          subtitle="Unfulfilled searches"
        />
        <InfoCard
          label="Driver Offers Sent"
          value={totalOffers}
          icon={Clock}
          variant="blue"
          loading={isLoadingRequests}
          subtitle="Total round dispatches"
        />
      </InfoCardGrid>

      <PillTabs tabs={tabs} activeTab={statusFilter} onChange={setStatusFilter} />

      <ExecutiveFilterBar
        hasActiveFilters={hasFilters}
        onReset={() => {
          setSearch('')
          setStatusFilter('all')
        }}
      >
        <ExecutiveSearchInput
          label="Search Dispatch Requests"
          value={search}
          onChange={setSearch}
          placeholder="Search customer phone, name, vehicle type, or request ID..."
          className="lg:col-span-12"
        />
      </ExecutiveFilterBar>

      <SectionCard
        title={`DISPATCH REQUESTS (${requests.length})`}
        subtitle="Click any request row to inspect notification rounds and candidate offers."
        icon={<Compass className="w-[18px] h-[18px]" strokeWidth={2} />}
      >
        <DataTable
          data={requests}
          columns={columns}
          compact={true}
          isLoading={isLoadingRequests}
          isError={isError}
          onRetry={() => void refetchRequests()}
          hideToolbar={true}
          selectable={false}
          className="border-0 shadow-none rounded-none bg-transparent"
          onRowClick={(row) => setSelectedRequestId(row.id)}
          resultLabel="dispatch requests"
        />
      </SectionCard>

      <DispatchDetailsModal
        isOpen={Boolean(selectedRequestId)}
        isLoading={isLoadingDetail}
        requestDetail={requestDetail}
        requestId={selectedRequestId}
        onClose={() => setSelectedRequestId(null)}
        onViewRide={(rideId) => navigate(`/operations/ride-monitor/${rideId}`)}
      />
    </PageWrapper>
  )
}

export default DispatchConsolePage
