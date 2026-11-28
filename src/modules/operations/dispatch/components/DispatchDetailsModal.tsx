import React from 'react'
import {
  CheckCircle,
  Compass,
  ExternalLink,
  MapPin,
  Navigation,
  Phone,
  User,
} from 'lucide-react'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import {
  DetailsModal,
  ExecutiveDetailsKpiCard,
  SectionCard,
  SpecList,
  SpecRow,
  StatusPill,
  EXECUTIVE_OUTLINE_BTN_CLASS,
  formatStatusLabel,
  type DetailsBadge,
  type StatusPillTone,
} from '@/shared/components/executive'
import type {
  BackendDispatchCandidate,
  BackendDispatchRequestDetail,
} from '../../api'

const getDispatchStatusTone = (status: string): DetailsBadge['tone'] => {
  if (status === 'MATCHED') return 'emerald'
  if (status === 'EXPIRED' || status === 'ABANDONED') return 'rose'
  if (status === 'SEARCHING' || status === 'CREATED') return 'amber'
  return 'slate'
}

const getCandidateTone = (response: string): StatusPillTone => {
  if (response === 'ACCEPTED') return 'emerald'
  if (response === 'PENDING') return 'amber'
  if (response === 'REJECTED' || response === 'TIMEOUT') return 'rose'
  return 'slate'
}

interface DispatchDetailsModalProps {
  isOpen: boolean
  isLoading: boolean
  requestDetail?: BackendDispatchRequestDetail
  requestId: string | null
  onClose: () => void
  onViewRide: (rideId: string) => void
}

