import React, { memo, useEffect, useMemo, useRef, useState, useCallback } from 'react'
import {
  loadGoogleMapsSdk,
  loadGoogleRoutes,
  loadGoogleVisualization,
  onGoogleMapsAuthError,
} from './google-maps-loader'
import { useGoogleMapsKey } from '@/shared/hooks/useGoogleMapsKey'
import { isStraightLinePath, isValidCoordinate } from '@/shared/utils/polyline'
import type { LiveMapMarker, LiveMapProps, LiveMapZoneOverlay } from '../LiveMap'
import {
  checkVehicleImagePreload,
  createDriverVehicleMarkerDataUri,
  resolveAbsoluteVehicleIconUrl,
} from '../vehicle-icons'
import { Navigation, AlertTriangle, Layers, LocateFixed, MapPin } from 'lucide-react'
import { cn } from '@/shared/utils'

function buildInfoContent(title: string, subtitle?: string, lines: string[] = []): HTMLElement {
  const wrapper = document.createElement('div')
  wrapper.style.fontFamily = 'system-ui, sans-serif'
  wrapper.style.padding = '4px 6px'

  const heading = document.createElement('div')
  heading.style.fontWeight = '700'
  heading.style.fontSize = '13px'
  heading.style.color = '#0F172A'
  heading.textContent = title
  wrapper.appendChild(heading)

  if (subtitle) {
    const sub = document.createElement('div')
    sub.style.fontSize = '11px'
    sub.style.color = '#64748B'
    sub.style.marginTop = '2px'
    sub.style.textTransform = 'uppercase'
    sub.style.letterSpacing = '0.5px'
    sub.textContent = subtitle
    wrapper.appendChild(sub)
  }

  lines.forEach((line) => {
    const row = document.createElement('div')
    row.style.fontSize = '12px'
    row.style.color = '#475569'
    row.style.marginTop = '2px'
    row.textContent = line
    wrapper.appendChild(row)
  })

  return wrapper
}

const MARKER_COLORS: Record<string, string> = {
  driver: '#2563EB',
  pickup: '#10B981',
  drop: '#EF4444',
  ride: '#8B5CF6',
  default: '#64748B',
}

function createMarkerIconSvg(
  color: string,
  kind: string = 'default',
  stale: boolean = false,
  vehicleType?: string | null,
): string {
  if (kind === 'driver') {
    return createDriverVehicleMarkerDataUri(color, vehicleType, stale)
  }

  if (kind === 'pickup') {
    return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(`
      <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
        <circle cx="16" cy="16" r="13" fill="#10B981" stroke="#ffffff" stroke-width="3" filter="drop-shadow(0 2px 4px rgba(0,0,0,0.3))"/>
        <circle cx="16" cy="16" r="5" fill="#ffffff"/>
      </svg>
    `)}`
  }

  if (kind === 'drop') {
    return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(`
      <svg xmlns="http://www.w3.org/2000/svg" width="32" height="38" viewBox="0 0 32 38">
        <path d="M16 2 C8.3 2 2 8.3 2 16 C2 26 16 36 16 36 C16 36 30 26 30 16 C30 8.3 23.7 2 16 2 Z" fill="#EF4444" stroke="#ffffff" stroke-width="2.5" filter="drop-shadow(0 2px 5px rgba(0,0,0,0.35))"/>
        <circle cx="16" cy="15" r="5" fill="#ffffff"/>
      </svg>
    `)}`
  }

  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="9" fill="${color}" stroke="#ffffff" stroke-width="2.5" filter="drop-shadow(0 1px 3px rgba(0,0,0,0.3))"/>
    </svg>
  `)}`
}

export type GoogleLiveMapProps = LiveMapProps

const ZONE_COLORS: Record<LiveMapZoneOverlay['kind'], { stroke: string; fill: string }> = {
  SERVICE: { stroke: '#1F2B6D', fill: '#3B82F6' },
  AIRPORT: { stroke: '#7C3AED', fill: '#8B5CF6' },
  RESTRICTED: { stroke: '#DC2626', fill: '#EF4444' },
  SURGE: { stroke: '#EA580C', fill: '#F97316' },
}

