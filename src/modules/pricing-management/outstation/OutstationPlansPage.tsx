import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  ArrowRight,
  Calculator,
  Car,
  CheckCircle2,
  Clock,
  Compass,
  Copy,
  DollarSign,
  Eye,
  Info,
  Layers,
  MapPin,
  PauseCircle,
  Pencil,
  Plus,
  Receipt,
  ToggleLeft,
  ToggleRight,
  Trash2,
} from 'lucide-react'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { ActionDropdown, type DropdownAction } from '@/modules/driver-management/components/ActionDropdown'
import { useVehicleTypes, vehicleTypeLabel } from '@/modules/geographic-management/hooks/useVehicleTypes'
import { ConfirmationModal } from '@/shared/components/ConfirmationModal'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import {
  EXECUTIVE_INPUT_CLASS,
  EXECUTIVE_OUTLINE_BTN_CLASS,
  EXECUTIVE_PAGE_WRAPPER_CLASS,
  EXECUTIVE_PRIMARY_BTN_CLASS,
  ExecutiveFilterBar,
  ExecutiveFilterSelect,
  ExecutivePageHeader,
  ExecutiveSearchInput,
  FormModal,
  PillTabs,
  SectionCard,
  formatExecutiveTimestamp,
  type ExecutiveTabItem,
} from '@/shared/components/executive'
import { useToast } from '@/shared/context/toast'
import { hasPermission } from '@/infrastructure/permissions'
import { useAuthStore } from '@/store/auth.store'
import { getCities, getServiceZones } from '../api'
import {
  DetailsKpiCard,
  DetailsSpecList,
  DetailsSpecRow,
  PricingDetailsModal,
} from '../components/PricingDetailsModal'
import { PricingMetricCard } from '../components/PricingMetricCard'
import { PricingSuccessModal } from '../components/PricingSuccessModal'
import type { CityOption, ServiceZoneOption } from '../fare-rules/types'
import {
  useCreateOutstationPlan,
  useDeleteOutstationPlan,
  useOutstationPlans,
  useUpdateOutstationPlan,
} from '../hooks'
import {
  estimateOutstationPreviewFare,
  formatOutstationModes,
  type CreateOutstationPlanInput,
  type OutstationPlanDto,
} from './types'

const QUICK_OUTSTATION_PRESETS = [
  {
    key: 'HATCHBACK',
    label: 'Hatchback Standard',
    codePrefix: 'OUT_MINI',
    nameSuffix: 'Intercity Mini',
    minTripDistanceKm: '30',
    minOneWayKm: '100',
    oneWayBaseFare: '299',
    oneWayPerKmRate: '13',
    oneWayReturnFactor: '1.3',
    oneWayDriverAllowance: '250',
    minDailyKm: '250',
    roundTripPerKmRate: '12',
    driverAllowancePerDay: '300',
    nightHaltAllowance: '250',
  },
  {
    key: 'SEDAN',
    label: 'Sedan Comfort',
    codePrefix: 'OUT_SEDAN',
    nameSuffix: 'Intercity Sedan',
    minTripDistanceKm: '30',
    minOneWayKm: '100',
    oneWayBaseFare: '399',
    oneWayPerKmRate: '15',
    oneWayReturnFactor: '1.35',
    oneWayDriverAllowance: '300',
    minDailyKm: '250',
    roundTripPerKmRate: '14',
    driverAllowancePerDay: '350',
    nightHaltAllowance: '300',
  },
  {
    key: 'SUV',
    label: 'SUV 7-Seater',
    codePrefix: 'OUT_SUV',
    nameSuffix: 'Intercity SUV',
    minTripDistanceKm: '30',
    minOneWayKm: '100',
    oneWayBaseFare: '599',
    oneWayPerKmRate: '20',
    oneWayReturnFactor: '1.4',
    oneWayDriverAllowance: '400',
    minDailyKm: '250',
    roundTripPerKmRate: '19',
    driverAllowancePerDay: '450',
    nightHaltAllowance: '350',
  },
] as const

interface PlanFormState {
  code: string
  name: string
  description: string
  originCityCode: string
  serviceZoneId: string
  destinationCityName: string
  vehicleTypeId: string
  displayOrder: string
  oneWayEnabled: boolean
  roundTripEnabled: boolean
  minTripDistanceKm: string
  minOneWayKm: string
  oneWayBaseFare: string
  oneWayPerKmRate: string
  oneWayReturnFactor: string
  oneWayDriverAllowance: string
  minDailyKm: string
  roundTripPerKmRate: string
  driverAllowancePerDay: string
  nightHaltAllowance: string
  freeWaitingMinutes: string
  waitingChargePerMinute: string
  waitingEnabled: boolean
  maxWaitingCharge: string
  bookingFee: string
  platformFeePct: string
  platformFeeFlat: string
  taxRatePct: string
  commissionRatePct: string
  tollIncluded: boolean
  statePermitNote: string
  isActive: boolean
}

const DEFAULT_FORM_STATE: PlanFormState = {
  code: 'OUT_SEDAN_GLOBAL',
  name: 'Intercity Sedan Standard',
  description: 'Verified intercity sedan rate plan for One-Way & Round-Trip bookings.',
  originCityCode: 'GLOBAL',
  serviceZoneId: '',
  destinationCityName: '',
  vehicleTypeId: '',
  displayOrder: '10',
  oneWayEnabled: true,
  roundTripEnabled: true,
  minTripDistanceKm: '30',
  minOneWayKm: '100',
  oneWayBaseFare: '399',
  oneWayPerKmRate: '15',
  oneWayReturnFactor: '1.35',
  oneWayDriverAllowance: '300',
  minDailyKm: '250',
  roundTripPerKmRate: '14',
  driverAllowancePerDay: '350',
  nightHaltAllowance: '300',
  freeWaitingMinutes: '15',
  waitingChargePerMinute: '2',
  waitingEnabled: true,
  maxWaitingCharge: '',
  bookingFee: '0',
  platformFeePct: '0',
  platformFeeFlat: '',
  taxRatePct: '',
  commissionRatePct: '',
  tollIncluded: false,
  statePermitNote: 'State border tax, highway tolls & parking actuals payable by rider unless included.',
  isActive: true,
}

type ConfirmAction =
  | { kind: 'delete'; plan: OutstationPlanDto }
  | { kind: 'toggle'; plan: OutstationPlanDto }

function extractErrorMessage(err: unknown): string {
  const maybe = err as {
    response?: { data?: { error?: { message?: string }; message?: string } }
    message?: string
  }
  return (
    maybe?.response?.data?.error?.message ??
    maybe?.response?.data?.message ??
    maybe?.message ??
    'Something went wrong while saving outstation settings.'
  )
}

function parseNonNeg(raw: string, fallback = 0): number {
  const trimmed = raw.trim()
  if (!trimmed) return fallback
  const n = Number(trimmed)
  return Number.isFinite(n) && n >= 0 ? n : NaN
}

function parseNullableRate(raw: string): number | null {
  const trimmed = raw.trim()
  if (!trimmed) return null
  const n = Number(trimmed)
  return Number.isFinite(n) ? n : NaN
}

