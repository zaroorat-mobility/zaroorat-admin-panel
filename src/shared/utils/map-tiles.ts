export interface MapProviderClientConfig {
  enabled: boolean
  baseUrl: string
  /** Full tile URL template when backend provides a ready-to-use layer. */
  tileUrl?: string
  /** Browser-publishable client SDK key for tile requests (never a server key). */
  clientSdkKey?: string
}

export interface MapClientConfig {
  primaryProvider: string
  /** Optional ready-to-use tile layer from backend (highest priority). */
  tileUrl?: string
  providers: {
    google: MapProviderClientConfig
  }
}

export interface MapTileLayerConfig {
  url: string
  attribution: string
  subdomains?: string[] | string
}

const getEnvGoogleKey = (): string =>
  typeof import.meta !== 'undefined' && import.meta.env?.VITE_GOOGLE_MAPS_API_KEY
    ? String(import.meta.env.VITE_GOOGLE_MAPS_API_KEY).trim()
    : ''

export const DEFAULT_GOOGLE_TILE_LAYER: MapTileLayerConfig = {
  url: `https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}${getEnvGoogleKey() ? `&key=${encodeURIComponent(getEnvGoogleKey())}` : ''}`,
  attribution: '&copy; Google Maps',
  subdomains: ['0', '1', '2', '3'],
}

/** Fallback layer alias defaulting to Google Maps */
export const OSM_TILE_LAYER: MapTileLayerConfig = DEFAULT_GOOGLE_TILE_LAYER

function buildGoogleTileLayer(provider: MapProviderClientConfig): MapTileLayerConfig | null {
  if (!provider.enabled) return null

  if (provider.tileUrl?.trim()) {
    return {
      url: provider.tileUrl.trim(),
      attribution: '&copy; Google Maps',
      subdomains: ['0', '1', '2', '3'],
    }
  }

  const key = provider.clientSdkKey?.trim() || getEnvGoogleKey()
  const keyParam = key ? `&key=${encodeURIComponent(key)}` : ''
  return {
    url: `https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}${keyParam}`,
    attribution: '&copy; Google Maps',
    subdomains: ['0', '1', '2', '3'],
  }
}

export function resolveMapTileLayer(config?: MapClientConfig | null): MapTileLayerConfig {
  if (!config) return DEFAULT_GOOGLE_TILE_LAYER

  if (config.tileUrl?.trim()) {
    return {
      url: config.tileUrl.trim(),
      attribution: '&copy; Google Maps',
    }
  }

  const googleProvider = config.providers?.google
  const primaryLayer = googleProvider ? buildGoogleTileLayer(googleProvider) : null
  if (primaryLayer) return primaryLayer

  return DEFAULT_GOOGLE_TILE_LAYER
}
