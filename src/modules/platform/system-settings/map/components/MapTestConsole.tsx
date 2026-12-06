import React, { useEffect, useState } from 'react'
import { Activity, CheckCircle2, Clock, Code2, Copy, XCircle } from 'lucide-react'
import {
  EXECUTIVE_OUTLINE_BTN_CLASS,
  EXECUTIVE_PRIMARY_BTN_CLASS,
  PillTabs,
  SectionCard,
  type ExecutiveTabItem,
} from '@/shared/components/executive'
import { api, API_ENDPOINTS } from '@/infrastructure/api'
import { useCities } from '@/modules/geographic-management/hooks'
import { useToast } from '@/shared/context/toast'
import { useMapClientConfig } from '@/shared/hooks/useMapClientConfig'
import { SETTINGS_STUDIO_INPUT_CLASS } from '@/modules/platform/system-settings/components'
import { useTestMapProvider } from '../../hooks'
import type { MapProviderName, TestProviderHealthResult } from '../../types'

interface ForwardGeocodeResult {
  formattedAddress: string
  latitude: number
  longitude: number
  city: string
  state: string
  pincode: string
  providerName: string
}

interface MapTestConsoleProps {
  primaryProvider?: MapProviderName
  activeCredentials: {
    apiKey?: string
    baseUrl?: string
  }
  /** Render flat without outer SectionCard wrapper when embedded inside a Studio tab. */
  embedded?: boolean
}

const CONSOLE_TABS: ExecutiveTabItem[] = [
  { id: 'health', label: 'Health Probe', icon: Activity },
  { id: 'geocoding', label: 'Geocode Test', icon: Clock },
  { id: 'config', label: 'Client SDK Config', icon: Code2 },
]