export const OutstationPlansPage: React.FC = () => {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const canWrite = hasPermission(user, 'pricing:write')
  const { success: showSuccess, error: showError } = useToast()

  const [lastUpdated, setLastUpdated] = useState(() => formatExecutiveTimestamp())
  const [selectedCity, setSelectedCity] = useState<string>('ALL')
  const [selectedVehicle, setSelectedVehicle] = useState<string>('ALL')
  const [selectedStatus, setSelectedStatus] = useState<'all' | 'active' | 'inactive'>('all')
  const [searchQuery, setSearchQuery] = useState<string>('')
  const [appliedFilters, setAppliedFilters] = useState<{
    city: string
    vehicle: string
    status: 'all' | 'active' | 'inactive'
    search: string
  }>({ city: 'ALL', vehicle: 'ALL', status: 'all', search: '' })

  const [cities, setCities] = useState<CityOption[]>([])
  useEffect(() => {
    void getCities()
      .then(setCities)
      .catch(() => {})
  }, [])

  const { data: vehicleTypes = [] } = useVehicleTypes()

  // Fetch all plans for the city/vehicle/search scope so PillTabs accurately reflect All / Active / Inactive counts
  const { data, isLoading, isFetching, error: loadError, refetch } = useOutstationPlans({
    originCityCode: appliedFilters.city === 'ALL' ? undefined : appliedFilters.city,
    vehicleTypeId: appliedFilters.vehicle === 'ALL' ? undefined : appliedFilters.vehicle,
    status: 'all',
    search: appliedFilters.search.trim() || undefined,
  })

  const allPlans = data?.plans ?? []

  const filteredPlans = useMemo(() => {
    if (appliedFilters.status === 'active') return allPlans.filter((p) => p.isActive)
    if (appliedFilters.status === 'inactive') return allPlans.filter((p) => !p.isActive)
    return allPlans
  }, [allPlans, appliedFilters.status])

  const metrics = useMemo(() => {
    const totalPlans = allPlans.length
    const activePlans = allPlans.filter((p) => p.isActive).length
    const inactivePlans = totalPlans - activePlans
    const citiesCovered = Array.from(new Set(allPlans.map((p) => p.originCityCode))).filter(Boolean)
    const vehiclesCovered = Array.from(new Set(allPlans.map((p) => p.vehicleTypeCode))).filter(Boolean)
    const oneWaySupported = allPlans.filter((p) => p.oneWayEnabled).length
    const roundTripSupported = allPlans.filter((p) => p.roundTripEnabled).length
    const modeCount = (oneWaySupported > 0 ? 1 : 0) + (roundTripSupported > 0 ? 1 : 0)
    return {
      totalPlans,
      activePlans,
      inactivePlans,
      citiesCovered,
      vehiclesCovered,
      oneWaySupported,
      roundTripSupported,
      modeCount,
    }
  }, [allPlans])

  const createMut = useCreateOutstationPlan()
  const updateMut = useUpdateOutstationPlan()
  const deleteMut = useDeleteOutstationPlan()

  // Modal & detail state
  const [modalOpen, setModalOpen] = useState(false)
  const [editingPlan, setEditingPlan] = useState<OutstationPlanDto | null>(null)
  const [detailPlan, setDetailPlan] = useState<OutstationPlanDto | null>(null)
  const [simMode, setSimMode] = useState<'ONE_WAY' | 'ROUND_TRIP'>('ONE_WAY')
  const [simKmInput, setSimKmInput] = useState<string>('150')
  const [simDaysInput, setSimDaysInput] = useState<string>('2')
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null)
  const [successNotice, setSuccessNotice] = useState<{ title: string; message: string } | null>(null)

  const [form, setForm] = useState<PlanFormState>(DEFAULT_FORM_STATE)
  const [formZones, setFormZones] = useState<ServiceZoneOption[]>([])
  const [formError, setFormError] = useState<string | null>(null)

  useEffect(() => {
    if (!modalOpen || !form.originCityCode || form.originCityCode === 'GLOBAL') {
      setFormZones([])
      return
    }
    void getServiceZones(form.originCityCode)
      .then((rows) => setFormZones(rows))
      .catch(() => setFormZones([]))
  }, [modalOpen, form.originCityCode])

  const detailSimSubtotal = useMemo(() => {
    if (!detailPlan) return 0
    return estimateOutstationPreviewFare({
      tripMode: simMode,
      oneWayDistanceKm: Math.max(1, Number(simKmInput) || 150),
      billingDays: Math.max(1, Number(simDaysInput) || 1),
      minOneWayKm: detailPlan.minOneWayKm,
      oneWayBaseFare: detailPlan.oneWayBaseFare,
      oneWayPerKmRate: detailPlan.oneWayPerKmRate,
      oneWayReturnFactor: detailPlan.oneWayReturnFactor,
      oneWayDriverAllowance: detailPlan.oneWayDriverAllowance,
      minDailyKm: detailPlan.minDailyKm,
      roundTripPerKmRate: detailPlan.roundTripPerKmRate,
      driverAllowancePerDay: detailPlan.driverAllowancePerDay,
      nightHaltAllowance: detailPlan.nightHaltAllowance,
      bookingFee: detailPlan.bookingFee,
    })
  }, [detailPlan, simMode, simKmInput, simDaysInput])

  const previewSample = useMemo(() => {
    const minOneWayKm = Number(form.minOneWayKm) || 0
    const oneWayBaseFare = Number(form.oneWayBaseFare) || 0
    const oneWayPerKmRate = Number(form.oneWayPerKmRate) || 0
    const oneWayReturnFactor = Math.max(1, Number(form.oneWayReturnFactor) || 1)
    const oneWayDriverAllowance = Number(form.oneWayDriverAllowance) || 0
    const minDailyKm = Number(form.minDailyKm) || 250
    const roundTripPerKmRate = Number(form.roundTripPerKmRate) || 0
    const driverAllowancePerDay = Number(form.driverAllowancePerDay) || 0
    const nightHaltAllowance = Number(form.nightHaltAllowance) || 0
    const bookingFee = Number(form.bookingFee) || 0

    return {
      oneWay150Km: estimateOutstationPreviewFare({
        tripMode: 'ONE_WAY',
        oneWayDistanceKm: 150,
        billingDays: 1,
        minOneWayKm,
        oneWayBaseFare,
        oneWayPerKmRate,
        oneWayReturnFactor,
        oneWayDriverAllowance,
        minDailyKm,
        roundTripPerKmRate,
        driverAllowancePerDay,
        nightHaltAllowance,
        bookingFee,
      }),
      roundTrip2Day180Km: estimateOutstationPreviewFare({
        tripMode: 'ROUND_TRIP',
        oneWayDistanceKm: 180,
        billingDays: 2,
        minOneWayKm,
        oneWayBaseFare,
        oneWayPerKmRate,
        oneWayReturnFactor,
        oneWayDriverAllowance,
        minDailyKm,
        roundTripPerKmRate,
        driverAllowancePerDay,
        nightHaltAllowance,
        bookingFee,
      }),
    }
  }, [form])

  const handleRefresh = async () => {
    setLastUpdated(formatExecutiveTimestamp())
    await refetch()
  }

  const handleApplyFilters = () => {
    setAppliedFilters({
      city: selectedCity,
      vehicle: selectedVehicle,
      status: selectedStatus,
      search: searchQuery,
    })
  }

  const handleResetFilters = () => {
    setSelectedCity('ALL')
    setSelectedVehicle('ALL')
    setSelectedStatus('all')
    setSearchQuery('')
    setAppliedFilters({ city: 'ALL', vehicle: 'ALL', status: 'all', search: '' })
  }

  const updateField = <K extends keyof PlanFormState>(key: K, value: PlanFormState[K]) => {
    setForm((prev) => {
      if (key === 'originCityCode' && String(value).trim().toUpperCase() === 'GLOBAL') {
        return { ...prev, originCityCode: 'GLOBAL', serviceZoneId: '' }
      }
      return { ...prev, [key]: value }
    })
  }

  const openCreateModal = useCallback(() => {
    setEditingPlan(null)
    setForm({
      ...DEFAULT_FORM_STATE,
      originCityCode: appliedFilters.city !== 'ALL' ? appliedFilters.city : 'GLOBAL',
      vehicleTypeId: appliedFilters.vehicle !== 'ALL' ? appliedFilters.vehicle : vehicleTypes[0]?.id ?? '',
    })
    setFormError(null)
    setModalOpen(true)
  }, [appliedFilters.city, appliedFilters.vehicle, vehicleTypes])

  const openEditModal = useCallback((plan: OutstationPlanDto, cloneMode = false) => {
    setEditingPlan(cloneMode ? null : plan)
    setForm({
      code: cloneMode ? `${plan.code}_COPY` : plan.code,
      name: cloneMode ? `${plan.name} (Copy)` : plan.name,
      description: plan.description ?? '',
      originCityCode: plan.originCityCode,
      serviceZoneId: plan.serviceZoneId ?? '',
      destinationCityName: plan.destinationCityName ?? '',
      vehicleTypeId: plan.vehicleTypeId,
      displayOrder: String(plan.displayOrder),
      oneWayEnabled: plan.oneWayEnabled,
      roundTripEnabled: plan.roundTripEnabled,
      minTripDistanceKm: String(plan.minTripDistanceKm),
      minOneWayKm: String(plan.minOneWayKm),
      oneWayBaseFare: String(plan.oneWayBaseFare),
      oneWayPerKmRate: String(plan.oneWayPerKmRate),
      oneWayReturnFactor: String(plan.oneWayReturnFactor),
      oneWayDriverAllowance: String(plan.oneWayDriverAllowance),
      minDailyKm: String(plan.minDailyKm),
      roundTripPerKmRate: String(plan.roundTripPerKmRate),
      driverAllowancePerDay: String(plan.driverAllowancePerDay),
      nightHaltAllowance: String(plan.nightHaltAllowance),
      freeWaitingMinutes: String(plan.freeWaitingMinutes),
      waitingChargePerMinute: String(plan.waitingChargePerMinute),
      waitingEnabled: plan.waitingEnabled !== false,
      maxWaitingCharge: plan.maxWaitingCharge != null ? String(plan.maxWaitingCharge) : '',
      bookingFee: String(plan.bookingFee),
      platformFeePct: String(plan.platformFeePct),
      platformFeeFlat: plan.platformFeeFlat != null ? String(plan.platformFeeFlat) : '',
      taxRatePct: plan.taxRatePct != null ? String(plan.taxRatePct) : '',
      commissionRatePct: plan.commissionRatePct != null ? String(plan.commissionRatePct) : '',
      tollIncluded: plan.tollIncluded,
      statePermitNote: plan.statePermitNote ?? '',
      isActive: plan.isActive,
    })
    setFormError(null)
    setModalOpen(true)
  }, [])

  const applyPreset = (preset: (typeof QUICK_OUTSTATION_PRESETS)[number]) => {
    const cityTag = (form.originCityCode || 'GLOBAL').trim().toUpperCase()
    setForm((prev) => ({
      ...prev,
      code: `${preset.codePrefix}_${cityTag}`,
      name: `${preset.nameSuffix}${cityTag !== 'GLOBAL' ? ` (${cityTag})` : ''}`,
      minTripDistanceKm: preset.minTripDistanceKm,
      minOneWayKm: preset.minOneWayKm,
      oneWayBaseFare: preset.oneWayBaseFare,
      oneWayPerKmRate: preset.oneWayPerKmRate,
      oneWayReturnFactor: preset.oneWayReturnFactor,
      oneWayDriverAllowance: preset.oneWayDriverAllowance,
      minDailyKm: preset.minDailyKm,
      roundTripPerKmRate: preset.roundTripPerKmRate,
      driverAllowancePerDay: preset.driverAllowancePerDay,
      nightHaltAllowance: preset.nightHaltAllowance,
    }))
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)

    const code = form.code.trim().toUpperCase()
    const name = form.name.trim()
    const originCityCode = form.originCityCode.trim().toUpperCase() || 'GLOBAL'

    if (!code || !/^[A-Za-z0-9_-]{2,50}$/.test(code)) {
      setFormError('Plan code must be 2-50 characters using letters, numbers, underscores, or hyphens.')
      return
    }
    if (!name || name.length < 2) {
      setFormError('Display name is required.')
      return
    }
    if (!form.vehicleTypeId) {
      setFormError('Please select a vehicle category.')
      return
    }
    if (!form.oneWayEnabled && !form.roundTripEnabled) {
      setFormError('Enable at least One-Way or Round-Trip on the outstation plan.')
      return
    }
    if (originCityCode === 'GLOBAL' && form.serviceZoneId) {
      setFormError('Zone-scoped plans require a specific origin city (not GLOBAL).')
      return
    }

    const minTripDistanceKm = Number(form.minTripDistanceKm)
    const minDailyKm = Number(form.minDailyKm)
    const oneWayReturnFactor = Number(form.oneWayReturnFactor)
    const displayOrder = Number(form.displayOrder || '0')
    const freeWaitingMinutes = Number(form.freeWaitingMinutes === '' ? '15' : form.freeWaitingMinutes)
    const waitingChargeRaw = Number(form.waitingChargePerMinute === '' ? '0' : form.waitingChargePerMinute)
    const maxWaitingCharge =
      form.maxWaitingCharge.trim() !== '' ? Number(form.maxWaitingCharge) : null
    if (
      !Number.isInteger(freeWaitingMinutes) ||
      freeWaitingMinutes < 0 ||
      freeWaitingMinutes > 180 ||
      !Number.isFinite(waitingChargeRaw) ||
      waitingChargeRaw < 0 ||
      waitingChargeRaw > 1000 ||
      (maxWaitingCharge !== null &&
        (!Number.isFinite(maxWaitingCharge) || maxWaitingCharge < 0 || maxWaitingCharge > 50_000))
    ) {
      setFormError(
        'Free waiting must be 0–180 min, waiting rate ₹0–₹1000/min, and optional max waiting cap ₹0–₹50,000.',
      )
      return
    }

    if (!Number.isFinite(minTripDistanceKm) || minTripDistanceKm <= 0 || minTripDistanceKm > 2000) {
      setFormError('Minimum outstation trip distance must be between 1 and 2000 km.')
      return
    }
    if (!Number.isFinite(minDailyKm) || minDailyKm <= 0 || minDailyKm > 2000) {
      setFormError('Minimum daily billing distance (minDailyKm) must be between 1 and 2000 km.')
      return
    }
    if (!Number.isFinite(oneWayReturnFactor) || oneWayReturnFactor < 1 || oneWayReturnFactor > 3) {
      setFormError('One-way return factor must be between 1.0 and 3.0.')
      return
    }

    const numericFields = {
      minOneWayKm: parseNonNeg(form.minOneWayKm, 100),
      oneWayBaseFare: parseNonNeg(form.oneWayBaseFare, 0),
      oneWayPerKmRate: parseNonNeg(form.oneWayPerKmRate),
      oneWayDriverAllowance: parseNonNeg(form.oneWayDriverAllowance, 0),
      roundTripPerKmRate: parseNonNeg(form.roundTripPerKmRate),
      driverAllowancePerDay: parseNonNeg(form.driverAllowancePerDay, 300),
      nightHaltAllowance: parseNonNeg(form.nightHaltAllowance, 250),
      waitingChargePerMinute: parseNonNeg(form.waitingChargePerMinute, 2),
      bookingFee: parseNonNeg(form.bookingFee, 0),
      platformFeePct: parseNonNeg(form.platformFeePct, 0),
    }
    if (
      Object.values(numericFields).some((v) => !Number.isFinite(v)) ||
      !Number.isFinite(Number(form.oneWayPerKmRate)) ||
      !Number.isFinite(Number(form.roundTripPerKmRate))
    ) {
      setFormError('All fare rates and allowances must be valid non-negative numbers.')
      return
    }

    const platformFeeFlat = parseNullableRate(form.platformFeeFlat)
    const taxRatePct = parseNullableRate(form.taxRatePct)
    const commissionRatePct = parseNullableRate(form.commissionRatePct)
    if (
      (platformFeeFlat !== null && (!Number.isFinite(platformFeeFlat) || platformFeeFlat < 0)) ||
      (taxRatePct !== null && (!Number.isFinite(taxRatePct) || taxRatePct < 0 || taxRatePct > 100)) ||
      (commissionRatePct !== null &&
        (!Number.isFinite(commissionRatePct) || commissionRatePct < 0 || commissionRatePct > 100))
    ) {
      setFormError('Optional tax, commission, and flat platform fee overrides must be within valid bounds.')
      return
    }

    const payload: CreateOutstationPlanInput = {
      code,
      name,
      description: form.description.trim() || null,
      originCityCode,
      serviceZoneId: originCityCode === 'GLOBAL' ? null : form.serviceZoneId || null,
      destinationCityName: form.destinationCityName.trim() || null,
      vehicleTypeId: form.vehicleTypeId,
      displayOrder: Number.isInteger(displayOrder) && displayOrder >= 0 ? displayOrder : 0,
      oneWayEnabled: form.oneWayEnabled,
      roundTripEnabled: form.roundTripEnabled,
      minTripDistanceKm,
      minOneWayKm: numericFields.minOneWayKm,
      oneWayBaseFare: numericFields.oneWayBaseFare,
      oneWayPerKmRate: numericFields.oneWayPerKmRate,
      oneWayReturnFactor,
      oneWayDriverAllowance: numericFields.oneWayDriverAllowance,
      minDailyKm,
      roundTripPerKmRate: numericFields.roundTripPerKmRate,
      driverAllowancePerDay: numericFields.driverAllowancePerDay,
      nightHaltAllowance: numericFields.nightHaltAllowance,
      freeWaitingMinutes,
      waitingChargePerMinute: waitingChargeRaw,
      waitingEnabled: form.waitingEnabled,
      maxWaitingCharge,
      bookingFee: numericFields.bookingFee,
      platformFeePct: numericFields.platformFeePct,
      platformFeeFlat,
      taxRatePct,
      commissionRatePct,
      tollIncluded: form.tollIncluded,
      statePermitNote: form.statePermitNote.trim() || null,
      isActive: form.isActive,
    }

    try {
      if (editingPlan) {
        await updateMut.mutateAsync({ id: editingPlan.id, updates: payload })
        setSuccessNotice({
          title: 'Outstation Plan Updated',
          message: `Updated outstation plan '${code}' and broadcast catalog changes to riders.`,
        })
      } else {
        await createMut.mutateAsync(payload)
        setSuccessNotice({
          title: 'Outstation Plan Created',
          message: `Created outstation plan '${code}' and synced customer catalog in real time.`,
        })
      }
      setModalOpen(false)
    } catch (err) {
      setFormError(extractErrorMessage(err))
    }
  }

  const handleConfirmAction = async () => {
    if (!confirmAction || !canWrite) return
    const target = confirmAction
    try {
      if (target.kind === 'delete') {
        await deleteMut.mutateAsync(target.plan.id)
        showSuccess('Plan Deleted', `Outstation plan '${target.plan.code}' was deleted.`)
      } else {
        await updateMut.mutateAsync({
          id: target.plan.id,
          updates: { isActive: !target.plan.isActive },
        })
        showSuccess(
          target.plan.isActive ? 'Plan Deactivated' : 'Plan Activated',
          `Outstation plan '${target.plan.code}' is now ${!target.plan.isActive ? 'active' : 'inactive'}.`,
        )
      }
      setConfirmAction(null)
    } catch (err) {
      showError('Action Failed', extractErrorMessage(err))
      setConfirmAction(null)
    }
  }

  const enrichedPlans = useMemo(
    () => filteredPlans.map((p, idx) => ({ ...p, rowIndex: idx + 1 })),
    [filteredPlans],
  )

  const columns: DataTableColumn<OutstationPlanDto & { rowIndex: number }>[] = useMemo(
    () => [
      {
        key: 'rowIndex',
        label: '#',
        width: '48px',
        align: 'center',
        render: (v: number) => (
          <span className="font-semibold text-slate-500 dark:text-slate-400 text-xs">{v}</span>
        ),
      },
      {
        key: 'name',
        label: 'Plan & Corridor',
        sortable: true,
        align: 'left',
        render: (_: unknown, row: OutstationPlanDto) => (
          <div className="whitespace-nowrap">
            <div className="font-bold text-slate-900 dark:text-white text-xs">{row.name}</div>
            <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="font-mono">{row.code}</span>
              <span>•</span>
              <span className="inline-flex items-center gap-1 font-semibold text-[#1F2B6D] dark:text-blue-300">
                {row.originCityCode}
                <ArrowRight className="w-3 h-3" />
                {row.destinationCityName || 'Any Intercity'}
              </span>
              {row.serviceZoneName && (
                <span className="px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/40 text-[#1F2B6D] dark:text-blue-300 text-[10px] font-bold">
                  {row.serviceZoneName}
                </span>
              )}
            </div>
          </div>
        ),
      },
      {
        key: 'vehicleTypeName',
        label: 'Vehicle Category',
        sortable: true,
        align: 'left',
        render: (_: unknown, row: OutstationPlanDto) => (
          <div className="flex items-center gap-2 whitespace-nowrap">
            <div className="px-1.5 h-6 rounded bg-[#1F2B6D] flex items-center justify-center text-white text-[10px] font-bold shrink-0">
              {row.vehicleTypeCode}
            </div>
            <div>
              <span className="font-bold text-slate-800 dark:text-white text-xs">
                {row.vehicleTypeName}
              </span>
              <p className="text-[11px] text-slate-500">Min {row.minTripDistanceKm} km route</p>
            </div>
          </div>
        ),
      },
      {
        key: 'oneWayEnabled',
        label: 'One-Way Tariff',
        sortable: true,
        align: 'left',
        render: (_: unknown, row: OutstationPlanDto) =>
          row.oneWayEnabled ? (
            <div className="whitespace-nowrap text-xs">
              <span className="font-bold text-[#1F2B6D] dark:text-white">
                ₹{row.oneWayPerKmRate}/km
              </span>
              {row.oneWayReturnFactor > 1 && (
                <span className="text-[11px] font-semibold text-slate-500 ml-1">
                  ({row.oneWayReturnFactor}x)
                </span>
              )}
              <p className="text-[11px] text-slate-500">
                Base ₹{row.oneWayBaseFare} • Min {row.minOneWayKm} km • Bata ₹{row.oneWayDriverAllowance}
              </p>
            </div>
          ) : (
            <span className="text-[11px] font-semibold text-slate-400 whitespace-nowrap">Disabled</span>
          ),
      },
      {
        key: 'roundTripEnabled',
        label: 'Round-Trip Tariff',
        sortable: true,
        align: 'left',
        render: (_: unknown, row: OutstationPlanDto) =>
          row.roundTripEnabled ? (
            <div className="whitespace-nowrap text-xs">
              <span className="font-bold text-[#1F2B6D] dark:text-white">
                ₹{row.roundTripPerKmRate}/km
              </span>
              <span className="text-[11px] text-slate-500 ml-1">(Min {row.minDailyKm} km/d)</span>
              <p className="text-[11px] text-slate-500">
                Bata ₹{row.driverAllowancePerDay}/d • Halt ₹{row.nightHaltAllowance}/n
              </p>
            </div>
          ) : (
            <span className="text-[11px] font-semibold text-slate-400 whitespace-nowrap">Disabled</span>
          ),
      },
      {
        key: 'tollIncluded',
        label: 'Policy & Tolls',
        align: 'center',
        render: (_: unknown, row: OutstationPlanDto) => (
          <div className="whitespace-nowrap">
            <span className="font-semibold text-[#1F2B6D] dark:text-blue-300 bg-blue-50 dark:bg-blue-950/40 px-2 py-0.5 rounded text-[11px]">
              {formatOutstationModes(row)}
            </span>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {row.tollIncluded ? 'Tolls included' : 'Tolls extra'}
            </p>
          </div>
        ),
      },
      {
        key: 'isActive',
        label: 'Status',
        sortable: true,
        align: 'center',
        render: (v: boolean) =>
          v ? (
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#E8FAF0] text-[#10B981] dark:bg-emerald-950/20 dark:text-emerald-400 whitespace-nowrap">
              Active
            </span>
          ) : (
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#FEE2E2] text-[#EF4444] dark:bg-rose-950/20 dark:text-rose-400 whitespace-nowrap">
              Inactive
            </span>
          ),
      },
      {
        key: 'actions',
        label: 'Actions',
        align: 'center',
        render: (_: unknown, row: OutstationPlanDto) => {
          const dropActions: DropdownAction[] = [
            {
              label: 'View Details',
              icon: <Eye className="w-4 h-4 text-[#1F2B6D] dark:text-blue-400" />,
              onClick: () => setDetailPlan(row),
            },
          ]

          if (canWrite) {
            dropActions.push({
              label: 'Edit Configuration',
              icon: <Pencil className="w-4 h-4 text-[#1F2B6D] dark:text-blue-400" />,
              onClick: () => openEditModal(row, false),
            })
            dropActions.push({
              label: 'Duplicate Plan',
              icon: <Copy className="w-4 h-4 text-[#1F2B6D] dark:text-blue-400" />,
              onClick: () => openEditModal(row, true),
            })
            dropActions.push({
              label: row.isActive ? 'Deactivate Plan' : 'Activate Plan',
              icon: row.isActive ? (
                <ToggleLeft className="w-4 h-4 text-[#1F2B6D] dark:text-blue-400" />
              ) : (
                <ToggleRight className="w-4 h-4 text-[#1F2B6D] dark:text-blue-400" />
              ),
              onClick: () => setConfirmAction({ kind: 'toggle', plan: row }),
            })
            dropActions.push({
              label: 'Delete Plan',
              icon: <Trash2 className="w-4 h-4 text-rose-500" />,
              onClick: () => setConfirmAction({ kind: 'delete', plan: row }),
              variant: 'danger',
            })
          }

          return (
            <div
              className="flex items-center justify-center gap-1.5"
              onClick={(e) => e.stopPropagation()}
            >
              {canWrite && (
                <>
                  <button
                    type="button"
                    onClick={() => openEditModal(row, false)}
                    title="Edit Configuration"
                    className="p-1 text-slate-500 hover:text-[#1F2B6D] dark:hover:text-slate-200 rounded hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditModal(row, true)}
                    title="Duplicate Plan"
                    className="p-1 text-slate-500 hover:text-[#1F2B6D] dark:hover:text-slate-200 rounded hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
              <ActionDropdown actions={dropActions} />
            </div>
          )
        },
      },
    ],
    [canWrite, openEditModal],
  )

  const statusTabs: ExecutiveTabItem[] = [
    { id: 'all', label: 'All Plans', count: metrics.totalPlans },
    { id: 'active', label: 'Active', count: metrics.activePlans },
    { id: 'inactive', label: 'Inactive', count: metrics.inactivePlans },
  ]

  const hasFilters = Boolean(
    selectedCity !== 'ALL' ||
      selectedVehicle !== 'ALL' ||
      selectedStatus !== 'all' ||
      searchQuery.trim() ||
      appliedFilters.city !== 'ALL' ||
      appliedFilters.vehicle !== 'ALL' ||
      appliedFilters.status !== 'all' ||
      appliedFilters.search.trim(),
  )

  const isSaving = createMut.isPending || updateMut.isPending

  return (
    <PageWrapper className={EXECUTIVE_PAGE_WRAPPER_CLASS}>
      {/* ─── 1. Executive Header (Matching FareRulesListPage & Geographic Management) ── */}
      <ExecutivePageHeader
        title="Outstation Intercity Plans"
        description="Configure One-Way & Round-Trip intercity rates, daily minimum km, driver bata, night halt, and corridors."
        backTo="/pricing-management/fare-rules"
        backTitle="Back to Fare Rules"
        lastUpdated={lastUpdated}
        onRefresh={() => void handleRefresh()}
        isRefreshing={isFetching}
        actions={
          <>
            <button
              type="button"
              onClick={() => navigate('/pricing-management/fare-rules')}
              className={EXECUTIVE_OUTLINE_BTN_CLASS}
            >
              <DollarSign className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
              <span>Fare Rules</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/pricing-management/rentals')}
              className={EXECUTIVE_OUTLINE_BTN_CLASS}
            >
              <Clock className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
              <span>Rental Packages</span>
            </button>
            {canWrite && (
              <button
                type="button"
                onClick={openCreateModal}
                className={EXECUTIVE_PRIMARY_BTN_CLASS}
              >
                <Plus className="w-4 h-4" />
                <span>Create Outstation Plan</span>
              </button>
            )}
          </>
        }
      />

      {/* ─── 2. Top 6 Metric Cards (Exact Geographic Management & Fare Rules Design) ─── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3.5 w-full min-w-0">
        <PricingMetricCard
          icon={<Compass className="w-5 h-5" />}
          value={metrics.totalPlans}
          label="Total Plans"
          sublabel={`${metrics.activePlans} active • ${metrics.inactivePlans} inactive`}
        />
        <PricingMetricCard
          icon={<CheckCircle2 className="w-5 h-5" />}
          value={metrics.activePlans}
          label="Active Plans"
          sublabel="Published intercity tariffs"
        />
        <PricingMetricCard
          icon={<PauseCircle className="w-5 h-5" />}
          value={metrics.inactivePlans}
          label="Inactive Plans"
          sublabel={metrics.inactivePlans > 0 ? 'Archived or paused' : 'No inactive plans'}
        />
        <PricingMetricCard
          icon={<MapPin className="w-5 h-5" />}
          value={metrics.citiesCovered.length}
          label="Origin Scopes"
          sublabel={metrics.citiesCovered.join(', ') || 'None yet'}
        />
        <PricingMetricCard
          icon={<Car className="w-5 h-5" />}
          value={metrics.vehiclesCovered.length}
          label="Vehicle Categories"
          sublabel={metrics.vehiclesCovered.join(', ') || 'None yet'}
        />
        <PricingMetricCard
          icon={<Layers className="w-5 h-5" />}
          value={metrics.modeCount}
          label="Trip Modes"
          badge={
            <span title="Supports One-Way and multi-day Round-Trip outstation rides" className="inline-flex items-center">
              <Info className="w-3.5 h-3.5 text-slate-400 cursor-pointer" />
            </span>
          }
          sublabel={`${metrics.oneWaySupported} one-way • ${metrics.roundTripSupported} round-trip`}
        />
      </div>

      {/* ─── 3. Filter Bar (Consistent PillTabs + ExecutiveFilterBar) ──────── */}
      <PillTabs
        tabs={statusTabs}
        activeTab={appliedFilters.status}
        onChange={(id) => {
          const next = id as 'all' | 'active' | 'inactive'
          setSelectedStatus(next)
          setAppliedFilters((prev) => ({ ...prev, status: next }))
        }}
      />

      <ExecutiveFilterBar hasActiveFilters={hasFilters} onReset={handleResetFilters}>
        <ExecutiveFilterSelect
          label="Origin Scope"
          value={selectedCity}
          onChange={setSelectedCity}
          options={[
            { value: 'ALL', label: 'All Origin Scopes' },
            { value: 'GLOBAL', label: 'GLOBAL Fallback' },
            ...cities.map((c) => ({ value: c.code, label: `${c.name} (${c.code})` })),
          ]}
          className="lg:col-span-2"
        />
        <ExecutiveFilterSelect
          label="Vehicle Category"
          value={selectedVehicle}
          onChange={setSelectedVehicle}
          options={[
            { value: 'ALL', label: 'All Vehicles' },
            ...vehicleTypes.map((vt) => ({ value: vt.id, label: vehicleTypeLabel(vt) })),
          ]}
          className="lg:col-span-3"
        />
        <ExecutiveFilterSelect
          label="Status"
          value={selectedStatus}
          onChange={(val) => setSelectedStatus(val as 'all' | 'active' | 'inactive')}
          options={[
            { value: 'all', label: 'All Statuses' },
            { value: 'active', label: 'Active Only' },
            { value: 'inactive', label: 'Inactive Only' },
          ]}
          className="lg:col-span-2"
        />
        <ExecutiveSearchInput
          label="Search"
          value={searchQuery}
          onChange={setSearchQuery}
          placeholder="Search plan code, name, corridor, or vehicle..."
          className="lg:col-span-4"
        />
        <div className="lg:col-span-1 flex items-center justify-end">
          <button
            type="button"
            onClick={handleApplyFilters}
            className="h-9 bg-[#1F2B6D] hover:bg-[#182258] active:scale-[0.98] text-white px-3.5 rounded-lg text-xs font-semibold shadow-sm transition cursor-pointer w-full lg:w-auto"
          >
            Apply
          </button>
        </div>
      </ExecutiveFilterBar>

      {loadError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/30 dark:border-rose-800 px-4 py-3 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{extractErrorMessage(loadError)}</span>
          </div>
          <button type="button" onClick={() => void refetch()} className="text-xs font-semibold underline">
            Retry
          </button>
        </div>
      )}

      {/* ─── 4. Outstation Plans Table Card (SectionCard + DataTable) ────── */}
      <SectionCard
        title="OUTSTATION RATE PLANS"
        count={filteredPlans.length}
        description="Intercity tariff plans applied when riders book One-Way or Round-Trip outstation rides."
        icon={<Compass className="w-[18px] h-[18px]" strokeWidth={2} />}
      >
        <DataTable
          data={enrichedPlans}
          columns={columns}
          selectable={false}
          compact={true}
          isLoading={isLoading}
          hideToolbar={true}
          rowIdKey="id"
          className="border-0 shadow-none rounded-none bg-transparent"
          onRowClick={(row) => setDetailPlan(row)}
          emptyMessage="No outstation rate plans match the current filters."
          resultLabel="outstation plans"
          pageSizeOptions={[5, 10, 25, 50]}
        />
      </SectionCard>

      {/* ─── Plan Details Modal (PricingDetailsModal) ─────────────────────── */}
      <PricingDetailsModal
        isOpen={detailPlan !== null}
        onClose={() => setDetailPlan(null)}
        badge={detailPlan ? detailPlan.originCityCode : ''}
        title={detailPlan?.name ?? ''}
        subtitle={
          detailPlan
            ? `${detailPlan.code} · ${detailPlan.vehicleTypeName} → ${detailPlan.destinationCityName || 'Any Intercity'}`
            : ''
        }
        statusBadges={
          detailPlan
            ? [
                {
                  label: detailPlan.isActive ? 'Active' : 'Inactive',
                  tone: detailPlan.isActive ? 'emerald' : 'rose',
                },
                { label: formatOutstationModes(detailPlan), tone: 'blue' },
              ]
            : []
        }
        footerActions={
          detailPlan && canWrite ? (
            <>
              <button
                type="button"
                onClick={() => {
                  const target = detailPlan
                  setDetailPlan(null)
                  openEditModal(target, false)
                }}
                className={EXECUTIVE_OUTLINE_BTN_CLASS}
              >
                <Pencil className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
                <span>Edit Plan</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = detailPlan
                  setDetailPlan(null)
                  openEditModal(target, true)
                }}
                className={EXECUTIVE_OUTLINE_BTN_CLASS}
              >
                <Copy className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
                <span>Duplicate</span>
              </button>
            </>
          ) : undefined
        }
      >
        {detailPlan && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <DetailsKpiCard
                icon={<DollarSign className="w-3.5 h-3.5" />}
                label="One-Way / Km"
                value={detailPlan.oneWayEnabled ? `₹${detailPlan.oneWayPerKmRate}` : '—'}
                sublabel={detailPlan.oneWayEnabled ? `Min ${detailPlan.minOneWayKm} km` : 'Disabled'}
                compact
                highlighted
              />
              <DetailsKpiCard
                icon={<Calculator className="w-3.5 h-3.5" />}
                label="Round-Trip / Km"
                value={detailPlan.roundTripEnabled ? `₹${detailPlan.roundTripPerKmRate}` : '—'}
                sublabel={detailPlan.roundTripEnabled ? `Min ${detailPlan.minDailyKm} km/d` : 'Disabled'}
                compact
              />
              <DetailsKpiCard
                icon={<Clock className="w-3.5 h-3.5" />}
                label="Driver Bata / Day"
                value={`₹${detailPlan.driverAllowancePerDay}`}
                sublabel={`Night Halt ₹${detailPlan.nightHaltAllowance}`}
                compact
              />
              <DetailsKpiCard
                icon={<Compass className="w-3.5 h-3.5" />}
                label="Min Route Dist"
                value={`${detailPlan.minTripDistanceKm} km`}
                sublabel={`Factor ${detailPlan.oneWayReturnFactor}x`}
                compact
              />
            </div>

            <div className="rounded-xl border border-[#1F2B6D]/20 dark:border-blue-800/40 bg-blue-50/50 dark:bg-blue-950/20 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 text-xs font-bold text-[#1F2B6D] dark:text-blue-300">
                  <Calculator className="w-4 h-4" />
                  <span>Live Route Tariff Simulator</span>
                </div>
                <div className="flex items-center gap-1 bg-white dark:bg-slate-900 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700">
                  {(['ONE_WAY', 'ROUND_TRIP'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setSimMode(mode)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer transition ${
                        simMode === mode
                          ? 'bg-[#1F2B6D] text-white'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {mode === 'ONE_WAY' ? 'One-Way' : 'Round-Trip'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                <label className="block">
                  <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    One-Way Distance (km)
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={5000}
                    value={simKmInput}
                    onChange={(e) => setSimKmInput(e.target.value)}
                    className={`${EXECUTIVE_INPUT_CLASS} mt-1 bg-white dark:bg-slate-900`}
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    {simMode === 'ROUND_TRIP' ? 'Billing Days' : 'Trip Type'}
                  </span>
                  {simMode === 'ROUND_TRIP' ? (
                    <input
                      type="number"
                      min={1}
                      max={30}
                      value={simDaysInput}
                      onChange={(e) => setSimDaysInput(e.target.value)}
                      className={`${EXECUTIVE_INPUT_CLASS} mt-1 bg-white dark:bg-slate-900`}
                    />
                  ) : (
                    <div className={`${EXECUTIVE_INPUT_CLASS} mt-1 flex items-center text-slate-500`}>
                      Single Drop
                    </div>
                  )}
                </label>
                <div className="rounded-xl bg-[#1F2B6D] text-white px-3.5 py-2.5 text-right">
                  <div className="text-[10px] uppercase tracking-wider opacity-80 font-semibold">
                    Simulated Subtotal
                  </div>
                  <div className="text-lg font-extrabold leading-tight">
                    ₹{detailSimSubtotal.toLocaleString()}
                  </div>
                </div>
              </div>
            </div>

            <DetailsSpecList>
              <DetailsSpecRow
                icon={<MapPin className="w-4 h-4" />}
                label="Origin Scope & Zone"
                value={`${detailPlan.originCityCode}${detailPlan.serviceZoneName ? ` • ${detailPlan.serviceZoneName}` : ''}`}
              />
              <DetailsSpecRow
                icon={<ArrowRight className="w-4 h-4" />}
                label="Corridor Destination"
                value={detailPlan.destinationCityName || 'Any Intercity Destination'}
              />
              <DetailsSpecRow
                icon={<Clock className="w-4 h-4" />}
                label="Pickup Waiting Policy"
                value={
                  detailPlan.waitingEnabled === false
                    ? `Disabled (saved: ${detailPlan.freeWaitingMinutes} min · ₹${detailPlan.waitingChargePerMinute}/min)`
                    : `${detailPlan.freeWaitingMinutes} min free · ₹${detailPlan.waitingChargePerMinute}/min${detailPlan.maxWaitingCharge != null ? ` (cap ₹${detailPlan.maxWaitingCharge})` : ''}`
                }
              />
              <DetailsSpecRow
                icon={<Receipt className="w-4 h-4" />}
                label="Tolls & Permit Policy"
                value={`${detailPlan.tollIncluded ? 'Included in quoted fare' : 'Extra at actuals'}${detailPlan.statePermitNote ? ` — ${detailPlan.statePermitNote}` : ''}`}
              />
              <DetailsSpecRow
                icon={<Info className="w-4 h-4" />}
                label="Tax & Commission Overrides"
                value={`Tax: ${detailPlan.taxRatePct != null ? `${detailPlan.taxRatePct}%` : 'Default'} · Commission: ${detailPlan.commissionRatePct != null ? `${detailPlan.commissionRatePct}%` : 'Default'}`}
              />
            </DetailsSpecList>
          </div>
        )}
      </PricingDetailsModal>

      {/* ─── Create / Edit Plan FormModal ─────────────────────────────────── */}
      <FormModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        icon={<Compass className="w-5 h-5" />}
        title={editingPlan ? `Edit Outstation Plan · ${editingPlan.code}` : 'Create Outstation Plan'}
        subtitle="Configure One-Way & Round-Trip intercity rates and driver allowances for a vehicle category."
        maxWidthClass="max-w-3xl"
        onSubmit={(e) => void handleSave(e)}
        submitLabel={editingPlan ? 'Save Changes' : 'Create Plan'}
        isSubmitting={isSaving}
      >
        {!editingPlan && (
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Quick Presets:
            </span>
            {QUICK_OUTSTATION_PRESETS.map((preset) => (
              <button
                key={preset.key}
                type="button"
                onClick={() => applyPreset(preset)}
                className="px-2.5 py-1 rounded-full border border-slate-200 dark:border-slate-700 hover:bg-blue-50/70 dark:hover:bg-slate-800 text-[11px] font-semibold text-[#1F2B6D] dark:text-slate-200 cursor-pointer transition"
              >
                {preset.label}
              </button>
            ))}
          </div>
        )}

        {formError && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          <div>
            <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 mb-1">
              Plan Code *
            </label>
            <input
              type="text"
              value={form.code}
              onChange={(e) => updateField('code', e.target.value)}
              placeholder="OUT_SEDAN_SGR"
              className={`${EXECUTIVE_INPUT_CLASS} font-mono`}
              required
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 mb-1">
              Display Name *
            </label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => updateField('name', e.target.value)}
              placeholder="Srinagar Outstation Sedan"
              className={EXECUTIVE_INPUT_CLASS}
              required
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 mb-1">
              Vehicle Type *
            </label>
            <select
              value={form.vehicleTypeId}
              onChange={(e) => updateField('vehicleTypeId', e.target.value)}
              className={EXECUTIVE_INPUT_CLASS}
              required
            >
              <option value="">Select vehicle...</option>
              {vehicleTypes.map((vt) => (
                <option key={vt.id} value={vt.id}>
                  {vehicleTypeLabel(vt)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 mb-1">
              Origin City Scope
            </label>
            <select
              value={form.originCityCode}
              onChange={(e) => updateField('originCityCode', e.target.value)}
              className={EXECUTIVE_INPUT_CLASS}
            >
              <option value="GLOBAL">GLOBAL (Default Fallback)</option>
              {cities.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name} ({c.code})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 mb-1">
              Service Zone (Optional)
            </label>
            <select
              value={form.serviceZoneId}
              disabled={form.originCityCode === 'GLOBAL'}
              onChange={(e) => updateField('serviceZoneId', e.target.value)}
              className={`${EXECUTIVE_INPUT_CLASS} disabled:opacity-50`}
            >
              <option value="">All Zones in City</option>
              {formZones.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 mb-1">
              Corridor Destination (Optional)
            </label>
            <input
              type="text"
              value={form.destinationCityName}
              onChange={(e) => updateField('destinationCityName', e.target.value)}
              placeholder="e.g. Gulmarg, Jammu (blank = any)"
              className={EXECUTIVE_INPUT_CLASS}
            />
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 grid grid-cols-1 sm:grid-cols-3 gap-3.5 items-center">
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={form.oneWayEnabled}
              onChange={(e) => updateField('oneWayEnabled', e.target.checked)}
              className="rounded border-slate-300 text-[#1F2B6D]"
            />
            Enable One-Way Drops
          </label>
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={form.roundTripEnabled}
              onChange={(e) => updateField('roundTripEnabled', e.target.checked)}
              className="rounded border-slate-300 text-[#1F2B6D]"
            />
            Enable Round-Trip Bookings
          </label>
          <div>
            <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 mb-1">
              Min Intercity Trip Distance (km)
            </label>
            <input
              type="number"
              min="1"
              step="0.5"
              value={form.minTripDistanceKm}
              onChange={(e) => updateField('minTripDistanceKm', e.target.value)}
              className={EXECUTIVE_INPUT_CLASS}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 space-y-3">
            <div className="text-xs font-extrabold uppercase tracking-wider text-[#1F2B6D] dark:text-blue-300">
              One-Way Intercity Tariff
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Min Billable Km</label>
                <input
                  type="number"
                  min="0"
                  value={form.minOneWayKm}
                  onChange={(e) => updateField('minOneWayKm', e.target.value)}
                  className={EXECUTIVE_INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Base / Pickup (₹)</label>
                <input
                  type="number"
                  min="0"
                  value={form.oneWayBaseFare}
                  onChange={(e) => updateField('oneWayBaseFare', e.target.value)}
                  className={EXECUTIVE_INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Per Km Rate (₹) *</label>
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  value={form.oneWayPerKmRate}
                  onChange={(e) => updateField('oneWayPerKmRate', e.target.value)}
                  className={EXECUTIVE_INPUT_CLASS}
                  required
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Return Factor (1.0–3.0)</label>
                <input
                  type="number"
                  min="1"
                  max="3"
                  step="0.05"
                  value={form.oneWayReturnFactor}
                  onChange={(e) => updateField('oneWayReturnFactor', e.target.value)}
                  className={EXECUTIVE_INPUT_CLASS}
                />
              </div>
              <div className="col-span-2">
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Driver Allowance / Bata (₹)</label>
                <input
                  type="number"
                  min="0"
                  value={form.oneWayDriverAllowance}
                  onChange={(e) => updateField('oneWayDriverAllowance', e.target.value)}
                  className={EXECUTIVE_INPUT_CLASS}
                />
              </div>
            </div>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 space-y-3">
            <div className="text-xs font-extrabold uppercase tracking-wider text-[#1F2B6D] dark:text-blue-300">
              Round-Trip Multi-Day Tariff
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Min Daily Km / Day</label>
                <input
                  type="number"
                  min="1"
                  value={form.minDailyKm}
                  onChange={(e) => updateField('minDailyKm', e.target.value)}
                  className={EXECUTIVE_INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Per Km Rate (₹) *</label>
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  value={form.roundTripPerKmRate}
                  onChange={(e) => updateField('roundTripPerKmRate', e.target.value)}
                  className={EXECUTIVE_INPUT_CLASS}
                  required
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Driver Bata / Day (₹)</label>
                <input
                  type="number"
                  min="0"
                  value={form.driverAllowancePerDay}
                  onChange={(e) => updateField('driverAllowancePerDay', e.target.value)}
                  className={EXECUTIVE_INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Night Halt / Night (₹)</label>
                <input
                  type="number"
                  min="0"
                  value={form.nightHaltAllowance}
                  onChange={(e) => updateField('nightHaltAllowance', e.target.value)}
                  className={EXECUTIVE_INPUT_CLASS}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-[#1F2B6D]/20 dark:border-blue-800/40 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs">
          <span className="font-bold text-[#1F2B6D] dark:text-blue-200">
            Live Estimate Preview (before GST/platform fees):
          </span>
          <div className="flex flex-wrap items-center gap-4 font-semibold text-slate-800 dark:text-slate-200">
            <span>150 km One-Way: ≈ ₹{previewSample.oneWay150Km.toLocaleString()}</span>
            <span>2-Day 180 km Round-Trip: ≈ ₹{previewSample.roundTrip2Day180Km.toLocaleString()}</span>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="col-span-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/40 space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <span className="text-xs font-bold text-[#1F2B6D] dark:text-slate-200 block">
                  Pickup Waiting Policy &amp; Charges
                </span>
                <span className="text-[11px] text-slate-500">
                  Grace period before pickup waiting charges start accruing
                </span>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-bold text-[#1F2B6D] dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.waitingEnabled}
                  onChange={(e) => updateField('waitingEnabled', e.target.checked)}
                  className="rounded border-slate-300 text-[#1F2B6D] focus:ring-[#1F2B6D]"
                />
                {form.waitingEnabled ? 'Enabled' : 'Disabled'}
              </label>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Free Waiting (min)</label>
                <input
                  type="number"
                  min="0"
                  max="180"
                  disabled={!form.waitingEnabled}
                  value={form.freeWaitingMinutes}
                  onChange={(e) => updateField('freeWaitingMinutes', e.target.value)}
                  className={`${EXECUTIVE_INPUT_CLASS} disabled:opacity-50`}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Waiting / min (₹)</label>
                <input
                  type="number"
                  min="0"
                  max="1000"
                  step="0.5"
                  disabled={!form.waitingEnabled}
                  value={form.waitingChargePerMinute}
                  onChange={(e) => updateField('waitingChargePerMinute', e.target.value)}
                  className={`${EXECUTIVE_INPUT_CLASS} disabled:opacity-50`}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Max Waiting Cap (₹)</label>
                <input
                  type="number"
                  min="0"
                  max="50000"
                  step="1"
                  placeholder="No cap"
                  disabled={!form.waitingEnabled}
                  value={form.maxWaitingCharge}
                  onChange={(e) => updateField('maxWaitingCharge', e.target.value)}
                  className={`${EXECUTIVE_INPUT_CLASS} disabled:opacity-50`}
                />
              </div>
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Booking Fee (₹)</label>
            <input
              type="number"
              min="0"
              value={form.bookingFee}
              onChange={(e) => updateField('bookingFee', e.target.value)}
              className={EXECUTIVE_INPUT_CLASS}
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Display Order</label>
            <input
              type="number"
              min="0"
              value={form.displayOrder}
              onChange={(e) => updateField('displayOrder', e.target.value)}
              className={EXECUTIVE_INPUT_CLASS}
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Platform Fee %</label>
            <input
              type="number"
              min="0"
              max="100"
              step="0.1"
              value={form.platformFeePct}
              onChange={(e) => updateField('platformFeePct', e.target.value)}
              className={EXECUTIVE_INPUT_CLASS}
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Flat Fee Override (₹)</label>
            <input
              type="number"
              min="0"
              placeholder="Default"
              value={form.platformFeeFlat}
              onChange={(e) => updateField('platformFeeFlat', e.target.value)}
              className={EXECUTIVE_INPUT_CLASS}
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">GST Override %</label>
            <input
              type="number"
              min="0"
              max="100"
              step="0.1"
              placeholder="Default"
              value={form.taxRatePct}
              onChange={(e) => updateField('taxRatePct', e.target.value)}
              className={EXECUTIVE_INPUT_CLASS}
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Commission Override %</label>
            <input
              type="number"
              min="0"
              max="100"
              step="0.1"
              placeholder="Default"
              value={form.commissionRatePct}
              onChange={(e) => updateField('commissionRatePct', e.target.value)}
              className={EXECUTIVE_INPUT_CLASS}
            />
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-6">
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={form.tollIncluded}
                onChange={(e) => updateField('tollIncluded', e.target.checked)}
                className="rounded border-slate-300 text-[#1F2B6D]"
              />
              Highway Tolls & State Entry Permit Included in Quoted Fare
            </label>
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => updateField('isActive', e.target.checked)}
                className="rounded border-slate-300 text-[#1F2B6D]"
              />
              Active in Customer App
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">State Permit / Toll Disclosure</label>
              <input
                type="text"
                value={form.statePermitNote}
                onChange={(e) => updateField('statePermitNote', e.target.value)}
                className={EXECUTIVE_INPUT_CLASS}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Customer Plan Description</label>
              <input
                type="text"
                value={form.description}
                onChange={(e) => updateField('description', e.target.value)}
                className={EXECUTIVE_INPUT_CLASS}
              />
            </div>
          </div>
        </div>
      </FormModal>

      <ConfirmationModal
        isOpen={confirmAction !== null}
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => void handleConfirmAction()}
        title={confirmAction?.kind === 'delete' ? 'Delete Outstation Plan' : 'Update Outstation Plan Status'}
        description={
          confirmAction?.kind === 'delete'
            ? `Delete outstation rate plan '${confirmAction.plan.name}' (${confirmAction.plan.code})? Plans already used on bookings cannot be deleted.`
            : confirmAction
              ? `${confirmAction.plan.isActive ? 'Deactivate' : 'Activate'} outstation plan '${confirmAction.plan.name}' (${confirmAction.plan.code})?`
              : ''
        }
        confirmText="Confirm"
        variant={confirmAction?.kind === 'delete' ? 'danger' : 'warning'}
        loading={deleteMut.isPending || updateMut.isPending}
      />

      <PricingSuccessModal
        isOpen={Boolean(successNotice)}
        onClose={() => setSuccessNotice(null)}
        title={successNotice?.title}
        message={successNotice?.message}
        primaryButtonText="Back to Outstation Plans"
      />
    </PageWrapper>
  )
}
