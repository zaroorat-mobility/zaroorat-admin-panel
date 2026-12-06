import type {
  CanonicalHomeRideTileKey,
  GeneralSettings,
  HomeRideTileSetting,
  SettingSource,
  UpdateGeneralSettingsBody,
} from '../types'
import type {
  GeneralBrandingFormValues,
  GeneralSupportFormValues,
} from '../schemas'

export type BrandingAppTarget = 'customer' | 'driver'
export type SupportChannelTarget = 'phone' | 'email'

export interface BrandingAppRow {
  id: BrandingAppTarget
  appLabel: string
  appSubtitle: string
  displayName: string
  logoUrl: string
  fallbackLogoUrl: string
  brandBgColor: string
  source: SettingSource
}

export interface SupportContactRow {
  id: SupportChannelTarget
  channelLabel: string
  channelSubtitle: string
  value: string
  placeholder: string
  source: SettingSource
}

/**
 * Formats a fallback Driver app launcher label when only a base platform name exists.
 */
export function formatDriverDisplayName(platformName: string): string {
  const cleanName = platformName.trim() || 'Zaroorat'
  return cleanName.toLowerCase().includes('partner') || cleanName.toLowerCase().includes('driver')
    ? cleanName
    : `${cleanName} Partner`
}

/**
 * Resolves saved Customer and Driver app display names from GeneralSettings.
 */
export function resolveBrandingAppNames(data: GeneralSettings): {
  customerAppName: string
  driverAppName: string
} {
  const baseName = data.platformName.source === 'database' ? data.platformName.value.trim() : ''
  const customerAppName = data.customerAppName?.value.trim() || baseName || 'Zaroorat Mobility'
  const driverAppName =
    data.driverAppName?.value.trim() ||
    (baseName ? formatDriverDisplayName(baseName) : 'Zaroorat Partner')
  return { customerAppName, driverAppName }
}

/**
 * Maps GeneralSettings from the API into the two app branding table rows.
 */
export function buildBrandingTableRows(data: GeneralSettings): BrandingAppRow[] {
  const { customerAppName, driverAppName } = resolveBrandingAppNames(data)
  const fallbackLogoUrl = data.logoUrl.value || ''
  const customerLogoUrl = data.customerLogoUrl?.value || ''
  const driverLogoUrl = data.driverLogoUrl?.value || ''

  const customerSource: SettingSource =
    data.customerAppName?.source === 'database' ||
    data.customerLogoUrl?.source === 'database' ||
    data.platformName.source === 'database'
      ? 'database'
      : 'default'

  const driverSource: SettingSource =
    data.driverAppName?.source === 'database' ||
    data.driverLogoUrl?.source === 'database' ||
    data.platformName.source === 'database'
      ? 'database'
      : 'default'

  return [
    {
      id: 'customer',
      appLabel: 'Customer App',
      appSubtitle: 'Rider mobile launcher & splash',
      displayName: customerAppName,
      logoUrl: customerLogoUrl,
      fallbackLogoUrl,
      brandBgColor: '#1F2B6D',
      source: customerSource,
    },
    {
      id: 'driver',
      appLabel: 'Driver App',
      appSubtitle: 'Partner mobile launcher & splash',
      displayName: driverAppName,
      logoUrl: driverLogoUrl,
      fallbackLogoUrl,
      brandBgColor: '#0F172A',
      source: driverSource,
    },
  ]
}

/**
 * Builds the PUT /settings/general payload for branding modal submissions.
 */
export function buildGeneralBrandingUpdatePayload(
  values: GeneralBrandingFormValues,
): UpdateGeneralSettingsBody {
  return {
    customerAppName: values.customerAppName.trim(),
    customerLogoUrl: values.customerLogoUrl.trim(),
    driverAppName: values.driverAppName.trim(),
    driverLogoUrl: values.driverLogoUrl.trim(),
  }
}

/**
 * Maps GeneralSettings support fields into Contact & Support table rows.
 */
export function buildSupportTableRows(data: GeneralSettings): SupportContactRow[] {
  return [
    {
      id: 'phone',
      channelLabel: 'Support Phone',
      channelSubtitle: 'Customer & driver helpdesk hotline',
      value: data.supportPhone.value.trim(),
      placeholder: 'Not configured',
      source: data.supportPhone.source,
    },
    {
      id: 'email',
      channelLabel: 'Support Email',
      channelSubtitle: 'Official helpdesk & receipt email',
      value: data.supportEmail.value.trim(),
      placeholder: 'Not configured',
      source: data.supportEmail.source,
    },
  ]
}

/**
 * Builds the PUT /settings/general payload for Contact & Support modal submissions.
 */
