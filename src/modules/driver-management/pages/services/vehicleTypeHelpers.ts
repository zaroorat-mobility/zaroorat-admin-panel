import { APP_CONFIG } from '@/app/config'

export interface VehicleTypePricingSummary {
  cityCode: string
  currency: string
  baseFare: number
  minimumFare: number
  perKmRate: number
  perMinuteRate: number
  freeWaitingMin: number
  waitingPerMin: number
  bookingFee: number
  platformFeePct: number
  platformFeeFlat: number | null
  commissionRatePct: number | null
  taxRatePct: number | null
  activeRulesCount: number
}

export interface VehicleTypeCancellationPolicySummary {
  id: string
  ruleName: string | null
  cityCode: string | null
  cancelledBy: string
  freeCancelWindowSec: number
  feeType: string
  feeAmount: number
  maxFee: number | null
  driverCompensationType: string
  driverCompensationAmount: number
  driverPenaltyAmount: number | null
}

export interface VehicleTypeZoneSummary {
  id: string
  code: string
  name: string
  cityCode: string
  cityName: string
  zoneType: string
  isActive: boolean
}

export interface VehicleTypeVehicleStats {
  total: number
  active: number
  verified: number
  pending: number
}

export interface VehicleTypeItem {
  id: string
  code: string
  name: string
  category: string
  hasAc: boolean
  badge: string | null
  description: string | null
  imageUrl: string | null
  imageFileId: string | null
  icon: string | null
  passengerCapacity: number | null
  luggageCapacity: number | null
  displayOrder: number
  isActive: boolean
  baseFare?: number | null
  perKmRate?: number | null
  perMinuteRate?: number | null
  minimumFare?: number | null
  waitingPerMin?: number | null
  commissionRatePct?: number | null
  taxRatePct?: number | null
  pricingSummary?: VehicleTypePricingSummary | null
  cancellationPolicies?: VehicleTypeCancellationPolicySummary[]
  serviceZones?: VehicleTypeZoneSummary[]
  vehicleStats?: VehicleTypeVehicleStats
  createdAt?: string | null
  updatedAt?: string | null
}

export type ServiceTab = 'all' | 'ac' | 'non_ac' | 'other'

export function normalizeCategoryKey(category?: string | null): string {
  const clean = (category || '').trim().toLowerCase()
  return clean || 'car'
}

export function formatCategoryLabel(category?: string | null): string {
  const key = normalizeCategoryKey(category)
  if (key === 'bike') return 'Bike'
  if (key === 'auto') return 'Auto'
  if (key === 'car') return 'Cab / Car'
  return key.replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

export function classifyVehicleService(item: VehicleTypeItem): 'ac' | 'non_ac' | 'other' {
  const cat = normalizeCategoryKey(item.category)
  if (cat !== 'car') {
    return 'other'
  }
  if (item.hasAc || item.badge?.toUpperCase() === 'AC' || item.code?.toUpperCase().includes('_AC')) {
    return item.code?.toUpperCase().includes('_NON_AC') ? 'non_ac' : 'ac'
  }
  return 'non_ac'
}

export function resolveBadge(item: VehicleTypeItem): string | null {
  if (item.badge && item.badge.trim()) return item.badge.trim()
  const cat = normalizeCategoryKey(item.category)
  if (cat !== 'car') return null
  if (item.hasAc) return 'AC'
  const code = (item.code || '').toUpperCase()
  if (code.includes('NON_AC')) return 'NON AC'
  return null
}

export function resolveServiceImage(item: Pick<VehicleTypeItem, 'imageUrl'>): string | null {
  if (!item.imageUrl) return null
  if (item.imageUrl.startsWith('http') || item.imageUrl.startsWith('data:')) {
    return item.imageUrl
  }
  const apiHost = APP_CONFIG.api.baseUrl.replace(/\/api\/v1\/?$/, '')
  return `${apiHost}${item.imageUrl.startsWith('/') ? '' : '/'}${item.imageUrl}`
}

export function hasCustomMapMarker(icon?: string | null): boolean {
  if (!icon) return false
  const val = icon.trim()
  return (
    val.startsWith('http://') ||
    val.startsWith('https://') ||
    val.startsWith('/') ||
    val.startsWith('data:') ||
    /^[0-9a-fA-F-]{36}$/.test(val)
  )
}

export function resolveMapIconUrl(icon?: string | null): string | null {
  if (!hasCustomMapMarker(icon) || !icon) return null
  const val = icon.trim()
  if (val.startsWith('http') || val.startsWith('data:')) return val
  const clean = /^[0-9a-fA-F-]{36}$/.test(val)
    ? `/api/v1/vehicle-types/images/${val}`
    : val.startsWith('/')
      ? val
      : `/${val}`
  const apiHost = APP_CONFIG.api.baseUrl.replace(/\/api\/v1\/?$/, '')
  return `${apiHost}${clean}`
}

export function formatMoneyAmount(value?: number | null, currency = 'INR'): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  const prefix = currency === 'INR' ? '₹' : `${currency} `
  return `${prefix}${Number.isInteger(value) ? value : value.toFixed(2)}`
}
