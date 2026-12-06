import React, { useMemo, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  Activity,
  AlertTriangle,
  Car,
  Clock,
  CreditCard,
  DollarSign,
  Eye,
  FileText,
  History,
  LifeBuoy,
  Map as MapIcon,
  MapPin,
  Navigation,
  Phone,
  Plus,
  Receipt,
  Route,
  Send,
  ShieldAlert,
  User,
  XCircle,
} from 'lucide-react'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { useAuthStore } from '@/store/auth.store'
import { hasPermission } from '@/infrastructure/permissions'
import { InfoCard, InfoCardGrid } from '@/shared/components/InfoCard'
import { LiveMap, type LiveMapMarker } from '@/shared/components/maps/LiveMap'
import { SuccessModal } from '@/shared/components/SuccessModal'
import { isValidCoordinate, resolveRoutePath } from '@/shared/utils/polyline'
import { FinancialService, RefundService } from '@/modules/financial-operations'
import {
  ExecutivePageHeader,
  SectionCard,
  SpecList,
  SpecRow,
  StatusPill,
  UnderlineTabs,
  EXECUTIVE_OUTLINE_BTN_CLASS,
  EXECUTIVE_PAGE_WRAPPER_CLASS,
  EXECUTIVE_PRIMARY_BTN_CLASS,
  EXECUTIVE_TEXTAREA_CLASS,
  formatExecutiveTimestamp,
  formatStatusLabel,
  type ExecutiveTabItem,
  type StatusPillTone,
} from '@/shared/components/executive'
import { CreateComplaintModal } from '@/modules/operations/complaints/components'
import {
  useAddRideNote,
  useCancelRide,
  useRide,
  useRideAuditLogs,
  useRideDriverLocation,
  useRideNotes,
  useRideRoute,
} from '../../hooks'
import { OperationsService } from '../../services'
import { CancelRideModal, RideStatusBadge, RideTimeline } from '../components'

type RideTab = 'overview' | 'route' | 'payment' | 'safety' | 'timeline' | 'notes' | 'audit'

const VALID_TABS: RideTab[] = [
  'overview',
  'route',
  'payment',
  'safety',
  'timeline',
  'notes',
  'audit',
]

const getPaymentTone = (status?: string): StatusPillTone => {
  if (status === 'completed' || status === 'paid') return 'emerald'
  if (status === 'failed') return 'rose'
  return 'amber'
}

