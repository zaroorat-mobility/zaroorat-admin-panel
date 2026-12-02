import React, { useEffect, useMemo, useState } from 'react'
import { Compass, Info, Loader2, MapPin, Navigation, RefreshCw, Zap } from 'lucide-react'
import { api, API_ENDPOINTS } from '@/infrastructure/api'
import { SpecList, SpecRow, StatusPill } from '@/shared/components/executive'
import { GoogleLiveMap } from '@/shared/components/maps/google/GoogleLiveMap'
import { useMapClientConfig } from '@/shared/hooks/useMapClientConfig'
import { useCities, useCity } from '@/modules/geographic-management/hooks'

type ProviderSdkState = 'loading' | 'ok' | 'unavailable'
type RouteState = 'loading' | 'ok' | 'unavailable'

interface RouteResponse {
  distanceMeters: number
  durationSeconds: number
  providerName: string
  path?: Array<{ latitude: number; longitude: number }>
}

/**
 * Sticky right-hand Google Maps tile, route ETA, and SDK status preview card.
 */
export const MapStudioPreview: React.FC = () => {
  const { data: clientConfig, isLoading: isLoadingConfig } = useMapClientConfig()
  const { data: cities = [] } = useCities(true)

  const activeCity = useMemo(
    () => cities.find((c) => c.code !== 'GLOBAL' && c.isActive) || cities[0],
    [cities],
  )
  const { data: cityDetail } = useCity(activeCity?.id || '')

  const resolvedCenter = useMemo<[number, number] | null>(() => {
    if (cityDetail?.center) {
      return [cityDetail.center.lat, cityDetail.center.lng]
    }
    return null
  }, [cityDetail?.center])

  const [center, setCenter] = useState<[number, number] | null>(null)
  const [zoom, setZoom] = useState<number>(13)
  const [pickupPos, setPickupPos] = useState<[number, number] | null>(null)
  const [dropoffPos, setDropoffPos] = useState<[number, number] | null>(null)
  const [testPinPos, setTestPinPos] = useState<[number, number] | null>(null)
  const [showRoute, setShowRoute] = useState<boolean>(true)

  useEffect(() => {
    if (resolvedCenter && !center) {
      const [lat, lng] = resolvedCenter
      setCenter([lat, lng])
      setPickupPos([lat, lng])
      setDropoffPos([lat + 0.012, lng + 0.01])
      setTestPinPos([lat - 0.008, lng - 0.008])
    }
  }, [resolvedCenter, center])

  const googleSdkKey =
    clientConfig?.providers.google?.clientSdkKey ||
    (typeof import.meta !== 'undefined' && import.meta.env
      ? import.meta.env.VITE_GOOGLE_MAPS_API_KEY
      : '') ||
    ''

  const providerSdkState: ProviderSdkState = isLoadingConfig
    ? 'loading'
    : googleSdkKey
      ? 'ok'
      : 'unavailable'

  const [routePath, setRoutePath] = useState<[number, number][]>([])
  const [roadDistanceKm, setRoadDistanceKm] = useState<number | null>(null)
  const [roadEtaMins, setRoadEtaMins] = useState<number | null>(null)
  const [routeProvider, setRouteProvider] = useState<string | null>(null)
  const [routeState, setRouteState] = useState<RouteState>('loading')
  const [routeMessage, setRouteMessage] = useState<string | null>(null)

  const calculateDistance = (p1: [number, number], p2: [number, number]): number => {
    const R = 6371
    const dLat = ((p2[0] - p1[0]) * Math.PI) / 180
    const dLon = ((p2[1] - p1[1]) * Math.PI) / 180
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((p1[0] * Math.PI) / 180) *
        Math.cos((p2[0] * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2)
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
    return parseFloat((R * c).toFixed(2))
  }

  const straightDistanceKm =
    pickupPos && dropoffPos ? calculateDistance(pickupPos, dropoffPos) : 0

  useEffect(() => {
    if (!pickupPos || !dropoffPos) return
    let isMounted = true
    setRouteState('loading')

    const fetchRoute = async () => {
      try {
        const res = await api.post<{ data: RouteResponse }>(API_ENDPOINTS.maps.route, {
          originLat: pickupPos[0],
          originLng: pickupPos[1],
          destinationLat: dropoffPos[0],
          destinationLng: dropoffPos[1],
        })
        if (!isMounted) return
        const route = res.data.data
        setRoutePath((route.path ?? []).map((c) => [c.latitude, c.longitude] as [number, number]))
        setRoadDistanceKm(parseFloat((route.distanceMeters / 1000).toFixed(2)))
        setRoadEtaMins(Math.max(1, Math.round(route.durationSeconds / 60)))
        setRouteProvider(route.providerName)
        setRouteMessage(null)
        setRouteState('ok')
      } catch (err) {
        if (!isMounted) return
        setRoutePath([])
        setRoadDistanceKm(null)
        setRoadEtaMins(null)
        setRouteProvider(null)
        setRouteMessage(err instanceof Error ? err.message : 'Routing request failed')
        setRouteState('unavailable')
      }
    }

    const timer = setTimeout(fetchRoute, 250)
    return () => {
      isMounted = false
      clearTimeout(timer)
    }
  }, [pickupPos, dropoffPos])

  const handleResetView = () => {
    if (resolvedCenter) {
      const [lat, lng] = resolvedCenter
      setCenter([lat, lng])
      setZoom(13)
      setPickupPos([lat, lng])
      setDropoffPos([lat + 0.012, lng + 0.01])
    }
  }

  const sdkPill =
    providerSdkState === 'loading'
      ? { label: 'Checking SDK', tone: 'slate' as const }
      : providerSdkState === 'ok'
        ? { label: 'SDK Ready', tone: 'emerald' as const }
        : { label: 'No SDK Key', tone: 'amber' as const }

  return (
    <div className="w-full bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-sm p-4 space-y-3.5 select-none text-left">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <h3 className="text-xs sm:text-sm font-bold text-[#1F2B6D] dark:text-white">
            Interactive Preview
          </h3>
          <span
            title="Live Google Maps Web SDK tile viewport and routing ETA probe"
            className="text-slate-400 hover:text-[#1F2B6D] cursor-help"
          >
            <Info className="w-3.5 h-3.5" />
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <StatusPill
            label={sdkPill.label}
            tone={sdkPill.tone}
            pulse={providerSdkState === 'ok'}
          />
          <button
            type="button"
            onClick={handleResetView}
            className="h-7 w-7 inline-flex items-center justify-center rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[#1F2B6D] dark:text-slate-200 hover:bg-slate-50 transition cursor-pointer"
            title="Reset Map Bounds"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Light Studio Map Viewport */}
      <div className="relative h-[380px] w-full rounded-2xl overflow-hidden border border-slate-200/90 dark:border-slate-700/80 bg-slate-100 dark:bg-slate-800">
        {!center || !pickupPos || !dropoffPos ? (
          <div className="flex flex-col items-center justify-center h-full text-slate-500 dark:text-slate-400 text-xs gap-2">
            <Loader2 className="w-5 h-5 animate-spin text-[#1F2B6D] dark:text-blue-400" />
            <span>Connecting to active operational city...</span>
          </div>
        ) : (
          <GoogleLiveMap
            center={center}
            zoom={zoom}
            markers={[
              {
                id: 'pickup',
                lat: pickupPos[0],
                lng: pickupPos[1],
                kind: 'pickup',
                label: 'Pickup Location',
              },
              {
                id: 'dropoff',
                lat: dropoffPos[0],
                lng: dropoffPos[1],
                kind: 'drop',
                label: 'Dropoff Destination',
              },
              ...(testPinPos
                ? [
                    {
                      id: 'test-pin',
                      lat: testPinPos[0],
                      lng: testPinPos[1],
                      kind: 'driver' as const,
                      label: 'Captain Telemetry Pin',
                    },
                  ]
                : []),
            ]}
            routes={[
              {
                id: 'studio-route',
                pickup: { lat: pickupPos[0], lng: pickupPos[1], label: 'Pickup' },
                drop: { lat: dropoffPos[0], lng: dropoffPos[1], label: 'Dropoff' },
                path:
                  showRoute && routePath.length > 0
                    ? routePath.map(([lat, lng]) => ({ lat, lng }))
                    : null,
              },
            ]}
            height="100%"
          />
        )}

        {/* Light Floating Route Readout Overlay */}
        <div className="absolute top-3 left-3 z-[500] p-2.5 rounded-xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200/90 dark:border-slate-700 shadow-md text-xs space-y-2 max-w-[235px]">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-1.5">
            <span className="font-bold text-[#1F2B6D] dark:text-white flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span className="truncate">
                {routeState === 'loading'
                  ? 'Requesting route...'
                  : routeState === 'ok'
                    ? `Route (${routeProvider ?? 'google'})`
                    : 'Route unavailable'}
              </span>
            </span>
            <button
              type="button"
              onClick={() => setShowRoute(!showRoute)}
              className="text-[10px] font-bold text-[#1F2B6D] dark:text-blue-400 hover:underline shrink-0 cursor-pointer"
            >
              {showRoute ? 'Hide' : 'Show'}
            </button>
          </div>

          {routeState === 'ok' ? (
            <div className="grid grid-cols-2 gap-1.5 text-[11px]">
              <div className="p-1.5 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                <span className="text-slate-400 block text-[9px] uppercase font-bold">
                  Distance
                </span>
                <span className="font-bold text-[#1F2B6D] dark:text-white font-mono">
                  {roadDistanceKm} km
                </span>
              </div>
              <div className="p-1.5 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                <span className="text-slate-400 block text-[9px] uppercase font-bold">ETA</span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400 font-mono">
                  ~{roadEtaMins} min
                </span>
              </div>
            </div>
          ) : (
            <div className="space-y-1">
              <div className="p-1.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 text-[11px]">
                <span className="text-slate-400 block text-[9px] uppercase font-bold">
                  Straight-line (fallback)
                </span>
                <span className="font-bold text-[#1F2B6D] dark:text-white font-mono">
                  {straightDistanceKm} km
                </span>
              </div>
              {routeState === 'unavailable' && routeMessage && (
                <p className="text-[10px] text-amber-600 dark:text-amber-400 leading-snug">
                  {routeMessage}
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      <SpecList>
        <SpecRow
          icon={<Navigation className="w-3.5 h-3.5" />}
          label="Active Engine"
          value="Google Maps Platform"
          valueClassName="font-semibold text-[#1F2B6D] dark:text-blue-400"
          highlight
        />
        <SpecRow
          icon={<Compass className="w-3.5 h-3.5" />}
          label="Active City Center"
          value={activeCity?.name ?? 'Default Region'}
        />
        <SpecRow
          icon={<MapPin className="w-3.5 h-3.5" />}
          label="Dropoff Coord"
          value={
            dropoffPos ? `${dropoffPos[0].toFixed(4)}, ${dropoffPos[1].toFixed(4)}` : 'Resolving...'
          }
          valueClassName="font-mono"
        />
      </SpecList>
    </div>
  )
}

export default MapStudioPreview
