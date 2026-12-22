import React, { useState, useEffect, useMemo, useRef } from 'react'
import { X, Check, Loader2 } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { Step1CityInformation } from './Step1CityInformation'
import { Step2Boundary } from './Step2Boundary'
import { Step3ReviewCreate } from './Step3ReviewCreate'
import type { OfficialCityItem } from './officialCitiesCatalog'
import { generateCirclePolygon, type LatLngPoint } from './geoUtils'
import { useCities, useCity, useCitySetup, useCreateCity, useStates, useUpdateCity } from '../../hooks'
import { updateSurgeCap } from '../../api'
import { useAuthStore } from '@/store/auth.store'
import { hasPermission } from '@/infrastructure/permissions'
import type { CityDetail, CoverageMode } from '../../types'

/** The backend's MAX_SURGE_MULTIPLIER. A city cap can only lower it. */
const SURGE_CAP_LIMIT = 2
const DEFAULT_CENTER: LatLngPoint = { lat: 12.9716, lng: 77.5946 }
const FALLBACK_EDIT_CENTER: LatLngPoint = { lat: 20.5937, lng: 78.9629 }
const DEFAULT_OFFICIAL_CITY: OfficialCityItem = {
  code: 'BLR',
  name: 'Bengaluru',
  district: 'Bengaluru Urban',
  stateName: 'Karnataka',
  stateCode: 'KA',
  center: DEFAULT_CENTER,
}

export interface DuplicateCityMatch {
  id: string
  code: string
  name: string
  isActive: boolean
  matchBy: 'code' | 'name'
}

function parseDuplicateCityError(err: unknown): DuplicateCityMatch | null {
  const details = (err as { details?: Record<string, unknown> } | null)?.details
  if (
    !details ||
    typeof details.existingCityId !== 'string' ||
    typeof details.existingCityCode !== 'string' ||
    typeof details.existingCityName !== 'string' ||
    typeof details.isActive !== 'boolean'
  ) {
    return null
  }
  return {
    id: details.existingCityId,
    code: details.existingCityCode,
    name: details.existingCityName,
    isActive: details.isActive,
    matchBy: details.matchBy === 'name' ? 'name' : 'code',
  }
}

interface CreateCityModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess?: (city: CityDetail) => void
  onSelectExistingCity?: (city: { id: string; code: string; name: string; isActive: boolean }) => void
  cityId?: string
}

