import React, { useEffect, useState } from 'react'
import { AlertCircle, Percent, IndianRupee, Tag } from 'lucide-react'
import { FormModal } from '@/shared/components/executive'
import { CustomSelect } from '@/shared/components/ui/CustomSelect'
import DatePicker from '@/shared/components/ui/DatePicker'
import {
  combineDateAndTime,
  extractPromoApiError,
  splitIsoToDateTime,
} from './PromotionModals'
import type { DiscountType, Promotion, PromotionInput } from '../types'

const MODAL_INPUT_CLASS =
  'w-full h-10 px-3 border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1F2B6D]/20 focus:border-[#1F2B6D] shadow-2xs transition'

const MODAL_TEXTAREA_CLASS =
  'w-full p-3 border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100 placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1F2B6D]/20 focus:border-[#1F2B6D] shadow-2xs transition'

const PROMO_CODE_PATTERN = /^[A-Z0-9_-]{3,50}$/

export interface PromotionFormModalProps {
  isOpen: boolean
  editingPromotion: Promotion | null
  isLoadingPromotion?: boolean
  isErrorPromotion?: boolean
  onRetryPromotion?: () => void
  cities: Array<{ code: string; name: string; state?: string | null }>
  vehicleTypes: Array<{ id: string; code: string; name: string }>
  canWrite: boolean
  isSuperAdmin: boolean
  isPending: boolean
  onClose: () => void
  onSave: (payload: PromotionInput, editingId: string | null) => Promise<void>
}

