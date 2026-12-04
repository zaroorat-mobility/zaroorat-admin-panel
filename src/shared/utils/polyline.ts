/** Decode a Google-encoded polyline into lat/lng points (precision 1e5). */
export function decodeEncodedPolyline(encoded: string): Array<{ lat: number; lng: number }> {
  const coordinates: Array<{ lat: number; lng: number }> = []
  let index = 0
  let lat = 0
  let lng = 0

  while (index < encoded.length) {
    let result = 0
    let shift = 0
    let byte: number

    do {
      byte = encoded.charCodeAt(index++) - 63
      result |= (byte & 0x1f) << shift
      shift += 5
    } while (byte >= 0x20)

    const deltaLat = result & 1 ? ~(result >> 1) : result >> 1
    lat += deltaLat

    result = 0
    shift = 0

    do {
      byte = encoded.charCodeAt(index++) - 63
      result |= (byte & 0x1f) << shift
      shift += 5
    } while (byte >= 0x20)

    const deltaLng = result & 1 ? ~(result >> 1) : result >> 1
    lng += deltaLng

    coordinates.push({ lat: lat / 1e5, lng: lng / 1e5 })
  }

  return coordinates
}

export function resolveRoutePath(
  route?: {
    path?: Array<{ lat: number; lng: number }> | null
    encodedPolyline?: string | null
  } | null,
): Array<{ lat: number; lng: number }> | null {
  if (!route) return null
  if (route.path && route.path.length >= 2) return route.path
  if (route.encodedPolyline?.trim()) {
    const decoded = decodeEncodedPolyline(route.encodedPolyline.trim())
    return decoded.length >= 2 ? decoded : null
  }
  return null
}

/** A finite latitude/longitude in range. (0, 0) is an unset device position, not a place. */
export function isValidCoordinate(lat: unknown, lng: unknown): boolean {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180 &&
    !(lat === 0 && lng === 0)
  )
}

/**
 * Returns true when a polyline has no real road turns — either empty, a 2-point
 * origin→destination line, or collinear interpolated points between start and end.
 */
export function isStraightLinePath(path?: Array<{ lat: number; lng: number }> | null): boolean {
  if (!path || path.length <= 2) return true
  const start = path[0]
  const end = path[path.length - 1]
  const cosLat = Math.cos((start.lat * Math.PI) / 180)
  const dx = (end.lng - start.lng) * cosLat
  const dy = end.lat - start.lat
  const lenSq = dx * dx + dy * dy
  if (lenSq < 1e-12) return true

  const len = Math.sqrt(lenSq)
  const maxAllowedDeviationDeg = 0.00002
  for (let i = 1; i < path.length - 1; i++) {
    const pt = path[i]
    const px = (pt.lng - start.lng) * cosLat
    const py = pt.lat - start.lat
    const perpDist = Math.abs(px * dy - py * dx) / len
    if (perpDist > maxAllowedDeviationDeg) {
      return false
    }
  }
  return true
}
