import React, { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Car,
  CheckCircle2,
  ChevronDown,
  Clock,
  DollarSign,
  Layers,
  MapPin,
  Percent,
  SlidersHorizontal,
  Sparkles,
  Tag,
} from 'lucide-react'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { Button } from '@/shared/components/ui/Button'
import DatePicker from '@/shared/components/ui/DatePicker'
import { SuccessModal } from '@/shared/components/SuccessModal'
import { api, API_ENDPOINTS } from '@/infrastructure/api'
import {
  combineDateAndTime,
  splitIsoToDateTime,
} from '../../components'
import { useCities, useCreatePromotion, usePromotion, useUpdatePromotion } from '../../hooks'
import type { DiscountType, PromotionInput } from '../../types'

const WIZARD_INPUT_CLASS =
  'w-full h-10 px-3 border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1F2B6D]/20 focus:border-[#1F2B6D] shadow-2xs transition'

const WIZARD_TEXTAREA_CLASS =
  'w-full p-3 border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100 placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1F2B6D]/20 focus:border-[#1F2B6D] shadow-2xs transition'

const DEFAULT_SAMPLE_FARE = 250

const defaultRange = () => {
  const start = new Date()
  const end = new Date(Date.now() + 30 * 86400000)
  return {
    start: splitIsoToDateTime(start.toISOString(), '00:00'),
    end: splitIsoToDateTime(end.toISOString(), '23:59'),
  }
}