function getRouteCoordKey(route: {
  pickup: { lat: number; lng: number }
  drop: { lat: number; lng: number }
}): string {
  return `${route.pickup.lat.toFixed(5)},${route.pickup.lng.toFixed(5)}->${route.drop.lat.toFixed(5)},${route.drop.lng.toFixed(5)}`
}

export const GoogleLiveMap: React.FC<GoogleLiveMapProps> = memo(({
  markers = [],
  routes = [],
  heatmapPoints = [],
  zones = [],
  showMarkers = true,
  center,
  zoom = 13,
  height = '480px',
  className,
  showRecenter = true,
  ariaLabel = 'Google Maps Fleet View',
}) => {
  const { apiKey, isResolving } = useGoogleMapsKey()
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<google.maps.Map | null>(null)
  const hasFittedRef = useRef(false)
  const trafficLayerRef = useRef<google.maps.TrafficLayer | null>(null)
  const heatmapLayerRef = useRef<{
    setMap: (map: google.maps.Map | null) => void
    setData: (data: Array<{ location: google.maps.LatLng; weight: number }>) => void
  } | null>(null)
  const markersRef = useRef<Map<string, google.maps.Marker>>(new Map())
  const markerMetaRef = useRef<Map<string, LiveMapMarker>>(new Map())
  const polylinesRef = useRef<google.maps.Polyline[]>([])
  const polygonsRef = useRef<google.maps.Polygon[]>([])
  const infoWindowRef = useRef<google.maps.InfoWindow | null>(null)
  const resolvedPathsRef = useRef<Map<string, Array<{ lat: number; lng: number }>>>(new Map())
  const failedRouteKeysRef = useRef<Set<string>>(new Set())
  const resolvingRouteKeysRef = useRef<Set<string>>(new Set())

  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [trafficEnabled, setTrafficEnabled] = useState(false)
  const [routeResolveTick, setRouteResolveTick] = useState(0)
  const [iconPreloadTick, setIconPreloadTick] = useState(0)

  // Combine explicit markers with route pickup/drop/driver endpoints so Live Operations Map
  // and Ride Investigation always show consistent endpoint pins without duplicates.
  const effectiveMarkers = useMemo(() => {
    const base = showMarkers
      ? markers.filter((m) => isValidCoordinate(m.lat, m.lng))
      : []
    const existingIds = new Set(base.map((m) => m.id))
    const combined: LiveMapMarker[] = [...base]

    if (showMarkers) {
      routes.forEach((r) => {
        const pickupId = `pickup-${r.id}`
        if (!existingIds.has(pickupId) && isValidCoordinate(r.pickup.lat, r.pickup.lng)) {
          existingIds.add(pickupId)
          combined.push({
            id: pickupId,
            lat: r.pickup.lat,
            lng: r.pickup.lng,
            kind: 'pickup',
            label: r.pickup.label || 'Pickup Location',
            details: ['Pickup Point', ...(r.pickup.label ? [r.pickup.label] : [])],
          })
        }

        const dropId = `drop-${r.id}`
        if (!existingIds.has(dropId) && isValidCoordinate(r.drop.lat, r.drop.lng)) {
          existingIds.add(dropId)
          combined.push({
            id: dropId,
            lat: r.drop.lat,
            lng: r.drop.lng,
            kind: 'drop',
            label: r.drop.label || 'Drop Destination',
            details: ['Drop Destination', ...(r.drop.label ? [r.drop.label] : [])],
          })
        }

        if (
          r.driverLocation &&
          isValidCoordinate(r.driverLocation.lat, r.driverLocation.lng)
        ) {
          const alreadyPlotted = combined.some(
            (m) =>
              m.kind === 'driver' &&
              Math.abs(m.lat - r.driverLocation!.lat) < 1e-5 &&
              Math.abs(m.lng - r.driverLocation!.lng) < 1e-5,
          )
          const routeDriverId = `route-driver-${r.id}`
          if (!alreadyPlotted && !existingIds.has(routeDriverId)) {
            existingIds.add(routeDriverId)
            combined.push({
              id: routeDriverId,
              lat: r.driverLocation.lat,
              lng: r.driverLocation.lng,
              kind: 'driver',
              label: `Active Ride Driver`,
              details: ['Live vehicle position'],
            })
          }
        }
      })
    }

    return combined
  }, [markers, routes, showMarkers])

  const allPoints = useMemo(() => {
    const pts: Array<{ lat: number; lng: number }> = []
    const add = (lat: number, lng: number) => {
      if (isValidCoordinate(lat, lng)) pts.push({ lat, lng })
    }
    effectiveMarkers.forEach((m) => add(m.lat, m.lng))
    heatmapPoints.forEach((h) => add(h.lat, h.lng))
    zones.forEach((z) => z.paths.forEach((ring) => ring.forEach((p) => add(p.lat, p.lng))))
    routes.forEach((r) => {
      if (r.path && r.path.length > 0) r.path.forEach((p) => add(p.lat, p.lng))
      add(r.pickup.lat, r.pickup.lng)
      add(r.drop.lat, r.drop.lng)
      if (r.driverLocation) add(r.driverLocation.lat, r.driverLocation.lng)
    })
    return pts
  }, [effectiveMarkers, heatmapPoints, routes, zones])

  const hasFallbackRoutes = useMemo(
    () =>
      routes.some((r) => {
        if (
          !isValidCoordinate(r.pickup.lat, r.pickup.lng) ||
          !isValidCoordinate(r.drop.lat, r.drop.lng)
        ) {
          return false
        }
        const hasBackendRoad =
          Boolean(r.path && r.path.length >= 2 && !r.isFallback && !isStraightLinePath(r.path))
        if (hasBackendRoad) return false

        const key = getRouteCoordKey(r)
        if (resolvedPathsRef.current.has(key)) return false
        if (r.isResolving || resolvingRouteKeysRef.current.has(key)) return false
        return true
      }),
    [routes, routeResolveTick],
  )

  const canInitializeMap = Boolean(center || allPoints.length > 0 || mapRef.current)

  // Listen for Google Maps auth errors (e.g. invalid key or domain)
  useEffect(() => {
    return onGoogleMapsAuthError((err) => {
      setLoadError(err)
    })
  }, [])

  // Initialize Map once valid coordinates or an explicit center are available
  useEffect(() => {
    if (isResolving || !canInitializeMap || mapRef.current) return
    let isCancelled = false

    const initMap = async () => {
      if (!containerRef.current) return
      setIsLoading(true)
      setLoadError(null)

      try {
        const google = await loadGoogleMapsSdk(apiKey)
        if (isCancelled || !containerRef.current) return

        const initialCenter = center
          ? { lat: center[0], lng: center[1] }
          : allPoints[0] ?? { lat: 20.5937, lng: 78.9629 }

        const map = new google.maps.Map(containerRef.current, {
          center: initialCenter,
          zoom,
          mapTypeId: google.maps.MapTypeId.ROADMAP,
          mapTypeControl: true,
          mapTypeControlOptions: {
            style: google.maps.MapTypeControlStyle.DROPDOWN_MENU,
            position: google.maps.ControlPosition.TOP_LEFT,
          },
          fullscreenControl: true,
          fullscreenControlOptions: {
            position: google.maps.ControlPosition.RIGHT_TOP,
          },
          streetViewControl: false,
          zoomControl: true,
          zoomControlOptions: {
            position: google.maps.ControlPosition.RIGHT_CENTER,
          },
          gestureHandling: 'greedy',
        })

        infoWindowRef.current = new google.maps.InfoWindow()
        mapRef.current = map
        if (center) {
          hasFittedRef.current = true
        }
        setIsLoading(false)
      } catch (err) {
        if (!isCancelled) {
          setLoadError(err instanceof Error ? err.message : 'Google Maps could not be initialized')
          setIsLoading(false)
        }
      }
    }

    void initMap()

    return () => {
      isCancelled = true
    }
  }, [apiKey, isResolving, canInitializeMap])

  // Toggle Live Traffic Layer
  const toggleTraffic = useCallback(() => {
    if (!mapRef.current) return
    if (!trafficLayerRef.current) {
      trafficLayerRef.current = new google.maps.TrafficLayer()
    }

    if (trafficEnabled) {
      trafficLayerRef.current.setMap(null)
      setTrafficEnabled(false)
    } else {
      trafficLayerRef.current.setMap(mapRef.current)
      setTrafficEnabled(true)
    }
  }, [trafficEnabled])

  // Center / Fit Bounds across all active points and route paths
  const handleRecenter = useCallback(() => {
    const map = mapRef.current
    if (!map) return

    if (allPoints.length === 1) {
      map.setCenter(allPoints[0])
      map.setZoom(Math.max(map.getZoom() ?? zoom, 14))
      return
    }

    if (allPoints.length > 1) {
      const bounds = new google.maps.LatLngBounds()
      allPoints.forEach((pt) => bounds.extend(pt))
      map.fitBounds(bounds, { top: 40, right: 40, bottom: 40, left: 40 })
      return
    }

    if (center) {
      map.setCenter({ lat: center[0], lng: center[1] })
      map.setZoom(zoom)
    }
  }, [allPoints, center, zoom])

  // Initial fit when real points arrive asynchronously; never hijacks user pan/zoom afterward
  useEffect(() => {
    const map = mapRef.current
    if (!map || isLoading || hasFittedRef.current || allPoints.length === 0) return

    hasFittedRef.current = true
    if (allPoints.length === 1) {
      map.setCenter(allPoints[0])
      map.setZoom(Math.max(zoom, 14))
    } else {
      const bounds = new google.maps.LatLngBounds()
      allPoints.forEach((pt) => bounds.extend(pt))
      map.fitBounds(bounds, { top: 40, right: 40, bottom: 40, left: 40 })
    }
  }, [allPoints, isLoading, zoom])

  // Update Markers (reads latest metadata dynamically so popups never go stale across polls)
  useEffect(() => {
    const map = mapRef.current
    if (!map || isLoading) return

    const currentMarkers = markersRef.current
    const activeMarkerIds = new Set<string>()
    const nextMeta = new Map<string, LiveMapMarker>()

    effectiveMarkers.forEach((m) => {
      activeMarkerIds.add(m.id)
      nextMeta.set(m.id, m)
      const color = m.color || MARKER_COLORS[m.kind || 'default'] || MARKER_COLORS.default
      let iconUrl = createMarkerIconSvg(color, m.kind, m.stale, m.vehicleType)
      let isCustomVehicleAsset = false
      if (m.kind === 'driver') {
        const customUrl = resolveAbsoluteVehicleIconUrl(m.iconUrl)
        if (customUrl) {
          const preloadState = checkVehicleImagePreload(customUrl, () =>
            setIconPreloadTick((t) => t + 1),
          )
          if (preloadState === 'ready') {
            iconUrl = customUrl
            isCustomVehicleAsset = true
          }
        }
      }
      const iconOpts = {
        url: iconUrl,
        scaledSize:
          m.kind === 'drop'
            ? new google.maps.Size(32, 38)
            : isCustomVehicleAsset
              ? new google.maps.Size(42, 42)
              : m.kind === 'driver'
                ? new google.maps.Size(38, 38)
                : new google.maps.Size(32, 32),
        anchor:
          m.kind === 'drop'
            ? new google.maps.Point(16, 38)
            : isCustomVehicleAsset
              ? new google.maps.Point(21, 21)
              : m.kind === 'driver'
                ? new google.maps.Point(19, 19)
                : new google.maps.Point(16, 16),
      }

      let marker = currentMarkers.get(m.id)
      if (!marker) {
        marker = new google.maps.Marker({
          position: { lat: m.lat, lng: m.lng },
          map,
          title: m.label || `Marker ${m.id}`,
          icon: iconOpts,
          optimized: true,
        })

        const markerId = m.id
        marker.addListener('click', () => {
          const latest = markerMetaRef.current.get(markerId)
          if (!infoWindowRef.current || !latest) return
          const content = buildInfoContent(
            latest.label || latest.id,
            `Type: ${latest.kind || 'Point'}`,
            latest.details ?? [],
          )
          infoWindowRef.current.setContent(content)
          infoWindowRef.current.open(map, marker)
        })

        currentMarkers.set(m.id, marker)
      } else {
        marker.setPosition({ lat: m.lat, lng: m.lng })
        marker.setTitle(m.label || `Marker ${m.id}`)
        marker.setIcon(iconOpts)
      }
    })

    markerMetaRef.current = nextMeta

    // Clean up removed/hidden markers
    currentMarkers.forEach((marker, id) => {
      if (!activeMarkerIds.has(id)) {
        marker.setMap(null)
        currentMarkers.delete(id)
      }
    })
  }, [effectiveMarkers, isLoading, iconPreloadTick])

  // Update Zones Polygon Overlay
  useEffect(() => {
    const map = mapRef.current
    if (!map || isLoading) return

    polygonsRef.current.forEach((p) => p.setMap(null))
    polygonsRef.current = []

    if (zones.length === 0) return

    const bounds = new google.maps.LatLngBounds()
    let hasZonePoints = false

    zones.forEach((zone) => {
      const palette = ZONE_COLORS[zone.kind] ?? ZONE_COLORS.SERVICE
      zone.paths.forEach((ring) => {
        if (ring.length < 3) return
        ring.forEach((pt) => {
          bounds.extend(pt)
          hasZonePoints = true
        })
        const polygon = new google.maps.Polygon({
          paths: ring,
          strokeColor: palette.stroke,
          strokeOpacity: 0.9,
          strokeWeight: 2,
          fillColor: palette.fill,
          fillOpacity: zone.kind === 'RESTRICTED' ? 0.28 : 0.2,
          map,
        })
        polygon.addListener('click', (e: google.maps.MapMouseEvent) => {
          if (!infoWindowRef.current || !e.latLng) return
          const details = [
            `Pickup: ${zone.allowsPickup ? 'Allowed' : 'Blocked'} · Drop-off: ${zone.allowsDropoff ? 'Allowed' : 'Blocked'}`,
            ...(zone.surgeMultiplier && zone.surgeMultiplier > 1
              ? [`Surge: ${zone.surgeMultiplier.toFixed(2)}x`]
              : []),
          ]
          infoWindowRef.current.setContent(
            buildInfoContent(`${zone.name} (${zone.code})`, `${zone.kind} · ${zone.cityName}`, details),
          )
          infoWindowRef.current.setPosition(e.latLng)
          infoWindowRef.current.open(map)
        })
        polygonsRef.current.push(polygon)
      })
    })

    if (hasZonePoints && (!showMarkers || markers.length === 0)) {
      map.fitBounds(bounds, { top: 36, right: 36, bottom: 36, left: 36 })
    }
  }, [zones, showMarkers, markers.length, isLoading])

  // Update Heatmap Layer
  useEffect(() => {
    const map = mapRef.current
    if (!map || isLoading) return

    let cancelled = false

    if (heatmapPoints.length === 0) {
      if (heatmapLayerRef.current) {
        heatmapLayerRef.current.setMap(null)
      }
      return
    }

    void (async () => {
      try {
        const viz = await loadGoogleVisualization(apiKey)
        if (cancelled || !mapRef.current) return

        const weightedData = heatmapPoints.map((pt) => ({
          location: new google.maps.LatLng(pt.lat, pt.lng),
          weight: typeof pt.weight === 'number' ? pt.weight : 1,
        }))

        if (!heatmapLayerRef.current) {
          const HeatmapCtor = viz.HeatmapLayer as unknown as new (opts: {
            data: Array<{ location: google.maps.LatLng; weight: number }>
            map: google.maps.Map
            radius: number
            opacity: number
          }) => {
            setMap: (map: google.maps.Map | null) => void
            setData: (data: Array<{ location: google.maps.LatLng; weight: number }>) => void
          }
          heatmapLayerRef.current = new HeatmapCtor({
            data: weightedData,
            map: mapRef.current,
            radius: 26,
            opacity: 0.78,
          })
        } else {
          heatmapLayerRef.current.setData(weightedData)
          heatmapLayerRef.current.setMap(mapRef.current)
        }

        if (!showMarkers || markers.length === 0) {
          const bounds = new google.maps.LatLngBounds()
          heatmapPoints.forEach((pt) => bounds.extend({ lat: pt.lat, lng: pt.lng }))
          mapRef.current.fitBounds(bounds, { top: 36, right: 36, bottom: 36, left: 36 })
        }
      } catch (err) {
        console.warn('[GoogleMaps] Unable to load HeatmapLayer visualization library', err)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [heatmapPoints, apiKey, showMarkers, markers.length, isLoading])

  // Update Routes / Polylines (with client-side DirectionsService road fallback when backend returns no turns)
  useEffect(() => {
    const map = mapRef.current
    if (!map || isLoading) return

    let cancelled = false

    // Resolve road geometry via Google Maps JS DirectionsService whenever a route lacks real turns
    const routesToResolve = routes.filter((route) => {
      if (
        route.isResolving ||
        !isValidCoordinate(route.pickup.lat, route.pickup.lng) ||
        !isValidCoordinate(route.drop.lat, route.drop.lng)
      ) {
        return false
      }
      const hasBackendRoad = Boolean(
        route.path &&
          route.path.length >= 2 &&
          !route.isFallback &&
          !isStraightLinePath(route.path),
      )
      if (hasBackendRoad) return false
      const key = getRouteCoordKey(route)
      return (
        !resolvedPathsRef.current.has(key) &&
        !failedRouteKeysRef.current.has(key) &&
        !resolvingRouteKeysRef.current.has(key)
      )
    })

    if (routesToResolve.length > 0 && apiKey.trim()) {
      routesToResolve.forEach((r) => resolvingRouteKeysRef.current.add(getRouteCoordKey(r)))
      void (async () => {
        try {
          const routesLib = await loadGoogleRoutes(apiKey)
          const service = new routesLib.DirectionsService()
          await Promise.all(
            routesToResolve.map(async (r) => {
              const key = getRouteCoordKey(r)
              try {
                const result = await service.route({
                  origin: { lat: r.pickup.lat, lng: r.pickup.lng },
                  destination: { lat: r.drop.lat, lng: r.drop.lng },
                  travelMode: google.maps.TravelMode.DRIVING,
                })
                const overview = result?.routes?.[0]?.overview_path
                const pts = (overview ?? []).map((pt) => ({ lat: pt.lat(), lng: pt.lng() }))
                if (pts.length >= 2 && !isStraightLinePath(pts)) {
                  resolvedPathsRef.current.set(key, pts)
                } else {
                  failedRouteKeysRef.current.add(key)
                }
              } catch {
                failedRouteKeysRef.current.add(key)
              } finally {
                resolvingRouteKeysRef.current.delete(key)
              }
            }),
          )
        } catch {
          routesToResolve.forEach((r) => {
            const key = getRouteCoordKey(r)
            resolvingRouteKeysRef.current.delete(key)
            failedRouteKeysRef.current.add(key)
          })
        }
        if (!cancelled) {
          setRouteResolveTick((prev) => prev + 1)
        }
      })()
    }

    // Clear old polylines
    polylinesRef.current.forEach((p) => p.setMap(null))
    polylinesRef.current = []

    routes.forEach((route) => {
      const key =
        isValidCoordinate(route.pickup.lat, route.pickup.lng) &&
        isValidCoordinate(route.drop.lat, route.drop.lng)
          ? getRouteCoordKey(route)
          : null

      const backendRoadPath =
        route.path && route.path.length >= 2 && !route.isFallback && !isStraightLinePath(route.path)
          ? route.path
          : null
      const resolvedRoadPath = key ? resolvedPathsRef.current.get(key) ?? null : null
      const activeRoadPath = backendRoadPath ?? resolvedRoadPath
      const hasRoadPath = Boolean(activeRoadPath)

      const isAwaitingResolution = Boolean(
        !hasRoadPath &&
          (route.isResolving || (key && resolvingRouteKeysRef.current.has(key) && apiKey.trim())),
      )
      if (isAwaitingResolution) {
        return
      }

      let pathCoords: google.maps.LatLngLiteral[] = []
      if (activeRoadPath) {
        pathCoords = activeRoadPath
          .filter((p) => isValidCoordinate(p.lat, p.lng))
          .map((p) => ({ lat: p.lat, lng: p.lng }))
      } else if (route.path && route.path.length >= 2) {
        pathCoords = route.path
          .filter((p) => isValidCoordinate(p.lat, p.lng))
          .map((p) => ({ lat: p.lat, lng: p.lng }))
      } else if (
        isValidCoordinate(route.pickup.lat, route.pickup.lng) &&
        isValidCoordinate(route.drop.lat, route.drop.lng)
      ) {
        pathCoords = [{ lat: route.pickup.lat, lng: route.pickup.lng }]
        if (route.driverLocation && isValidCoordinate(route.driverLocation.lat, route.driverLocation.lng)) {
          pathCoords.push({ lat: route.driverLocation.lat, lng: route.driverLocation.lng })
        }
        pathCoords.push({ lat: route.drop.lat, lng: route.drop.lng })
      }

      if (pathCoords.length > 1) {
        const polyline = new google.maps.Polyline(
          hasRoadPath
            ? {
                path: pathCoords,
                geodesic: true,
                strokeColor: '#2563EB',
                strokeOpacity: 0.88,
                strokeWeight: 4,
                map,
              }
            : {
                path: pathCoords,
                geodesic: true,
                strokeOpacity: 0,
                icons: [
                  {
                    icon: {
                      path: 'M 0,-1 0,1',
                      strokeOpacity: 0.85,
                      strokeColor: '#6366F1',
                      scale: 2.5,
                    },
                    offset: '0',
                    repeat: '12px',
                  },
                ],
                map,
              },
        )
        polylinesRef.current.push(polyline)
      }
    })

    return () => {
      cancelled = true
    }
  }, [routes, isLoading, apiKey, routeResolveTick])

  if (!canInitializeMap) {
    return (
      <div
        role="region"
        aria-label={ariaLabel}
        className={cn(
          'rounded-xl border border-border bg-slate-50 dark:bg-slate-900 flex flex-col items-center justify-center gap-2 text-center p-6',
          className,
        )}
        style={{ height }}
      >
        <MapPin className="h-6 w-6 text-slate-500" aria-hidden="true" />
        <p className="text-xs text-slate-600 dark:text-slate-300">No locations to display.</p>
      </div>
    )
  }

  return (
    <div
      role="region"
      aria-label={ariaLabel}
      className={cn('rounded-xl overflow-hidden border border-border relative bg-slate-100 dark:bg-slate-900', className)}
      style={{ height }}
    >
      <div ref={containerRef} className="w-full h-full" />

      {hasFallbackRoutes && !isLoading && (
        <div className="absolute bottom-3 left-3 z-10 rounded-md bg-amber-50/95 dark:bg-amber-950/90 border border-amber-200 dark:border-amber-800 px-2.5 py-1 text-[11px] font-medium text-amber-800 dark:text-amber-200 shadow-sm flex items-center gap-1.5">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>Dashed line indicates straight-line estimate (road route unavailable)</span>
        </div>
      )}

      {/* Floating Toolbar */}
      <div className="absolute top-3 right-3 z-10 flex items-center gap-2">
        <button
          type="button"
          onClick={toggleTraffic}
          className={cn(
            'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold shadow-md border transition-all',
            trafficEnabled
              ? 'bg-emerald-600 text-white border-emerald-500 shadow-emerald-600/20'
              : 'bg-white/95 dark:bg-slate-900/95 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-800 hover:bg-slate-50'
          )}
          title="Toggle live Google Traffic layer"
        >
          <Layers className="w-3.5 h-3.5" />
          <span>Traffic</span>
        </button>

        {showRecenter && (
          <button
            type="button"
            onClick={handleRecenter}
            className="p-2 rounded-lg bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-800 shadow-md text-slate-700 dark:text-slate-200 hover:bg-slate-50 transition-all"
            title="Fit to points"
          >
            <LocateFixed className="w-4 h-4 text-primary" />
          </button>
        )}
      </div>

      {/* Loading state */}
      {isLoading && (
        <div className="absolute inset-0 bg-white/80 dark:bg-slate-900/80 backdrop-blur-sm flex items-center justify-center z-20">
          <div className="flex flex-col items-center gap-2">
            <Navigation className="w-6 h-6 text-primary animate-spin" />
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Loading Google Maps Web SDK...</span>
          </div>
        </div>
      )}

      {/* Auth / Load Error Overlay */}
      {loadError && (
        <div className="absolute bottom-3 left-3 right-3 z-30 p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-900 dark:text-amber-200 text-xs flex items-center gap-2 shadow-lg backdrop-blur-sm">
          <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
          <span>{loadError}</span>
        </div>
      )}
    </div>
  )
})

GoogleLiveMap.displayName = 'GoogleLiveMap'
export default GoogleLiveMap