export const DispatchDetailsModal: React.FC<DispatchDetailsModalProps> = ({
  isOpen,
  isLoading,
  requestDetail,
  requestId,
  onClose,
  onViewRide,
}) => {
  const candidateColumns: DataTableColumn<BackendDispatchCandidate>[] = [
    {
      key: 'dispatchRound',
      label: 'Round',
      align: 'center',
      render: (val: number) => (
        <span className="font-mono font-bold text-[#1F2B6D] dark:text-blue-400">R{val}</span>
      ),
    },
    {
      key: 'driver',
      label: 'Driver',
      align: 'left',
      render: (_: unknown, row) => (
        <div className="text-xs space-y-0.5">
          <div className="font-bold text-[#1F2B6D] dark:text-white flex items-center gap-1.5">
            <User className="h-3.5 w-3.5 text-slate-400" />
            <span>{row.driver.fullName}</span>
          </div>
          <div className="text-[11px] text-slate-500 font-mono">{row.driver.phone}</div>
        </div>
      ),
    },
    {
      key: 'vehicle',
      label: 'Vehicle',
      align: 'left',
      render: (_: unknown, row) => (
        <div className="text-xs font-mono text-slate-700 dark:text-slate-200">
          {row.vehicle?.licensePlate || 'N/A'}
          <div className="text-[11px] text-slate-500 font-sans">{row.vehicle?.model || ''}</div>
        </div>
      ),
    },
    {
      key: 'response',
      label: 'Response',
      align: 'center',
      render: (val: string) => (
        <StatusPill label={formatStatusLabel(val)} tone={getCandidateTone(val)} />
      ),
    },
    {
      key: 'driverEtaSeconds',
      label: 'Distance / ETA',
      align: 'center',
      render: (val: number | null, row) => (
        <div className="text-xs text-center font-mono text-slate-700 dark:text-slate-200">
          <div>{row.driverDistanceM ? `${(row.driverDistanceM / 1000).toFixed(1)} km` : '—'}</div>
          <div className="text-[11px] text-slate-500">
            {val ? `${Math.round(val / 60)} min ETA` : '—'}
          </div>
        </div>
      ),
    },
    {
      key: 'rejectReason',
      label: 'Notes / Reason',
      align: 'left',
      render: (val: string | null) => (
        <span className="text-xs text-slate-500 dark:text-slate-400 italic">{val || '—'}</span>
      ),
    },
  ]

  return (
    <DetailsModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass="max-w-4xl"
      badge={<Compass className="w-4 h-4" />}
      title={`Dispatch Inspection · ${requestId?.slice(0, 8) ?? ''}`}
      subtitle={
        requestDetail
          ? `Created at ${new Date(requestDetail.createdAt).toLocaleString('en-IN')}`
          : 'Loading matching telemetry...'
      }
      statusBadges={
        requestDetail
          ? [
              {
                label: formatStatusLabel(requestDetail.status),
                tone: getDispatchStatusTone(requestDetail.status),
              },
            ]
          : []
      }
      footerActions={
        requestDetail?.ride ? (
          <button
            type="button"
            onClick={() => {
              onClose()
              onViewRide(requestDetail.ride!.id)
            }}
            className={EXECUTIVE_OUTLINE_BTN_CLASS}
          >
            <ExternalLink className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
            <span>View Assigned Ride ({requestDetail.ride.rideCode})</span>
          </button>
        ) : undefined
      }
    >
      {isLoading ? (
        <div className="py-12 text-center text-xs text-slate-500 font-semibold animate-pulse">
          Loading dispatch rounds and candidate telemetry…
        </div>
      ) : requestDetail ? (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
            <ExecutiveDetailsKpiCard
              highlighted
              icon={<Compass className="w-3.5 h-3.5" />}
              label="Total Rounds"
              value={requestDetail.summary.totalRounds}
              sublabel="Matching passes"
            />
            <ExecutiveDetailsKpiCard
              icon={<User className="w-3.5 h-3.5" />}
              label="Drivers Offered"
              value={requestDetail.summary.totalDispatches}
              sublabel="Nearby drivers pinged"
            />
            <ExecutiveDetailsKpiCard
              icon={<Phone className="w-3.5 h-3.5" />}
              label="Rejected / Timeout"
              value={requestDetail.summary.rejectedCount + requestDetail.summary.timeoutCount}
              sublabel="Declined offers"
            />
            <ExecutiveDetailsKpiCard
              icon={<CheckCircle className="w-3.5 h-3.5" />}
              label="Accepted"
              value={requestDetail.summary.acceptedCount}
              sublabel="Driver confirmed"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <SpecList>
              <SpecRow
                icon={<User className="w-4 h-4" />}
                label="Customer"
                value={`${requestDetail.customer.fullName} (${requestDetail.customer.phone})`}
              />
              <SpecRow
                icon={<Compass className="w-4 h-4" />}
                label="Vehicle Category"
                value={requestDetail.vehicleType.name}
              />
              <SpecRow
                icon={<CheckCircle className="w-4 h-4" />}
                label="Quoted Fare"
                value={
                  requestDetail.quotedFare !== null
                    ? `₹${requestDetail.quotedFare.toFixed(2)}`
                    : 'N/A'
                }
                valueClassName="font-mono"
              />
              {requestDetail.surgeMultiplier > 1 && (
                <SpecRow
                  highlight
                  label="Surge Multiplier"
                  value={`${requestDetail.surgeMultiplier}x`}
                  valueClassName="font-mono text-amber-600 dark:text-amber-400"
                />
              )}
            </SpecList>

            <SpecList>
              <SpecRow
                icon={<MapPin className="w-4 h-4 text-emerald-500" />}
                label="Pickup"
                value={requestDetail.pickup.address}
              />
              <SpecRow
                icon={<MapPin className="w-4 h-4 text-rose-500" />}
                label="Drop"
                value={requestDetail.drop.address || 'N/A'}
              />
              <SpecRow
                icon={<Navigation className="w-4 h-4" />}
                label="Est. Distance / Duration"
                value={`${
                  requestDetail.estimatedDistanceKm !== null
                    ? `${requestDetail.estimatedDistanceKm} km`
                    : '—'
                } · ${
                  requestDetail.estimatedDurationMin !== null
                    ? `${requestDetail.estimatedDurationMin} min`
                    : '—'
                }`}
                valueClassName="font-mono"
              />
            </SpecList>
          </div>

          <SectionCard
            title={`Dispatch Notification Rounds & Candidates (${requestDetail.candidates.length})`}
            subtitle="Round-by-round driver matching notifications and response timing."
            icon={<Compass className="w-4 h-4" />}
          >
            <DataTable
              data={requestDetail.candidates}
              columns={candidateColumns}
              compact={true}
              hideToolbar={true}
              selectable={false}
              className="border-0 shadow-none rounded-none bg-transparent"
              resultLabel="candidates"
            />
          </SectionCard>
        </>
      ) : null}
    </DetailsModal>
  )
}
