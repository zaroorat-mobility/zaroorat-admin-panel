import React, { useState, useEffect, useMemo, useRef } from 'react'
import {
  MapPin,
  Search,
  Lock,
  ExternalLink,
  Info,
  FileText,
  X,
  ChevronDown,
  Scan,
  Loader2,
  AlertCircle,
} from 'lucide-react'
import * as Flags from 'country-flag-icons/react/3x2'
import { CityPreviewMap } from './CityPreviewMap'
import {
  CITY_PLACE_TYPES,
  cityFromPlaceDetails,
  cityListItemFromSuggestion,
  getInitialCitiesForState,
  isInState,
  type CityListItem,
  type LiveCityItem,
} from '../../services/geocodingService'
import { usePlaceAutocomplete } from '@/shared/hooks/usePlaceAutocomplete'
import type { LatLngPoint } from './geoUtils'
import type { CitySetupIssue, State } from '../../types'

interface DuplicateCityInfo {
  id: string
  code: string
  name: string
  isActive: boolean
  matchBy: 'code' | 'name'
}

interface Step1CityInformationProps {
  isEdit?: boolean
  isGlobalCity?: boolean
  savedIsActive?: boolean | null
  setupIssues?: CitySetupIssue[]
  duplicateMatch?: DuplicateCityInfo | null
  onOpenExistingCity?: () => void
  country: string
  setCountry: (v: string) => void
  stateId: string
  setStateId: (v: string) => void
  selectedStateCode: string
  setSelectedStateCode: (v: string) => void
  statesList: State[]
  cityName: string
  setCityName: (v: string) => void
  cityCode: string
  setCityCode: (v: string) => void
  timezone: string
  setTimezone: (v: string) => void
  currency: string
  setCurrency: (v: string) => void
  isActive: boolean
  setIsActive: (v: boolean) => void
  center: LatLngPoint
  onSelectOfficialCity: (city: LiveCityItem) => void
}

