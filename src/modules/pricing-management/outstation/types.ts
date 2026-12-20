export interface OutstationPlanDto {
  id: string
  code: string
  name: string
  description: string | null
  originCityCode: string
  serviceZoneId: string | null
  serviceZoneName: string | null
  destinationCityName: string | null
  vehicleTypeId: string
  vehicleTypeCode: string
  vehicleTypeName: string
  vehicleCategory: string
  currency: string
  displayOrder: number
  oneWayEnabled: boolean
  roundTripEnabled: boolean
  minTripDistanceKm: number
  minOneWayKm: number
  oneWayBaseFare: number
  oneWayPerKmRate: number
  oneWayReturnFactor: number
  oneWayDriverAllowance: number
  minDailyKm: number
  roundTripPerKmRate: number
  driverAllowancePerDay: number
  nightHaltAllowance: number
  freeWaitingMinutes: number
  waitingChargePerMinute: number
  waitingEnabled?: boolean
  maxWaitingCharge?: number | null
  bookingFee: number
  platformFeePct: number
  platformFeeFlat: number | null
  taxRatePct: number | null
  commissionRatePct: number | null
  tollIncluded: boolean
  statePermitNote: string | null
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface OutstationPlanListResult {
  plans: OutstationPlanDto[]
  summary: {
    totalPlans: number
    activePlans: number
    citiesCount: number
    vehiclesCount: number
  }
}

export interface CreateOutstationPlanInput {
  code: string
  name: string
  description?: string | null
  originCityCode: string
  serviceZoneId?: string | null
  destinationCityName?: string | null
  vehicleTypeId: string
  displayOrder?: number
  oneWayEnabled?: boolean
  roundTripEnabled?: boolean
  minTripDistanceKm?: number
  minOneWayKm?: number
  oneWayBaseFare?: number
  oneWayPerKmRate: number
  oneWayReturnFactor?: number
  oneWayDriverAllowance?: number
  minDailyKm?: number
  roundTripPerKmRate: number
  driverAllowancePerDay?: number
  nightHaltAllowance?: number
  freeWaitingMinutes?: number
  waitingChargePerMinute?: number
  waitingEnabled?: boolean
  maxWaitingCharge?: number | null
  bookingFee?: number
  platformFeePct?: number
  platformFeeFlat?: number | null
  taxRatePct?: number | null
  commissionRatePct?: number | null
  tollIncluded?: boolean
  statePermitNote?: string | null
  isActive?: boolean
}

export type UpdateOutstationPlanInput = Partial<CreateOutstationPlanInput>

export function formatOutstationModes(plan: Pick<OutstationPlanDto, 'oneWayEnabled' | 'roundTripEnabled'>): string {
  if (plan.oneWayEnabled && plan.roundTripEnabled) return 'One-Way & Round-Trip'
  if (plan.oneWayEnabled) return 'One-Way Only'
  if (plan.roundTripEnabled) return 'Round-Trip Only'
  return 'Disabled'
}

export function estimateOutstationPreviewFare(params: {
  tripMode: 'ONE_WAY' | 'ROUND_TRIP'
  oneWayDistanceKm: number
  billingDays: number
  minOneWayKm: number
  oneWayBaseFare: number
  oneWayPerKmRate: number
  oneWayReturnFactor: number
  oneWayDriverAllowance: number
  minDailyKm: number
  roundTripPerKmRate: number
  driverAllowancePerDay: number
  nightHaltAllowance: number
  bookingFee?: number
}): number {
  const bookingFee = Math.max(0, params.bookingFee || 0)
  if (params.tripMode === 'ONE_WAY') {
    const billableKm = Math.max(params.oneWayDistanceKm, params.minOneWayKm)
    const factor = Math.max(1, params.oneWayReturnFactor || 1)
    return Math.round(
      params.oneWayBaseFare +
        billableKm * params.oneWayPerKmRate * factor +
        params.oneWayDriverAllowance +
        bookingFee,
    )
  }

  const days = Math.max(1, Math.round(params.billingDays))
  const totalTripKm = Math.max(0, params.oneWayDistanceKm) * 2
  const billableKm = Math.max(totalTripKm, days * params.minDailyKm)
  const nightHalts = Math.max(0, days - 1)
  return Math.round(
    billableKm * params.roundTripPerKmRate +
      days * params.driverAllowancePerDay +
      nightHalts * params.nightHaltAllowance +
      bookingFee,
  )
}