export const PromotionFormModal: React.FC<PromotionFormModalProps> = ({
  isOpen,
  editingPromotion,
  isLoadingPromotion = false,
  isErrorPromotion = false,
  onRetryPromotion,
  cities,
  vehicleTypes,
  canWrite,
  isSuperAdmin,
  isPending,
  onClose,
  onSave,
}) => {
  const isEdit = Boolean(editingPromotion) || isLoadingPromotion || isErrorPromotion
  const canSubmitForm = editingPromotion ? isSuperAdmin : canWrite

  const [code, setCode] = useState('')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [discountType, setDiscountType] = useState<DiscountType>('PERCENT')
  const [discountValueStr, setDiscountValueStr] = useState('')
  const [maxDiscountStr, setMaxDiscountStr] = useState('')
  const [minFareStr, setMinFareStr] = useState('')
  const [usageLimitTotalStr, setUsageLimitTotalStr] = useState('')
  const [usageLimitPerUserStr, setUsageLimitPerUserStr] = useState('')
  const [applicableCity, setApplicableCity] = useState('')
  const [applicableVehicleTypeId, setApplicableVehicleTypeId] = useState('')
  const [limitEligibleRides, setLimitEligibleRides] = useState(false)
  const [maxEligibleRidesStr, setMaxEligibleRidesStr] = useState('')
  const [isActive, setIsActive] = useState(true)
  const [validFromDate, setValidFromDate] = useState('')
  const [validFromTime, setValidFromTime] = useState('00:00')
  const [validToDate, setValidToDate] = useState('')
  const [validToTime, setValidToTime] = useState('23:59')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  useEffect(() => {
    if (!isOpen) return
    setErrorMsg(null)
    if (editingPromotion) {
      const from = splitIsoToDateTime(editingPromotion.validFrom, '00:00')
      const to = splitIsoToDateTime(editingPromotion.validTo, '23:59')
      setCode(editingPromotion.code)
      setTitle(editingPromotion.title ?? '')
      setDescription(editingPromotion.description ?? '')
      setDiscountType(editingPromotion.discountType)
      setDiscountValueStr(String(editingPromotion.discountValue))
      setMaxDiscountStr(
        editingPromotion.maxDiscount != null ? String(editingPromotion.maxDiscount) : '',
      )
      setMinFareStr(editingPromotion.minFare > 0 ? String(editingPromotion.minFare) : '')
      setUsageLimitTotalStr(
        editingPromotion.usageLimitTotal != null
          ? String(editingPromotion.usageLimitTotal)
          : '',
      )
      setUsageLimitPerUserStr(
        editingPromotion.usageLimitPerUser != null
          ? String(editingPromotion.usageLimitPerUser)
          : '',
      )
      setApplicableCity(editingPromotion.applicableCity ?? '')
      setApplicableVehicleTypeId(editingPromotion.applicableVehicleTypeId ?? '')
      const existingLimit =
        editingPromotion.maxEligibleRides ?? (editingPromotion.firstRideOnly ? 1 : null)
      setLimitEligibleRides(existingLimit != null)
      setMaxEligibleRidesStr(existingLimit != null ? String(existingLimit) : '')
      setIsActive(editingPromotion.isActive)
      setValidFromDate(from.date)
      setValidFromTime(from.time)
      setValidToDate(to.date)
      setValidToTime(to.time)
    } else if (!isLoadingPromotion && !isErrorPromotion) {
      setCode('')
      setTitle('')
      setDescription('')
      setDiscountType('PERCENT')
      setDiscountValueStr('')
      setMaxDiscountStr('')
      setMinFareStr('')
      setUsageLimitTotalStr('')
      setUsageLimitPerUserStr('')
      setApplicableCity('')
      setApplicableVehicleTypeId('')
      setLimitEligibleRides(false)
      setMaxEligibleRidesStr('')
      setIsActive(true)
      setValidFromDate('')
      setValidFromTime('00:00')
      setValidToDate('')
      setValidToTime('23:59')
    }
  }, [isOpen, editingPromotion, isLoadingPromotion, isErrorPromotion])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)

    if (!canSubmitForm) {
      setErrorMsg(
        editingPromotion
          ? 'Only SuperAdmin (system_admin) can edit promotion rules after creation.'
          : 'You do not have permission to create promotions.',
      )
      return
    }

    const trimmedCode = code.trim().toUpperCase()
    if (editingPromotion && !trimmedCode) {
      setErrorMsg('Promo code is required.')
      return
    }
    if (trimmedCode && !PROMO_CODE_PATTERN.test(trimmedCode)) {
      setErrorMsg(
        'Coupon code must be 3–50 characters using letters, numbers, underscores, or hyphens.',
      )
      return
    }

    const numericDiscount = discountValueStr.trim() === '' ? NaN : Number(discountValueStr)
    const numericMaxDiscount = maxDiscountStr.trim() === '' ? null : Number(maxDiscountStr)
    if (!Number.isFinite(numericDiscount) || numericDiscount <= 0) {
      setErrorMsg('Discount value must be greater than zero.')
      return
    }
    if (discountType === 'PERCENT') {
      if (numericDiscount > 100) {
        setErrorMsg('Percentage discount cannot exceed 100%.')
        return
      }
      if (
        numericMaxDiscount == null ||
        !Number.isFinite(numericMaxDiscount) ||
        numericMaxDiscount <= 0
      ) {
        setErrorMsg('A percentage promotion requires a positive maximum discount cap.')
        return
      }
    }

    const numericMinFare = minFareStr.trim() === '' ? 0 : Number(minFareStr)
    if (!Number.isFinite(numericMinFare) || numericMinFare < 0) {
      setErrorMsg('Minimum ride fare cannot be negative.')
      return
    }

    let parsedMaxEligibleRides: number | null = null
    if (limitEligibleRides) {
      const parsed = maxEligibleRidesStr.trim() === '' ? NaN : Number(maxEligibleRidesStr)
      if (!Number.isInteger(parsed) || parsed < 1 || parsed > 1000) {
        setErrorMsg('Number of eligible rides must be a whole positive integer between 1 and 1000.')
        return
      }
      parsedMaxEligibleRides = parsed
    }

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

    if (usageLimitTotalStr.trim() !== '') {
      const totalParsed = Number(usageLimitTotalStr)
      if (!Number.isInteger(totalParsed) || totalParsed < 1) {
        setErrorMsg(
          'Total usage limit must be a positive whole number or left blank for unlimited.',
        )
        return
      }
    }

    if (usageLimitPerUserStr.trim() !== '') {
      const perUserParsed = Number(usageLimitPerUserStr)
      if (!Number.isInteger(perUserParsed) || perUserParsed < 1) {
        setErrorMsg(
          'Per-rider redemption limit must be a positive whole number or left blank for unlimited.',
        )
        return
      }
    }

    const payload: PromotionInput = {
      ...(trimmedCode ? { code: trimmedCode } : {}),
      title: title.trim() || null,
      description: description.trim() || null,
      discountType,
      discountValue: numericDiscount,
      maxDiscount: discountType === 'FIXED' ? null : numericMaxDiscount,
      minFare: numericMinFare,
      applicableCity: applicableCity || null,
      applicableVehicleTypeId: applicableVehicleTypeId || null,
      firstRideOnly: parsedMaxEligibleRides === 1,
      maxEligibleRides: parsedMaxEligibleRides,
      usageLimitTotal: usageLimitTotalStr.trim() === '' ? null : Number(usageLimitTotalStr),
      usageLimitPerUser:
        usageLimitPerUserStr.trim() === '' ? null : Number(usageLimitPerUserStr),
      validFrom: validFromIso,
      validTo: validToIso,
      isActive,
    }

    try {
      await onSave(payload, editingPromotion?.id ?? null)
    } catch (err) {
      setErrorMsg(extractPromoApiError(err, 'Could not save promotion configuration.'))
    }
  }

  const cityOptions = [
    { value: '', label: 'All cities' },
    ...cities
      .filter((c) => c.code !== 'GLOBAL')
      .map((c) => ({
        value: c.code,
        label: `${c.code} — ${c.name}`,
        description: c.state || undefined,
      })),
  ]

  const vehicleOptions = [
    { value: '', label: 'All vehicle types' },
    ...vehicleTypes.map((vt) => ({
      value: vt.id,
      label: `${vt.code} — ${vt.name}`,
    })),
  ]

  return (
    <FormModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass="max-w-3xl"
      icon={<Tag className="w-5 h-5" />}
      title={
        editingPromotion
          ? `Edit Promotion · ${editingPromotion.code}`
          : isEdit
            ? 'Edit Promotion Rule'
            : 'Create Promotion Rule'
      }
      subtitle="Configure discount rules, fare thresholds, redemption limits, and eligibility bounds."
      submitLabel={isPending ? 'Saving…' : editingPromotion ? 'Save Promotion' : 'Create Promotion'}
      isSubmitting={isPending}
      submitDisabled={!canSubmitForm || isLoadingPromotion || isErrorPromotion}
      onSubmit={(e) => void handleSubmit(e)}
    >
      {isLoadingPromotion ? (
        <div className="py-10 text-center text-xs font-semibold text-slate-500 animate-pulse">
          Loading promotion rule configuration…
        </div>
      ) : isErrorPromotion ? (
        <div className="p-6 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-center space-y-3">
          <p className="text-xs font-bold text-rose-700 dark:text-rose-300">
            Could not load promotion rule for editing.
          </p>
          {onRetryPromotion && (
            <button
              type="button"
              onClick={onRetryPromotion}
              className="px-4 py-1.5 rounded-lg bg-[#1F2B6D] text-white text-xs font-semibold cursor-pointer"
            >
              Retry
            </button>
          )}
        </div>
      ) : (
        <>
          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 font-semibold flex items-center gap-2 text-xs">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {Boolean(editingPromotion) && !isSuperAdmin && (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-xs text-amber-800 dark:text-amber-300 font-semibold">
              SuperAdmin (`system_admin`) permissions are required to edit promotion rules after creation.
            </div>
          )}

          {/* 1. Promotion Identity */}
          <div className="space-y-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#1F2B6D] dark:text-blue-400">
              1. Promotion Identity
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 block">
                  Coupon Code{' '}
                  {editingPromotion ? (
                    <span className="text-rose-500">*</span>
                  ) : (
                    <span className="text-slate-400 font-normal">(manual or blank = auto)</span>
                  )}
                </label>
                <input
                  placeholder="e.g. WELCOME30"
                  value={code}
                  required={Boolean(editingPromotion)}
                  maxLength={50}
                  onChange={(e) =>
                    setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))
                  }
                  className={`${MODAL_INPUT_CLASS} font-mono uppercase`}
                />
                <span className="text-[10.5px] text-slate-400 block">
                  3–50 characters: A–Z, 0–9, underscore, or hyphen.
                </span>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 block">
                  Promotion Title
                </label>
                <input
                  placeholder="e.g. Weekend 20% Off"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className={MODAL_INPUT_CLASS}
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 block">
                Terms / Rider Description
              </label>
              <textarea
                rows={2}
                placeholder="Shown to riders inside Coupons & Offers..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className={MODAL_TEXTAREA_CLASS}
              />
            </div>
          </div>

          {/* 2. Discount Benefit & Usage Limits */}
          <div className="border-t border-slate-100 dark:border-slate-800 pt-3.5 space-y-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#1F2B6D] dark:text-blue-400">
              2. Discount Rules &amp; Usage Caps
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {(['PERCENT', 'FIXED'] as DiscountType[]).map((dt) => {
                const selected = discountType === dt
                return (
                  <button
                    key={dt}
                    type="button"
                    onClick={() => {
                      setDiscountType(dt)
                      if (dt === 'FIXED') setMaxDiscountStr('')
                    }}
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
                        <IndianRupee className="w-4 h-4" />
                      )}
                    </div>
                    <div>
                      <p className="text-xs font-bold leading-tight">
                        {dt === 'PERCENT' ? 'Percentage Discount (%)' : 'Fixed Cash Discount (₹)'}
                      </p>
                      <p className="text-[10.5px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {dt === 'PERCENT'
                          ? 'Proportional fare reduction with max cap'
                          : 'Flat rupee amount subtracted from fare'}
                      </p>
                    </div>
                  </button>
                )
              })}
            </div>

            <div
              className={`grid grid-cols-1 ${
                discountType === 'PERCENT' ? 'sm:grid-cols-3' : 'sm:grid-cols-2'
              } gap-3`}
            >
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 block">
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
                    placeholder={discountType === 'PERCENT' ? 'e.g. 20' : 'e.g. 50'}
                    value={discountValueStr}
                    onChange={(e) => setDiscountValueStr(e.target.value)}
                    onWheel={(e) => e.currentTarget.blur()}
                    className={`${MODAL_INPUT_CLASS} pl-7 font-mono`}
                  />
                </div>
              </div>

              {discountType === 'PERCENT' && (
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 block">
                    Max Discount Cap (₹) <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-500 font-mono pointer-events-none">
                      ₹
                    </span>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      required
                      placeholder="e.g. 100"
                      value={maxDiscountStr}
                      onChange={(e) => setMaxDiscountStr(e.target.value)}
                      onWheel={(e) => e.currentTarget.blur()}
                      className={`${MODAL_INPUT_CLASS} pl-7 font-mono`}
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 block">
                  Minimum Ride Fare (₹)
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-500 font-mono pointer-events-none">
                    ₹
                  </span>
                  <input
                    type="number"
                    min={0}
                    placeholder="0"
                    value={minFareStr}
                    onChange={(e) => setMinFareStr(e.target.value)}
                    onWheel={(e) => e.currentTarget.blur()}
                    className={`${MODAL_INPUT_CLASS} pl-7 font-mono`}
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 block">
                  Total Usage Limit <span className="text-slate-400 font-normal">(blank = unlimited)</span>
                </label>
                <input
                  type="number"
                  min={1}
                  placeholder="Unlimited"
                  value={usageLimitTotalStr}
                  onChange={(e) => setUsageLimitTotalStr(e.target.value)}
                  onWheel={(e) => e.currentTarget.blur()}
                  className={`${MODAL_INPUT_CLASS} font-mono`}
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 block">
                  Per-Rider Limit <span className="text-slate-400 font-normal">(blank = unlimited)</span>
                </label>
                <input
                  type="number"
                  min={1}
                  placeholder="Unlimited"
                  value={usageLimitPerUserStr}
                  onChange={(e) => setUsageLimitPerUserStr(e.target.value)}
                  onWheel={(e) => e.currentTarget.blur()}
                  className={`${MODAL_INPUT_CLASS} font-mono`}
                />
              </div>
            </div>
          </div>

          {/* 3. City, Vehicle & Eligible Rides */}
          <div className="border-t border-slate-100 dark:border-slate-800 pt-3.5 space-y-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#1F2B6D] dark:text-blue-400">
              3. City, Vehicle &amp; Ride Eligibility
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <CustomSelect
                label="Eligible City"
                options={cityOptions}
                value={applicableCity}
                onChange={setApplicableCity}
                placeholder="All cities"
              />
              <CustomSelect
                label="Eligible Vehicle Category"
                options={vehicleOptions}
                value={applicableVehicleTypeId}
                onChange={setApplicableVehicleTypeId}
                placeholder="All vehicle types"
              />
            </div>

            <div className="border border-slate-200/90 dark:border-slate-800 rounded-xl p-3 bg-slate-50/50 dark:bg-slate-950/40 space-y-2.5">
              <label className="flex items-start gap-2.5 cursor-pointer select-none">
                <input
                  id="limit-eligible-rides-checkbox"
                  type="checkbox"
                  checked={limitEligibleRides}
                  onChange={(e) => {
                    const checked = e.target.checked
                    setLimitEligibleRides(checked)
                    if (!checked) setMaxEligibleRidesStr('')
                  }}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#1F2B6D] focus:ring-[#1F2B6D] cursor-pointer"
                />
                <div>
                  <span className="text-xs font-bold text-[#1F2B6D] dark:text-slate-100 block leading-tight">
                    Limit by Number of Eligible Rides
                  </span>
                  <span className="text-[11px] text-slate-400 mt-0.5 block">
                    Apply this promotion only to a rider&apos;s first N completed eligible rides.
                  </span>
                </div>
              </label>
              {limitEligibleRides && (
                <div className="pl-6 flex flex-col sm:flex-row sm:items-center gap-2">
                  <label
                    htmlFor="max-eligible-rides-input"
                    className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 shrink-0"
                  >
                    Number of Eligible Rides:
                  </label>
                  <input
                    id="max-eligible-rides-input"
                    type="number"
                    min={1}
                    max={1000}
                    step={1}
                    required
                    placeholder="e.g. 3"
                    value={maxEligibleRidesStr}
                    onChange={(e) => setMaxEligibleRidesStr(e.target.value)}
                    onWheel={(e) => e.currentTarget.blur()}
                    className={`${MODAL_INPUT_CLASS} sm:w-36 font-mono`}
                  />
                </div>
              )}
            </div>
          </div>

          {/* 4. Validity Window & Status */}
          <div className="border-t border-slate-100 dark:border-slate-800 pt-3.5 space-y-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#1F2B6D] dark:text-blue-400">
              4. Validity Window &amp; Status
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 block">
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
                    className={`${MODAL_INPUT_CLASS} dark:[color-scheme:dark] font-mono`}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 block">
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
                    className={`${MODAL_INPUT_CLASS} dark:[color-scheme:dark] font-mono`}
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40">
              <div>
                <span className="text-xs font-bold text-[#1F2B6D] dark:text-slate-100 block leading-tight">
                  Publish Status
                </span>
                <span className="text-[11px] text-slate-400 mt-0.5 block leading-tight">
                  {isActive
                    ? 'Active — eligible riders can apply this promo immediately.'
                    : 'Inactive — stored as draft until activated.'}
                </span>
              </div>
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
            </div>
          </div>
        </>
      )}
    </FormModal>
  )
}