export function buildGeneralSupportUpdatePayload(
  values: GeneralSupportFormValues,
): UpdateGeneralSettingsBody {
  return {
    supportPhone: values.supportPhone.trim(),
    supportEmail: values.supportEmail.trim(),
  }
}

/**
 * Extracts a clean display error message from Axios / API error responses.
 */
export function extractSettingsErrorMessage(
  err: unknown,
  fallback = 'Could not save settings',
): string {
  const apiMessage = (
    err as { response?: { data?: { error?: { message?: string }; message?: string } } }
  )?.response?.data
  if (apiMessage?.error?.message) return apiMessage.error.message
  if (apiMessage?.message) return apiMessage.message
  if (err instanceof Error && err.message) return err.message
  return fallback
}

export const HOME_RIDE_TILE_META: Record<
  CanonicalHomeRideTileKey,
  { defaultLabel: string; hint: string }
> = {
  auto: {
    defaultLabel: 'Auto',
    hint: 'Leave blank to sync automatically from Fleet Services',
  },
  bike: {
    defaultLabel: 'Bike',
    hint: 'Leave blank to sync automatically from Fleet Services',
  },
  car: {
    defaultLabel: 'Car',
    hint: 'Category header tile opening Cab Mini, Economy, Premium & XL',
  },
  outstation: {
    defaultLabel: 'Outstation',
    hint: 'Inter-city booking mode tile',
  },
  rentals: {
    defaultLabel: 'Rentals',
    hint: 'Hourly rentals booking mode tile',
  },
  scheduled: {
    defaultLabel: 'Scheduled',
    hint: 'Advance pickup scheduler tile',
  },
}

export function getHomeRideTileMeta(key: string): { defaultLabel: string; hint: string } {
  const normalized = key.trim().toLowerCase()
  if (normalized in HOME_RIDE_TILE_META) {
    return HOME_RIDE_TILE_META[normalized as CanonicalHomeRideTileKey]
  }
  const formatted = normalized
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
  return {
    defaultLabel: formatted || 'Service',
    hint: 'Custom fleet category synced automatically to Customer Home',
  }
}

const CANONICAL_HOME_TILE_KEYS: readonly CanonicalHomeRideTileKey[] = [
  'auto',
  'bike',
  'car',
  'outstation',
  'rentals',
  'scheduled',
]

export function normalizeAdminHomeRideTiles(
  raw?: readonly Partial<HomeRideTileSetting>[] | null,
): HomeRideTileSetting[] {
  const byKey = new Map<string, Partial<HomeRideTileSetting>>()
  const customKeys: string[] = []
  if (Array.isArray(raw)) {
    for (const item of raw) {
      const cleanKey = typeof item?.key === 'string' ? item.key.trim().toLowerCase() : ''
      if (!cleanKey || byKey.has(cleanKey)) continue
      const isCanonical = CANONICAL_HOME_TILE_KEYS.includes(cleanKey as CanonicalHomeRideTileKey)
      if (!isCanonical && !/^[a-z0-9_]{2,40}$/.test(cleanKey)) continue
      byKey.set(cleanKey, { ...item, key: cleanKey })
      if (!isCanonical) customKeys.push(cleanKey)
    }
  }

  const allKeys = [...CANONICAL_HOME_TILE_KEYS, ...customKeys]

  const normalized = allKeys.map((key, index) => {
    const entry = byKey.get(key)
    const explicitOrder =
      typeof entry?.displayOrder === 'number' && Number.isFinite(entry.displayOrder) && entry.displayOrder >= 1
        ? Math.round(entry.displayOrder)
        : null
    return {
      key,
      label: typeof entry?.label === 'string' ? entry.label.trim().slice(0, 40) : '',
      iconUrl: typeof entry?.iconUrl === 'string' ? entry.iconUrl.trim() : '',
      enabled: typeof entry?.enabled === 'boolean' ? entry.enabled : true,
      displayOrder: explicitOrder ?? 100 + index,
      canonicalIdx: index,
    }
  })

  normalized.sort((a, b) => {
    if (a.displayOrder !== b.displayOrder) return a.displayOrder - b.displayOrder
    return a.canonicalIdx - b.canonicalIdx
  })

  return normalized.map((tile, idx) => ({
    key: tile.key,
    label: tile.label,
    iconUrl: tile.iconUrl,
    enabled: tile.enabled,
    displayOrder: idx + 1,
  }))
}

export function buildHomeRideTilesUpdatePayload(
  tiles: readonly HomeRideTileSetting[],
): UpdateGeneralSettingsBody {
  return {
    homeRideTiles: normalizeAdminHomeRideTiles(tiles).map((t, idx) => ({
      ...t,
      displayOrder: idx + 1,
    })),
  }
}