export const CreateCityModal: React.FC<CreateCityModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  onSelectExistingCity,
  cityId,
}) => {
  const isEdit = Boolean(cityId)
  const queryClient = useQueryClient()
  const { data: existingCities = [] } = useCities(false, { enabled: isOpen && !isEdit })
  const { data: cityData, isLoading: isLoadingCity } = useCity(cityId || '')
  const { data: citySetup } = useCitySetup(cityId || '')
  const { data: statesList = [] } = useStates({
    countryCode: 'IN',
    ...(isEdit ? {} : { activeOnly: true }),
  })
  const canSetSurgeCap = hasPermission(useAuthStore((s) => s.user), 'pricing:write')
  const createCityMutation = useCreateCity()
  const updateCityMutation = useUpdateCity()
  const hydratedKeyRef = useRef<string | null>(null)

  const [currentStep, setCurrentStep] = useState<1 | 2 | 3>(1)
  const [errorBanner, setErrorBanner] = useState<string | null>(null)
  const [serverDuplicateCity, setServerDuplicateCity] = useState<DuplicateCityMatch | null>(null)

  // Step 1: City Information
  const [country, setCountry] = useState('India')
  const [stateId, setStateId] = useState('')
  const [selectedStateCode, setSelectedStateCode] = useState('KA')
  const [cityName, setCityName] = useState('Bengaluru')
  const [cityCode, setCityCode] = useState('BLR')
  const [timezone, setTimezone] = useState('Asia/Kolkata')
  const [currency, setCurrency] = useState('INR')
  const [isActive, setIsActive] = useState(true)
  const [center, setCenter] = useState<LatLngPoint>(DEFAULT_CENTER)
  const [selectedOfficialCity, setSelectedOfficialCity] = useState<OfficialCityItem | null>(
    DEFAULT_OFFICIAL_CITY,
  )

  // Step 2: Boundary
  const [boundaryType, setBoundaryType] = useState<'official' | 'radius' | 'polygon'>('radius')
  const [radiusKm, setRadiusKm] = useState<number>(5)
  const [boundary, setBoundary] = useState<number[][][] | null>(() =>
    generateCirclePolygon(DEFAULT_CENTER, 5, 64),
  )
  const [isBoundaryValid, setIsBoundaryValid] = useState(true)
  const [coverageMode, setCoverageMode] = useState<CoverageMode>('WHOLE_CITY')
  const [surgeCap, setSurgeCap] = useState('2')

  const isGlobalCity = isEdit && (cityData?.code ?? cityCode).toUpperCase() === 'GLOBAL'

  // Reset transient state whenever modal closes or switches between create/edit targets.
  useEffect(() => {
    if (!isOpen) {
      hydratedKeyRef.current = null
      setCurrentStep(1)
      setErrorBanner(null)
      setServerDuplicateCity(null)
      return
    }
    setCurrentStep(1)
    setErrorBanner(null)
    setServerDuplicateCity(null)
    if (!isEdit && hydratedKeyRef.current !== '__new__') {
      setCountry('India')
      setStateId('')
      setSelectedStateCode('KA')
      setCityName('Bengaluru')
      setCityCode('BLR')
      setTimezone('Asia/Kolkata')
      setCurrency('INR')
      setIsActive(true)
      setCenter(DEFAULT_CENTER)
      setSelectedOfficialCity(DEFAULT_OFFICIAL_CITY)
      setBoundaryType('radius')
      setRadiusKm(5)
      setBoundary(generateCirclePolygon(DEFAULT_CENTER, 5, 64))
      setIsBoundaryValid(true)
      setCoverageMode('WHOLE_CITY')
      setSurgeCap(String(SURGE_CAP_LIMIT))
      hydratedKeyRef.current = '__new__'
    }
  }, [isOpen, isEdit, cityId])

  // In edit mode: populate fields once per opened city so background refetches do not
  // overwrite unsaved edits, and never retain Bengaluru's default polygon when boundary is null.
  useEffect(() => {
    if (!isOpen || !isEdit || !cityData || cityData.id !== cityId) return
    if (hydratedKeyRef.current === cityData.id) return

    setCityName(cityData.name)
    setCityCode(cityData.code)
    setCountry(cityData.country || 'India')
    setStateId(cityData.stateId ?? '')
    setTimezone(cityData.timezone || 'Asia/Kolkata')
    setCurrency(cityData.currency || 'INR')
    setIsActive(cityData.isActive)
    setSelectedOfficialCity(null)

    if (cityData.center) {
      setCenter({ lat: cityData.center.lat, lng: cityData.center.lng })
    } else {
      setCenter(FALLBACK_EDIT_CENTER)
    }

    if (cityData.boundary && cityData.boundary[0]?.length >= 3) {
      setBoundary(cityData.boundary)
      setBoundaryType('polygon')
      setIsBoundaryValid(true)
    } else {
      setBoundary(null)
      setBoundaryType('polygon')
      setIsBoundaryValid(cityData.code === 'GLOBAL' || !cityData.isActive)
    }
    setCoverageMode(cityData.coverageMode ?? 'WHOLE_CITY')
    setSurgeCap(String(cityData.maxSurgeMultiplier ?? SURGE_CAP_LIMIT))
    hydratedKeyRef.current = cityData.id
  }, [isOpen, isEdit, cityId, cityData])

  useEffect(() => {
    if (!isEdit) return
    if (!cityData?.stateId) {
      setSelectedStateCode('')
      return
    }
    const matchedState = statesList.find((s) => s.id === cityData.stateId)
    if (matchedState) setSelectedStateCode(matchedState.code)
  }, [isEdit, cityData?.stateId, statesList])

  // In create mode: Auto-select Karnataka & Bengaluru on initial mount
  useEffect(() => {
    if (isOpen && !isEdit && !stateId && statesList.length > 0) {
      const ka = statesList.find((s) => s.code === 'KA') || statesList[0]
      setStateId(ka.id)
      setSelectedStateCode(ka.code)
    }
  }, [isOpen, isEdit, statesList, stateId])

  const handleSelectOfficialCity = (item: OfficialCityItem) => {
    setSelectedOfficialCity(item)
    setCityName(item.name)
    setCityCode(item.code)
    setCenter(item.center)
    setBoundary(
      item.officialBoundary ?? generateCirclePolygon(item.center, radiusKm, 64),
    )
  }

  // Escape closes modal
  useEffect(() => {
    const isPending = createCityMutation.isPending || updateCityMutation.isPending
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isPending) onClose()
    }
    if (isOpen) {
      document.body.style.overflow = 'hidden'
      window.addEventListener('keydown', onKey)
    }
    return () => {
      document.body.style.overflow = 'unset'
      window.removeEventListener('keydown', onKey)
    }
  }, [isOpen, onClose, createCityMutation.isPending, updateCityMutation.isPending])

  // Clear stale 409 server conflict once the admin edits the city identity fields.
  useEffect(() => {
    setServerDuplicateCity(null)
  }, [cityCode, cityName, stateId])

  const duplicateMatch = useMemo<DuplicateCityMatch | null>(() => {
    if (!isOpen || isEdit) return null
    const normalizedCode = cityCode.trim().toUpperCase()
    const normalizedName = cityName.trim().toLowerCase()
    if (normalizedCode) {
      const byCode = existingCities.find((c) => c.code.toUpperCase() === normalizedCode)
      if (byCode) {
        return {
          id: byCode.id,
          code: byCode.code,
          name: byCode.name,
          isActive: byCode.isActive,
          matchBy: 'code',
        }
      }
    }
    if (normalizedName) {
      const byName = existingCities.find(
        (c) =>
          c.name.trim().toLowerCase() === normalizedName && (c.stateId ?? '') === (stateId || ''),
      )
      if (byName) {
        return {
          id: byName.id,
          code: byName.code,
          name: byName.name,
          isActive: byName.isActive,
          matchBy: 'name',
        }
      }
    }
    return null
  }, [isOpen, isEdit, cityCode, cityName, stateId, existingCities])

  if (!isOpen) return null

  const activeDuplicate = duplicateMatch ?? serverDuplicateCity
  const isPending = isEdit ? updateCityMutation.isPending : createCityMutation.isPending
  const canProceedStep1 = Boolean(cityName.trim() && cityCode.trim()) && !activeDuplicate
  const canSkipBoundary = isGlobalCity || (isEdit && !isActive && boundary === null)
  const canProceedStep2 = isBoundaryValid || canSkipBoundary
  const resolvedStateName =
    statesList.find((s) => s.id === stateId)?.name ??
    (isEdit ? cityData?.state : null) ??
    selectedStateCode

  const handleSubmit = async () => {
    setErrorBanner(null)
    setServerDuplicateCity(null)
    if (!isEdit && activeDuplicate) {
      setErrorBanner(
        activeDuplicate.isActive
          ? `City "${activeDuplicate.name}" (${activeDuplicate.code}) already exists and is currently Active.`
          : `City "${activeDuplicate.name}" (${activeDuplicate.code}) already exists and is currently Inactive. Edit or reactivate the existing city instead of creating a duplicate.`,
      )
      return
    }
    const cap = Number(surgeCap)
    if (canSetSurgeCap && !(cap >= 1 && cap <= SURGE_CAP_LIMIT)) {
      setErrorBanner(`The surge cap must be between 1.0x and ${SURGE_CAP_LIMIT.toFixed(1)}x.`)
      return
    }
    const targetCode = (isEdit ? cityData?.code ?? cityCode : cityCode).toUpperCase()
    const hasValidBoundary = Boolean(boundary?.[0] && boundary[0].length >= 3)
    const payload: Record<string, unknown> = isEdit
      ? {
          name: cityName.trim(),
          stateId: isGlobalCity ? null : stateId || null,
          timezone,
          currency,
          ...(isGlobalCity
            ? {}
            : {
                center: {
                  lat: Number(center.lat.toFixed(6)),
                  lng: Number(center.lng.toFixed(6)),
                },
                isActive,
                coverageMode,
                ...(hasValidBoundary ? { boundary } : {}),
              }),
        }
      : {
          code: targetCode,
          name: cityName.trim(),
          stateId: stateId || null,
          timezone,
          currency,
          center: { lat: Number(center.lat.toFixed(6)), lng: Number(center.lng.toFixed(6)) },
          ...(hasValidBoundary ? { boundary } : {}),
          isActive,
          coverageMode,
        }

    try {
      const result =
        isEdit && cityId
          ? ((await updateCityMutation.mutateAsync({ id: cityId, payload })) as unknown as CityDetail)
          : await createCityMutation.mutateAsync(payload)

      const savedCap = cityData?.maxSurgeMultiplier ?? SURGE_CAP_LIMIT
      if (canSetSurgeCap && cap !== savedCap) {
        try {
          await updateSurgeCap(targetCode, cap)
        } catch (capErr: unknown) {
          const reason = capErr instanceof Error ? capErr.message : 'unknown error'
          setErrorBanner(`The city was saved, but the surge cap was not saved: ${reason}`)
          return
        }
      }
      // Notify parent only after surge cap succeeds so parent close handlers cannot swallow cap errors.
      onSuccess?.(result)
      onClose()
    } catch (err: unknown) {
      const conflictCity = parseDuplicateCityError(err)
      if (conflictCity) {
        setServerDuplicateCity(conflictCity)
        void queryClient.invalidateQueries({ queryKey: ['geographic', 'cities'] })
      }
      const message =
        err instanceof Error
          ? err.message
          : (err as { response?: { data?: { message?: string } } })?.response?.data?.message ??
            (isEdit ? 'Failed to update city.' : 'Failed to create city.')
      setErrorBanner(message)
    }
  }

  /* ─── Stepper config ─────────────────────────────────────── */
  const steps = [
    { n: 1, label: 'City Information', sub: 'Select country, state & city' },
    { n: 2, label: 'Boundary', sub: 'Define coverage area' },
    {
      n: 3,
      label: isEdit ? 'Review & Update' : 'Review & Create',
      sub: isEdit ? 'Verify details & save changes' : 'Verify details & save',
    },
  ]

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      {/* backdrop */}
      <div
        className="fixed inset-0"
        onClick={() => {
          if (!isPending) onClose()
        }}
      />

      <div
        className="relative z-10 w-full max-w-6xl bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden"
        style={{ height: 'min(94dvh, 760px)' }}
      >
        {/* ── Header ───────────────────────────────────────────── */}
        <div className="shrink-0 flex items-start justify-between px-7 pt-4 pb-3 border-b border-slate-100 bg-white">
          <div className="flex items-start gap-3">
            <div className="w-1.5 h-6 bg-[#1F2B6D] rounded-full mt-0.5"></div>
            <div>
              <h2 className="text-xl font-bold text-[#1F2B6D]">
                {isEdit ? `Edit City: ${cityData?.name || cityName}` : 'Create City'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {isEdit
                  ? 'Update city details, center coordinates, and coverage boundary.'
                  : 'Add a new city using official data, radius or custom boundary.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isPending}
            onClick={onClose}
            className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-400 hover:text-slate-700 transition-colors mt-0.5 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* ── Stepper ──────────────────────────────────────────── */}
        <div className="shrink-0 px-7 py-2.5 border-b border-slate-100 bg-white">
          <div className="flex items-center gap-0">
            {steps.map((s, i) => {
              const done = currentStep > s.n
              const active = currentStep === s.n
              return (
                <React.Fragment key={s.n}>
                  <button
                    type="button"
                    onClick={() => {
                      if (s.n === 1) setCurrentStep(1)
                      else if (s.n === 2 && canProceedStep1) setCurrentStep(2)
                      else if (s.n === 3 && canProceedStep1 && canProceedStep2) setCurrentStep(3)
                    }}
                    className="flex items-center gap-2.5 shrink-0 cursor-pointer text-left"
                  >
                    <div
                      className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                        done || active
                          ? 'bg-[#1F2B6D] text-white shadow-xs'
                          : 'border border-slate-300 text-slate-500 bg-white'
                      }`}
                    >
                      {done ? <Check className="w-3.5 h-3.5 stroke-[2.5]" /> : s.n}
                    </div>
                    <div>
                      <p
                        className={`text-xs font-bold leading-tight ${
                          active ? 'text-slate-900' : 'text-slate-600'
                        }`}
                      >
                        {s.label}
                      </p>
                      <p className="text-[10.5px] text-slate-400 leading-tight">{s.sub}</p>
                    </div>
                  </button>
                  {i < steps.length - 1 && (
                    <div
                      className={`h-0.5 flex-1 mx-4 transition-colors ${
                        done ? 'bg-[#1F2B6D]' : 'bg-slate-200'
                      }`}
                    />
                  )}
                </React.Fragment>
              )
            })}
          </div>
        </div>

        {/* ── Error Banner ─────────────────────────────────────── */}
        {errorBanner && (
          <div
            role="alert"
            className="shrink-0 mx-7 mt-2 p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700 flex items-center justify-between gap-3"
          >
            <span>{errorBanner}</span>
            <div className="flex items-center gap-2 shrink-0">
              {serverDuplicateCity && onSelectExistingCity && (
                <button
                  type="button"
                  onClick={() => onSelectExistingCity(serverDuplicateCity)}
                  className="px-2.5 py-1 rounded-md bg-[#1F2B6D] hover:bg-[#182258] text-white text-[11px] font-bold cursor-pointer"
                >
                  {serverDuplicateCity.isActive
                    ? `Edit ${serverDuplicateCity.code}`
                    : `Edit & Reactivate ${serverDuplicateCity.code}`}
                </button>
              )}
              <button type="button" onClick={() => setErrorBanner(null)}>
                <X className="w-3.5 h-3.5 text-red-400" />
              </button>
            </div>
          </div>
        )}

        {/* ── Body: Swapped per Step ───────────────────────────── */}
        <div className="flex-1 min-h-0 px-7 py-3 bg-slate-50/60 overflow-y-auto flex flex-col">
          {isEdit && isLoadingCity ? (
            <div className="flex-1 flex flex-col items-center justify-center space-y-3 py-16">
              <Loader2 className="w-8 h-8 animate-spin text-[#1F2B6D]" />
              <p className="text-xs font-semibold text-slate-600">Loading city details from database...</p>
            </div>
          ) : (
            <>
              {currentStep === 1 && (
                <Step1CityInformation
                  isEdit={isEdit}
                  isGlobalCity={isGlobalCity}
                  savedIsActive={isEdit ? (cityData?.isActive ?? true) : null}
                  setupIssues={isEdit ? (citySetup?.issues ?? []) : []}
                  duplicateMatch={duplicateMatch}
                  onOpenExistingCity={
                    onSelectExistingCity && duplicateMatch
                      ? () => onSelectExistingCity(duplicateMatch)
                      : undefined
                  }
                  country={country}
                  setCountry={setCountry}
                  stateId={stateId}
                  setStateId={setStateId}
                  selectedStateCode={selectedStateCode}
                  setSelectedStateCode={setSelectedStateCode}
                  statesList={statesList}
                  cityName={cityName}
                  setCityName={setCityName}
                  cityCode={cityCode}
                  setCityCode={setCityCode}
                  timezone={timezone}
                  setTimezone={setTimezone}
                  currency={currency}
                  setCurrency={setCurrency}
                  isActive={isActive}
                  setIsActive={setIsActive}
                  center={center}
                  onSelectOfficialCity={handleSelectOfficialCity}
                />
              )}

              {currentStep === 2 && (
                <Step2Boundary
                  isGlobalCity={isGlobalCity}
                  cityName={cityName}
                  cityCode={cityCode}
                  stateName={resolvedStateName}
                  country={country}
                  center={center}
                  setCenter={setCenter}
                  boundaryType={boundaryType}
                  setBoundaryType={setBoundaryType}
                  radiusKm={radiusKm}
                  setRadiusKm={setRadiusKm}
                  boundary={boundary}
                  setBoundary={setBoundary}
                  selectedOfficialCity={selectedOfficialCity}
                  coverageMode={coverageMode}
                  setCoverageMode={setCoverageMode}
                  savedCoverageMode={isEdit ? cityData?.coverageMode ?? 'WHOLE_CITY' : null}
                  zonesCoveredPct={citySetup?.zonesCoveredPct ?? null}
                  surgeCap={canSetSurgeCap ? surgeCap : null}
                  setSurgeCap={setSurgeCap}
                  onValidationChange={setIsBoundaryValid}
                  onBack={() => setCurrentStep(1)}
                  onCancel={onClose}
                  onNext={() => setCurrentStep(3)}
                />
              )}

              {currentStep === 3 && (
                <Step3ReviewCreate
                  isEdit={isEdit}
                  isGlobalCity={isGlobalCity}
                  savedIsActive={isEdit ? (cityData?.isActive ?? true) : null}
                  country={country}
                  stateName={resolvedStateName}
                  cityName={cityName}
                  cityCode={cityCode}
                  timezone={timezone}
                  currency={currency}
                  isActive={isActive}
                  center={center}
                  boundaryType={boundaryType}
                  radiusKm={radiusKm}
                  boundary={boundary}
                  coverageMode={coverageMode}
                  surgeCap={canSetSurgeCap ? surgeCap : null}
                  isSubmitting={isPending}
                  onEditCityInfo={() => setCurrentStep(1)}
                  onEditBoundary={() => setCurrentStep(2)}
                  onBack={() => setCurrentStep(2)}
                  onCancel={onClose}
                  onSubmit={handleSubmit}
                />
              )}
            </>
          )}
        </div>

        {/* ── Footer Actions ───────────────────────────────────── */}
        <div className="shrink-0 flex items-center justify-between px-7 py-3 bg-white border-t border-slate-200">
          {/* Left: Back / Cancel */}
          {currentStep > 1 ? (
            <button
              type="button"
              onClick={() => setCurrentStep((p) => (p - 1) as 1 | 2)}
              className="flex items-center gap-1.5 px-5 py-2 border border-slate-200 hover:bg-slate-50 rounded-xl text-xs font-bold text-slate-700 transition-colors cursor-pointer"
            >
              ← Back
            </button>
          ) : (
            <button
              type="button"
              disabled={isPending}
              onClick={onClose}
              className="px-5 py-2 border border-slate-200 hover:bg-slate-50 rounded-xl text-xs font-bold text-slate-700 transition-colors cursor-pointer"
            >
              Cancel
            </button>
          )}

          {/* Right: Cancel + Primary action */}
          <div className="flex items-center gap-3">
            {currentStep > 1 && (
              <button
                type="button"
                disabled={isPending}
                onClick={onClose}
                className="px-5 py-2 border border-slate-200 hover:bg-slate-50 rounded-xl text-xs font-bold text-slate-700 transition-colors cursor-pointer"
              >
                Cancel
              </button>
            )}

            {currentStep === 1 && (
              <button
                type="button"
                disabled={!canProceedStep1}
                onClick={() => setCurrentStep(2)}
                className="px-6 py-2 bg-[#1F2B6D] hover:bg-[#182258] disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-xs transition-all cursor-pointer"
              >
                <span>Next: Define Boundary →</span>
              </button>
            )}

            {currentStep === 2 && (
              <button
                type="button"
                disabled={!canProceedStep2}
                onClick={() => setCurrentStep(3)}
                className="px-6 py-2 bg-[#1F2B6D] hover:bg-[#182258] disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-xs transition-all cursor-pointer"
              >
                <span>{isEdit ? 'Next: Review & Update →' : 'Next: Review & Create →'}</span>
              </button>
            )}

            {currentStep === 3 && (
              <button
                type="button"
                disabled={isPending}
                onClick={handleSubmit}
                className="px-6 py-2 bg-[#1F2B6D] hover:bg-[#182258] disabled:opacity-60 text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-xs transition-all cursor-pointer"
              >
                {isPending ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{isEdit ? 'Saving City...' : 'Creating City...'}</span>
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4 stroke-[2.5]" />
                    <span>{isEdit ? 'Save City' : 'Create City'}</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default CreateCityModal
