import React, { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useVehicle, useFlagVehicleForRenewal } from '../../hooks'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/components/ui/Card'
import { Button } from '@/shared/components/ui/Button'
import { ConfirmationModal } from '@/shared/components/ConfirmationModal'
import { SuccessModal } from '@/shared/components/SuccessModal'
import {
  ExecutivePageHeader,
  EXECUTIVE_PAGE_WRAPPER_CLASS,
  formatExecutiveTimestamp,
} from '@/shared/components/executive'
import { ExpiryIndicator } from '../../components/ExpiryIndicator'
import { FileImage } from '@/shared/components/FileImage'
import { useToast } from '@/shared/context/toast'
import { useAuthStore } from '@/store/auth.store'
import { hasPermission } from '@/infrastructure/permissions'
import { User, AlertTriangle, Car, ShieldAlert, FileCheck2, Eye } from 'lucide-react'

export const VehicleDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { error: showError } = useToast()
  const user = useAuthStore((state) => state.user)
  const canWrite = hasPermission(user, 'vehicles:write')
  const { data: detail, isLoading, isError, isFetching, refetch } = useVehicle(id || '')
  const { mutate: flagRenewal, isPending: isFlagging } = useFlagVehicleForRenewal()
  const [confirmFlagOpen, setConfirmFlagOpen] = useState(false)
  const [renewalSuccessOpen, setRenewalSuccessOpen] = useState(false)
  const [lastUpdated, setLastUpdated] = useState(() => formatExecutiveTimestamp())

  const handleRefresh = async () => {
    await refetch()
    setLastUpdated(formatExecutiveTimestamp())
  }

  if (isLoading) {
    return (
      <PageWrapper className={EXECUTIVE_PAGE_WRAPPER_CLASS}>
        <div className="flex items-center justify-center p-12 text-slate-500 font-medium">
          Loading Vehicle Details...
        </div>
      </PageWrapper>
    )
  }

  if (isError || !detail) {
    return (
      <PageWrapper className={EXECUTIVE_PAGE_WRAPPER_CLASS}>
        <div className="flex flex-col items-center justify-center p-12 space-y-4">
          <AlertTriangle className="h-12 w-12 text-slate-400" />
          <h3 className="text-base font-bold text-text-primary">Vehicle Profile Not Found</h3>
          <Button variant="outline" onClick={() => navigate('/vehicle-management/vehicles')}>
            Back to List
          </Button>
        </div>
      </PageWrapper>
    )
  }

  const { vehicle, driver } = detail

  const handleConfirmFlag = () => {
    flagRenewal(
      { id: vehicle.id, notes: 'Flagged commercial certifications for audit renewal.' },
      {
        onSuccess: () => {
          setConfirmFlagOpen(false)
          setRenewalSuccessOpen(true)
          void handleRefresh()
        },
        onError: (err: unknown) => {
          showError(
            'Could not flag vehicle',
            err instanceof Error ? err.message : 'Request failed',
          )
        },
      },
    )
  }

  return (
    <PageWrapper className={EXECUTIVE_PAGE_WRAPPER_CLASS}>
      <ExecutivePageHeader
        title={`Vehicle Profile: ${vehicle.registrationPlate}`}
        description="Verify fleet partner registered vehicle, policy certifications and associated operator details."
        backTo="/vehicle-management/vehicles"
        lastUpdated={lastUpdated}
        onRefresh={handleRefresh}
        isRefreshing={isFetching}
        actions={
          canWrite ? (
            <Button
              variant="outline"
              size="sm"
              icon={<ShieldAlert className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />}
              loading={isFlagging}
              onClick={() => setConfirmFlagOpen(true)}
            >
              Flag for Renewal
            </Button>
          ) : undefined
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Left main info */}
        <div className="lg:col-span-2 space-y-6">
          <Card className="premium-card text-left">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2.5 text-sm font-bold text-slate-900 dark:text-white">
                <span className="w-7 h-7 rounded-lg bg-[#1F2B6D]/[0.07] dark:bg-slate-800 text-[#1F2B6D] dark:text-blue-400 flex items-center justify-center shrink-0">
                  <Car className="w-4 h-4" />
                </span>
                Fleet Specs Identification
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col sm:flex-row gap-6 items-start">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs flex-1">
                <p><span className="text-slate-500 font-medium">Vehicle Class Type:</span> <strong className="uppercase">{vehicle.vehicleType}</strong></p>
                <p><span className="text-slate-500 font-medium">Category:</span> <strong>{vehicle.vehicleCategory || '—'}</strong></p>
                <p><span className="text-slate-500 font-medium">Brand & Model:</span> <strong>{vehicle.brand} {vehicle.model}</strong></p>
                <p><span className="text-slate-500 font-medium">Plate Number:</span> <strong className="uppercase font-mono text-[#1F2B6D] dark:text-blue-400">{vehicle.registrationPlate}</strong></p>
                <p><span className="text-slate-500 font-medium">Seats Capacity:</span> <strong>{vehicle.seatsCapacity ?? '—'} Seats</strong></p>
                <p><span className="text-slate-500 font-medium">Exterior Color:</span> <strong>{vehicle.color || '—'}</strong></p>
                <p><span className="text-slate-500 font-medium">Manufacturing Year:</span> <strong>{vehicle.manufacturingYear || '—'}</strong></p>
                <p><span className="text-slate-500 font-medium">RC Number:</span> <strong>{vehicle.rcNumber || '—'}</strong></p>
              </div>
              <div className="w-full sm:w-48 h-32 rounded-xl bg-slate-50 dark:bg-slate-800/40 p-1 flex items-center justify-center border border-slate-200 dark:border-slate-800 overflow-hidden shrink-0">
                <FileImage
                  src={vehicle.photoUrl}
                  alt={vehicle.registrationPlate}
                  className="w-full h-full object-cover rounded-lg"
                  fallback={<Car className="w-10 h-10 text-slate-300 dark:text-slate-600" />}
                />
              </div>
            </CardContent>
          </Card>

          <Card className="premium-card text-left">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2.5 text-sm font-bold text-slate-900 dark:text-white">
                <span className="w-7 h-7 rounded-lg bg-[#1F2B6D]/[0.07] dark:bg-slate-800 text-[#1F2B6D] dark:text-blue-400 flex items-center justify-center shrink-0">
                  <FileCheck2 className="w-4 h-4" />
                </span>
                Insurance & Permits Expiry Indicators
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {[
                { label: 'Insurance Policy Cover', docNo: vehicle.insuranceNo, exp: vehicle.insuranceExpiry },
                { label: 'Commercial Road Permit', docNo: vehicle.permitNo, exp: vehicle.permitExpiry },
                { label: 'Pollution Certificate (PUC)', docNo: vehicle.pollutionNo, exp: vehicle.pollutionExpiry },
                ...(vehicle.fitnessNo ? [{ label: 'Fitness Certificate', docNo: vehicle.fitnessNo, exp: vehicle.fitnessExpiry }] : []),
              ].map((item, index) => (
                <div key={index} className="p-3.5 border border-slate-200/80 dark:border-slate-800 rounded-xl flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold text-slate-800 dark:text-slate-200">{item.label}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Ref No: {item.docNo || '—'}</p>
                  </div>
                  <ExpiryIndicator expiryDate={item.exp} />
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        {/* Right associated driver details */}
        <div className="space-y-6">
          <Card className="premium-card text-left">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2.5 text-sm font-bold text-slate-900 dark:text-white">
                <span className="w-7 h-7 rounded-lg bg-[#1F2B6D]/[0.07] dark:bg-slate-800 text-[#1F2B6D] dark:text-blue-400 flex items-center justify-center shrink-0">
                  <User className="w-4 h-4" />
                </span>
                Associated Driver Partner
              </CardTitle>
            </CardHeader>
            <CardContent className="p-5 pt-2 space-y-4">
              <div className="flex gap-3.5 items-center">
                <div className="h-14 w-14 rounded-xl bg-slate-100 dark:bg-slate-800 overflow-hidden border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0">
                  <FileImage
                    src={driver.profilePhotoUrl}
                    alt={driver.driverName}
                    className="h-full w-full object-cover"
                    fallback={<User className="h-6 w-6 text-[#1F2B6D] dark:text-blue-400" />}
                  />
                </div>
                <div className="space-y-0.5 min-w-0 flex-1">
                  <button
                    type="button"
                    className="font-bold text-sm text-slate-900 dark:text-slate-100 hover:underline cursor-pointer truncate block text-left w-full"
                    onClick={() => navigate(`/driver-management/drivers/${driver.id}`)}
                  >
                    {driver.driverName}
                  </button>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{driver.mobileNumber}</p>
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="w-full"
                icon={<Eye className="w-3.5 h-3.5" />}
                onClick={() => navigate(`/driver-management/drivers/${driver.id}`)}
              >
                View Driver Profile
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>

      <ConfirmationModal
        isOpen={confirmFlagOpen}
        title="Flag Vehicle for Document Renewal"
        description="This resets the vehicle's commercial certifications to pending status and logs it for driver re-verification."
        itemName={vehicle.registrationPlate}
        confirmText="Flag for Renewal"
        variant="warning"
        loading={isFlagging}
        onConfirm={handleConfirmFlag}
        onCancel={() => setConfirmFlagOpen(false)}
      />

      <SuccessModal
        isOpen={renewalSuccessOpen}
        onClose={() => setRenewalSuccessOpen(false)}
        title="Vehicle Flagged for Renewal"
        message={`Documents for ${vehicle.registrationPlate} were reset to pending and logged for re-verification.`}
        primaryButtonText="Back to Vehicle"
      />
    </PageWrapper>
  )
}

export default VehicleDetailsPage
