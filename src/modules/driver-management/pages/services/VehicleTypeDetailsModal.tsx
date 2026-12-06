import React from 'react'
import { Modal } from '@/shared/components/ui/Modal'
import { Button } from '@/shared/components/ui/Button'
import {
  Car,
  Bike,
  Edit2,
  MapPin,
  Users,
  Briefcase,
  IndianRupee,
  ShieldCheck,
  Clock,
  Layers,
  Tag,
} from 'lucide-react'
import { cn } from '@/shared/utils'
import {
  formatCategoryLabel,
  formatMoneyAmount,
  hasCustomMapMarker,
  resolveBadge,
  resolveMapIconUrl,
  resolveServiceImage,
  type VehicleTypeItem,
} from './vehicleTypeHelpers'

interface VehicleTypeDetailsModalProps {
  isOpen: boolean
  onClose: () => void
  service: VehicleTypeItem | null
  canWrite: boolean
  onEdit?: (item: VehicleTypeItem) => void
}

function fmtDateTime(iso?: string | null): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export const VehicleTypeDetailsModal: React.FC<VehicleTypeDetailsModalProps> = ({
  isOpen,
  onClose,
  service,
  canWrite,
  onEdit,
}) => {
  if (!service) return null

  const imgSrc = resolveServiceImage(service)
  const mapIconUrl = resolveMapIconUrl(service.icon)
  const badge = resolveBadge(service)
  const pricing = service.pricingSummary ?? null
  const zones = service.serviceZones ?? []
  const cancellations = service.cancellationPolicies ?? []
  const vehicleStats = service.vehicleStats ?? { total: 0, active: 0, verified: 0, pending: 0 }
  const isBike = service.category?.toLowerCase() === 'bike'
  const currency = pricing?.currency || 'INR'

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="2xl"
      className="max-w-3xl"
      icon={<Car className="w-5 h-5" />}
      title={service.name}
      subtitle={`Code: ${service.code} • Display Order #${service.displayOrder}`}
      footer={
        <div className="flex items-center justify-between w-full gap-3">
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Pricing rules and policies remain managed in Pricing &amp; Geo modules.
          </span>
          <div className="flex items-center gap-2">
            {canWrite && onEdit && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                icon={<Edit2 className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />}
                onClick={() => {
                  onClose()
                  onEdit(service)
                }}
              >
                Edit Service
              </Button>
            )}
            <Button type="button" variant="primary" size="sm" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      }
    >
      <div className="p-5 sm:p-6 space-y-5 text-left bg-slate-50/40 dark:bg-slate-950/40">
        {/* Status & Summary Header Strip */}
        <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-16 h-14 rounded-xl border border-[#D4DAE9] dark:border-slate-700 bg-[#F4F6FB] dark:bg-slate-800 flex items-center justify-center overflow-hidden shrink-0">
              {imgSrc ? (
                <img src={imgSrc} alt={service.name} className="w-full h-full object-contain p-1" />
              ) : isBike ? (
                <Bike className="w-6 h-6 text-[#1F2B6D] dark:text-blue-400" />
              ) : (
                <Car className="w-6 h-6 text-[#1F2B6D] dark:text-blue-400" />
              )}
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base font-bold text-[#1F2B6D] dark:text-white truncate">
                  {service.name}
                </h3>
                <span
                  className={cn(
                    'inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-full',
                    service.isActive
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
                      : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
                  )}
                >
                  <span
                    className={cn(
                      'w-1.5 h-1.5 rounded-full',
                      service.isActive ? 'bg-emerald-500' : 'bg-slate-400',
                    )}
                  />
                  {service.isActive ? 'Active' : 'Inactive'}
                </span>
                {badge && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#1F2B6D]/10 text-[#1F2B6D] dark:bg-blue-950/50 dark:text-blue-300">
                    <Tag className="w-3 h-3" />
                    {badge}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {service.description || 'No description configured.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-center">
              <div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                Map Icon
              </div>
              <div className="mt-1 flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                {mapIconUrl ? (
                  <>
                    <img
                      src={mapIconUrl}
                      alt={`${service.name} map marker`}
                      className="w-5 h-5 object-contain"
                    />
                    <span>Custom Marker</span>
                  </>
                ) : (
                  <>
                    <MapPin className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
                    <span>{hasCustomMapMarker(service.icon) ? 'Custom' : service.icon || 'Default'}</span>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Section 1: Basic Information */}
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
          <h4 className="text-xs font-bold text-[#1F2B6D] dark:text-blue-400 uppercase tracking-wider flex items-center gap-2">
            <Layers className="w-3.5 h-3.5" />
            Basic Information
          </h4>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
            <div>
              <span className="text-slate-400 block text-[11px]">Service Name</span>
              <strong className="text-slate-900 dark:text-slate-100">{service.name}</strong>
            </div>
            <div>
              <span className="text-slate-400 block text-[11px]">Service Code</span>
              <strong className="font-mono text-slate-900 dark:text-slate-100">{service.code}</strong>
            </div>
            <div>
              <span className="text-slate-400 block text-[11px]">Category</span>
              <strong className="text-slate-900 dark:text-slate-100">
                {formatCategoryLabel(service.category)} ({service.category})
              </strong>
            </div>
            <div>
              <span className="text-slate-400 block text-[11px]">Air Conditioning</span>
              <strong className="text-slate-900 dark:text-slate-100">
                {service.hasAc ? 'AC Enabled' : 'Non-AC'}
              </strong>
            </div>
            <div>
              <span className="text-slate-400 block text-[11px]">Passenger Capacity</span>
              <strong className="inline-flex items-center gap-1 text-slate-900 dark:text-slate-100">
                <Users className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
                {service.passengerCapacity ?? '—'} {service.passengerCapacity === 1 ? 'seat' : 'seats'}
              </strong>
            </div>
            <div>
              <span className="text-slate-400 block text-[11px]">Luggage Capacity</span>
              <strong className="inline-flex items-center gap-1 text-slate-900 dark:text-slate-100">
                <Briefcase className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
                {service.luggageCapacity ?? '—'} {service.luggageCapacity === 1 ? 'bag' : 'bags'}
              </strong>
            </div>
          </div>
        </div>

        {/* Section 2: Pricing Summary */}
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h4 className="text-xs font-bold text-[#1F2B6D] dark:text-blue-400 uppercase tracking-wider flex items-center gap-2">
              <IndianRupee className="w-3.5 h-3.5" />
              Pricing Summary
            </h4>
            {pricing && (
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                Scope: {pricing.cityCode} • {pricing.activeRulesCount} active{' '}
                {pricing.activeRulesCount === 1 ? 'rule' : 'rules'}
              </span>
            )}
          </div>

          {pricing ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <span className="text-slate-400 block text-[11px]">Base Fare</span>
                <strong className="text-slate-900 dark:text-slate-100">
                  {formatMoneyAmount(pricing.baseFare, currency)}
                </strong>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Per KM Rate</span>
                <strong className="text-slate-900 dark:text-slate-100">
                  {formatMoneyAmount(pricing.perKmRate, currency)} / km
                </strong>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Per Minute Rate</span>
                <strong className="text-slate-900 dark:text-slate-100">
                  {formatMoneyAmount(pricing.perMinuteRate, currency)} / min
                </strong>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Minimum Fare</span>
                <strong className="text-slate-900 dark:text-slate-100">
                  {formatMoneyAmount(pricing.minimumFare, currency)}
                </strong>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Waiting Charges</span>
                <strong className="text-slate-900 dark:text-slate-100">
                  {formatMoneyAmount(pricing.waitingPerMin, currency)} / min (after {pricing.freeWaitingMin}m free)
                </strong>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Booking / Platform Fee</span>
                <strong className="text-slate-900 dark:text-slate-100">
                  {formatMoneyAmount(pricing.bookingFee, currency)} • {pricing.platformFeePct}%
                  {pricing.platformFeeFlat !== null
                    ? ` + ${formatMoneyAmount(pricing.platformFeeFlat, currency)}`
                    : ''}
                </strong>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Commission Rate</span>
                <strong className="text-slate-900 dark:text-slate-100">
                  {pricing.commissionRatePct !== null
                    ? `${pricing.commissionRatePct}% (rule override)`
                    : 'Not overridden on rule'}
                </strong>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">GST / Tax Rate</span>
                <strong className="text-slate-900 dark:text-slate-100">
                  {pricing.taxRatePct !== null ? `${pricing.taxRatePct}%` : 'Not overridden on rule'}
                </strong>
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No active pricing rule is currently configured for this service type.
            </p>
          )}
        </div>

        {/* Section 3: Operational Information */}
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-4">
          <h4 className="text-xs font-bold text-[#1F2B6D] dark:text-blue-400 uppercase tracking-wider flex items-center gap-2">
            <ShieldCheck className="w-3.5 h-3.5" />
            Operational Information
          </h4>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
              <span className="text-slate-400 block text-[10.5px]">Active Vehicles</span>
              <strong className="text-sm font-bold text-[#1F2B6D] dark:text-blue-400">
                {vehicleStats.active}
              </strong>
            </div>
            <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
              <span className="text-slate-400 block text-[10.5px]">Verified Vehicles</span>
              <strong className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {vehicleStats.verified}
              </strong>
            </div>
            <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
              <span className="text-slate-400 block text-[10.5px]">Pending Review</span>
              <strong className="text-sm font-bold text-amber-600 dark:text-amber-400">
                {vehicleStats.pending}
              </strong>
            </div>
            <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
              <span className="text-slate-400 block text-[10.5px]">Total Registered</span>
              <strong className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {vehicleStats.total}
              </strong>
            </div>
          </div>

          <div className="space-y-1.5 text-xs">
            <span className="text-slate-500 dark:text-slate-400 font-semibold block">
              Assigned Service Zones ({zones.length})
            </span>
            {zones.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {zones.map((z) => (
                  <span
                    key={z.id}
                    className={cn(
                      'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-medium',
                      z.isActive
                        ? 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200'
                        : 'bg-slate-100 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-400',
                    )}
                  >
                    <MapPin className="w-3 h-3 text-[#1F2B6D] dark:text-blue-400" />
                    {z.cityName || z.cityCode} — {z.name} ({z.code})
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-slate-400">No service zones explicitly linked to this service.</p>
            )}
          </div>

          <div className="space-y-1.5 text-xs">
            <span className="text-slate-500 dark:text-slate-400 font-semibold block">
              Linked Cancellation Policies ({cancellations.length})
            </span>
            {cancellations.length > 0 ? (
              <div className="space-y-1.5">
                {cancellations.map((cp) => (
                  <div
                    key={cp.id}
                    className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 flex-wrap"
                  >
                    <div>
                      <strong className="text-slate-900 dark:text-slate-100">
                        {cp.ruleName || `${cp.cancelledBy} cancellation rule`}
                      </strong>
                      <span className="text-slate-500 dark:text-slate-400 ml-2">
                        ({cp.cityCode || 'GLOBAL'} • {cp.cancelledBy})
                      </span>
                    </div>
                    <span className="text-slate-700 dark:text-slate-300 font-mono text-[11px]">
                      Free: {cp.freeCancelWindowSec}s • Fee:{' '}
                      {cp.feeType === 'PERCENTAGE'
                        ? `${cp.feeAmount}%`
                        : formatMoneyAmount(cp.feeAmount, currency)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-slate-400">
                No service-specific cancellation policy linked (platform default applies).
              </p>
            )}
          </div>
        </div>

        {/* Section 4: System Information */}
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
          <h4 className="text-xs font-bold text-[#1F2B6D] dark:text-blue-400 uppercase tracking-wider flex items-center gap-2">
            <Clock className="w-3.5 h-3.5" />
            System Information
          </h4>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <span className="text-slate-400 block text-[11px]">Status</span>
              <strong className="text-slate-900 dark:text-slate-100">
                {service.isActive ? 'Active' : 'Inactive'}
              </strong>
            </div>
            <div>
              <span className="text-slate-400 block text-[11px]">Display Order</span>
              <strong className="font-mono text-slate-900 dark:text-slate-100">
                #{service.displayOrder}
              </strong>
            </div>
            <div>
              <span className="text-slate-400 block text-[11px]">Created Date</span>
              <strong className="text-slate-900 dark:text-slate-100">
                {fmtDateTime(service.createdAt)}
              </strong>
            </div>
            <div>
              <span className="text-slate-400 block text-[11px]">Last Updated</span>
              <strong className="text-slate-900 dark:text-slate-100">
                {fmtDateTime(service.updatedAt)}
              </strong>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  )
}

export default VehicleTypeDetailsModal
