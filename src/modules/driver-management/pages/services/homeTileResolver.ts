import type {
  HomeRideTileKey,
  HomeRideTileSetting,
} from '@/modules/platform/system-settings/types'
import { getHomeRideTileMeta } from '@/modules/platform/system-settings/services/general-branding.service'
import {
  normalizeCategoryKey,
  resolveServiceImage,
  type VehicleTypeItem,
} from './vehicleTypeHelpers'

const TRIP_MODE_KEYS: ReadonlySet<string> = new Set([
  'outstation',
  'rentals',
  'scheduled',
])

export type HomeTileRole = 'fleet_service' | 'category_group' | 'trip_mode'

export type HomeTileValueSource = 'fleet' | 'override' | 'default'

export interface HomeTileRelatedRoute {
  label: string
  path: string
}

export interface ResolvedAdminHomeTile extends HomeRideTileSetting {
  role: HomeTileRole
  roleLabel: string
  defaultLabel: string
  effectiveLabel: string
  effectiveIconUrl: string
  labelSource: HomeTileValueSource
  iconSource: HomeTileValueSource
  linkedServices: VehicleTypeItem[]
  primaryFleetService: VehicleTypeItem | null
  hasLegacyFleetOverride: boolean
  isFleetBackedSingle: boolean
  subtitle: string
  relatedRoute?: HomeTileRelatedRoute
}

const MODE_DESCRIPTIONS: Partial<
  Record<HomeRideTileKey, { subtitle: string; route: HomeTileRelatedRoute }>
> = {
  outstation: {
    subtitle: 'Inter-city one-way & round trips',
    route: { label: 'Outstation Plans', path: '/pricing-management/outstation' },
  },
  rentals: {
    subtitle: 'Hourly + included distance packages',
    route: { label: 'Rental Packages', path: '/pricing-management/rentals' },
  },
  scheduled: {
    subtitle: 'Advance scheduled pickup bookings',
    route: { label: 'Ride Settings', path: '/platform/settings/ride' },
  },
}

/**
 * Resolves a stored tile image URL or relative API file path into a displayable browser URL.
 */
export function resolveHomeTileAssetUrl(rawUrl?: string | null): string {
  const clean = (rawUrl || '').trim()
  if (!clean) return ''
  return resolveServiceImage({ imageUrl: clean }) || ''
}

function findMatchingFleetServices(
  key: HomeRideTileKey,
  fleetServices: readonly VehicleTypeItem[],
): VehicleTypeItem[] {
  const cleanKey = key.trim().toLowerCase()
  if (TRIP_MODE_KEYS.has(cleanKey)) return []
  const matching = fleetServices.filter((s) => normalizeCategoryKey(s.category) === cleanKey)
  // Prefer active services first while retaining displayOrder
  return [...matching].sort((a, b) => {
    if (a.isActive !== b.isActive) return a.isActive ? -1 : 1
    return a.displayOrder - b.displayOrder
  })
}

function summarizeBundledTiers(
  key: string,
  linkedServices: readonly VehicleTypeItem[],
): string {
  if (linkedServices.length === 0) {
    return key === 'car'
      ? 'Category launcher for Cab / Car tiers'
      : `Category launcher for ${getHomeRideTileMeta(key).defaultLabel} tiers`
  }
  const names = linkedServices.map((s) => s.name).filter(Boolean)
  const preview = names.slice(0, 3).join(', ')
  const extra = names.length > 3 ? ` +${names.length - 3} more` : ''
  return `Groups ${linkedServices.length} tier${linkedServices.length === 1 ? '' : 's'}: ${preview}${extra}`
}

/**
 * Resolves all Home "Book a ride" launcher tiles alongside live Fleet Services
 * (including any newly added custom categories) so Admin reflects exact Customer App resolution.
 */
