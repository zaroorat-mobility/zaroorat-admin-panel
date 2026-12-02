import type {
  GeneralSettings,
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
