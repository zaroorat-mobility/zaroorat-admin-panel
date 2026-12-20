export interface RentalFareDto {
  id: string
  packageId: string
  packageCode: string
  packageName: string
  vehicleTypeId: string
  vehicleTypeCode: string
  vehicleTypeName: string
  vehicleCategory: string
  cityCode: string
  serviceZoneId: string | null
  serviceZoneName: string | null
  currency: string
  packageBaseFare: number
  extraKmRate: number
  extraMinuteRate: number
  freeWaitingMinutes: number
  waitingChargePerMinute: number
  waitingEnabled?: boolean
  maxWaitingCharge?: number | null
  bookingFee: number
  platformFeePct: number
  platformFeeFlat: number | null
  taxRatePct: number | null
  commissionRatePct: number | null
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface RentalPackageDto {
  id: string
  code: string
  name: string
  description: string | null
  cityCode: string
  durationMinutes: number
  includedKm: number
  displayOrder: number
  isActive: boolean
  fareCount: number
  activeFareCount: number
  fares: RentalFareDto[]
  createdAt: string
  updatedAt: string
}

export interface RentalPackageListResult {
  packages: RentalPackageDto[]
  summary: {
    totalPackages: number
    activePackages: number
    totalFares: number
    citiesCount: number
  }
}

export interface CreateRentalPackageInput {
  code: string
  name: string
  description?: string | null
  cityCode: string
  durationMinutes: number
  includedKm: number
  displayOrder?: number
  isActive?: boolean
}

export type UpdateRentalPackageInput = Partial<CreateRentalPackageInput>

export interface CreateRentalFareInput {
  packageId: string
  vehicleTypeId: string
  cityCode: string
  serviceZoneId?: string | null
  packageBaseFare: number
  extraKmRate: number
  extraMinuteRate: number
  freeWaitingMinutes?: number
  waitingChargePerMinute?: number
  waitingEnabled?: boolean
  maxWaitingCharge?: number | null
  bookingFee?: number
  platformFeePct?: number
  platformFeeFlat?: number | null
  taxRatePct?: number | null
  commissionRatePct?: number | null
  isActive?: boolean
}

export type UpdateRentalFareInput = Partial<Omit<CreateRentalFareInput, 'packageId' | 'vehicleTypeId'>>

export function formatRentalDuration(durationMinutes: number): string {
  if (!Number.isFinite(durationMinutes) || durationMinutes <= 0) return '0 min'
  const hrs = Math.floor(durationMinutes / 60)
  const mins = durationMinutes % 60
  if (hrs > 0 && mins === 0) return hrs === 1 ? '1 hr' : `${hrs} hrs`
  if (hrs > 0) return `${hrs}h ${mins}m`
  return `${mins} min`
}

export interface RentalOveragePreviewResult {
  extraKm: number
  extraMinutes: number
  extraKmCharge: number
  extraMinuteCharge: number
  estimatedSubtotal: number
}

export function estimateRentalOveragePreview(params: {
  packageDurationMin: number
  packageIncludedKm: number
  packageBaseFare: number
  extraKmRate: number
  extraMinuteRate: number
  simulatedMinutes: number
  simulatedKm: number
  bookingFee?: number
}): RentalOveragePreviewResult {
  const extraKm = Math.max(0, Number((params.simulatedKm - params.packageIncludedKm).toFixed(2)))
  const extraMinutes = Math.max(0, Math.round(params.simulatedMinutes - params.packageDurationMin))
  const extraKmCharge = Math.round(extraKm * Math.max(0, params.extraKmRate))
  const extraMinuteCharge = Math.round(extraMinutes * Math.max(0, params.extraMinuteRate))
  const estimatedSubtotal = Math.round(
    Math.max(0, params.packageBaseFare) +
      Math.max(0, params.bookingFee || 0) +
      extraKmCharge +
      extraMinuteCharge,
  )
  return {
    extraKm,
    extraMinutes,
    extraKmCharge,
    extraMinuteCharge,
    estimatedSubtotal,
  }
}

export function buildClonedRentalFares(params: {
  sourceFares: RentalFareDto[]
  targetPackageId: string
  existingTargetFares: RentalFareDto[]
  baseFareMultiplier?: number
}): CreateRentalFareInput[] {
  const multiplier =
    params.baseFareMultiplier != null &&
    Number.isFinite(params.baseFareMultiplier) &&
    params.baseFareMultiplier > 0
      ? params.baseFareMultiplier
      : 1

  const existingKeys = new Set(
    params.existingTargetFares.map(
      (f) => `${f.vehicleTypeId}::${f.cityCode.toUpperCase()}::${f.serviceZoneId ?? ''}`,
    ),
  )

  const results: CreateRentalFareInput[] = []
  for (const fare of params.sourceFares) {
    const key = `${fare.vehicleTypeId}::${fare.cityCode.toUpperCase()}::${fare.serviceZoneId ?? ''}`
    if (existingKeys.has(key)) continue
    results.push({
      packageId: params.targetPackageId,
      vehicleTypeId: fare.vehicleTypeId,
      cityCode: fare.cityCode,
      serviceZoneId: fare.serviceZoneId,
      packageBaseFare: Math.round(fare.packageBaseFare * multiplier),
      extraKmRate: fare.extraKmRate,
      extraMinuteRate: fare.extraMinuteRate,
      freeWaitingMinutes: fare.freeWaitingMinutes,
      waitingChargePerMinute: fare.waitingChargePerMinute,
      waitingEnabled: fare.waitingEnabled !== false,
      maxWaitingCharge: fare.maxWaitingCharge ?? null,
      bookingFee: fare.bookingFee,
      platformFeePct: fare.platformFeePct,
      platformFeeFlat: fare.platformFeeFlat,
      taxRatePct: fare.taxRatePct,
      commissionRatePct: fare.commissionRatePct,
      isActive: fare.isActive,
    })
  }
  return results
}