export const Step1CityInformation: React.FC<Step1CityInformationProps> = ({
  isEdit = false,
  isGlobalCity = false,
  savedIsActive = null,
  setupIssues = [],
  duplicateMatch = null,
  onOpenExistingCity,
  country,
  stateId,
  setStateId,
  selectedStateCode,
  setSelectedStateCode,
  statesList,
  cityName,
  setCityName,
  cityCode,
  setCityCode,
  timezone,
  setTimezone,
  currency,
  setCurrency,
  isActive,
  setIsActive,
  center,
  onSelectOfficialCity,
}) => {
  const [citySearch, setCitySearch] = useState('')
  const [baseCities, setBaseCities] = useState<LiveCityItem[]>([])
  const [resolvingPlaceId, setResolvingPlaceId] = useState<string | null>(null)
  const [pickError, setPickError] = useState<string | null>(null)
  const isInitialMount = useRef(true)

  const selectedStateObj = useMemo(
    () => statesList.find((s) => s.id === stateId),
    [statesList, stateId],
  )
  const stateName = selectedStateObj?.name

  // 1. The state's official districts whenever the selected state changes
  useEffect(() => {
    if (!selectedStateCode) return
    const results = getInitialCitiesForState(selectedStateCode, stateName)
    setBaseCities(results)
    // Auto-select the first city on initial mount in create mode only
    if (isInitialMount.current && !isEdit && !cityName && results.length > 0) {
      onSelectOfficialCity(results[0])
      setCityName(results[0].name)
      setCityCode(results[0].code)
    }
    isInitialMount.current = false
  }, [isEdit, selectedStateCode, stateName])

  // 2. Google city search as the admin types, narrowed to the selected state
  const googleQuery = useMemo(() => {
    const trimmed = citySearch.trim()
    if (trimmed.length < 2) return ''
    if (!stateName || trimmed.toLowerCase().includes(stateName.toLowerCase())) return trimmed
    return `${trimmed}, ${stateName}`
  }, [citySearch, stateName])
  const {
    suggestions,
    isSearching,
    error: searchError,
    resolve,
  } = usePlaceAutocomplete(googleQuery, { includedPrimaryTypes: CITY_PLACE_TYPES })
  const remoteCities = useMemo(
    () => suggestions.map(cityListItemFromSuggestion).filter((c) => isInState(c.stateName, stateName)),
    [suggestions, stateName],
  )
  const isLoading = isSearching || resolvingPlaceId !== null

  // 3. Compute displayed cities: Instant local filter + deduplicated Google matches
  const displayedCities = useMemo<CityListItem[]>(() => {
    const trimmed = citySearch.trim().toLowerCase()
    if (!trimmed) {
      return baseCities
    }

    // Instant local substring matching across name, district, or code
    const localMatches = baseCities.filter(
      (c) =>
        c.name.toLowerCase().includes(trimmed) ||
        c.code.toLowerCase().includes(trimmed) ||
        c.district.toLowerCase().includes(trimmed),
    )

    // Append Google matches without duplicating items
    const seenNames = new Set(localMatches.map((m) => m.name.toLowerCase()))
    const additionalRemote = remoteCities.filter((r) => !seenNames.has(r.name.toLowerCase()))

    return [...localMatches, ...additionalRemote]
  }, [baseCities, remoteCities, citySearch])

  const handleStateChange = (newStateId: string) => {
    setStateId(newStateId)
    setCitySearch('')
    setPickError(null)
    const st = statesList.find((s) => s.id === newStateId)
    if (st) {
      setSelectedStateCode(st.code)
      const results = getInitialCitiesForState(st.code, st.name)
      setBaseCities(results)
      if (results.length > 0) {
        applyCity(results[0])
      } else {
        setCityName(st.name)
        setCityCode(st.code)
      }
    }
  }

  const applyCity = (item: LiveCityItem) => {
    onSelectOfficialCity(item)
    setCityName(item.name)
    setCityCode(item.code)
  }

  // Official rows carry their centre; a Google row gets it from the place details on pick.
  const handleCitySelect = async (item: CityListItem) => {
    setPickError(null)
    if (item.center) {
      applyCity({ ...item, center: item.center })
      return
    }
    const suggestion = suggestions.find((s) => s.placeId === item.placeId)
    if (!suggestion) return
    setResolvingPlaceId(suggestion.placeId)
    try {
      applyCity(cityFromPlaceDetails(await resolve(suggestion), stateName))
    } catch (err) {
      setPickError(err instanceof Error ? err.message : 'Could not load this city from Google.')
    } finally {
      setResolvingPlaceId(null)
    }
  }

  const handleOpenGoogleMaps = () => {
    window.open(`https://www.google.com/maps?q=${center.lat},${center.lng}`, '_blank')
  }

  const redSetupIssues = useMemo(
    () => setupIssues.filter((issue) => issue.severity === 'RED'),
    [setupIssues],
  )
  const activatingFromInactive = isEdit && savedIsActive === false && isActive
  const deactivatingFromActive = isEdit && savedIsActive === true && !isActive

  return (
    <div className="flex flex-col lg:flex-row gap-4 min-h-full lg:h-full">
      {/* ════════════════════════════════════════════════
          LEFT COLUMN — City Information + Auto-filled details
          Scrolls cleanly on shorter viewports so Status is never clipped
      ════════════════════════════════════════════════ */}
      <div className="w-full lg:w-[430px] shrink-0 flex flex-col gap-2.5 lg:overflow-y-auto lg:pr-1">
        {!isEdit && duplicateMatch && (
          <div
            role="alert"
            className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-[11px] text-amber-950 flex flex-col gap-2 shrink-0"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="font-bold leading-tight">
                  {duplicateMatch.name} ({duplicateMatch.code}) already exists (
                  {duplicateMatch.isActive ? 'Active' : 'Inactive'})
                </p>
                <p className="mt-0.5 leading-snug text-amber-900/90">
                  {duplicateMatch.isActive
                    ? `Matched by city ${duplicateMatch.matchBy}. Open the existing city to update its details.`
                    : `Matched by city ${duplicateMatch.matchBy}. Reusing the existing city preserves its zones, fare rules, and history.`}
                </p>
              </div>
            </div>
            {onOpenExistingCity && (
              <button
                type="button"
                onClick={onOpenExistingCity}
                className="self-start px-3 py-1.5 rounded-lg bg-[#1F2B6D] hover:bg-[#182258] text-white text-[11px] font-bold transition-colors cursor-pointer"
              >
                {duplicateMatch.isActive
                  ? `Edit ${duplicateMatch.code}`
                  : `Edit & Reactivate ${duplicateMatch.code}`}
              </button>
            )}
          </div>
        )}
        {/* ── CARD 1: City Information ── */}
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shrink-0">
          <div className="flex items-center gap-2.5 px-4 py-2.5 border-b border-slate-100">
            <div className="w-8 h-8 rounded-full bg-[#EEF4FF] text-[#1F2B6D] flex items-center justify-center shrink-0">
              <MapPin className="w-4 h-4" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900 leading-tight">City Information</p>
              <p className="text-[11px] text-slate-500 leading-tight">
                Select country, state/UT and a city from official master data.
              </p>
            </div>
          </div>

          <div className="px-4 py-2.5 space-y-2">
            {/* Country */}
            <div>
              <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                Country <span className="text-red-500">*</span>
              </label>
              <div className="mt-0.5 flex items-center justify-between border border-slate-200 rounded-lg px-3 py-1.5 bg-white text-xs font-semibold text-slate-800">
                <div className="flex items-center gap-2">
                  <Flags.IN className="w-4 h-3 rounded-xs object-cover" />
                  <span>{country || 'India'}</span>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </div>
            </div>

            {/* State */}
            <div>
              <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                State / Union Territory <span className="text-red-500">*</span>
              </label>
              <div className="relative mt-0.5">
                <select
                  value={stateId}
                  disabled={isGlobalCity}
                  onChange={(e) => handleStateChange(e.target.value)}
                  className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-800 bg-white focus:outline-none focus:ring-1.5 focus:ring-[#1F2B6D]/25 focus:border-[#1F2B6D] disabled:bg-slate-50 disabled:text-slate-400 disabled:cursor-not-allowed appearance-none cursor-pointer pr-7"
                >
                  <option value="">Select State or Union Territory</option>
                  {statesList.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            {/* City */}
            <div>
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                  City <span className="text-red-500">*</span>
                </label>
                <span className="text-[10px] font-medium text-slate-400">
                  {displayedCities.length} {displayedCities.length === 1 ? 'city' : 'cities'}
                </span>
              </div>
              <div className="relative mt-0.5">
                {isLoading ? (
                  <Loader2 className="w-3.5 h-3.5 text-[#1F2B6D] animate-spin absolute left-3 top-1/2 -translate-y-1/2" />
                ) : (
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                )}
                <input
                  type="text"
                  value={citySearch}
                  onChange={(e) => setCitySearch(e.target.value)}
                  placeholder="Search city by name or code..."
                  className="w-full pl-9 pr-8 py-1.5 border border-slate-200 rounded-lg text-xs font-semibold text-slate-900 bg-white focus:outline-none focus:ring-1.5 focus:ring-[#1F2B6D]/25 focus:border-[#1F2B6D]"
                />
                {citySearch && (
                  <button
                    type="button"
                    onClick={() => setCitySearch('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>

              {/* City list: rigidly fixed at 82px height (2 items), scrolls for more, ZERO layout shift */}
              <div
                className="mt-1 border border-slate-200 rounded-lg overflow-y-auto h-[82px] bg-white divide-y divide-slate-100"
                style={{ scrollbarWidth: 'thin' }}
              >
                {isLoading && displayedCities.length === 0 ? (
                  <div className="h-full flex items-center justify-center gap-2 px-3 text-xs text-slate-500">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1F2B6D]" />
                    <span>Searching cities...</span>
                  </div>
                ) : displayedCities.length === 0 ? (
                  <div className="h-full flex items-center justify-center px-3 text-xs text-slate-400 text-center">
                    {citySearch.trim()
                      ? `No cities found matching "${citySearch}"`
                      : 'Type a city name to search Google Maps'}
                  </div>
                ) : (
                  displayedCities.map((item) => {
                    const isSel =
                      item.code === cityCode ||
                      item.name.toLowerCase() === cityName.trim().toLowerCase()
                    return (
                      <button
                        key={item.placeId ?? `${item.stateCode}-${item.name}-${item.code}`}
                        type="button"
                        disabled={resolvingPlaceId !== null}
                        onClick={() => void handleCitySelect(item)}
                        className={`w-full text-left flex items-center justify-between px-3 py-1.5 transition-colors cursor-pointer ${
                          isSel
                            ? 'bg-[#EEF4FF] border-l-[3px] border-l-[#1F2B6D]'
                            : 'bg-white hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <MapPin
                            className={`w-3.5 h-3.5 shrink-0 ${isSel ? 'text-[#1F2B6D]' : 'text-slate-400'}`}
                          />
                          <div className="min-w-0 truncate">
                            <p
                              className={`text-xs font-semibold leading-tight truncate ${isSel ? 'text-[#1F2B6D]' : 'text-slate-900'}`}
                            >
                              {item.name}
                            </p>
                            <p className="text-[10px] text-slate-500 leading-tight truncate">
                              {[item.district, item.stateName || selectedStateObj?.name || item.stateCode]
                                .filter(Boolean)
                                .join(', ')}
                            </p>
                          </div>
                        </div>
                        <span className="text-[11px] font-bold text-slate-600 shrink-0 ml-2">
                          {item.code}
                        </span>
                      </button>
                    )
                  })
                )}
              </div>
              {(pickError || searchError) && (
                <p role="alert" className="mt-1 text-[10px] leading-tight text-amber-700">
                  {pickError || searchError}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* ── CARD 2: Auto-filled City Details ── */}
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shrink-0">
          <div className="flex items-center gap-2.5 px-4 py-2.5 border-b border-slate-100">
            <div className="w-8 h-8 rounded-full bg-[#1F2B6D] flex items-center justify-center shrink-0">
              <MapPin className="w-4 h-4 text-white" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900 leading-tight">Auto-filled City Details</p>
              <p className="text-[11px] text-slate-500 leading-tight">
                Information is populated from official reference data and can be adjusted if required.
              </p>
            </div>
          </div>

          <div className="px-4 py-2.5 space-y-2">
            {/* Name + Code */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-600">City Name</label>
                <input
                  type="text"
                  value={cityName}
                  onChange={(e) => setCityName(e.target.value)}
                  placeholder="e.g. Bengaluru"
                  className="mt-0.5 w-full border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-900 bg-white focus:outline-none focus:ring-1.5 focus:ring-[#1F2B6D]/25"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">City Code</label>
                <div className="relative mt-0.5">
                  <input
                    type="text"
                    value={cityCode}
                    readOnly={isEdit || isGlobalCity}
                    disabled={isEdit || isGlobalCity}
                    aria-readonly={isEdit || isGlobalCity}
                    title={
                      isEdit || isGlobalCity
                        ? 'City code cannot be changed after creation.'
                        : undefined
                    }
                    onChange={(e) => setCityCode(e.target.value.toUpperCase())}
                    placeholder="e.g. BLR"
                    maxLength={10}
                    className="w-full border border-slate-200 rounded-lg px-3 pr-8 py-1.5 text-xs font-bold text-slate-900 bg-slate-50 focus:outline-none focus:ring-1.5 focus:ring-[#1F2B6D]/25 disabled:text-slate-500 disabled:cursor-not-allowed uppercase"
                  />
                  <Lock className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                </div>
              </div>
            </div>

            {/* Timezone + Currency */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-600">Timezone</label>
                <div className="relative mt-0.5">
                  <select
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-900 bg-white focus:outline-none focus:ring-1.5 focus:ring-[#1F2B6D]/25 appearance-none cursor-pointer pr-7"
                  >
                    <option value="Asia/Kolkata">Asia/Kolkata (UTC+05:30)</option>
                    <option value="UTC">UTC</option>
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Currency</label>
                <div className="relative mt-0.5 flex items-center border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white gap-1.5">
                  <Flags.IN className="w-4 h-3 rounded-xs object-cover shrink-0" />
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="w-full text-xs font-semibold text-slate-900 bg-transparent focus:outline-none appearance-none cursor-pointer pr-4"
                  >
                    <option value="INR">INR — Indian Rupee (₹)</option>
                    <option value="USD">USD ($)</option>
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>
            </div>

            {/* Status */}
            <div className="space-y-1.5 pt-0.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-600">Status</label>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10.5px] font-bold ${
                    isActive
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border-rose-200 bg-rose-50 text-rose-700'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      isActive ? 'bg-emerald-500' : 'bg-rose-500'
                    }`}
                  />
                  {isActive ? 'Active' : 'Inactive'}
                </span>
              </div>
              <div className="flex items-start gap-2.5">
                <button
                  type="button"
                  role="switch"
                  aria-checked={isActive}
                  aria-label="City operational status"
                  disabled={isGlobalCity}
                  onClick={() => setIsActive(!isActive)}
                  className={`relative mt-0.5 w-9 h-5 rounded-full transition-colors shrink-0 focus:outline-none focus:ring-2 focus:ring-[#1F2B6D]/40 focus:ring-offset-1 ${
                    isGlobalCity ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
                  } ${isActive ? 'bg-[#1F2B6D]' : 'bg-slate-300'}`}
                >
                  <div
                    className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${
                      isActive ? 'translate-x-4' : 'translate-x-0'
                    }`}
                  />
                </button>
                <div className="min-w-0">
                  <span className="block text-xs font-bold text-slate-900">
                    {isActive ? 'Active' : 'Inactive'}
                  </span>
                  <span className="block text-[11px] leading-snug text-slate-500">
                    {isGlobalCity
                      ? 'GLOBAL cannot be deactivated because global pricing and catalog rules depend on it.'
                      : isActive
                        ? 'Active — riders can book and zone rules are enforced.'
                        : 'Inactive — appears under the Inactive tab; new pickups are disabled.'}
                  </span>
                </div>
              </div>
              {deactivatingFromActive && !isGlobalCity && (
                <div
                  role="alert"
                  className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-2 text-[11px] font-medium text-amber-950"
                >
                  Saving as Inactive stops new pickups and driver map zone enforcement immediately.
                </div>
              )}
              {activatingFromInactive && redSetupIssues.length > 0 && (
                <div
                  role="alert"
                  className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-2 text-[11px] text-rose-900 space-y-1"
                >
                  <p className="font-bold">Resolve before activating this city:</p>
                  <ul className="list-disc pl-4 space-y-0.5">
                    {redSetupIssues.map((issue) => (
                      <li key={`${issue.code}-${issue.message}`}>{issue.message}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ════════════════════════════════════════════════
          RIGHT COLUMN — map + Next step + summary
          Sized to fit screen completely with ZERO scroll
      ════════════════════════════════════════════════ */}
      <div className="flex-1 flex flex-col gap-2.5 min-w-0 lg:overflow-y-auto">
        {/* City Preview */}
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shrink-0">
          <div className="flex items-center justify-between px-4 py-2 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-md bg-[#EEF4FF] text-[#1F2B6D] flex items-center justify-center">
                <Scan className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-bold text-slate-900 leading-tight">City Preview</p>
                <p className="text-[10px] text-slate-500 leading-tight">
                  Preview the selected location on the map.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 text-[11px] font-medium text-slate-600 bg-slate-50 border border-slate-200 px-2.5 py-1 rounded-md whitespace-nowrap">
                <MapPin className="w-3.5 h-3.5 text-[#1F2B6D]" />
                <span>
                  Center: {center.lat.toFixed(4)}, {center.lng.toFixed(4)}
                </span>
              </div>
              <button
                type="button"
                onClick={handleOpenGoogleMaps}
                className="text-[11px] font-semibold text-slate-700 hover:text-slate-900 bg-white hover:bg-slate-50 px-2.5 py-1 rounded-md border border-slate-200 flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer"
              >
                View on Map <ExternalLink className="w-3 h-3" />
              </button>
            </div>
          </div>
          <div className="px-4 py-2.5">
            <CityPreviewMap center={center} cityName={cityName} height="185px" zoom={11} />
          </div>
        </div>

        {/* Next Step */}
        <div className="bg-[#EEF4FF] border border-[#D0E0FC] rounded-xl px-4 py-2.5 flex items-center gap-2.5 shrink-0">
          <Info className="w-4 h-4 text-[#1F2B6D] shrink-0" />
          <p className="text-xs text-slate-600 leading-tight">
            <span className="font-bold text-[#1F2B6D]">Next Step </span>
            In the next step, you will set the Operating Area: where this city takes rides.
          </p>
        </div>

        {/* Selected Location Summary */}
        <div className="bg-white border border-slate-200 rounded-xl flex flex-col shrink-0 overflow-hidden">
          <div className="flex items-center gap-2 px-4 py-2 border-b border-slate-100 shrink-0">
            <FileText className="w-4 h-4 text-slate-500" />
            <h4 className="text-xs font-bold text-slate-800">Selected Location Summary</h4>
          </div>
          <div className="px-4 py-1.5">
            {[
              { label: 'Country', value: country || 'India' },
              { label: 'State / Union Territory', value: selectedStateObj?.name || '—' },
              { label: 'City', value: cityName || '—' },
              { label: 'City Code', value: cityCode || '—', mono: true },
              {
                label: 'Center Coordinates',
                value: `${center.lat.toFixed(4)}, ${center.lng.toFixed(4)}`,
                mono: true,
              },
              { label: 'Timezone', value: timezone },
              { label: 'Currency', value: currency === 'INR' ? 'INR — Indian Rupee (₹)' : currency },
            ].map(({ label, value, mono }) => (
              <div
                key={label}
                className="flex justify-between items-center py-1.5 border-b border-slate-50 last:border-0"
              >
                <span className="text-xs text-slate-500">{label}</span>
                <span
                  className={`text-xs font-semibold text-slate-800 text-right max-w-[56%] truncate ${mono ? 'font-mono' : ''}`}
                >
                  {value}
                </span>
              </div>
            ))}
            <div className="flex justify-between items-center py-1.5">
              <span className="text-xs text-slate-500">Status</span>
              <span
                className={`flex items-center gap-1.5 text-xs font-bold ${
                  isActive ? 'text-emerald-700' : 'text-rose-600'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    isActive ? 'bg-emerald-500' : 'bg-rose-500'
                  }`}
                />
                {isActive ? 'Active' : 'Inactive'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default Step1CityInformation
