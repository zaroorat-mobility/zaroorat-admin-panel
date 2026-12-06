import { APP_CONFIG } from '@/app/config'

export type DriverVehicleGlyph = 'auto' | 'bike' | 'car'

/** Normalizes backend vehicle mode/type/code labels into a map glyph category. */
export function resolveDriverVehicleGlyph(vehicleType?: string | null): DriverVehicleGlyph {
  const norm = (vehicleType ?? '').trim().toLowerCase()
  if (
    norm.includes('auto') ||
    norm.includes('rickshaw') ||
    norm.includes('tuk') ||
    norm.includes('3w') ||
    norm.includes('three')
  ) {
    return 'auto'
  }
  if (
    norm.includes('bike') ||
    norm.includes('moto') ||
    norm.includes('scooter') ||
    norm.includes('2w') ||
    norm.includes('two')
  ) {
    return 'bike'
  }
  return 'car'
}

/** Resolves a Fleet Service top-view icon path or URL against the configured API host. */
export function resolveAbsoluteVehicleIconUrl(iconUrl?: string | null): string | null {
  if (!iconUrl) return null
  const val = iconUrl.trim()
  if (!val) return null
  if (/^(https?:\/\/|data:image\/)/i.test(val)) return val
  const clean = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(val)
    ? `/api/v1/vehicle-types/images/${val}`
    : val.startsWith('/')
      ? val
      : `/${val}`
  const apiHost = APP_CONFIG.api.baseUrl.replace(/\/api\/v1\/?$/, '')
  return `${apiHost}${clean}`
}

const preloadStates = new Map<string, 'loading' | 'ready' | 'error'>()
const preloadListeners = new Map<string, Set<() => void>>()

/**
 * Checks whether a custom image URL has finished preloading; kicks off background preload once
 * so Google Maps markers fall back to the vector vehicle silhouette instead of turning invisible on 404.
 */