export const PromotionFormPage: React.FC = () => {
  const { id } = useParams<{ id: string }>()
  const isEdit = Boolean(id)
  const navigate = useNavigate()

  const { data: existing, isLoading: isLoadingExisting } = usePromotion(id ?? '')
  const { data: cities } = useCities()
  const { data: vehicleTypes } = useQuery({
    queryKey: ['vehicle-types'],
    queryFn: async () => {
      const res = await api.get<{ data: Array<{ id: string; code: string; name: string }> }>(
        API_ENDPOINTS.vehicleTypes.list,
      )
      return res.data.data
    },
  })

  const create = useCreatePromotion()
  const update = useUpdatePromotion()

  const initialDates = defaultRange()
  const [code, setCode] = useState('')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [discountType, setDiscountType] = useState<DiscountType>('PERCENT')
  const [discountValue, setDiscountValue] = useState<number>(10)
  const [maxDiscountStr, setMaxDiscountStr] = useState<string>('50')
  const [minFare, setMinFare] = useState<number>(0)
  const [usageLimitTotalStr, setUsageLimitTotalStr] = useState<string>('1000')
  const [usageLimitPerUser, setUsageLimitPerUser] = useState<number>(1)
  const [applicableCity, setApplicableCity] = useState<string>('')
  const [applicableVehicleTypeId, setApplicableVehicleTypeId] = useState<string>('')
  const [firstRideOnly, setFirstRideOnly] = useState<boolean>(false)
  const [isActive, setIsActive] = useState<boolean>(true)
  const [validFromDate, setValidFromDate] = useState(initialDates.start.date)
  const [validFromTime, setValidFromTime] = useState(initialDates.start.time)
  const [validToDate, setValidToDate] = useState(initialDates.end.date)
  const [validToTime, setValidToTime] = useState(initialDates.end.time)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [savedCode, setSavedCode] = useState<string | null>(null)

  useEffect(() => {
    if (!existing) return
    const from = splitIsoToDateTime(existing.validFrom, '00:00')
    const to = splitIsoToDateTime(existing.validTo, '23:59')
    setCode(existing.code)
    setTitle(existing.title ?? '')
    setDescription(existing.description ?? '')
    setDiscountType(existing.discountType)
    setDiscountValue(existing.discountValue)
    setMaxDiscountStr(existing.maxDiscount != null ? String(existing.maxDiscount) : '')
    setMinFare(existing.minFare)
    setUsageLimitTotalStr(
      existing.usageLimitTotal != null ? String(existing.usageLimitTotal) : '',
    )
    setUsageLimitPerUser(existing.usageLimitPerUser)
    setApplicableCity(existing.applicableCity ?? '')
    setApplicableVehicleTypeId(existing.applicableVehicleTypeId ?? '')
    setFirstRideOnly(existing.firstRideOnly)
    setIsActive(existing.isActive)
    setValidFromDate(from.date)
    setValidFromTime(from.time)
    setValidToDate(to.date)
    setValidToTime(to.time)
  }, [existing])

  const resetForCreateAnother = () => {
    const fresh = defaultRange()
    setCode('')
    setTitle('')
    setDescription('')
    setDiscountType('PERCENT')
    setDiscountValue(10)
    setMaxDiscountStr('50')
    setMinFare(0)
    setUsageLimitTotalStr('1000')
    setUsageLimitPerUser(1)
    setApplicableCity('')
    setApplicableVehicleTypeId('')
    setFirstRideOnly(false)
    setIsActive(true)
    setValidFromDate(fresh.start.date)
    setValidFromTime(fresh.start.time)
    setValidToDate(fresh.end.date)
    setValidToTime(fresh.end.time)
    setErrorMsg(null)
    setSavedCode(null)
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)

    const validFromIso = combineDateAndTime(validFromDate, validFromTime)
    const validToIso = combineDateAndTime(validToDate, validToTime)
    if (!validFromIso || !validToIso) {
      setErrorMsg('Both valid start and end dates are required.')
      return
    }
    if (new Date(validToIso).getTime() <= new Date(validFromIso).getTime()) {
      setErrorMsg('End date/time must be after start date/time.')
      return
    }

    const payload: PromotionInput = {
      ...(isEdit ? { code } : {}),
      title: title.trim() || null,
      description: description.trim() || null,
      discountType,
      discountValue: Number(discountValue),
      maxDiscount: maxDiscountStr.trim() === '' ? null : Number(maxDiscountStr),
      minFare: Number(minFare) || 0,
      applicableCity: applicableCity || null,
      applicableVehicleTypeId: applicableVehicleTypeId || null,
      firstRideOnly,
      usageLimitTotal: usageLimitTotalStr.trim() === '' ? null : Number(usageLimitTotalStr),
      usageLimitPerUser: Number(usageLimitPerUser) || 1,
      validFrom: validFromIso,
      validTo: validToIso,
      isActive,
    }

    const onError = (err: unknown) => {
      const msg =
        (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error
          ?.message ??
        (err as Error)?.message ??
        'Could not save promotion configuration.'
      setErrorMsg(msg)
    }

    if (isEdit && id) {
      update.mutate(
        { id, updates: payload },
        {
          onSuccess: (updated) => setSavedCode(updated.code || code || 'Promotion'),
          onError,
        },
      )
    } else {
      create.mutate(payload, {
        onSuccess: (created) => setSavedCode(created.code || title || 'Promotion'),
        onError,
      })
    }
  }

  const pending = create.isPending || update.isPending

  // Live preview math matching Pricing Preview Cards
  const maxDiscountNum = maxDiscountStr.trim() === '' ? null : Number(maxDiscountStr)
  const rawSampleDiscount =
    discountType === 'PERCENT' ? (DEFAULT_SAMPLE_FARE * discountValue) / 100 : discountValue
  const appliedSampleDiscount = Math.min(
    DEFAULT_SAMPLE_FARE,
    maxDiscountNum != null && !Number.isNaN(maxDiscountNum)
      ? Math.min(rawSampleDiscount, maxDiscountNum)
      : rawSampleDiscount,
  )
  const sampleFinalFare = Math.max(0, DEFAULT_SAMPLE_FARE - appliedSampleDiscount)
  const selectedCityName =
    cities?.find((c) => c.code === applicableCity)?.name || applicableCity || 'All Cities'
  const selectedVehicleName =
    vehicleTypes?.find((vt) => vt.id === applicableVehicleTypeId)?.name || 'All Vehicles'

  return (
    <PageWrapper className="pt-1.5 sm:pt-2 pb-4 sm:pb-6 px-4 sm:px-6 max-w-screen-2xl mx-auto w-full text-left">
      {/* Header matching Pricing Create Forms */}
      <div className="flex items-center gap-3 mb-3 sm:mb-4">
        <button
          type="button"
          onClick={() => navigate('/promotions-management/promotions')}
          className="p-2 -ml-1 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
          title="Back to Promotions"
        >
          <ArrowLeft className="w-5 h-5 text-[#1F2B6D] dark:text-slate-200" strokeWidth={2.2} />
        </button>
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#1F2B6D] dark:text-white leading-tight">
            {isEdit ? `Edit Promotion${code ? ` · ${code}` : ''}` : 'Create Promotion Rule'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5 leading-tight">
            Configure discount values, minimum ride thresholds, redemption caps, and rider eligibility.
          </p>
        </div>
      </div>

      {isEdit && isLoadingExisting ? (
        <div className="p-12 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl text-center text-xs font-semibold text-slate-500 animate-pulse">
          Loading promotion rule configuration…
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3 sm:space-y-3.5 text-left">
          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2.5 text-xs sm:text-sm text-rose-800 dark:bg-rose-950/40 dark:border-rose-900/60 dark:text-rose-300">
              <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold block">Validation Error:</span>
                <p className="mt-0.5 leading-relaxed">{errorMsg}</p>
              </div>
            </div>
          )}

          {/* Main 2-Column Responsive Layout matching FareRuleWizardForm */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 lg:gap-4 items-start">
            {/* Left Column (8 Cols): 4 Configuration Cards */}
            <div className="lg:col-span-8 space-y-2.5 sm:space-y-3">
              {/* CARD 1: Promotion Identity */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-xl sm:rounded-2xl p-3.5 sm:p-4 shadow-sm space-y-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                    <Tag className="w-4 h-4 text-[#1F2B6D] dark:text-blue-400" strokeWidth={2} />
                  </div>
                  <div>
                    <h3 className="text-xs sm:text-sm font-bold text-[#1F2B6D] dark:text-white leading-tight">
                      1. Promotion Identity
                    </h3>
                    <p className="text-[11px] text-slate-400 dark:text-slate-400 mt-0.5 leading-tight">
                      {isEdit
                        ? 'Update display title and description for this promotion.'
                        : 'A unique promo code is auto-generated from your title upon creation.'}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-0.5">
                  {isEdit && (
                    <div className="space-y-1">
                      <label className="text-[11px] sm:text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                        Generated Coupon Code
                      </label>
                      <input
                        readOnly
                        value={code}
                        className={`${WIZARD_INPUT_CLASS} font-mono bg-slate-50 dark:bg-slate-800/60 opacity-80`}
                      />
                    </div>
                  )}

                  <div className={isEdit ? 'space-y-1' : 'space-y-1 md:col-span-2'}>
                    <label className="text-[11px] sm:text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                      Promotion Title
                    </label>
                    <input
                      placeholder="e.g. Monsoon Weekend 20% Off"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className={WIZARD_INPUT_CLASS}
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] sm:text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                    Terms / Rider Description
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Short copy explaining eligibility or offer details..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className={WIZARD_TEXTAREA_CLASS}
                  />
                </div>
              </div>

              {/* CARD 2: Discount Rules & Usage Caps */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-xl sm:rounded-2xl p-3.5 sm:p-4 shadow-sm space-y-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                    <SlidersHorizontal
                      className="w-4 h-4 text-[#1F2B6D] dark:text-blue-400"
                      strokeWidth={2}
                    />
                  </div>
                  <div>
                    <h3 className="text-xs sm:text-sm font-bold text-[#1F2B6D] dark:text-white leading-tight">
                      2. Discount Value &amp; Redemption Limits
                    </h3>
                    <p className="text-[11px] text-slate-400 dark:text-slate-400 mt-0.5 leading-tight">
                      Choose percentage or fixed ₹ discount, minimum fare floor, and usage limits.
                    </p>
                  </div>
                </div>

                {/* Discount Type Radio Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {(['PERCENT', 'FIXED'] as DiscountType[]).map((dt) => {
                    const selected = discountType === dt
                    return (
                      <button
                        key={dt}
                        type="button"
                        onClick={() => setDiscountType(dt)}
                        className={`p-3 rounded-xl border text-left flex items-center gap-3 transition cursor-pointer ${
                          selected
                            ? 'border-2 border-[#1F2B6D] bg-[#1F2B6D]/5 text-[#1F2B6D] dark:bg-[#1F2B6D]/15 dark:border-blue-400 dark:text-blue-300 shadow-2xs'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                            selected
                              ? 'bg-[#1F2B6D] text-white'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                          }`}
                        >
                          {dt === 'PERCENT' ? (
                            <Percent className="w-4 h-4" />
                          ) : (
                            <DollarSign className="w-4 h-4" />
                          )}
                        </div>
                        <div>
                          <p className="text-xs font-bold leading-tight">
                            {dt === 'PERCENT' ? 'Percentage Discount (%)' : 'Fixed Cash Discount (₹)'}
                          </p>
                          <p className="text-[10.5px] text-slate-500 dark:text-slate-400 mt-0.5">
                            {dt === 'PERCENT'
                              ? 'Proportional fare reduction up to optional cap'
                              : 'Flat rupee amount subtracted from fare'}
                          </p>
                        </div>
                      </button>
                    )
                  })}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-0.5">
                  <div className="space-y-1">
                    <label className="text-[11px] sm:text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                      Discount Value <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-500 font-mono pointer-events-none">
                        {discountType === 'PERCENT' ? '%' : '₹'}
                      </span>
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        required
                        value={discountValue}
                        onChange={(e) => setDiscountValue(Number(e.target.value))}
                        onWheel={(e) => e.currentTarget.blur()}
                        className={`${WIZARD_INPUT_CLASS} pl-7 font-mono`}
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] sm:text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                      Max Discount Cap (₹)
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-500 font-mono pointer-events-none">
                        ₹
                      </span>
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        placeholder="No cap"
                        value={maxDiscountStr}
                        onChange={(e) => setMaxDiscountStr(e.target.value)}
                        onWheel={(e) => e.currentTarget.blur()}
                        className={`${WIZARD_INPUT_CLASS} pl-7 font-mono`}
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] sm:text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                      Minimum Ride Fare (₹)
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-500 font-mono pointer-events-none">
                        ₹
                      </span>
                      <input
                        type="number"
                        min={0}
                        value={minFare}
                        onChange={(e) => setMinFare(Number(e.target.value))}
                        onWheel={(e) => e.currentTarget.blur()}
                        className={`${WIZARD_INPUT_CLASS} pl-7 font-mono`}
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] sm:text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                      Total Usage Limit <span className="text-slate-400 font-normal">(blank = unlimited)</span>
                    </label>
                    <input
                      type="number"
                      min={1}
                      placeholder="e.g. 1000"
                      value={usageLimitTotalStr}
                      onChange={(e) => setUsageLimitTotalStr(e.target.value)}
                      onWheel={(e) => e.currentTarget.blur()}
                      className={`${WIZARD_INPUT_CLASS} font-mono`}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] sm:text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                      Per-Rider Redemption Limit
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={usageLimitPerUser}
                      onChange={(e) => setUsageLimitPerUser(Number(e.target.value))}
                      onWheel={(e) => e.currentTarget.blur()}
                      className={`${WIZARD_INPUT_CLASS} font-mono`}
                    />
                  </div>
                </div>
              </div>

              {/* CARD 3: City & Vehicle Eligibility */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-xl sm:rounded-2xl p-3.5 sm:p-4 shadow-sm space-y-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                    <Layers className="w-4 h-4 text-[#1F2B6D] dark:text-blue-400" strokeWidth={2} />
                  </div>
                  <div>
                    <h3 className="text-xs sm:text-sm font-bold text-[#1F2B6D] dark:text-white leading-tight">
                      3. City &amp; Vehicle Eligibility
                    </h3>
                    <p className="text-[11px] text-slate-400 dark:text-slate-400 mt-0.5 leading-tight">
                      Optionally restrict redemptions by city code, vehicle class, or first-time riders.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-0.5">
                  <div className="space-y-1">
                    <label className="text-[11px] sm:text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                      Eligible City
                    </label>
                    <div className="relative">
                      <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
                        <MapPin className="h-4 w-4" />
                      </div>
                      <select
                        value={applicableCity}
                        onChange={(e) => setApplicableCity(e.target.value)}
                        className={`${WIZARD_INPUT_CLASS} pl-9 pr-8 appearance-none cursor-pointer`}
                      >
                        <option value="">All cities</option>
                        {(cities ?? [])
                          .filter((c) => c.code !== 'GLOBAL')
                          .map((c) => (
                            <option key={c.code} value={c.code}>
                              {c.code} — {c.name}
                              {c.state ? ` (${c.state})` : ''}
                            </option>
                          ))}
                      </select>
                      <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] sm:text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                      Eligible Vehicle Category
                    </label>
                    <div className="relative">
                      <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
                        <Car className="h-4 w-4" />
                      </div>
                      <select
                        value={applicableVehicleTypeId}
                        onChange={(e) => setApplicableVehicleTypeId(e.target.value)}
                        className={`${WIZARD_INPUT_CLASS} pl-9 pr-8 appearance-none cursor-pointer`}
                      >
                        <option value="">All vehicle types</option>
                        {(vehicleTypes ?? []).map((vt) => (
                          <option key={vt.id} value={vt.id}>
                            {vt.code} — {vt.name}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>
                </div>

                <div className="border border-slate-200/90 dark:border-slate-800 rounded-xl p-3 bg-slate-50/50 dark:bg-slate-950/40 flex items-center justify-between gap-3">
                  <div>
                    <span className="text-xs font-bold text-[#1F2B6D] dark:text-slate-100 block leading-tight">
                      First Ride Only Restriction
                    </span>
                    <span className="text-[11px] text-slate-400 mt-0.5 block">
                      Limit redemption to riders with zero completed platform trips.
                    </span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={firstRideOnly}
                    onClick={() => setFirstRideOnly(!firstRideOnly)}
                    className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full transition-colors duration-200 ease-in-out focus:outline-none ${
                      firstRideOnly ? 'bg-[#1F2B6D]' : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out mt-0.5 ml-0.5 ${
                        firstRideOnly ? 'translate-x-4' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* CARD 4: Validity Window & Status */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-xl sm:rounded-2xl p-3.5 sm:p-4 shadow-sm space-y-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                    <Calendar
                      className="w-4 h-4 text-[#1F2B6D] dark:text-blue-400"
                      strokeWidth={2}
                    />
                  </div>
                  <div>
                    <h3 className="text-xs sm:text-sm font-bold text-[#1F2B6D] dark:text-white leading-tight">
                      4. Validity Window &amp; Status
                    </h3>
                    <p className="text-[11px] text-slate-400 dark:text-slate-400 mt-0.5 leading-tight">
                      Set active promotion start/expiry timestamps and publish status.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-0.5">
                  <div className="space-y-1">
                    <label className="text-[11px] sm:text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                      Valid From <span className="text-rose-500">*</span>
                    </label>
                    <div className="grid grid-cols-[1fr_110px] gap-2">
                      <DatePicker
                        value={validFromDate}
                        onChange={setValidFromDate}
                        placeholder="Start date"
                        iconPosition="left"
                      />
                      <input
                        type="time"
                        value={validFromTime}
                        onChange={(e) => setValidFromTime(e.target.value)}
                        className={`${WIZARD_INPUT_CLASS} font-mono`}
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] sm:text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                      Valid To <span className="text-rose-500">*</span>
                    </label>
                    <div className="grid grid-cols-[1fr_110px] gap-2">
                      <DatePicker
                        value={validToDate}
                        onChange={setValidToDate}
                        placeholder="End date"
                        iconPosition="left"
                      />
                      <input
                        type="time"
                        value={validToTime}
                        onChange={(e) => setValidToTime(e.target.value)}
                        className={`${WIZARD_INPUT_CLASS} font-mono`}
                      />
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 pt-1 border-t border-slate-100 dark:border-slate-800">
                  <div>
                    <span className="text-xs font-bold text-[#1F2B6D] dark:text-slate-100 block">
                      Publish Status
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {isActive
                        ? 'Active — eligible riders can apply this promo immediately.'
                        : 'Inactive — stored as draft until activated.'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={isActive}
                      onClick={() => setIsActive(!isActive)}
                      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full transition-colors duration-200 ease-in-out focus:outline-none ${
                        isActive ? 'bg-[#1F2B6D]' : 'bg-slate-300 dark:bg-slate-700'
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out mt-0.5 ml-0.5 ${
                          isActive ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </button>
                    <span className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200">
                      {isActive ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column (4 Cols): Live Sample Fare Simulation & Quick Info */}
            <div className="lg:col-span-4 space-y-2.5 sm:space-y-3">
              {/* 1. Promotion Preview Card */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-xl sm:rounded-2xl p-3.5 sm:p-4 shadow-sm space-y-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                    <Sparkles
                      className="w-4 h-4 text-[#1F2B6D] dark:text-blue-400"
                      strokeWidth={2}
                    />
                  </div>
                  <div>
                    <h3 className="text-xs sm:text-sm font-bold text-[#1F2B6D] dark:text-white leading-tight">
                      Discount Preview
                    </h3>
                    <p className="text-[11px] text-slate-400 dark:text-slate-400 mt-0.5 leading-tight">
                      Simulated effect on a ₹{DEFAULT_SAMPLE_FARE} sample ride fare.
                    </p>
                  </div>
                </div>

                <div className="w-full bg-[#1F2B6D] text-white text-xs sm:text-[13px] font-bold py-2 px-3 rounded-xl text-center shadow-xs tracking-wide">
                  {discountType === 'PERCENT'
                    ? `${discountValue || 0}% Off${maxDiscountNum != null ? ` (Up to ₹${maxDiscountNum})` : ''}`
                    : `Flat ₹${discountValue || 0} Off`}
                </div>

                <div className="grid grid-cols-3 gap-1.5 p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 text-center">
                  <div className="space-y-0.5">
                    <span className="block text-xs sm:text-sm font-extrabold text-[#1F2B6D] dark:text-white font-mono leading-tight">
                      ₹{appliedSampleDiscount.toFixed(0)}
                    </span>
                    <span className="block text-[10px] text-slate-500 font-medium">
                      Sample Savings
                    </span>
                  </div>
                  <div className="space-y-0.5 border-x border-slate-200/60 dark:border-slate-700/60">
                    <span className="block text-xs sm:text-sm font-extrabold text-[#1F2B6D] dark:text-white font-mono leading-tight">
                      ₹{minFare || 0}
                    </span>
                    <span className="block text-[10px] text-slate-500 font-medium">Min Fare</span>
                  </div>
                  <div className="space-y-0.5">
                    <span className="block text-xs sm:text-sm font-extrabold text-[#1F2B6D] dark:text-white font-mono leading-tight">
                      {usageLimitTotalStr.trim() || '∞'}
                    </span>
                    <span className="block text-[10px] text-slate-500 font-medium">Total Cap</span>
                  </div>
                </div>

                <div className="space-y-1.5 text-xs pt-0.5">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Sample Ride Quote</span>
                    <span className="font-mono font-bold text-slate-900 dark:text-white">
                      ₹{DEFAULT_SAMPLE_FARE.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Promo Deduction</span>
                    <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      -₹{appliedSampleDiscount.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 dark:text-slate-400">City / Vehicle</span>
                    <span className="font-semibold text-[#1F2B6D] dark:text-white text-right">
                      {selectedCityName} · {selectedVehicleName}
                    </span>
                  </div>
                </div>

                <div className="p-2.5 sm:p-3 rounded-xl bg-slate-100/90 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 flex items-center justify-between text-[#1F2B6D] dark:text-white">
                  <div>
                    <span className="text-xs sm:text-sm font-bold block">Net Rider Fare</span>
                    <span className="text-[10.5px] text-slate-500 dark:text-slate-400 font-normal">
                      After promo on ₹{DEFAULT_SAMPLE_FARE} trip
                    </span>
                  </div>
                  <span className="text-base sm:text-lg font-extrabold font-mono">
                    ₹{sampleFinalFare.toFixed(2)}
                  </span>
                </div>
              </div>

              {/* 2. Quick Info Card */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-xl sm:rounded-2xl p-3.5 sm:p-4 shadow-sm space-y-2.5">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                    <CheckCircle2
                      className="w-4 h-4 text-[#1F2B6D] dark:text-blue-400"
                      strokeWidth={2}
                    />
                  </div>
                  <h4 className="text-xs sm:text-sm font-bold text-[#1F2B6D] dark:text-white leading-tight">
                    Quick Info
                  </h4>
                </div>

                <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
                  <li className="flex items-start gap-2">
                    <Clock className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400 shrink-0 mt-0.5" />
                    <span className="leading-snug">
                      City eligibility checks use `City.code` from Geographic Management.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400 shrink-0 mt-0.5" />
                    <span className="leading-snug">
                      Pair promotions with Audience Segments inside Campaigns or Coupon Batches.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400 shrink-0 mt-0.5" />
                    <span className="leading-snug">
                      Usage and discount spend aggregate live under Promotions Reports.
                    </span>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          {/* Bottom Action Footer Bar */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200/80 dark:border-slate-800 mt-2.5 sm:mt-3">
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={() => navigate('/promotions-management/promotions')}
              className="text-xs sm:text-sm font-bold px-5 h-10 rounded-xl cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="md"
              loading={pending}
              disabled={pending}
              className="text-xs sm:text-sm font-bold px-7 h-10 rounded-xl shadow-sm cursor-pointer bg-[#1F2B6D] hover:bg-[#182255] text-white"
            >
              {pending ? 'Saving...' : isEdit ? 'Save Promotion' : 'Create Promotion'}
            </Button>
          </div>
        </form>
      )}

      <SuccessModal
        isOpen={Boolean(savedCode)}
        onClose={() => navigate('/promotions-management/promotions')}
        onPrimaryAction={() => navigate('/promotions-management/promotions')}
        onSecondaryAction={!isEdit ? resetForCreateAnother : undefined}
        title={isEdit ? 'Promotion Updated' : 'Promotion Created'}
        message={`Promotion "${savedCode ?? ''}" has been saved and ${isActive ? 'activated' : 'stored as inactive'}.`}
        primaryButtonText="Back to Promotions"
        secondaryButtonText={!isEdit ? 'Create Another Promotion' : undefined}
      />
    </PageWrapper>
  )
}

export default PromotionFormPage