export function resolveUnifiedHomeTiles(
  tiles: readonly HomeRideTileSetting[],
  fleetServices: readonly VehicleTypeItem[] = [],
): ResolvedAdminHomeTile[] {
  const existingKeys = new Set(tiles.map((t) => t.key.trim().toLowerCase()))
  const dynamicCustomTiles: HomeRideTileSetting[] = []

  for (const service of fleetServices) {
    if (!service.isActive) continue
    const cat = normalizeCategoryKey(service.category)
    if (
      cat === 'auto' ||
      cat === 'bike' ||
      cat === 'car' ||
      TRIP_MODE_KEYS.has(cat) ||
      existingKeys.has(cat)
    ) {
      continue
    }
    existingKeys.add(cat)
    dynamicCustomTiles.push({
      key: cat,
      label: '',
      iconUrl: '',
      enabled: true,
      displayOrder: tiles.length + dynamicCustomTiles.length + 1,
    })
  }

  let mergedTiles: HomeRideTileSetting[]
  if (dynamicCustomTiles.length === 0) {
    mergedTiles = [...tiles]
  } else {
    // Insert newly discovered custom Fleet categories right before Trip Modes
    const firstModeIdx = tiles.findIndex((t) => TRIP_MODE_KEYS.has(t.key))
    const insertAt = firstModeIdx >= 0 ? firstModeIdx : tiles.length
    mergedTiles = [
      ...tiles.slice(0, insertAt),
      ...dynamicCustomTiles,
      ...tiles.slice(insertAt),
    ].map((t, idx) => ({ ...t, displayOrder: idx + 1 }))
  }

  return mergedTiles.map((tile) => {
    const meta = getHomeRideTileMeta(tile.key)
    const linkedServices = findMatchingFleetServices(tile.key, fleetServices)
    const explicitLabel = tile.label.trim()
    const explicitIconRaw = tile.iconUrl.trim()
    const explicitIconUrl = resolveHomeTileAssetUrl(explicitIconRaw)

    const isFleetVehicleKey = !TRIP_MODE_KEYS.has(tile.key) && tile.key !== 'car'
    const isFleetBackedSingle = isFleetVehicleKey && linkedServices.length === 1
    const primaryFleetService = isFleetBackedSingle ? (linkedServices[0] ?? null) : null

    let role: HomeTileRole = 'trip_mode'
    if (isFleetVehicleKey && linkedServices.length <= 1) {
      role = 'fleet_service'
    } else if (!TRIP_MODE_KEYS.has(tile.key)) {
      role = 'category_group'
    }

    // Resolve effective label cleanly (never appending confusing "(Auto)" suffixes)
    let effectiveLabel = meta.defaultLabel
    let labelSource: HomeTileValueSource = 'default'
    if (explicitLabel) {
      effectiveLabel = explicitLabel
      labelSource = 'override'
    } else if (primaryFleetService?.name?.trim()) {
      effectiveLabel = primaryFleetService.name.trim()
      labelSource = 'fleet'
    }

    // Resolve effective icon matching Customer App priority
    const fleetFallbackService =
      primaryFleetService ??
      linkedServices.find((s) => Boolean(resolveServiceImage(s))) ??
      null
    const fleetImageUrl =
      isFleetVehicleKey && fleetFallbackService
        ? resolveServiceImage(fleetFallbackService) || ''
        : ''

    let effectiveIconUrl = ''
    let iconSource: HomeTileValueSource = 'default'
    if (explicitIconUrl) {
      effectiveIconUrl = explicitIconUrl
      iconSource = 'override'
    } else if (fleetImageUrl) {
      effectiveIconUrl = fleetImageUrl
      iconSource = 'fleet'
    }

    const hasLegacyFleetOverride =
      isFleetBackedSingle && (Boolean(explicitLabel) || Boolean(explicitIconRaw))

    let roleLabel = 'Trip Mode'
    let subtitle = ''
    if (role === 'fleet_service') {
      roleLabel = primaryFleetService ? 'Synced from Fleet' : 'Fleet Service'
      if (primaryFleetService) {
        subtitle = hasLegacyFleetOverride
          ? `Older Home override active · Fleet service: ${primaryFleetService.name}`
          : fleetImageUrl
            ? `Uses Fleet service "${primaryFleetService.name}" name & image`
            : `Uses Fleet service "${primaryFleetService.name}" · Built-in vector icon`
      } else {
        subtitle = 'Add an active service in Fleet Services or customize here'
      }
    } else if (role === 'category_group') {
      roleLabel =
        linkedServices.length > 0
          ? `Category Group · ${linkedServices.length} Tier${linkedServices.length === 1 ? '' : 's'}`
          : 'Category Group'
      subtitle = summarizeBundledTiers(tile.key, linkedServices)
    } else {
      const modeMeta = MODE_DESCRIPTIONS[tile.key]
      subtitle = modeMeta?.subtitle || meta.hint
    }

    const relatedRoute = MODE_DESCRIPTIONS[tile.key]?.route

    return {
      ...tile,
      role,
      roleLabel,
      defaultLabel: meta.defaultLabel,
      effectiveLabel,
      effectiveIconUrl,
      labelSource,
      iconSource,
      linkedServices,
      primaryFleetService,
      hasLegacyFleetOverride,
      isFleetBackedSingle,
      subtitle,
      relatedRoute,
    }
  })
}