export const MapTestConsole: React.FC<MapTestConsoleProps> = ({
  primaryProvider = 'google',
  activeCredentials,
  embedded = false,
}) => {
  const { mutate: testProvider, isPending: isTesting } = useTestMapProvider()
  const {
    data: clientConfig,
    refetch: refetchClientConfig,
    isFetching: isFetchingConfig,
  } = useMapClientConfig()
  const { data: cities = [] } = useCities(true)
  const { success, error } = useToast()

  const [activeTab, setActiveTab] = useState<'health' | 'config' | 'geocoding'>('health')
  const [testResult, setTestResult] = useState<TestProviderHealthResult | null>(null)
  const [testAddress, setTestAddress] = useState<string>('')

  useEffect(() => {
    if (!testAddress && cities.length > 0) {
      const active = cities.find((c) => c.code !== 'GLOBAL' && c.isActive) || cities[0]
      if (active) {
        setTestAddress(`${active.name}, ${active.state || 'India'}`)
      }
    }
  }, [cities, testAddress])

  const [geocodingResult, setGeocodingResult] = useState<ForwardGeocodeResult | null>(null)
  const [geocodingError, setGeocodingError] = useState<string | null>(null)
  const [isGeocoding, setIsGeocoding] = useState(false)

  const handleProbeHealth = () => {
    testProvider(
      {
        providerName: primaryProvider,
        ...(activeCredentials.apiKey ? { apiKey: activeCredentials.apiKey } : {}),
        ...(activeCredentials.baseUrl ? { baseUrl: activeCredentials.baseUrl } : {}),
      },
      {
        onSuccess: (res) => {
          setTestResult(res)
          if (res.ok) {
            success(
              'Provider Probe Healthy',
              `Google Maps responded in ${res.responseTimeMs}ms`,
            )
          } else {
            error('Probe Failed', res.message)
          }
        },
        onError: (err) => {
          const msg = err instanceof Error ? err.message : 'Probe execution failed'
          setTestResult({
            ok: false,
            providerName: primaryProvider,
            message: msg,
            responseTimeMs: 0,
          })
          error('Probe Error', msg)
        },
      },
    )
  }

  const handleTestGeocoding = async () => {
    const address = testAddress.trim()
    if (!address) return

    setIsGeocoding(true)
    setGeocodingError(null)
    try {
      const res = await api.post<{ data: ForwardGeocodeResult }>(API_ENDPOINTS.maps.geocode, {
        address,
      })
      setGeocodingResult(res.data.data)
      success('Geocoding Succeeded', `${res.data.data.providerName} resolved the address.`)
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Geocoding request failed'
      setGeocodingResult(null)
      setGeocodingError(msg)
      error('Geocoding Failed', msg)
    } finally {
      setIsGeocoding(false)
    }
  }

  const handleCopyJson = () => {
    if (!clientConfig) return
    void navigator.clipboard.writeText(JSON.stringify(clientConfig, null, 2))
    success('Copied to Clipboard', 'Client SDK config JSON copied.')
  }

  const content = (
    <div className="space-y-4">
      <PillTabs
        tabs={CONSOLE_TABS}
        activeTab={activeTab}
        onChange={(next) => setActiveTab(next as 'health' | 'config' | 'geocoding')}
      />

      {activeTab === 'health' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/90 dark:border-slate-700/80">
            <div>
              <h4 className="text-xs font-bold text-[#1F2B6D] dark:text-white">
                Google Maps Directions &amp; Places Ping
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Tests live Directions routing and Places API (New) connectivity using your draft or saved server key.
              </p>
            </div>

            <button
              type="button"
              onClick={handleProbeHealth}
              disabled={isTesting}
              className={EXECUTIVE_PRIMARY_BTN_CLASS}
            >
              {isTesting ? 'Probing...' : 'Run Health Probe'}
            </button>
          </div>

          {testResult && (
            <div
              className={`p-4 rounded-xl border ${
                testResult.ok
                  ? 'bg-emerald-50/80 border-emerald-200 dark:bg-emerald-950/20 dark:border-emerald-800/50'
                  : 'bg-rose-50/80 border-rose-200 dark:bg-rose-950/20 dark:border-rose-800/50'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  {testResult.ok ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  ) : (
                    <XCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0" />
                  )}
                  <div>
                    <span className="text-xs font-bold text-[#1F2B6D] dark:text-white">
                      {testResult.ok ? 'Probe Passed — Google Maps Reachable' : 'Probe Failed'}
                    </span>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                      {testResult.message}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono font-bold text-[#1F2B6D] dark:text-white shrink-0">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{testResult.responseTimeMs} ms</span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'geocoding' && (
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[#1F2B6D] dark:text-slate-200">
              Test Destination / Search Address
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={testAddress}
                onChange={(e) => setTestAddress(e.target.value)}
                placeholder="Enter test location or city..."
                className={`${SETTINGS_STUDIO_INPUT_CLASS} flex-1`}
              />
              <button
                type="button"
                onClick={handleTestGeocoding}
                disabled={isGeocoding || !testAddress.trim()}
                className={EXECUTIVE_PRIMARY_BTN_CLASS}
              >
                {isGeocoding ? 'Resolving...' : 'Resolve Address'}
              </button>
            </div>
            <p className="text-[11px] text-slate-500">
              Sends a forward-geocode request to Google Maps via the backend API.
            </p>
          </div>

          {geocodingError ? (
            <div className="p-4 rounded-xl bg-rose-50/80 border border-rose-200 dark:bg-rose-950/20 dark:border-rose-800/50 text-xs flex items-center gap-2.5">
              <XCircle className="w-5 h-5 text-rose-600 shrink-0" />
              <div>
                <p className="font-bold text-rose-700 dark:text-rose-300">Geocoding Failed</p>
                <p className="text-rose-600 dark:text-rose-400 mt-0.5">{geocodingError}</p>
              </div>
            </div>
          ) : null}

          {geocodingResult && (
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 text-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Resolved by</span>
                <span className="font-bold text-[#1F2B6D] dark:text-blue-400 capitalize">
                  {geocodingResult.providerName}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-slate-500 shrink-0">Matched address</span>
                <span className="font-bold text-slate-900 dark:text-white text-right">
                  {geocodingResult.formattedAddress || '—'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Coordinates</span>
                <span className="font-bold text-[#1F2B6D] dark:text-blue-400 font-mono">
                  {geocodingResult.latitude}°, {geocodingResult.longitude}°
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">City / State / PIN</span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {[geocodingResult.city, geocodingResult.state, geocodingResult.pincode]
                    .filter(Boolean)
                    .join(' · ') || '—'}
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'config' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <Code2 className="w-4 h-4 text-[#1F2B6D]" />
              <span>Live Client Config Payload served to web &amp; mobile apps</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void refetchClientConfig()}
                disabled={isFetchingConfig}
                className={EXECUTIVE_OUTLINE_BTN_CLASS}
              >
                {isFetchingConfig ? 'Refreshing...' : 'Refresh JSON'}
              </button>

              <button
                type="button"
                onClick={handleCopyJson}
                className={EXECUTIVE_OUTLINE_BTN_CLASS}
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy</span>
              </button>
            </div>
          </div>

          <pre className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-[#1F2B6D] dark:text-slate-100 font-mono text-[11px] overflow-x-auto border border-slate-200/90 dark:border-slate-700 max-h-56 leading-relaxed">
            {clientConfig
              ? JSON.stringify(clientConfig, null, 2)
              : '// Click Refresh JSON to load active Google Maps client SDK payload'}
          </pre>
        </div>
      )}
    </div>
  )

  if (embedded) return content

  return (
    <SectionCard
      title="SDK Probe & Test Studio"
      subtitle="Verify Google Maps health, forward geocoding accuracy, and client SDK config output"
      icon={<Activity className="w-4 h-4" />}
      hideDividers
      className="rounded-2xl"
      bodyClassName="p-5 pt-4 space-y-4"
    >
      {content}
    </SectionCard>
  )
}

export default MapTestConsole