export function checkVehicleImagePreload(
  url: string,
  onSettled: () => void,
): 'loading' | 'ready' | 'error' {
  const existing = preloadStates.get(url)
  if (existing === 'ready' || existing === 'error') return existing
  if (typeof Image === 'undefined') return 'error'

  let listeners = preloadListeners.get(url)
  if (!listeners) {
    listeners = new Set()
    preloadListeners.set(url, listeners)
  }
  listeners.add(onSettled)

  if (existing === 'loading') return 'loading'
  preloadStates.set(url, 'loading')

  const img = new Image()
  const finish = (state: 'ready' | 'error') => {
    preloadStates.set(url, state)
    const callbacks = preloadListeners.get(url)
    preloadListeners.delete(url)
    callbacks?.forEach((cb) => cb())
  }
  img.onload = () => finish('ready')
  img.onerror = () => finish('error')
  img.src = url
  return 'loading'
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

/** Builds Leaflet divIcon HTML displaying the uploaded top-view image with status & stale ring. */
export function createUploadedVehicleMarkerHtml(
  resolvedUrl: string,
  color: string,
  stale = false,
  size = 40,
): string {
  const borderStyle = stale ? `2.5px dashed ${color}` : `2px solid ${color}`
  const bg = stale ? 'rgba(255,255,255,0.92)' : 'rgba(255,255,255,0.96)'
  const shapeAttr = stale ? 'dashed' : 'solid'
  return `<div data-shape="${shapeAttr}" data-vehicle-icon="custom" style="width:${size}px;height:${size}px;border-radius:9999px;background:${bg};border:${borderStyle};box-shadow:0 2px 6px rgba(15,23,42,0.32);display:flex;align-items:center;justify-content:center;padding:3px;box-sizing:border-box;"><img src="${escapeHtmlAttr(resolvedUrl)}" alt="" style="width:100%;height:100%;object-fit:contain;display:block;" /></div>`
}

function vehicleInnerPaths(glyph: DriverVehicleGlyph, fg: string): string {
  if (glyph === 'auto') {
    // Crisp Auto-Rickshaw front silhouette inside 38x38 viewBox
    return [
      `<path d="M13 13 C13 10.5 15.2 9.5 19 9.5 C22.8 9.5 25 10.5 25 13 L26.5 19.5 C26.5 20.8 25.5 21.8 24.2 21.8 L13.8 21.8 C12.5 21.8 11.5 20.8 11.5 19.5 Z" fill="${fg}"/>`,
      `<rect x="14.2" y="12.2" width="9.6" height="4.2" rx="1.2" fill="${fg === '#ffffff' ? '#0F172A' : '#ffffff'}" fill-opacity="0.32"/>`,
      `<circle cx="14.2" cy="19.2" r="1.15" fill="${fg === '#ffffff' ? '#0F172A' : '#ffffff'}" fill-opacity="0.7"/>`,
      `<circle cx="23.8" cy="19.2" r="1.15" fill="${fg === '#ffffff' ? '#0F172A' : '#ffffff'}" fill-opacity="0.7"/>`,
      `<rect x="17.3" y="21.6" width="3.4" height="5.2" rx="1.4" fill="${fg}"/>`,
      `<rect x="12.2" y="22.4" width="2.6" height="4" rx="1.1" fill="${fg}"/>`,
      `<rect x="23.2" y="22.4" width="2.6" height="4" rx="1.1" fill="${fg}"/>`,
    ].join('')
  }

  if (glyph === 'bike') {
    // Crisp Motorbike / Two-wheeler silhouette inside 38x38 viewBox
    return [
      `<circle cx="13" cy="23" r="3.4" fill="none" stroke="${fg}" stroke-width="2.1"/>`,
      `<circle cx="25.2" cy="23" r="3.4" fill="none" stroke="${fg}" stroke-width="2.1"/>`,
      `<path d="M13 23 L17.5 17.5 L22.2 17.5 L25.2 23 M18.5 17.5 L16.2 14.2 L14 14.2 M21.4 17.5 L23 13.5 L25.5 13.5" fill="none" stroke="${fg}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`,
      `<circle cx="25.6" cy="14.5" r="1.2" fill="${fg}"/>`,
    ].join('')
  }

  // Crisp Car / Cab front silhouette inside 38x38 viewBox
  return [
    `<path d="M12.8 14.5 L14.5 10.8 C15 9.8 16 9.5 17.2 9.5 H20.8 C22 9.5 23 9.8 23.5 10.8 L25.2 14.5 L26.5 16.5 C27 17.2 27 18.1 27 19.2 V23.4 C27 24.2 26.4 24.8 25.6 24.8 H24.2 C23.4 24.8 22.8 24.2 22.8 23.4 V22.4 H15.2 V23.4 C15.2 24.2 14.6 24.8 13.8 24.8 H12.4 C11.6 24.8 11 24.2 11 23.4 V19.2 C11 18.1 11 17.2 11.5 16.5 Z" fill="${fg}"/>`,
    `<path d="M14.3 15 L15.4 12 C15.7 11.4 16.2 11.2 17 11.2 H21 C21.8 11.2 22.3 11.4 22.6 12 L23.7 15 Z" fill="${fg === '#ffffff' ? '#0F172A' : '#ffffff'}" fill-opacity="0.35"/>`,
    `<circle cx="14" cy="18.6" r="1.25" fill="${fg === '#ffffff' ? '#0F172A' : '#ffffff'}" fill-opacity="0.75"/>`,
    `<circle cx="24" cy="18.6" r="1.25" fill="${fg === '#ffffff' ? '#0F172A' : '#ffffff'}" fill-opacity="0.75"/>`,
  ].join('')
}

/** Builds the inline SVG markup for a driver vehicle marker (with dashed ring when GPS is stale). */
export function createDriverVehicleSvgMarkup(
  color: string,
  vehicleType?: string | null,
  stale = false,
  size = 38,
): string {
  const glyph = resolveDriverVehicleGlyph(vehicleType)
  const bg = stale ? '#ffffff' : color
  const fg = stale ? color : '#ffffff'
  const ring = stale
    ? `<circle cx="19" cy="19" r="16.5" fill="${bg}" fill-opacity="0.96" stroke="${color}" stroke-width="2.8" stroke-dasharray="4 3" data-shape="dashed"/>`
    : `<circle cx="19" cy="19" r="16.5" fill="${bg}" stroke="#ffffff" stroke-width="2.5"/>`

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 38 38" data-vehicle="${glyph}" style="filter:drop-shadow(0 2px 4px rgba(15,23,42,0.32));display:block;">${ring}${vehicleInnerPaths(glyph, fg)}</svg>`
}

/** Data URI suitable for google.maps.Marker icon.url */
export function createDriverVehicleMarkerDataUri(
  color: string,
  vehicleType?: string | null,
  stale = false,
): string {
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(
    createDriverVehicleSvgMarkup(color, vehicleType, stale, 38),
  )}`
}