export const RideDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const user = useAuthStore((s) => s.user)

  const canWriteOps = hasPermission(user, 'operations:write')
  const canWriteSupport = hasPermission(user, 'operations:write') || hasPermission(user, 'support:write')
  const canReadSafety = hasPermission(user, 'operations:read') || hasPermission(user, 'safety:read')
  const canReadSupport = hasPermission(user, 'operations:read') || hasPermission(user, 'support:read')
  const canReadDisputes =
    hasPermission(user, 'operations:read') ||
    hasPermission(user, 'support:read') ||
    hasPermission(user, 'finance:read')
  const canReadRefunds = hasPermission(user, 'finance:read')
  const disputeBasePath = hasPermission(user, 'operations:read')
    ? '/operations/disputes'
    : '/financial-operations/disputes'

  const rawTab = searchParams.get('tab') as RideTab | null
  const activeTab: RideTab = rawTab && VALID_TABS.includes(rawTab) ? rawTab : 'overview'
  const setActiveTab = (tab: RideTab) => setSearchParams({ tab })

  const [lastUpdated, setLastUpdated] = useState(() => formatExecutiveTimestamp())
  const [noteInput, setNoteInput] = useState('')
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false)
  const [isComplaintModalOpen, setIsComplaintModalOpen] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [successNotice, setSuccessNotice] = useState<{
    title: string
    message: string
    primaryText?: string
    onPrimary?: () => void
  } | null>(null)

  const { data: ride, isLoading, isFetching, isError, refetch } = useRide(id || '')
  const { data: notesData, refetch: refetchNotes } = useRideNotes(canReadSupport ? id || '' : '')
  const { data: auditData, refetch: refetchAudits } = useRideAuditLogs(id || '')

  const { mutate: addNote, isPending: isAddingNote } = useAddRideNote()
  const { mutate: cancelRide, isPending: isCancelling } = useCancelRide()

  const isRideActiveForPolling = Boolean(
    ride &&
      !['COMPLETED', 'CANCELLED_BY_RIDER', 'CANCELLED_BY_DRIVER', 'NO_DRIVER_FOUND', 'RIDER_NO_SHOW'].includes(
        ride.status,
      ),
  )

  const { data: driverLocation } = useRideDriverLocation(id || '', {
    refetchInterval: isRideActiveForPolling ? 10000 : false,
  })

  const hasRouteCoords = Boolean(ride?.pickupLat && ride?.pickupLng && ride?.dropLat && ride?.dropLng)
  const { data: routeData, isLoading: isRouteLoading } = useRideRoute(hasRouteCoords ? id || '' : '')
  const routePath = useMemo(() => resolveRoutePath(routeData), [routeData])

  const { data: sosRes, refetch: refetchSos } = useQuery({
    queryKey: ['operations', 'ride-sos', id],
    queryFn: () => OperationsService.getIncidents({ search: id }),
    enabled: Boolean(id) && canReadSafety,
  })
  const linkedSos = useMemo(
    () => (sosRes?.data || []).filter((inc) => inc.ride?.id === id),
    [sosRes, id],
  )

  const { data: complaintsRes, refetch: refetchComplaints } = useQuery({
    queryKey: ['operations', 'ride-complaints', id],
    queryFn: () => OperationsService.getComplaints({ search: id }),
    enabled: Boolean(id) && canReadSupport,
  })
  const linkedComplaints = useMemo(
    () => (complaintsRes?.data || []).filter((c) => c.rideId === id),
    [complaintsRes, id],
  )

  const { data: disputesRes, refetch: refetchDisputes } = useQuery({
    queryKey: ['operations', 'ride-disputes', id],
    queryFn: () => FinancialService.getDisputes({ search: id }),
    enabled: Boolean(id) && canReadDisputes,
  })
  const linkedDisputes = useMemo(
    () => (disputesRes?.data || []).filter((d) => d.rideId === id),
    [disputesRes, id],
  )

  const { data: refundsRes, refetch: refetchRefunds } = useQuery({
    queryKey: ['operations', 'ride-refunds', id],
    queryFn: () => RefundService.getRefunds(),
    enabled: Boolean(id) && canReadRefunds,
  })
  const linkedRefunds = useMemo(
    () => (refundsRes?.data || []).filter((r) => r.rideId === id),
    [refundsRes, id],
  )

  const handleRefreshAll = async () => {
    await Promise.allSettled([
      refetch(),
      canReadSupport ? refetchNotes() : Promise.resolve(),
      refetchAudits(),
      canReadSafety ? refetchSos() : Promise.resolve(),
      canReadSupport ? refetchComplaints() : Promise.resolve(),
      canReadDisputes ? refetchDisputes() : Promise.resolve(),
      canReadRefunds ? refetchRefunds() : Promise.resolve(),
    ])
    setLastUpdated(formatExecutiveTimestamp())
  }

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault()
    if (!id || !noteInput.trim() || !canWriteOps) return
    setActionError(null)
    addNote(
      { id, note: noteInput.trim() },
      {
        onSuccess: () => {
          setNoteInput('')
          void refetchNotes()
          setSuccessNotice({
            title: 'Operational Note Added',
            message: `Investigation note was appended to ride #${id}.`,
          })
        },
        onError: (err) => {
          setActionError(err instanceof Error ? err.message : 'Failed to save operator note.')
        },
      },
    )
  }

  const handleForceCancel = (payload: { reasonCode: string; reasonText: string }) => {
    if (!id || !canWriteOps) return
    setActionError(null)
    cancelRide(
      { id, ...payload },
      {
        onSuccess: () => {
          setIsCancelModalOpen(false)
          void handleRefreshAll()
          setSuccessNotice({
            title: 'Ride Force Cancelled',
            message: `Trip #${id} has been terminated and the cancellation audit event recorded.`,
          })
        },
        onError: (err) => {
          setIsCancelModalOpen(false)
          setActionError(err instanceof Error ? err.message : 'Failed to cancel ride.')
        },
      },
    )
  }

  if (isLoading) {
    return (
      <PageWrapper className={EXECUTIVE_PAGE_WRAPPER_CLASS}>
        <ExecutivePageHeader
          title="Ride Telemetry Investigation"
          backTo="/operations/ride-monitor"
          backTitle="Back to Ride Monitor"
        />
        <div className="p-16 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-center text-xs font-semibold text-slate-500 animate-pulse">
          Loading ride execution state, fare ledger, and telemetry…
        </div>
      </PageWrapper>
    )
  }

  if (isError || !ride) {
    return (
      <PageWrapper className={EXECUTIVE_PAGE_WRAPPER_CLASS}>
        <ExecutivePageHeader
          title="Ride Telemetry Investigation"
          backTo="/operations/ride-monitor"
          backTitle="Back to Ride Monitor"
        />
        <div className="p-16 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-center space-y-3">
          <AlertTriangle className="h-8 w-8 text-rose-500 mx-auto" />
          <h3 className="text-sm font-bold text-[#1F2B6D] dark:text-white">
            Ride Record Unavailable
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Could not locate telemetry for ride #{id}. Verify the ride identifier and try again.
          </p>
        </div>
      </PageWrapper>
    )
  }

  const notes = notesData || []
  const audits: any[] = Array.isArray(auditData) ? auditData : auditData?.data || []
  const computedSubTotal =
    ride.baseFare + ride.distanceCharge + ride.timeCharge + ride.surgeCharge - ride.discount

  const isTerminal = [
    'COMPLETED',
    'CANCELLED_BY_RIDER',
    'CANCELLED_BY_DRIVER',
    'NO_DRIVER_FOUND',
    'RIDER_NO_SHOW',
  ].includes(ride.status)

  const rawDriverLat =
    driverLocation?.latitude ?? (driverLocation as { lat?: number | null } | undefined)?.lat
  const rawDriverLng =
    driverLocation?.longitude ?? (driverLocation as { lng?: number | null } | undefined)?.lng
  const liveDriverCoords =
    isValidCoordinate(rawDriverLat, rawDriverLng)
      ? { lat: rawDriverLat as number, lng: rawDriverLng as number }
      : null

  const mapMarkers: LiveMapMarker[] = []
  if (ride.pickupLat && ride.pickupLng) {
    mapMarkers.push({
      id: `pickup-${ride.id}`,
      lat: ride.pickupLat,
      lng: ride.pickupLng,
      kind: 'pickup',
      label: `Pickup: ${ride.pickupLocation}`,
    })
  }
  if (ride.dropLat && ride.dropLng) {
    mapMarkers.push({
      id: `drop-${ride.id}`,
      lat: ride.dropLat,
      lng: ride.dropLng,
      kind: 'drop',
      label: `Drop: ${ride.dropLocation}`,
    })
  }
  if (liveDriverCoords) {
    mapMarkers.push({
      id: `driver-${ride.driverId || ride.id}`,
      lat: liveDriverCoords.lat,
      lng: liveDriverCoords.lng,
      kind: 'driver',
      label: ride.driverName || 'Assigned Driver',
    })
  }

  const mapRoutes =
    hasRouteCoords && ride.pickupLat && ride.pickupLng && ride.dropLat && ride.dropLng
      ? [
          {
            id: ride.id,
            pickup: { lat: ride.pickupLat, lng: ride.pickupLng, label: ride.pickupLocation },
            drop: { lat: ride.dropLat, lng: ride.dropLng, label: ride.dropLocation },
            driverLocation: liveDriverCoords,
            path: routePath,
            isFallback: routeData?.isStraightLineFallback,
            isResolving: isRouteLoading,
          },
        ]
      : []

  const safetyCount = linkedSos.length + linkedComplaints.length + linkedDisputes.length

  const tabs: ExecutiveTabItem[] = [
    { id: 'overview', label: 'Overview', icon: Car },
    { id: 'route', label: 'Route & Telemetry', icon: Route },
    { id: 'payment', label: 'Fare & Ledger', icon: Receipt },
    { id: 'safety', label: 'Safety & Finance', count: safetyCount, icon: ShieldAlert },
    { id: 'timeline', label: 'Timeline', count: ride.timeline.length, icon: Clock },
    { id: 'notes', label: 'Operator Notes', count: notes.length, icon: FileText },
    { id: 'audit', label: 'Audit Logs', count: audits.length, icon: History },
  ]

  const rideDisplayCode = ride.rideCode || `#${ride.id.slice(0, 8)}`
  const distanceLabel =
    ride.distance > 0 || ride.duration > 0
      ? `${ride.distance.toFixed(1)} km · ${ride.duration} min`
      : 'Pending'
  const vehicleSubtitle = ride.vehicleModel
    ? `${ride.vehicleModel}${ride.vehiclePlate ? ` · ${ride.vehiclePlate}` : ''}`
    : `${formatStatusLabel(ride.vehicleType)}${ride.vehiclePlate ? ` · ${ride.vehiclePlate}` : ''}`

  return (
    <PageWrapper className={EXECUTIVE_PAGE_WRAPPER_CLASS}>
      <ExecutivePageHeader
        title={`Ride Investigation · ${rideDisplayCode}`}
        description={`${ride.pickupLocation} → ${ride.dropLocation}`}
        backTo="/operations/ride-monitor"
        backTitle="Back to Ride Monitor"
        liveIndicator={!isTerminal}
        lastUpdated={lastUpdated}
        onRefresh={() => void handleRefreshAll()}
        isRefreshing={isFetching}
        badge={
          <div className="flex items-center gap-2">
            <RideStatusBadge status={ride.status} />
            {ride.sosState && ride.sosState !== 'none' && (
              <StatusPill label={`SOS ${ride.sosState}`} tone="rose" pulse />
            )}
          </div>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canWriteSupport && (
              <button
                type="button"
                onClick={() => setIsComplaintModalOpen(true)}
                className={EXECUTIVE_OUTLINE_BTN_CLASS}
              >
                <LifeBuoy className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
                <span>File Complaint</span>
              </button>
            )}
            {canWriteOps && !isTerminal && (
              <button
                type="button"
                onClick={() => setIsCancelModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-sm transition cursor-pointer"
              >
                <XCircle className="w-3.5 h-3.5" />
                <span>Force Cancel Ride</span>
              </button>
            )}
          </div>
        }
      />

      {actionError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 px-4 py-3 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between gap-3"
        >
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="font-semibold underline cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      <InfoCardGrid cols={4}>
        <InfoCard
          label="Final Fare"
          value={`₹${ride.finalFare.toFixed(2)}`}
          icon={DollarSign}
          variant="blue"
          subtitle={
            ride.hasFinalFareBreakdown
              ? `Base Fare: ₹${ride.baseFare.toFixed(2)}`
              : ride.quotedFare
                ? `Quoted: ₹${ride.quotedFare.toFixed(2)}`
                : 'Settlement pending'
          }
        />
        <InfoCard
          label="Distance / Duration"
          value={distanceLabel}
          icon={Navigation}
          variant="blue"
          subtitle={vehicleSubtitle}
        />
        <InfoCard
          label="Payment State"
          value={formatStatusLabel(ride.paymentStatus)}
          icon={CreditCard}
          variant="blue"
          subtitle={`Method: ${ride.paymentMethod.toUpperCase()}`}
        />
        <InfoCard
          label="Linked Cases"
          value={safetyCount + linkedRefunds.length}
          icon={ShieldAlert}
          variant="blue"
          subtitle={`${linkedSos.length} SOS · ${linkedComplaints.length} Tickets · ${linkedDisputes.length} Disputes`}
        />
      </InfoCardGrid>

      <UnderlineTabs
        tabs={tabs}
        activeTab={activeTab}
        onChange={(id) => setActiveTab(id as RideTab)}
      />

      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <SectionCard
            title="TRIP & PARTICIPANTS"
            subtitle="Verified customer and driver assignment metadata."
            icon={<User className="w-[18px] h-[18px]" strokeWidth={2} />}
          >
            <SpecList>
              <SpecRow
                icon={<User className="w-4 h-4" />}
                label="Rider / Passenger"
                value={
                  <button
                    type="button"
                    onClick={() => navigate(`/riders/${ride.riderId}`)}
                    className="text-[#1F2B6D] dark:text-blue-400 hover:underline font-semibold cursor-pointer"
                  >
                    {ride.riderName}
                  </button>
                }
              />
              <SpecRow
                icon={<Phone className="w-4 h-4" />}
                label="Rider Mobile"
                value={ride.riderMobile}
                valueClassName="font-mono"
              />
              <SpecRow
                icon={<Car className="w-4 h-4" />}
                label="Assigned Driver"
                value={
                  ride.driverId && ride.driverName ? (
                    <button
                      type="button"
                      onClick={() => navigate(`/driver-management/drivers/${ride.driverId}`)}
                      className="text-[#1F2B6D] dark:text-blue-400 hover:underline font-semibold cursor-pointer"
                    >
                      {ride.driverName}
                    </button>
                  ) : (
                    'Unassigned'
                  )
                }
              />
              <SpecRow
                icon={<Phone className="w-4 h-4" />}
                label="Driver Contact / Vehicle"
                value={
                  ride.driverMobile
                    ? `${ride.driverMobile}${ride.vehiclePlate ? ` · ${ride.vehiclePlate}` : ''}`
                    : ride.vehiclePlate || 'Not assigned'
                }
                valueClassName="font-mono"
              />
              {ride.vehicleModel && (
                <SpecRow
                  icon={<Car className="w-4 h-4" />}
                  label="Vehicle Model"
                  value={ride.vehicleModel}
                />
              )}
              <SpecRow
                icon={<Clock className="w-4 h-4" />}
                label="Created At"
                value={new Date(ride.createdAt).toLocaleString('en-IN')}
                valueClassName="font-mono"
              />
            </SpecList>
          </SectionCard>

          <SectionCard
            title="LIVE ROUTE PREVIEW"
            subtitle="Pickup, destination, and real-time GPS trajectory."
            icon={<MapIcon className="w-[18px] h-[18px]" strokeWidth={2} />}
            headerRight={
              <StatusPill
                label={
                  liveDriverCoords
                    ? 'GPS Live'
                    : isTerminal
                      ? 'Route Snapshot'
                      : 'Awaiting GPS'
                }
                tone={liveDriverCoords ? 'emerald' : isTerminal ? 'slate' : 'amber'}
                pulse={Boolean(liveDriverCoords)}
              />
            }
          >
            <div className="space-y-4">
              <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800">
                <LiveMap height="220px" showRecenter={true} markers={mapMarkers} routes={mapRoutes} />
              </div>
              {routeData?.routingError && (
                <p className="text-[11px] text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 rounded-lg px-3 py-1.5">
                  Road geometry notice: {routeData.routingError}
                </p>
              )}
              <SpecList>
                <SpecRow
                  icon={<MapPin className="w-4 h-4 text-emerald-500" />}
                  label="Pickup Address"
                  value={ride.pickupLocation}
                />
                <SpecRow
                  icon={<MapPin className="w-4 h-4 text-rose-500" />}
                  label="Drop Destination"
                  value={ride.dropLocation}
                />
              </SpecList>
            </div>
          </SectionCard>
        </div>
      )}

      {activeTab === 'route' && (
        <SectionCard
          title="FULL ROUTE TELEMETRY & GPS TRACE"
          subtitle="High-resolution polyline visualization and vehicle coordinate state."
          icon={<Route className="w-[18px] h-[18px]" strokeWidth={2} />}
        >
          <div className="space-y-5">
            <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800">
              <LiveMap height="420px" showRecenter={true} markers={mapMarkers} routes={mapRoutes} />
            </div>
            {routeData?.routingError && (
              <p className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 rounded-lg px-3 py-2">
                Road geometry notice: {routeData.routingError}
              </p>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <SpecList>
                <SpecRow
                  icon={<MapPin className="w-4 h-4 text-emerald-500" />}
                  label="Pickup Point"
                  value={ride.pickupLocation}
                />
                <SpecRow
                  icon={<Navigation className="w-4 h-4" />}
                  label="Pickup Coordinates"
                  value={
                    isValidCoordinate(ride.pickupLat, ride.pickupLng)
                      ? `${ride.pickupLat!.toFixed(5)}, ${ride.pickupLng!.toFixed(5)}`
                      : 'Unavailable'
                  }
                  valueClassName="font-mono"
                />
                <SpecRow
                  icon={<Navigation className="w-4 h-4" />}
                  label="Drop Coordinates"
                  value={
                    isValidCoordinate(ride.dropLat, ride.dropLng)
                      ? `${ride.dropLat!.toFixed(5)}, ${ride.dropLng!.toFixed(5)}`
                      : 'Unavailable'
                  }
                  valueClassName="font-mono"
                />
              </SpecList>
              <SpecList>
                <SpecRow
                  icon={<MapPin className="w-4 h-4 text-rose-500" />}
                  label="Drop Point"
                  value={ride.dropLocation}
                />
                <SpecRow
                  icon={<Navigation className="w-4 h-4" />}
                  label="Live Driver Telemetry"
                  value={
                    liveDriverCoords
                      ? `${liveDriverCoords.lat.toFixed(5)}, ${liveDriverCoords.lng.toFixed(5)}`
                      : isTerminal
                        ? 'Trip Settled'
                        : 'Awaiting driver GPS fix'
                  }
                  valueClassName="font-mono"
                />
              </SpecList>
            </div>
          </div>
        </SectionCard>
      )}

      {activeTab === 'payment' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <SectionCard
            title="FARE & SURGE BREAKDOWN"
            subtitle={
              ride.hasFinalFareBreakdown
                ? 'Exact ledger breakdown billed to the customer wallet or gateway.'
                : 'Estimated fare components; final ledger charges populate after trip settlement.'
            }
            icon={<Receipt className="w-[18px] h-[18px]" strokeWidth={2} />}
          >
            <SpecList>
              <SpecRow
                label="Base Fare"
                value={`₹${ride.baseFare.toFixed(2)}`}
                valueClassName="font-mono"
              />
              <SpecRow
                label="Distance Charge"
                value={`₹${ride.distanceCharge.toFixed(2)}`}
                valueClassName="font-mono"
              />
              <SpecRow
                label="Time Charge"
                value={`₹${ride.timeCharge.toFixed(2)}`}
                valueClassName="font-mono"
              />
              {(ride.waitingCharge ?? 0) > 0 && (
                <SpecRow
                  label="Waiting Charge"
                  value={`₹${(ride.waitingCharge ?? 0).toFixed(2)}`}
                  valueClassName="font-mono"
                />
              )}
              <SpecRow
                label="Surge Charge"
                value={`₹${ride.surgeCharge.toFixed(2)}`}
                valueClassName="font-mono"
              />
              {(ride.taxAmount ?? 0) > 0 && (
                <SpecRow
                  label="GST / Tax"
                  value={`₹${(ride.taxAmount ?? 0).toFixed(2)}`}
                  valueClassName="font-mono"
                />
              )}
              {(ride.tollAmount ?? 0) > 0 && (
                <SpecRow
                  label="Toll Charges"
                  value={`₹${(ride.tollAmount ?? 0).toFixed(2)}`}
                  valueClassName="font-mono"
                />
              )}
              <SpecRow
                label="Promo / Discount"
                value={`-₹${ride.discount.toFixed(2)}`}
                valueClassName="font-mono text-emerald-600 dark:text-emerald-400"
              />
              <SpecRow
                highlight
                label={ride.hasFinalFareBreakdown ? 'Final Settled Fare' : 'Quoted / Current Fare'}
                value={`₹${ride.finalFare.toFixed(2)}`}
                valueClassName="font-mono text-[#1F2B6D] dark:text-white font-bold"
              />
            </SpecList>
          </SectionCard>

          <SectionCard
            title="SETTLEMENT STATUS"
            subtitle="Gateway settlement confirmation and transaction method."
            icon={<CreditCard className="w-[18px] h-[18px]" strokeWidth={2} />}
            headerRight={
              <StatusPill
                label={formatStatusLabel(ride.paymentStatus)}
                tone={getPaymentTone(ride.paymentStatus)}
              />
            }
          >
            <SpecList>
              <SpecRow
                label="Payment Method"
                value={ride.paymentMethod.toUpperCase()}
                valueClassName="font-mono"
              />
              {ride.quotedFare !== null && ride.quotedFare !== undefined && (
                <SpecRow
                  label="Quoted Fare"
                  value={`₹${ride.quotedFare.toFixed(2)}`}
                  valueClassName="font-mono"
                />
              )}
              <SpecRow
                label="Calculated Components Sum"
                value={`₹${computedSubTotal.toFixed(2)}`}
                valueClassName="font-mono"
              />
              <SpecRow
                label="Variance (Final - Components)"
                value={`₹${(ride.finalFare - computedSubTotal).toFixed(2)}`}
                valueClassName="font-mono"
              />
              {ride.driverEarning !== undefined && (
                <SpecRow
                  label="Driver Net Earning"
                  value={`₹${ride.driverEarning.toFixed(2)}`}
                  valueClassName="font-mono text-emerald-600 dark:text-emerald-400"
                />
              )}
              {ride.platformCommission !== undefined && (
                <SpecRow
                  label="Platform Commission"
                  value={`₹${ride.platformCommission.toFixed(2)}`}
                  valueClassName="font-mono"
                />
              )}
              {ride.otp && (
                <SpecRow label="Start OTP Verification" value={ride.otp} valueClassName="font-mono" />
              )}
            </SpecList>
          </SectionCard>
        </div>
      )}

      {activeTab === 'safety' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <SectionCard
            title={`LINKED SUPPORT & SAFETY (${linkedSos.length + linkedComplaints.length})`}
            subtitle="Safety incidents and customer complaints tied to this trip."
            icon={<ShieldAlert className="w-[18px] h-[18px]" strokeWidth={2} />}
            headerRight={
              canWriteSupport ? (
                <button
                  type="button"
                  onClick={() => setIsComplaintModalOpen(true)}
                  className={EXECUTIVE_OUTLINE_BTN_CLASS}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Log Complaint</span>
                </button>
              ) : undefined
            }
          >
            <div className="space-y-3">
              {linkedSos.length === 0 && linkedComplaints.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
                  No safety incidents or support complaints recorded for this ride.
                </p>
              ) : (
                <>
                  {linkedSos.map((inc) => (
                    <div
                      key={inc.id}
                      onClick={() => navigate('/operations/safety-center')}
                      className="p-3.5 rounded-xl border border-rose-200 dark:border-rose-900/40 bg-rose-50/40 dark:bg-rose-950/20 flex items-center justify-between gap-3 cursor-pointer hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <p className="text-xs font-bold text-[#1F2B6D] dark:text-white truncate">
                          Safety Incident {inc.incidentNumber} · {formatStatusLabel(inc.type)}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {inc.description || 'Active safety escalation'}
                        </p>
                      </div>
                      <StatusPill label={formatStatusLabel(inc.status)} tone="rose" />
                    </div>
                  ))}
                  {linkedComplaints.map((cmp) => (
                    <div
                      key={cmp.id}
                      onClick={() => navigate(`/operations/complaints/${cmp.id}`)}
                      className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30 flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-100/70 dark:hover:bg-slate-800/70 transition"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <p className="text-xs font-bold text-[#1F2B6D] dark:text-white truncate">
                          Complaint #{cmp.id} · {cmp.category}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {cmp.description}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <StatusPill label={formatStatusLabel(cmp.status)} tone="amber" />
                        <Eye className="w-3.5 h-3.5 text-slate-400" />
                      </div>
                    </div>
                  ))}
                </>
              )}
            </div>
          </SectionCard>

          <SectionCard
            title={`LINKED DISPUTES & REFUNDS (${linkedDisputes.length + linkedRefunds.length})`}
            subtitle="Financial dispute tickets and refund authorizations referencing this ride."
            icon={<DollarSign className="w-[18px] h-[18px]" strokeWidth={2} />}
          >
            <div className="space-y-3">
              {linkedDisputes.length === 0 && linkedRefunds.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
                  No payment disputes or refund requests associated with this ride.
                </p>
              ) : (
                <>
                  {linkedDisputes.map((dispute) => (
                    <div
                      key={dispute.id}
                      onClick={() => navigate(`${disputeBasePath}/${dispute.id}`)}
                      className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30 flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-100/70 dark:hover:bg-slate-800/70 transition"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <p className="text-xs font-bold text-[#1F2B6D] dark:text-white truncate">
                          Dispute #{dispute.id.slice(0, 8)} · {formatStatusLabel(dispute.type)}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                          Disputed Amount: ₹{dispute.amount.toFixed(2)}
                        </p>
                      </div>
                      <StatusPill label={formatStatusLabel(dispute.status)} tone="amber" />
                    </div>
                  ))}
                  {linkedRefunds.map((refund) => (
                    <div
                      key={refund.id}
                      onClick={() => navigate(`/financial-operations/refunds/${refund.id}`)}
                      className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30 flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-100/70 dark:hover:bg-slate-800/70 transition"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <p className="text-xs font-bold text-[#1F2B6D] dark:text-white truncate">
                          Refund {refund.refundId || `#${refund.id.slice(0, 8)}`}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                          Requested: ₹{refund.requestedAmount.toFixed(2)}
                          {refund.approvedAmount !== undefined &&
                            ` · Approved: ₹${refund.approvedAmount.toFixed(2)}`}
                        </p>
                      </div>
                      <StatusPill label={formatStatusLabel(refund.status)} tone="emerald" />
                    </div>
                  ))}
                </>
              )}
            </div>
          </SectionCard>
        </div>
      )}

      {activeTab === 'timeline' && (
        <SectionCard
          title="TRIP EXECUTION TIMELINE"
          subtitle="Chronological state transitions from passenger request to settlement."
          icon={<Clock className="w-[18px] h-[18px]" strokeWidth={2} />}
        >
          <RideTimeline timeline={ride.timeline} />
        </SectionCard>
      )}

      {activeTab === 'notes' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {canWriteOps && (
            <SectionCard
              title="ADD OPERATOR NOTE"
              subtitle="Internal investigation log visible only to dispatch and support teams."
              icon={<Send className="w-[18px] h-[18px]" strokeWidth={2} />}
              className="lg:col-span-1"
            >
              <form onSubmit={handleAddNote} className="space-y-4">
                <textarea
                  rows={4}
                  required
                  placeholder="Document call check-ins, telemetry anomalies, or driver follow-up..."
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  className={EXECUTIVE_TEXTAREA_CLASS}
                />
                <button
                  type="submit"
                  disabled={isAddingNote || !noteInput.trim()}
                  className={`${EXECUTIVE_PRIMARY_BTN_CLASS} w-full justify-center`}
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isAddingNote ? 'Saving Note…' : 'Append Investigation Note'}</span>
                </button>
              </form>
            </SectionCard>
          )}

          <SectionCard
            title={`OPERATOR NOTES HISTORY (${notes.length})`}
            subtitle="Recorded dispatcher and support remarks for this ride."
            icon={<FileText className="w-[18px] h-[18px]" strokeWidth={2} />}
            className={canWriteOps ? 'lg:col-span-2' : 'lg:col-span-3'}
          >
            {notes.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
                No internal notes added for this trip yet.
              </p>
            ) : (
              <div className="space-y-3">
                {notes.map((n, index) => {
                  const authorLabel =
                    typeof n.author === 'object' && n.author !== null
                      ? n.author.fullName || 'Operator'
                      : n.authorName || n.author || 'Operator'
                  return (
                    <div
                      key={n.id || index}
                      className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30 space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-[11px] gap-2">
                        <span className="font-bold text-[#1F2B6D] dark:text-white">
                          {authorLabel}
                        </span>
                        <span className="font-mono text-slate-500 dark:text-slate-400 shrink-0">
                          {n.createdAt ? new Date(n.createdAt).toLocaleString('en-IN') : ''}
                        </span>
                      </div>
                      <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed break-words">
                        {n.content || n.note}
                      </p>
                    </div>
                  )
                })}
              </div>
            )}
          </SectionCard>
        </div>
      )}

      {activeTab === 'audit' && (
        <SectionCard
          title={`AUDIT EVENTS (${audits.length})`}
          subtitle="Immutable admin actions, state changes, and system interventions."
          icon={<Activity className="w-[18px] h-[18px]" strokeWidth={2} />}
        >
          {audits.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
              No administrative audit entries recorded for this trip.
            </p>
          ) : (
            <div className="space-y-3">
              {audits.map((log, index) => {
                const actorLabel =
                  typeof log.actor === 'string'
                    ? log.actor
                    : log.actor?.fullName || log.actor?.phoneNumber || 'System'
                const summaryText = log.summary || log.notes
                return (
                  <div
                    key={log.id || index}
                    className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30 flex items-start justify-between gap-4"
                  >
                    <div className="space-y-1 min-w-0">
                      <p className="text-xs font-bold text-[#1F2B6D] dark:text-white break-words">
                        {log.action ? formatStatusLabel(log.action) : 'Event Recorded'}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Actor: {actorLabel}
                      </p>
                      {summaryText && (
                        <p className="text-xs text-slate-600 dark:text-slate-300 break-words">
                          {summaryText}
                        </p>
                      )}
                    </div>
                    <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 shrink-0">
                      {log.timestamp || log.createdAt
                        ? new Date(log.timestamp || log.createdAt).toLocaleString('en-IN')
                        : ''}
                    </span>
                  </div>
                )
              })}
            </div>
          )}
        </SectionCard>
      )}

      <CancelRideModal
        isOpen={isCancelModalOpen}
        rideId={ride.id}
        rideLabel={rideDisplayCode}
        isSubmitting={isCancelling}
        onClose={() => setIsCancelModalOpen(false)}
        onConfirm={handleForceCancel}
      />

      <CreateComplaintModal
        isOpen={isComplaintModalOpen}
        initialRideId={ride.id}
        lockRideId
        initialRaisedBy="rider"
        initialRaisedByName={ride.riderName}
        onClose={() => setIsComplaintModalOpen(false)}
        onCreated={(created) => {
          void refetchComplaints()
          setSuccessNotice({
            title: 'Support Complaint Logged',
            message: `Ticket #${created.id} was linked to ride #${ride.id}.`,
            primaryText: 'Inspect Ticket',
            onPrimary: () => navigate(`/operations/complaints/${created.id}`),
          })
        }}
      />

      <SuccessModal
        isOpen={Boolean(successNotice)}
        onClose={() => setSuccessNotice(null)}
        title={successNotice?.title}
        message={successNotice?.message}
        primaryButtonText={successNotice?.primaryText || 'Continue'}
        onPrimaryAction={() => {
          const cb = successNotice?.onPrimary
          setSuccessNotice(null)
          cb?.()
        }}
        secondaryButtonText={successNotice?.onPrimary ? 'Stay on Ride' : 'Close'}
        onSecondaryAction={() => setSuccessNotice(null)}
      />
    </PageWrapper>
  )
}

export default RideDetailsPage
