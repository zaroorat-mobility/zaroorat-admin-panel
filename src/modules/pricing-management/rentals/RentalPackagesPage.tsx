import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertCircle,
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
  UnderlineTabs,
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
  useCreateRentalFare,
  useCreateRentalPackage,
  useDeleteRentalFare,
  useDeleteRentalPackage,
  useRentalPackages,
  useUpdateRentalFare,
  useUpdateRentalPackage,
} from '../hooks'
import {
  buildClonedRentalFares,
  estimateRentalOveragePreview,
  formatRentalDuration,
  type CreateRentalFareInput,
  type CreateRentalPackageInput,
  type RentalFareDto,
  type RentalPackageDto,
} from './types'

const QUICK_PACKAGE_PRESETS = [
  { code: 'RENTAL_1H_10KM', name: '1 Hr • 10 Km', durationMinutes: 60, includedKm: 10, displayOrder: 10 },
  { code: 'RENTAL_2H_20KM', name: '2 Hrs • 20 Km', durationMinutes: 120, includedKm: 20, displayOrder: 20 },
  { code: 'RENTAL_4H_40KM', name: '4 Hrs • 40 Km', durationMinutes: 240, includedKm: 40, displayOrder: 30 },
  { code: 'RENTAL_8H_80KM', name: '8 Hrs • 80 Km', durationMinutes: 480, includedKm: 80, displayOrder: 40 },
] as const

type ActiveViewTab = 'fares' | 'packages'

type ConfirmTarget =
  | { kind: 'package-delete'; item: RentalPackageDto }
  | { kind: 'package-toggle'; item: RentalPackageDto }
  | { kind: 'fare-delete'; item: RentalFareDto }
  | { kind: 'fare-toggle'; item: RentalFareDto }

interface EnrichedRentalFareRow extends RentalFareDto {
  rowIndex: number
  durationMinutes: number
  includedKm: number
}

function extractErrorMessage(err: unknown): string {
  const maybe = err as {
    response?: { data?: { error?: { message?: string }; message?: string } }
    message?: string
  }
  return (
    maybe?.response?.data?.error?.message ??
    maybe?.response?.data?.message ??
    maybe?.message ??
    'Something went wrong while saving rental settings.'
  )
}

function numOrNull(raw: string): number | null {
  const t = raw.trim()
  if (!t) return null
  const n = Number(t)
  return Number.isFinite(n) ? n : null
}

function pluralize(count: number, singular: string, plural: string): string {
  return count === 1 ? `1 ${singular}` : `${count} ${plural}`
}

function renderStatusBadge(isActive: boolean) {
  return isActive ? (
    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#E8FAF0] text-[#10B981] dark:bg-emerald-950/20 dark:text-emerald-400 whitespace-nowrap">
      Active
    </span>
  ) : (
    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#FEE2E2] text-[#EF4444] dark:bg-rose-950/20 dark:text-rose-400 whitespace-nowrap">
      Inactive
    </span>
  )
}

export const RentalPackagesPage: React.FC = () => {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const canWrite = hasPermission(user, 'pricing:write')
  const { success: showSuccess, error: showError } = useToast()

  const [lastUpdated, setLastUpdated] = useState(() => formatExecutiveTimestamp())
  const [activeTab, setActiveTab] = useState<ActiveViewTab>('fares')

  // Draft & applied filter state (matching FareRulesListPage)
  const [selectedPackageFilter, setSelectedPackageFilter] = useState<string>('ALL')
  const [selectedVehicleFilter, setSelectedVehicleFilter] = useState<string>('ALL')
  const [selectedCity, setSelectedCity] = useState<string>('ALL')
  const [selectedStatus, setSelectedStatus] = useState<'all' | 'active' | 'inactive'>('all')
  const [searchQuery, setSearchQuery] = useState<string>('')
  const [appliedFilters, setAppliedFilters] = useState<{
    packageId: string
    vehicleTypeId: string
    city: string
    status: 'all' | 'active' | 'inactive'
    search: string
  }>({
    packageId: 'ALL',
    vehicleTypeId: 'ALL',
    city: 'ALL',
    status: 'all',
    search: '',
  })

  const [detailPackage, setDetailPackage] = useState<RentalPackageDto | null>(null)
  const [detailFare, setDetailFare] = useState<EnrichedRentalFareRow | null>(null)
  const [simExtraMinInput, setSimExtraMinInput] = useState<string>('30')
  const [simExtraKmInput, setSimExtraKmInput] = useState<string>('5')
  const [confirmTarget, setConfirmTarget] = useState<ConfirmTarget | null>(null)
  const [successNotice, setSuccessNotice] = useState<{ title: string; message: string } | null>(null)

  const [cities, setCities] = useState<CityOption[]>([])
  useEffect(() => {
    void getCities()
      .then(setCities)
      .catch(() => {})
  }, [])

  const { data: vehicleTypes = [] } = useVehicleTypes()

  // Load full active/inactive rental catalog so KPI strip, tabs, and filters stay synchronous
  const { data, isLoading, isFetching, error: loadError, refetch } = useRentalPackages({
    status: 'all',
  })

  const allPackages = data?.packages ?? []

  const packageById = useMemo(
    () => new Map(allPackages.map((p) => [p.id, p] as const)),
    [allPackages],
  )

  const allFareRows = useMemo<EnrichedRentalFareRow[]>(
    () =>
      allPackages.flatMap((pkg) =>
        pkg.fares.map((fare) => ({
          ...fare,
          rowIndex: 0,
          durationMinutes: pkg.durationMinutes,
          includedKm: pkg.includedKm,
        })),
      ),
    [allPackages],
  )

  // Scoped datasets BEFORE status PillTab slicing (for accurate PillTab counts)
  const scopedPackages = useMemo(() => {
    const q = appliedFilters.search.trim().toLowerCase()
    return allPackages.filter((pkg) => {
      if (appliedFilters.city !== 'ALL' && pkg.cityCode !== appliedFilters.city) return false
      if (q) {
        const hay = `${pkg.name} ${pkg.code} ${pkg.cityCode} ${pkg.description ?? ''}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [allPackages, appliedFilters.city, appliedFilters.search])

  const filteredPackages = useMemo(() => {
    const base =
      appliedFilters.status === 'active'
        ? scopedPackages.filter((p) => p.isActive)
        : appliedFilters.status === 'inactive'
          ? scopedPackages.filter((p) => !p.isActive)
          : scopedPackages
    return base.map((p, idx) => ({ ...p, rowIndex: idx + 1 }))
  }, [scopedPackages, appliedFilters.status])

  const scopedFares = useMemo(() => {
    const q = appliedFilters.search.trim().toLowerCase()
    return allFareRows.filter((fare) => {
      if (appliedFilters.packageId !== 'ALL' && fare.packageId !== appliedFilters.packageId) return false
      if (appliedFilters.vehicleTypeId !== 'ALL' && fare.vehicleTypeId !== appliedFilters.vehicleTypeId) {
        return false
      }
      if (appliedFilters.city !== 'ALL' && fare.cityCode !== appliedFilters.city) return false
      if (q) {
        const hay =
          `${fare.packageName} ${fare.packageCode} ${fare.vehicleTypeName} ${fare.vehicleTypeCode} ${fare.cityCode} ${fare.serviceZoneName ?? ''}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [
    allFareRows,
    appliedFilters.packageId,
    appliedFilters.vehicleTypeId,
    appliedFilters.city,
    appliedFilters.search,
  ])

  const filteredFares = useMemo(() => {
    const base =
      appliedFilters.status === 'active'
        ? scopedFares.filter((f) => f.isActive)
        : appliedFilters.status === 'inactive'
          ? scopedFares.filter((f) => !f.isActive)
          : scopedFares
    return base.map((f, idx) => ({ ...f, rowIndex: idx + 1 }))
  }, [scopedFares, appliedFilters.status])

  const metrics = useMemo(() => {
    const totalPackages = allPackages.length
    const activePackages = allPackages.filter((p) => p.isActive).length
    const inactivePackages = totalPackages - activePackages
    const totalFares = allFareRows.length
    const activeFares = allFareRows.filter((f) => f.isActive).length
    const citiesCovered = Array.from(
      new Set([...allPackages.map((p) => p.cityCode), ...allFareRows.map((f) => f.cityCode)]),
    ).filter(Boolean)
    const vehiclesCovered = Array.from(new Set(allFareRows.map((f) => f.vehicleTypeCode))).filter(
      Boolean,
    )
    return {
      totalPackages,
      activePackages,
      inactivePackages,
      totalFares,
      activeFares,
      citiesCovered,
      vehiclesCovered,
    }
  }, [allPackages, allFareRows])

  const createPackageMut = useCreateRentalPackage()
  const updatePackageMut = useUpdateRentalPackage()
  const deletePackageMut = useDeleteRentalPackage()
  const createFareMut = useCreateRentalFare()
  const updateFareMut = useUpdateRentalFare()
  const deleteFareMut = useDeleteRentalFare()

  // Package FormModal state
  const [packageModalOpen, setPackageModalOpen] = useState(false)
  const [editingPackage, setEditingPackage] = useState<RentalPackageDto | null>(null)
  const [pkgCode, setPkgCode] = useState('')
  const [pkgName, setPkgName] = useState('')
  const [pkgDescription, setPkgDescription] = useState('')
  const [pkgCityCode, setPkgCityCode] = useState('GLOBAL')
  const [pkgDurationMinutes, setPkgDurationMinutes] = useState('120')
  const [pkgIncludedKm, setPkgIncludedKm] = useState('20')
  const [pkgDisplayOrder, setPkgDisplayOrder] = useState('10')
  const [pkgIsActive, setPkgIsActive] = useState(true)
  const [pkgFormError, setPkgFormError] = useState<string | null>(null)

  // Fare FormModal state
  const [fareModalOpen, setFareModalOpen] = useState(false)
  const [editingFare, setEditingFare] = useState<RentalFareDto | null>(null)
  const [farePackageId, setFarePackageId] = useState('')
  const [fareVehicleTypeId, setFareVehicleTypeId] = useState('')
  const [fareCityCode, setFareCityCode] = useState('GLOBAL')
  const [fareZoneId, setFareZoneId] = useState('')
  const [fareZones, setFareZones] = useState<ServiceZoneOption[]>([])
  const [fareBaseFare, setFareBaseFare] = useState('499')
  const [fareExtraKmRate, setFareExtraKmRate] = useState('14')
  const [fareExtraMinuteRate, setFareExtraMinuteRate] = useState('2')
  const [fareFreeWaitingMin, setFareFreeWaitingMin] = useState('5')
  const [fareWaitingPerMin, setFareWaitingPerMin] = useState('0')
  const [fareWaitingEnabled, setFareWaitingEnabled] = useState(true)
  const [fareMaxWaitingCharge, setFareMaxWaitingCharge] = useState('')
  const [fareBookingFee, setFareBookingFee] = useState('0')
  const [fareTaxRatePct, setFareTaxRatePct] = useState('')
  const [fareCommissionRatePct, setFareCommissionRatePct] = useState('')
  const [fareIsActive, setFareIsActive] = useState(true)
  const [fareFormError, setFareFormError] = useState<string | null>(null)

  // Clone Fares Modal state
  const [cloneModalOpen, setCloneModalOpen] = useState(false)
  const [cloneSourcePkgId, setCloneSourcePkgId] = useState('')
  const [cloneTargetPkgId, setCloneTargetPkgId] = useState('')
  const [cloneMultiplier, setCloneMultiplier] = useState('1.8')
  const [cloneBusy, setCloneBusy] = useState(false)
  const [cloneError, setCloneError] = useState<string | null>(null)

  useEffect(() => {
    if (!fareModalOpen || !fareCityCode || fareCityCode === 'GLOBAL') {
      setFareZones([])
      setFareZoneId('')
      return
    }
    void getServiceZones(fareCityCode)
      .then((rows) => setFareZones(rows))
      .catch(() => setFareZones([]))
  }, [fareModalOpen, fareCityCode])

  const fareModalSample = useMemo(() => {
    const pkg = packageById.get(farePackageId)
    const baseDuration = pkg?.durationMinutes ?? 60
    const baseKm = pkg?.includedKm ?? 10
    return estimateRentalOveragePreview({
      packageDurationMin: baseDuration,
      packageIncludedKm: baseKm,
      packageBaseFare: Number(fareBaseFare) || 0,
      extraKmRate: Number(fareExtraKmRate) || 0,
      extraMinuteRate: Number(fareExtraMinuteRate) || 0,
      bookingFee: Number(fareBookingFee) || 0,
      simulatedMinutes: baseDuration + 30,
      simulatedKm: baseKm + 5,
    })
  }, [packageById, farePackageId, fareBaseFare, fareExtraKmRate, fareExtraMinuteRate, fareBookingFee])

  const detailsSimResult = useMemo(() => {
    if (!detailFare) return null
    const extraMin = Math.max(0, Number(simExtraMinInput) || 0)
    const extraKm = Math.max(0, Number(simExtraKmInput) || 0)
    return estimateRentalOveragePreview({
      packageDurationMin: detailFare.durationMinutes,
      packageIncludedKm: detailFare.includedKm,
      packageBaseFare: detailFare.packageBaseFare,
      extraKmRate: detailFare.extraKmRate,
      extraMinuteRate: detailFare.extraMinuteRate,
      bookingFee: detailFare.bookingFee,
      simulatedMinutes: detailFare.durationMinutes + extraMin,
      simulatedKm: detailFare.includedKm + extraKm,
    })
  }, [detailFare, simExtraMinInput, simExtraKmInput])

  const clonePreviewList = useMemo(() => {
    const src = packageById.get(cloneSourcePkgId)
    const tgt = packageById.get(cloneTargetPkgId)
    if (!src || !tgt || src.id === tgt.id) return []
    return buildClonedRentalFares({
      sourceFares: src.fares,
      targetPackageId: tgt.id,
      existingTargetFares: tgt.fares,
      baseFareMultiplier: Number(cloneMultiplier) || 1,
    })
  }, [packageById, cloneSourcePkgId, cloneTargetPkgId, cloneMultiplier])

  const handleRefresh = async () => {
    setLastUpdated(formatExecutiveTimestamp())
    await refetch()
  }

  const handleApplyFilters = () => {
    setAppliedFilters({
      packageId: selectedPackageFilter,
      vehicleTypeId: selectedVehicleFilter,
      city: selectedCity,
      status: selectedStatus,
      search: searchQuery,
    })
  }

  const handleResetFilters = () => {
    setSelectedPackageFilter('ALL')
    setSelectedVehicleFilter('ALL')
    setSelectedCity('ALL')
    setSelectedStatus('all')
    setSearchQuery('')
    setAppliedFilters({
      packageId: 'ALL',
      vehicleTypeId: 'ALL',
      city: 'ALL',
      status: 'all',
      search: '',
    })
  }

  const jumpToPackageFares = useCallback((pkgId: string) => {
    setSelectedPackageFilter(pkgId)
    setAppliedFilters((prev) => ({ ...prev, packageId: pkgId }))
    setActiveTab('fares')
  }, [])

  const openCreatePackageModal = useCallback(() => {
    setEditingPackage(null)
    setPkgCode('RENTAL_2H_20KM')
    setPkgName('2 Hrs • 20 Km')
    setPkgDescription('')
    setPkgCityCode(appliedFilters.city !== 'ALL' ? appliedFilters.city : 'GLOBAL')
    setPkgDurationMinutes('120')
    setPkgIncludedKm('20')
    setPkgDisplayOrder('10')
    setPkgIsActive(true)
    setPkgFormError(null)
    setPackageModalOpen(true)
  }, [appliedFilters.city])

  const openEditPackageModal = useCallback((pkg: RentalPackageDto) => {
    setEditingPackage(pkg)
    setPkgCode(pkg.code)
    setPkgName(pkg.name)
    setPkgDescription(pkg.description ?? '')
    setPkgCityCode(pkg.cityCode)
    setPkgDurationMinutes(String(pkg.durationMinutes))
    setPkgIncludedKm(String(pkg.includedKm))
    setPkgDisplayOrder(String(pkg.displayOrder))
    setPkgIsActive(pkg.isActive)
    setPkgFormError(null)
    setPackageModalOpen(true)
  }, [])

  const openCreateFareModal = useCallback(
    (preferredPkgId?: string) => {
      const targetPkg =
        (preferredPkgId ? packageById.get(preferredPkgId) : undefined) ??
        (appliedFilters.packageId !== 'ALL'
          ? packageById.get(appliedFilters.packageId)
          : undefined) ??
        allPackages[0]
      if (!targetPkg) {
        openCreatePackageModal()
        return
      }
      setEditingFare(null)
      setFarePackageId(targetPkg.id)
      setFareVehicleTypeId(
        appliedFilters.vehicleTypeId !== 'ALL'
          ? appliedFilters.vehicleTypeId
          : vehicleTypes[0]?.id ?? '',
      )
      setFareCityCode(targetPkg.cityCode || 'GLOBAL')
      setFareZoneId('')
      setFareBaseFare('499')
      setFareExtraKmRate('14')
      setFareExtraMinuteRate('2')
      setFareFreeWaitingMin('5')
      setFareWaitingPerMin('0')
      setFareWaitingEnabled(true)
      setFareMaxWaitingCharge('')
      setFareBookingFee('0')
      setFareTaxRatePct('')
      setFareCommissionRatePct('')
      setFareIsActive(true)
      setFareFormError(null)
      setFareModalOpen(true)
    },
    [allPackages, appliedFilters.packageId, appliedFilters.vehicleTypeId, packageById, vehicleTypes, openCreatePackageModal],
  )

  const openEditFareModal = useCallback((fare: RentalFareDto) => {
    setEditingFare(fare)
    setFarePackageId(fare.packageId)
    setFareVehicleTypeId(fare.vehicleTypeId)
    setFareCityCode(fare.cityCode)
    setFareZoneId(fare.serviceZoneId ?? '')
    setFareBaseFare(String(fare.packageBaseFare))
    setFareExtraKmRate(String(fare.extraKmRate))
    setFareExtraMinuteRate(String(fare.extraMinuteRate))
    setFareFreeWaitingMin(String(fare.freeWaitingMinutes))
    setFareWaitingPerMin(String(fare.waitingChargePerMinute))
    setFareWaitingEnabled(fare.waitingEnabled !== false)
    setFareMaxWaitingCharge(fare.maxWaitingCharge != null ? String(fare.maxWaitingCharge) : '')
    setFareBookingFee(String(fare.bookingFee))
    setFareTaxRatePct(fare.taxRatePct != null ? String(fare.taxRatePct) : '')
    setFareCommissionRatePct(fare.commissionRatePct != null ? String(fare.commissionRatePct) : '')
    setFareIsActive(fare.isActive)
    setFareFormError(null)
    setFareModalOpen(true)
  }, [])

  const openCloneModal = useCallback(() => {
    const withFares = allPackages.find((p) => p.fares.length > 0) ?? allPackages[0]
    const otherTarget = allPackages.find((p) => p.id !== withFares?.id) ?? allPackages[1]
    setCloneSourcePkgId(withFares?.id ?? '')
    setCloneTargetPkgId(otherTarget?.id ?? '')
    setCloneMultiplier('1.8')
    setCloneError(null)
    setCloneModalOpen(true)
  }, [allPackages])

  const handleSavePackage = async (e: React.FormEvent) => {
    e.preventDefault()
    setPkgFormError(null)
    const duration = Number(pkgDurationMinutes)
    const km = Number(pkgIncludedKm)
    const displayOrder = Number(pkgDisplayOrder || '0')
    if (!pkgCode.trim() || !pkgName.trim()) {
      setPkgFormError('Package code and display name are required.')
      return
    }
    if (!Number.isInteger(duration) || duration < 15 || duration > 1440) {
      setPkgFormError('Duration must be between 15 and 1440 minutes.')
      return
    }
    if (!Number.isFinite(km) || km <= 0) {
      setPkgFormError('Included distance (km) must be greater than 0.')
      return
    }

    try {
      if (editingPackage) {
        const updated = await updatePackageMut.mutateAsync({
          id: editingPackage.id,
          updates: {
            code: pkgCode.trim().toUpperCase(),
            name: pkgName.trim(),
            description: pkgDescription.trim() || null,
            cityCode: pkgCityCode.trim().toUpperCase() || 'GLOBAL',
            durationMinutes: duration,
            includedKm: km,
            displayOrder: Number.isInteger(displayOrder) ? displayOrder : 0,
            isActive: pkgIsActive,
          },
        })
        setSuccessNotice({
          title: 'Rental Package Updated',
          message: `Saved changes to '${updated.name}' (${updated.code}).`,
        })
      } else {
        const input: CreateRentalPackageInput = {
          code: pkgCode.trim().toUpperCase(),
          name: pkgName.trim(),
          description: pkgDescription.trim() || null,
          cityCode: pkgCityCode.trim().toUpperCase() || 'GLOBAL',
          durationMinutes: duration,
          includedKm: km,
          displayOrder: Number.isInteger(displayOrder) ? displayOrder : 0,
          isActive: pkgIsActive,
        }
        const created = await createPackageMut.mutateAsync(input)
        setSelectedPackageFilter(created.id)
        setAppliedFilters((prev) => ({ ...prev, packageId: created.id }))
        setSuccessNotice({
          title: 'Rental Package Created',
          message: `Created '${created.name}' (${created.code}). Add or clone vehicle fares to publish in Customer App.`,
        })
      }
      setPackageModalOpen(false)
    } catch (err) {
      setPkgFormError(extractErrorMessage(err))
    }
  }

  const handleSaveFare = async (e: React.FormEvent) => {
    e.preventDefault()
    setFareFormError(null)

    const packageBaseFare = Number(fareBaseFare)
    const extraKmRate = Number(fareExtraKmRate)
    const extraMinuteRate = Number(fareExtraMinuteRate)
    if (
      !Number.isFinite(packageBaseFare) ||
      packageBaseFare < 0 ||
      !Number.isFinite(extraKmRate) ||
      extraKmRate < 0 ||
      !Number.isFinite(extraMinuteRate) ||
      extraMinuteRate < 0
    ) {
      setFareFormError('Package base fare, extra/km rate, and extra/min rate must be non-negative.')
      return
    }
    if (!farePackageId) {
      setFareFormError('Select a target rental package.')
      return
    }
    if (!fareVehicleTypeId) {
      setFareFormError('Select a vehicle category.')
      return
    }

    const freeWaitingMinutes = Number(fareFreeWaitingMin === '' ? '5' : fareFreeWaitingMin)
    const waitingChargePerMinute = Number(fareWaitingPerMin === '' ? '0' : fareWaitingPerMin)
    const maxWaitingCharge = fareMaxWaitingCharge.trim() !== '' ? Number(fareMaxWaitingCharge) : null
    if (
      !Number.isInteger(freeWaitingMinutes) ||
      freeWaitingMinutes < 0 ||
      freeWaitingMinutes > 120 ||
      !Number.isFinite(waitingChargePerMinute) ||
      waitingChargePerMinute < 0 ||
      waitingChargePerMinute > 1000 ||
      (maxWaitingCharge !== null &&
        (!Number.isFinite(maxWaitingCharge) || maxWaitingCharge < 0 || maxWaitingCharge > 50_000))
    ) {
      setFareFormError(
        'Free waiting must be 0–120 min, wait rate ₹0–₹1000/min, and optional max waiting cap ₹0–₹50,000.',
      )
      return
    }

    try {
      if (editingFare) {
        const updated = await updateFareMut.mutateAsync({
          id: editingFare.id,
          updates: {
            cityCode: fareCityCode.trim().toUpperCase() || 'GLOBAL',
            serviceZoneId: fareZoneId || null,
            packageBaseFare,
            extraKmRate,
            extraMinuteRate,
            freeWaitingMinutes,
            waitingChargePerMinute,
            waitingEnabled: fareWaitingEnabled,
            maxWaitingCharge,
            bookingFee: Number(fareBookingFee || '0'),
            taxRatePct: numOrNull(fareTaxRatePct),
            commissionRatePct: numOrNull(fareCommissionRatePct),
            isActive: fareIsActive,
          },
        })
        showSuccess('Rental Fare Updated', `${updated.vehicleTypeName} fare saved cleanly.`)
      } else {
        const input: CreateRentalFareInput = {
          packageId: farePackageId,
          vehicleTypeId: fareVehicleTypeId,
          cityCode: fareCityCode.trim().toUpperCase() || 'GLOBAL',
          serviceZoneId: fareZoneId || null,
          packageBaseFare,
          extraKmRate,
          extraMinuteRate,
          freeWaitingMinutes,
          waitingChargePerMinute,
          waitingEnabled: fareWaitingEnabled,
          maxWaitingCharge,
          bookingFee: Number(fareBookingFee || '0'),
          taxRatePct: numOrNull(fareTaxRatePct),
          commissionRatePct: numOrNull(fareCommissionRatePct),
          isActive: fareIsActive,
        }
        const created = await createFareMut.mutateAsync(input)
        showSuccess('Vehicle Fare Added', `${created.vehicleTypeName} added to ${created.packageName}.`)
      }
      setFareModalOpen(false)
    } catch (err) {
      setFareFormError(extractErrorMessage(err))
    }
  }

  const handleCloneFares = async (e: React.FormEvent) => {
    e.preventDefault()
    setCloneError(null)
    if (!cloneSourcePkgId || !cloneTargetPkgId || cloneSourcePkgId === cloneTargetPkgId) {
      setCloneError('Choose two different packages (Source and Target).')
      return
    }
    if (clonePreviewList.length === 0) {
      setCloneError('No unconfigured vehicle fares left to clone onto the target package.')
      return
    }
    setCloneBusy(true)
    try {
      let createdCount = 0
      for (const payload of clonePreviewList) {
        await createFareMut.mutateAsync(payload)
        createdCount += 1
      }
      setCloneModalOpen(false)
      jumpToPackageFares(cloneTargetPkgId)
      setSuccessNotice({
        title: 'Rental Fares Cloned',
        message: `Cloned ${pluralize(createdCount, 'vehicle fare', 'vehicle fares')} onto target package.`,
      })
    } catch (err) {
      setCloneError(extractErrorMessage(err))
    } finally {
      setCloneBusy(false)
    }
  }

  const handleConfirmAction = async () => {
    if (!confirmTarget || !canWrite) return
    const target = confirmTarget
    try {
      if (target.kind === 'package-delete') {
        await deletePackageMut.mutateAsync(target.item.id)
        if (appliedFilters.packageId === target.item.id) {
          setSelectedPackageFilter('ALL')
          setAppliedFilters((prev) => ({ ...prev, packageId: 'ALL' }))
        }
        showSuccess('Package Deleted', `'${target.item.name}' was deleted.`)
      } else if (target.kind === 'package-toggle') {
        await updatePackageMut.mutateAsync({
          id: target.item.id,
          updates: { isActive: !target.item.isActive },
        })
        showSuccess(
          target.item.isActive ? 'Package Deactivated' : 'Package Activated',
          `'${target.item.name}' is now ${!target.item.isActive ? 'active' : 'inactive'}.`,
        )
      } else if (target.kind === 'fare-delete') {
        await deleteFareMut.mutateAsync(target.item.id)
        showSuccess('Fare Removed', `${target.item.vehicleTypeName} rental fare deleted.`)
      } else if (target.kind === 'fare-toggle') {
        await updateFareMut.mutateAsync({
          id: target.item.id,
          updates: { isActive: !target.item.isActive },
        })
        showSuccess(
          target.item.isActive ? 'Fare Deactivated' : 'Fare Activated',
          `${target.item.vehicleTypeName} fare is now ${!target.item.isActive ? 'active' : 'inactive'}.`,
        )
      }
      setConfirmTarget(null)
    } catch (err) {
      showError('Action Failed', extractErrorMessage(err))
      setConfirmTarget(null)
    }
  }

  const fareColumns: DataTableColumn<EnrichedRentalFareRow>[] = useMemo(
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
        key: 'packageName',
        label: 'Package Tier',
        sortable: true,
        align: 'left',
        render: (_: unknown, row: EnrichedRentalFareRow) => (
          <div className="flex items-center gap-2.5 whitespace-nowrap">
            <div className="min-w-7 px-1.5 h-7 rounded bg-[#1F2B6D] flex items-center justify-center text-white text-[10px] font-bold shrink-0">
              {formatRentalDuration(row.durationMinutes).replace(' ', '')}
            </div>
            <div>
              <div className="font-bold text-slate-900 dark:text-white text-xs">
                {row.packageName}
              </div>
              <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                {row.packageCode}
              </p>
            </div>
          </div>
        ),
      },
      {
        key: 'vehicleTypeName',
        label: 'Vehicle Category',
        sortable: true,
        align: 'left',
        render: (_: unknown, row: EnrichedRentalFareRow) => (
          <div className="flex items-center gap-2 whitespace-nowrap">
            <div className="px-1.5 h-6 rounded bg-[#1F2B6D] flex items-center justify-center text-white text-[10px] font-bold shrink-0">
              {row.vehicleTypeCode}
            </div>
            <span className="font-bold text-slate-900 dark:text-white text-xs">
              {row.vehicleTypeName}
            </span>
          </div>
        ),
      },
      {
        key: 'cityCode',
        label: 'City / Zone',
        sortable: true,
        align: 'left',
        render: (_: unknown, row: EnrichedRentalFareRow) => (
          <span className="font-medium text-slate-600 dark:text-slate-300 text-xs whitespace-nowrap">
            {row.cityCode}
            {row.serviceZoneName ? ` • ${row.serviceZoneName}` : ''}
          </span>
        ),
      },
      {
        key: 'packageBaseFare',
        label: 'Package Base',
        sortable: true,
        align: 'right',
        render: (v: number) => (
          <span className="font-extrabold text-[#1F2B6D] dark:text-white text-xs whitespace-nowrap">
            ₹{v}
          </span>
        ),
      },
      {
        key: 'extraKmRate',
        label: 'Extra / Km',
        sortable: true,
        align: 'right',
        render: (v: number) => (
          <span className="font-semibold text-slate-900 dark:text-white text-xs whitespace-nowrap">
            ₹{v}/km
          </span>
        ),
      },
      {
        key: 'extraMinuteRate',
        label: 'Extra / Min',
        sortable: true,
        align: 'right',
        render: (v: number) => (
          <span className="font-semibold text-slate-900 dark:text-white text-xs whitespace-nowrap">
            ₹{v}/min
          </span>
        ),
      },
      {
        key: 'freeWaitingMinutes',
        label: 'Wait Policy',
        align: 'center',
        render: (_: unknown, row: EnrichedRentalFareRow) => (
          <span className="text-slate-600 dark:text-slate-300 text-xs whitespace-nowrap">
            {row.waitingEnabled === false
              ? 'Disabled'
              : `${row.freeWaitingMinutes}m free • ₹${row.waitingChargePerMinute}/m${row.maxWaitingCharge != null ? ` (cap ₹${row.maxWaitingCharge})` : ''}`}
          </span>
        ),
      },
      {
        key: 'isActive',
        label: 'Status',
        sortable: true,
        align: 'center',
        render: (v: boolean) => renderStatusBadge(v),
      },
      {
        key: 'actions',
        label: 'Actions',
        align: 'center',
        render: (_: unknown, row: EnrichedRentalFareRow) => {
          const dropActions: DropdownAction[] = [
            {
              label: 'Inspect & Simulate Overage',
              icon: <Calculator className="w-4 h-4 text-[#1F2B6D] dark:text-blue-400" />,
              onClick: () => setDetailFare(row),
            },
          ]

          if (canWrite) {
            dropActions.push({
              label: 'Edit Vehicle Fare',
              icon: <Pencil className="w-4 h-4 text-[#1F2B6D] dark:text-blue-400" />,
              onClick: () => openEditFareModal(row),
            })
            dropActions.push({
              label: row.isActive ? 'Deactivate Fare' : 'Activate Fare',
              icon: row.isActive ? (
                <ToggleLeft className="w-4 h-4 text-[#1F2B6D] dark:text-blue-400" />
              ) : (
                <ToggleRight className="w-4 h-4 text-[#1F2B6D] dark:text-blue-400" />
              ),
              onClick: () => setConfirmTarget({ kind: 'fare-toggle', item: row }),
            })
            dropActions.push({
              label: 'Delete Fare',
              icon: <Trash2 className="w-4 h-4 text-rose-500" />,
              onClick: () => setConfirmTarget({ kind: 'fare-delete', item: row }),
              variant: 'danger',
            })
          }

          return (
            <div
              className="flex items-center justify-center gap-1.5"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setDetailFare(row)}
                title="Inspect & Simulate Fare"
                className="p-1 text-slate-500 hover:text-[#1F2B6D] dark:hover:text-slate-200 rounded hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
              </button>
              {canWrite && (
                <button
                  type="button"
                  onClick={() => openEditFareModal(row)}
                  title="Edit Fare"
                  aria-label={`Edit ${row.vehicleTypeName} fare`}
                  className="p-1 text-slate-500 hover:text-[#1F2B6D] dark:hover:text-slate-200 rounded hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
              )}
              <ActionDropdown actions={dropActions} />
            </div>
          )
        },
      },
    ],
    [canWrite, openEditFareModal],
  )

  const packageColumns: DataTableColumn<RentalPackageDto & { rowIndex: number }>[] = useMemo(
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
        label: 'Package Name',
        sortable: true,
        align: 'left',
        render: (_: unknown, row: RentalPackageDto) => (
          <div className="flex items-center gap-2.5 whitespace-nowrap">
            <div className="min-w-7 px-1.5 h-7 rounded bg-[#1F2B6D] flex items-center justify-center text-white text-[10px] font-bold shrink-0">
              {formatRentalDuration(row.durationMinutes).replace(' ', '')}
            </div>
            <div>
              <span className="font-bold text-slate-900 dark:text-white text-xs">{row.name}</span>
              <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">{row.code}</p>
            </div>
          </div>
        ),
      },
      {
        key: 'cityCode',
        label: 'City Scope',
        sortable: true,
        align: 'left',
        render: (v: string) => (
          <span className="font-medium text-slate-700 dark:text-slate-300 text-xs whitespace-nowrap">
            {v}
          </span>
        ),
      },
      {
        key: 'durationMinutes',
        label: 'Included Time',
        sortable: true,
        align: 'right',
        render: (v: number) => (
          <span className="font-semibold text-slate-900 dark:text-white text-xs whitespace-nowrap">
            {formatRentalDuration(v)}
          </span>
        ),
      },
      {
        key: 'includedKm',
        label: 'Included Km',
        sortable: true,
        align: 'right',
        render: (v: number) => (
          <span className="font-semibold text-slate-900 dark:text-white text-xs whitespace-nowrap">
            {v} km
          </span>
        ),
      },
      {
        key: 'fareCount',
        label: 'Vehicle Fares',
        sortable: true,
        align: 'center',
        render: (_: unknown, row: RentalPackageDto) => (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              jumpToPackageFares(row.id)
            }}
            className="font-semibold text-[#1F2B6D] dark:text-blue-300 bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/40 dark:hover:bg-blue-900/50 px-2.5 py-0.5 rounded text-[11px] whitespace-nowrap cursor-pointer transition"
          >
            {row.activeFareCount}/{row.fareCount} active →
          </button>
        ),
      },
      {
        key: 'isActive',
        label: 'Status',
        sortable: true,
        align: 'center',
        render: (v: boolean) => renderStatusBadge(v),
      },
      {
        key: 'actions',
        label: 'Actions',
        align: 'center',
        render: (_: unknown, row: RentalPackageDto) => {
          const dropActions: DropdownAction[] = [
            {
              label: 'View Package Details',
              icon: <Eye className="w-4 h-4 text-[#1F2B6D] dark:text-blue-400" />,
              onClick: () => setDetailPackage(row),
            },
            {
              label: 'Filter Vehicle Fares',
              icon: <Car className="w-4 h-4 text-[#1F2B6D] dark:text-blue-400" />,
              onClick: () => jumpToPackageFares(row.id),
            },
          ]

          if (canWrite) {
            dropActions.push({
              label: 'Add Vehicle Fare',
              icon: <Plus className="w-4 h-4 text-[#1F2B6D] dark:text-blue-400" />,
              onClick: () => openCreateFareModal(row.id),
            })
            dropActions.push({
              label: 'Edit Package',
              icon: <Pencil className="w-4 h-4 text-[#1F2B6D] dark:text-blue-400" />,
              onClick: () => openEditPackageModal(row),
            })
            dropActions.push({
              label: row.isActive ? 'Deactivate Package' : 'Activate Package',
              icon: row.isActive ? (
                <ToggleLeft className="w-4 h-4 text-[#1F2B6D] dark:text-blue-400" />
              ) : (
                <ToggleRight className="w-4 h-4 text-[#1F2B6D] dark:text-blue-400" />
              ),
              onClick: () => setConfirmTarget({ kind: 'package-toggle', item: row }),
            })
            dropActions.push({
              label: 'Delete Package',
              icon: <Trash2 className="w-4 h-4 text-rose-500" />,
              onClick: () => setConfirmTarget({ kind: 'package-delete', item: row }),
              variant: 'danger',
            })
          }

          return (
            <div
              className="flex items-center justify-center gap-1.5"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setDetailPackage(row)}
                title="View Details"
                className="p-1 text-slate-500 hover:text-[#1F2B6D] dark:hover:text-slate-200 rounded hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
              </button>
              {canWrite && (
                <button
                  type="button"
                  onClick={() => openEditPackageModal(row)}
                  title="Edit Package"
                  aria-label={`Edit ${row.name}`}
                  className="p-1 text-slate-500 hover:text-[#1F2B6D] dark:hover:text-slate-200 rounded hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
              )}
              <ActionDropdown actions={dropActions} />
            </div>
          )
        },
      },
    ],
    [canWrite, jumpToPackageFares, openCreateFareModal, openEditPackageModal],
  )

  const underlineTabs: ExecutiveTabItem[] = [
    { id: 'fares', label: 'Vehicle Fares', count: allFareRows.length, icon: Car },
    { id: 'packages', label: 'Rental Packages', count: allPackages.length, icon: Clock },
  ]

  const statusTabs: ExecutiveTabItem[] = useMemo(() => {
    if (activeTab === 'fares') {
      const activeCount = scopedFares.filter((f) => f.isActive).length
      return [
        { id: 'all', label: 'All Fares', count: scopedFares.length },
        { id: 'active', label: 'Active', count: activeCount },
        { id: 'inactive', label: 'Inactive', count: scopedFares.length - activeCount },
      ]
    }
    const activeCount = scopedPackages.filter((p) => p.isActive).length
    return [
      { id: 'all', label: 'All Packages', count: scopedPackages.length },
      { id: 'active', label: 'Active', count: activeCount },
      { id: 'inactive', label: 'Inactive', count: scopedPackages.length - activeCount },
    ]
  }, [activeTab, scopedFares, scopedPackages])

  const hasFilters = Boolean(
    selectedPackageFilter !== 'ALL' ||
      selectedVehicleFilter !== 'ALL' ||
      selectedCity !== 'ALL' ||
      selectedStatus !== 'all' ||
      searchQuery.trim() ||
      appliedFilters.packageId !== 'ALL' ||
      appliedFilters.vehicleTypeId !== 'ALL' ||
      appliedFilters.city !== 'ALL' ||
      appliedFilters.status !== 'all' ||
      appliedFilters.search.trim(),
  )

  const isMutating =
    createPackageMut.isPending ||
    updatePackageMut.isPending ||
    deletePackageMut.isPending ||
    createFareMut.isPending ||
    updateFareMut.isPending ||
    deleteFareMut.isPending

  return (
    <PageWrapper className={EXECUTIVE_PAGE_WRAPPER_CLASS}>
      {/* ─── 1. Executive Header ─────────────────────────────────────────── */}
      <ExecutivePageHeader
        title="Rental Packages & Fares"
        description="Configure hourly + distance rental packages and compare per-vehicle overage rates in one unified console."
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
              onClick={() => navigate('/pricing-management/outstation')}
              className={EXECUTIVE_OUTLINE_BTN_CLASS}
            >
              <Compass className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
              <span>Outstation Plans</span>
            </button>
            {canWrite && (
              <>
                <button
                  type="button"
                  onClick={openCreatePackageModal}
                  className={
                    activeTab === 'packages' || allPackages.length === 0
                      ? EXECUTIVE_PRIMARY_BTN_CLASS
                      : EXECUTIVE_OUTLINE_BTN_CLASS
                  }
                >
                  <Plus
                    className={
                      activeTab === 'packages' || allPackages.length === 0
                        ? 'w-4 h-4'
                        : 'w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400'
                    }
                  />
                  <span>Create Package</span>
                </button>
                {allPackages.length > 0 && activeTab === 'fares' && (
                  <button
                    type="button"
                    onClick={() => openCreateFareModal()}
                    className={EXECUTIVE_PRIMARY_BTN_CLASS}
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add Vehicle Fare</span>
                  </button>
                )}
              </>
            )}
          </>
        }
      />

      {/* ─── 2. Top 6 Navy Metric Cards (Matching FareRules & Geographic UI) ── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3.5 w-full min-w-0">
        <PricingMetricCard
          icon={<Clock className="w-5 h-5" />}
          value={metrics.totalPackages}
          label="Total Packages"
          sublabel={`${metrics.activePackages} active • ${metrics.inactivePackages} inactive`}
        />
        <PricingMetricCard
          icon={<CheckCircle2 className="w-5 h-5" />}
          value={metrics.activePackages}
          label="Active Packages"
          sublabel="Published in Customer App"
        />
        <PricingMetricCard
          icon={<PauseCircle className="w-5 h-5" />}
          value={metrics.inactivePackages}
          label="Inactive Packages"
          sublabel={metrics.inactivePackages > 0 ? 'Archived or paused' : 'No inactive packages'}
        />
        <PricingMetricCard
          icon={<MapPin className="w-5 h-5" />}
          value={metrics.citiesCovered.length}
          label="Cities Covered"
          sublabel={metrics.citiesCovered.join(', ') || 'None yet'}
        />
        <PricingMetricCard
          icon={<Car className="w-5 h-5" />}
          value={metrics.totalFares}
          label="Vehicle Fares"
          sublabel={metrics.vehiclesCovered.join(', ') || 'No vehicles attached'}
        />
        <PricingMetricCard
          icon={<Layers className="w-5 h-5" />}
          value={metrics.activeFares}
          label="Active Fare Cards"
          badge={
            <span
              title="Hourly packages + distance overage billing"
              className="inline-flex items-center"
            >
              <Info className="w-3.5 h-3.5 text-slate-400 cursor-pointer" />
            </span>
          }
          sublabel={pluralize(metrics.vehiclesCovered.length, 'vehicle category', 'vehicle categories')}
        />
      </div>

      {/* ─── 3. Unified View Tabs + Pill Status + Single-Row Filter Bar ───── */}
      <UnderlineTabs
        tabs={underlineTabs}
        activeTab={activeTab}
        onChange={(id) => setActiveTab(id as ActiveViewTab)}
      />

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
        {activeTab === 'fares' ? (
          <>
            <ExecutiveFilterSelect
              label="Package Tier"
              value={selectedPackageFilter}
              onChange={setSelectedPackageFilter}
              options={[
                { value: 'ALL', label: 'All Packages' },
                ...allPackages.map((p) => ({
                  value: p.id,
                  label: `${p.name} (${p.cityCode})`,
                })),
              ]}
              className="lg:col-span-2"
            />
            <ExecutiveFilterSelect
              label="Vehicle Category"
              value={selectedVehicleFilter}
              onChange={setSelectedVehicleFilter}
              options={[
                { value: 'ALL', label: 'All Vehicles' },
                ...vehicleTypes.map((vt) => ({
                  value: vt.id,
                  label: vehicleTypeLabel(vt),
                })),
              ]}
              className="lg:col-span-2"
            />
            <ExecutiveFilterSelect
              label="City Scope"
              value={selectedCity}
              onChange={setSelectedCity}
              options={[
                { value: 'ALL', label: 'All Cities' },
                { value: 'GLOBAL', label: 'GLOBAL (Fallback)' },
                ...cities.map((c) => ({ value: c.code, label: `${c.name} (${c.code})` })),
              ]}
              className="lg:col-span-2"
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
              placeholder="Search package, vehicle, or city..."
              className="lg:col-span-3"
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
          </>
        ) : (
          <>
            <ExecutiveFilterSelect
              label="City Scope"
              value={selectedCity}
              onChange={setSelectedCity}
              options={[
                { value: 'ALL', label: 'All Cities' },
                { value: 'GLOBAL', label: 'GLOBAL (Fallback)' },
                ...cities.map((c) => ({ value: c.code, label: `${c.name} (${c.code})` })),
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
              placeholder="Search rental packages by name, code, or city..."
              className="lg:col-span-6"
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
          </>
        )}
      </ExecutiveFilterBar>

      {loadError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/30 dark:border-rose-800 px-4 py-3 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{extractErrorMessage(loadError)}</span>
          </div>
          <button
            type="button"
            onClick={() => void refetch()}
            className="text-xs font-semibold underline"
          >
            Retry
          </button>
        </div>
      )}

      {/* ─── 4. Single Table Card Based on Active Tab ────────────────────── */}
      {activeTab === 'fares' ? (
        <SectionCard
          title="VEHICLE RENTAL FARES"
          count={filteredFares.length}
          description="Compare Package × Vehicle tariffs side by side. Click any fare row to inspect terms and simulate trip overages."
          icon={<Car className="w-[18px] h-[18px]" strokeWidth={2} />}
          headerRight={
            canWrite ? (
              <div className="flex items-center gap-2 flex-wrap">
                {allPackages.length >= 2 && (
                  <button
                    type="button"
                    onClick={openCloneModal}
                    className={EXECUTIVE_OUTLINE_BTN_CLASS}
                  >
                    <Copy className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
                    <span>Clone Fares</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => openCreateFareModal()}
                  className={EXECUTIVE_PRIMARY_BTN_CLASS}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Vehicle Fare</span>
                </button>
              </div>
            ) : undefined
          }
        >
          <DataTable
            data={filteredFares}
            columns={fareColumns}
            selectable={false}
            compact={true}
            isLoading={isLoading}
            hideToolbar={true}
            rowIdKey="id"
            className="border-0 shadow-none rounded-none bg-transparent"
            onRowClick={(row) => setDetailFare(row)}
            emptyMessage={
              allPackages.length === 0
                ? 'Create a Rental Package first, then attach vehicle fares here.'
                : 'No vehicle rental fares match the selected filters.'
            }
            resultLabel="vehicle fares"
            pageSizeOptions={[5, 10, 25, 50]}
          />
        </SectionCard>
      ) : (
        <SectionCard
          title="RENTAL PACKAGES"
          count={filteredPackages.length}
          description="Hourly + included distance tiers. Click Vehicle Fares coverage to filter fares for that package."
          icon={<Clock className="w-[18px] h-[18px]" strokeWidth={2} />}
          headerRight={
            canWrite ? (
              <button
                type="button"
                onClick={openCreatePackageModal}
                className={EXECUTIVE_PRIMARY_BTN_CLASS}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create Package</span>
              </button>
            ) : undefined
          }
        >
          <DataTable
            data={filteredPackages}
            columns={packageColumns}
            selectable={false}
            compact={true}
            isLoading={isLoading}
            hideToolbar={true}
            rowIdKey="id"
            className="border-0 shadow-none rounded-none bg-transparent"
            onRowClick={(row) => setDetailPackage(row)}
            emptyMessage="No rental packages match the current filters."
            resultLabel="rental packages"
            pageSizeOptions={[5, 10, 25, 50]}
          />
        </SectionCard>
      )}

      {/* ─── Vehicle Fare Details & Live Overage Simulator Modal ─────────── */}
      <PricingDetailsModal
        isOpen={detailFare !== null}
        onClose={() => setDetailFare(null)}
        badge={detailFare ? detailFare.vehicleTypeCode : ''}
        title={detailFare ? `${detailFare.vehicleTypeName} · ${detailFare.packageName}` : ''}
        subtitle={detailFare ? `${detailFare.packageCode} · ${detailFare.cityCode}` : ''}
        statusBadges={
          detailFare
            ? [
                {
                  label: detailFare.isActive ? 'Active' : 'Inactive',
                  tone: detailFare.isActive ? 'emerald' : 'rose',
                },
              ]
            : []
        }
        footerActions={
          detailFare && canWrite ? (
            <button
              type="button"
              onClick={() => {
                const target = detailFare
                setDetailFare(null)
                openEditFareModal(target)
              }}
              className={EXECUTIVE_OUTLINE_BTN_CLASS}
            >
              <Pencil className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
              <span>Edit Fare Card</span>
            </button>
          ) : undefined
        }
      >
        {detailFare && detailsSimResult && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <DetailsKpiCard
                icon={<DollarSign className="w-3.5 h-3.5" />}
                label="Package Base"
                value={`₹${detailFare.packageBaseFare}`}
                sublabel={`${formatRentalDuration(detailFare.durationMinutes)} • ${detailFare.includedKm} km`}
                compact
                highlighted
              />
              <DetailsKpiCard
                icon={<Calculator className="w-3.5 h-3.5" />}
                label="Extra / Km"
                value={`₹${detailFare.extraKmRate}`}
                compact
              />
              <DetailsKpiCard
                icon={<Clock className="w-3.5 h-3.5" />}
                label="Extra / Min"
                value={`₹${detailFare.extraMinuteRate}`}
                compact
              />
            </div>

            {/* Interactive Trip Overage Simulator */}
            <div className="rounded-xl border border-[#1F2B6D]/20 dark:border-blue-800/40 bg-blue-50/50 dark:bg-blue-950/20 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 text-xs font-bold text-[#1F2B6D] dark:text-blue-300">
                  <Calculator className="w-4 h-4" />
                  <span>Live Overage Fare Simulator</span>
                </div>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Base includes {formatRentalDuration(detailFare.durationMinutes)} & {detailFare.includedKm} km
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                <label className="block">
                  <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Extra Overtime (min)
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={600}
                    value={simExtraMinInput}
                    onChange={(e) => setSimExtraMinInput(e.target.value)}
                    className={`${EXECUTIVE_INPUT_CLASS} mt-1 bg-white dark:bg-slate-900`}
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Extra Distance (km)
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={500}
                    value={simExtraKmInput}
                    onChange={(e) => setSimExtraKmInput(e.target.value)}
                    className={`${EXECUTIVE_INPUT_CLASS} mt-1 bg-white dark:bg-slate-900`}
                  />
                </label>
                <div className="rounded-xl bg-[#1F2B6D] text-white px-3.5 py-2.5 text-right">
                  <div className="text-[10px] uppercase tracking-wider opacity-80 font-semibold">
                    Simulated Subtotal
                  </div>
                  <div className="text-lg font-extrabold leading-tight">
                    ₹{detailsSimResult.estimatedSubtotal.toLocaleString()}
                  </div>
                </div>
              </div>

              <p className="text-[11px] text-slate-600 dark:text-slate-300">
                Breakdown: Base ₹{detailFare.packageBaseFare} + Time Overage ₹{detailsSimResult.extraMinuteCharge} (
                {detailsSimResult.extraMinutes}m) + Km Overage ₹{detailsSimResult.extraKmCharge} (
                {detailsSimResult.extraKm} km){detailFare.bookingFee > 0 ? ` + Booking Fee ₹${detailFare.bookingFee}` : ''} (before GST/platform fee).
              </p>
            </div>

            <DetailsSpecList>
              <DetailsSpecRow
                icon={<MapPin className="w-4 h-4" />}
                label="Scope"
                value={`${detailFare.cityCode}${detailFare.serviceZoneName ? ` • ${detailFare.serviceZoneName}` : ''}`}
              />
              <DetailsSpecRow
                icon={<Clock className="w-4 h-4" />}
                label="Pickup Waiting Policy"
                value={
                  detailFare.waitingEnabled === false
                    ? `Disabled (saved: ${detailFare.freeWaitingMinutes} min · ₹${detailFare.waitingChargePerMinute}/min)`
                    : `${detailFare.freeWaitingMinutes} min free · ₹${detailFare.waitingChargePerMinute}/min${detailFare.maxWaitingCharge != null ? ` (cap ₹${detailFare.maxWaitingCharge})` : ''}`
                }
              />
              <DetailsSpecRow
                icon={<Receipt className="w-4 h-4" />}
                label="Booking Fee / Platform Fee"
                value={`₹${detailFare.bookingFee} • ${detailFare.platformFeePct}%${detailFare.platformFeeFlat != null ? ` (₹${detailFare.platformFeeFlat} flat)` : ''}`}
              />
              <DetailsSpecRow
                icon={<Info className="w-4 h-4" />}
                label="Tax & Commission Overrides"
                value={`Tax: ${detailFare.taxRatePct != null ? `${detailFare.taxRatePct}%` : 'Default'} · Commission: ${detailFare.commissionRatePct != null ? `${detailFare.commissionRatePct}%` : 'Default'}`}
              />
            </DetailsSpecList>
          </div>
        )}
      </PricingDetailsModal>

      {/* ─── Package Details Modal (PricingDetailsModal) ──────────────────── */}
      <PricingDetailsModal
        isOpen={detailPackage !== null}
        onClose={() => setDetailPackage(null)}
        badge={detailPackage ? detailPackage.cityCode : ''}
        title={detailPackage?.name ?? ''}
        subtitle={
          detailPackage
            ? `${detailPackage.code} · ${detailPackage.description || 'Hourly + Km Rental Package'}`
            : ''
        }
        statusBadges={
          detailPackage
            ? [
                {
                  label: detailPackage.isActive ? 'Active' : 'Inactive',
                  tone: detailPackage.isActive ? 'emerald' : 'rose',
                },
              ]
            : []
        }
        footerActions={
          detailPackage && canWrite ? (
            <>
              <button
                type="button"
                onClick={() => {
                  const target = detailPackage
                  setDetailPackage(null)
                  openEditPackageModal(target)
                }}
                className={EXECUTIVE_OUTLINE_BTN_CLASS}
              >
                <Pencil className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
                <span>Edit Package</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = detailPackage
                  setDetailPackage(null)
                  jumpToPackageFares(target.id)
                }}
                className={EXECUTIVE_PRIMARY_BTN_CLASS}
              >
                <Car className="w-3.5 h-3.5" />
                <span>View Vehicle Fares ({detailPackage.fares.length})</span>
              </button>
            </>
          ) : undefined
        }
      >
        {detailPackage && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <DetailsKpiCard
                icon={<Clock className="w-3.5 h-3.5" />}
                label="Included Time"
                value={formatRentalDuration(detailPackage.durationMinutes)}
                compact
                highlighted
              />
              <DetailsKpiCard
                icon={<MapPin className="w-3.5 h-3.5" />}
                label="Included Distance"
                value={`${detailPackage.includedKm} km`}
                compact
              />
              <DetailsKpiCard
                icon={<Car className="w-3.5 h-3.5" />}
                label="Active Fares"
                value={`${detailPackage.activeFareCount}/${detailPackage.fareCount}`}
                compact
              />
              <DetailsKpiCard
                icon={<Layers className="w-3.5 h-3.5" />}
                label="Sort Order"
                value={detailPackage.displayOrder}
                compact
              />
            </div>

            <DetailsSpecList>
              <DetailsSpecRow
                icon={<Receipt className="w-4 h-4" />}
                label="Package Code"
                value={detailPackage.code}
              />
              <DetailsSpecRow
                icon={<MapPin className="w-4 h-4" />}
                label="City Scope"
                value={detailPackage.cityCode}
              />
              <DetailsSpecRow
                icon={<Info className="w-4 h-4" />}
                label="Description"
                value={detailPackage.description || '—'}
              />
            </DetailsSpecList>
          </div>
        )}
      </PricingDetailsModal>

      {/* ─── Create / Edit Package FormModal ──────────────────────────────── */}
      <FormModal
        isOpen={packageModalOpen}
        onClose={() => setPackageModalOpen(false)}
        icon={<Clock className="w-5 h-5" />}
        title={
          editingPackage ? `Edit Rental Package · ${editingPackage.code}` : 'Create Rental Package'
        }
        subtitle="Define included hours, distance allowance, city scope, and display order."
        maxWidthClass="max-w-lg"
        onSubmit={(e) => void handleSavePackage(e)}
        submitLabel={editingPackage ? 'Save Package' : 'Create Package'}
        isSubmitting={createPackageMut.isPending || updatePackageMut.isPending}
      >
        {!editingPackage && (
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Quick Presets
            </p>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_PACKAGE_PRESETS.map((preset) => (
                <button
                  key={preset.code}
                  type="button"
                  onClick={() => {
                    setPkgCode(preset.code)
                    setPkgName(preset.name)
                    setPkgDurationMinutes(String(preset.durationMinutes))
                    setPkgIncludedKm(String(preset.includedKm))
                    setPkgDisplayOrder(String(preset.displayOrder))
                  }}
                  className="px-2.5 py-1 rounded-full border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-[#1F2B6D] dark:text-slate-200 hover:bg-blue-50/70 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {preset.name}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block">
            <span className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
              Package Code *
            </span>
            <input
              type="text"
              required
              value={pkgCode}
              onChange={(e) => setPkgCode(e.target.value)}
              placeholder="RENTAL_2H_20KM"
              className={`${EXECUTIVE_INPUT_CLASS} mt-1 font-mono`}
            />
          </label>
          <label className="block">
            <span className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
              Display Name *
            </span>
            <input
              type="text"
              required
              value={pkgName}
              onChange={(e) => setPkgName(e.target.value)}
              placeholder="2 Hrs • 20 Km"
              className={`${EXECUTIVE_INPUT_CLASS} mt-1`}
            />
          </label>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <label className="block">
            <span className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
              Duration (min)
            </span>
            <input
              type="number"
              min={15}
              max={1440}
              required
              value={pkgDurationMinutes}
              onChange={(e) => setPkgDurationMinutes(e.target.value)}
              className={`${EXECUTIVE_INPUT_CLASS} mt-1`}
            />
          </label>
          <label className="block">
            <span className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
              Included Km
            </span>
            <input
              type="number"
              min={1}
              max={2000}
              step="0.5"
              required
              value={pkgIncludedKm}
              onChange={(e) => setPkgIncludedKm(e.target.value)}
              className={`${EXECUTIVE_INPUT_CLASS} mt-1`}
            />
          </label>
          <label className="block">
            <span className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
              Sort Order
            </span>
            <input
              type="number"
              min={0}
              max={999}
              value={pkgDisplayOrder}
              onChange={(e) => setPkgDisplayOrder(e.target.value)}
              className={`${EXECUTIVE_INPUT_CLASS} mt-1`}
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block">
            <span className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
              City Scope
            </span>
            <select
              value={pkgCityCode}
              onChange={(e) => setPkgCityCode(e.target.value)}
              className={`${EXECUTIVE_INPUT_CLASS} mt-1`}
            >
              <option value="GLOBAL">GLOBAL (All Cities)</option>
              {cities.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name} ({c.code})
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2 pt-5 cursor-pointer">
            <input
              type="checkbox"
              checked={pkgIsActive}
              onChange={(e) => setPkgIsActive(e.target.checked)}
              className="rounded border-slate-300 text-[#1F2B6D]"
            />
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Package active in Customer App
            </span>
          </label>
        </div>

        <label className="block">
          <span className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
            Description (optional)
          </span>
          <input
            type="text"
            value={pkgDescription}
            onChange={(e) => setPkgDescription(e.target.value)}
            placeholder="Best for errands and multiple stops in town"
            className={`${EXECUTIVE_INPUT_CLASS} mt-1`}
          />
        </label>

        {pkgFormError && (
          <p className="text-xs font-semibold text-rose-600 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 rounded-lg">
            {pkgFormError}
          </p>
        )}
      </FormModal>

      {/* ─── Create / Edit Vehicle Fare FormModal ─────────────────────────── */}
      <FormModal
        isOpen={fareModalOpen}
        onClose={() => setFareModalOpen(false)}
        icon={<Car className="w-5 h-5" />}
        title={
          editingFare ? `Edit Rental Fare · ${editingFare.vehicleTypeName}` : 'Add Vehicle Rental Fare'
        }
        subtitle="Set package base price, extra distance/time overage rates, and preview sample trip billing."
        maxWidthClass="max-w-xl"
        onSubmit={(e) => void handleSaveFare(e)}
        submitLabel={editingFare ? 'Save Fare' : 'Add Vehicle Fare'}
        isSubmitting={createFareMut.isPending || updateFareMut.isPending}
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="block">
            <span className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
              Rental Package *
            </span>
            <select
              required
              disabled={Boolean(editingFare)}
              value={farePackageId}
              onChange={(e) => setFarePackageId(e.target.value)}
              className={`${EXECUTIVE_INPUT_CLASS} mt-1 disabled:opacity-60`}
            >
              {allPackages.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.cityCode})
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
              Vehicle Type *
            </span>
            <select
              required
              disabled={Boolean(editingFare)}
              value={fareVehicleTypeId}
              onChange={(e) => setFareVehicleTypeId(e.target.value)}
              className={`${EXECUTIVE_INPUT_CLASS} mt-1 disabled:opacity-60`}
            >
              {vehicleTypes.map((vt) => (
                <option key={vt.id} value={vt.id}>
                  {vehicleTypeLabel(vt)} ({vt.code})
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
              City Scope
            </span>
            <select
              value={fareCityCode}
              onChange={(e) => {
                setFareCityCode(e.target.value)
                setFareZoneId('')
              }}
              className={`${EXECUTIVE_INPUT_CLASS} mt-1`}
            >
              <option value="GLOBAL">GLOBAL (Default)</option>
              {cities.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name} ({c.code})
                </option>
              ))}
            </select>
          </label>
        </div>

        {fareCityCode !== 'GLOBAL' && fareZones.length > 0 && (
          <label className="block">
            <span className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
              Service Zone (optional)
            </span>
            <select
              value={fareZoneId}
              onChange={(e) => setFareZoneId(e.target.value)}
              className={`${EXECUTIVE_INPUT_CLASS} mt-1`}
            >
              <option value="">All Zones in {fareCityCode}</option>
              {fareZones.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.name} ({z.zoneType})
                </option>
              ))}
            </select>
          </label>
        )}

        <div className="grid grid-cols-3 gap-3">
          <label className="block">
            <span className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
              Package Base (₹)
            </span>
            <input
              type="number"
              min={0}
              step="0.5"
              required
              value={fareBaseFare}
              onChange={(e) => setFareBaseFare(e.target.value)}
              className={`${EXECUTIVE_INPUT_CLASS} mt-1`}
            />
          </label>
          <label className="block">
            <span className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
              Extra / Km (₹)
            </span>
            <input
              type="number"
              min={0}
              step="0.5"
              required
              value={fareExtraKmRate}
              onChange={(e) => setFareExtraKmRate(e.target.value)}
              className={`${EXECUTIVE_INPUT_CLASS} mt-1`}
            />
          </label>
          <label className="block">
            <span className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
              Extra / Min (₹)
            </span>
            <input
              type="number"
              min={0}
              step="0.5"
              required
              value={fareExtraMinuteRate}
              onChange={(e) => setFareExtraMinuteRate(e.target.value)}
              className={`${EXECUTIVE_INPUT_CLASS} mt-1`}
            />
          </label>
        </div>

        <div className="p-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-[#1F2B6D]/20 dark:border-blue-800/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <span className="font-bold text-[#1F2B6D] dark:text-blue-200">
            Live Sample (+30m overtime, +5 km extra):
          </span>
          <span className="font-extrabold text-[#1F2B6D] dark:text-white">
            ≈ ₹{fareModalSample.estimatedSubtotal.toLocaleString()} before GST
          </span>
        </div>

        <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <span className="text-xs font-bold text-[#1F2B6D] dark:text-slate-200 block">
                Pickup Waiting Policy &amp; Charges
              </span>
              <span className="text-[11px] text-slate-500">
                Grace minutes before paid pickup waiting starts
              </span>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-bold text-[#1F2B6D] dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={fareWaitingEnabled}
                onChange={(e) => setFareWaitingEnabled(e.target.checked)}
                className="rounded border-slate-300 text-[#1F2B6D] focus:ring-[#1F2B6D]"
              />
              {fareWaitingEnabled ? 'Enabled' : 'Disabled'}
            </label>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <label className="block">
              <span className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
                Free Wait (min)
              </span>
              <input
                type="number"
                min={0}
                max={120}
                disabled={!fareWaitingEnabled}
                value={fareFreeWaitingMin}
                onChange={(e) => setFareFreeWaitingMin(e.target.value)}
                className={`${EXECUTIVE_INPUT_CLASS} mt-1 disabled:opacity-50`}
              />
            </label>
            <label className="block">
              <span className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
                Wait / Min (₹)
              </span>
              <input
                type="number"
                min={0}
                max={1000}
                step="0.5"
                disabled={!fareWaitingEnabled}
                value={fareWaitingPerMin}
                onChange={(e) => setFareWaitingPerMin(e.target.value)}
                className={`${EXECUTIVE_INPUT_CLASS} mt-1 disabled:opacity-50`}
              />
            </label>
            <label className="block">
              <span className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
                Max Cap (₹)
              </span>
              <input
                type="number"
                min={0}
                max={50000}
                step="1"
                placeholder="No cap"
                disabled={!fareWaitingEnabled}
                value={fareMaxWaitingCharge}
                onChange={(e) => setFareMaxWaitingCharge(e.target.value)}
                className={`${EXECUTIVE_INPUT_CLASS} mt-1 disabled:opacity-50`}
              />
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3">
          <label className="block">
            <span className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
              Booking Fee (₹)
            </span>
            <input
              type="number"
              min={0}
              step="0.5"
              value={fareBookingFee}
              onChange={(e) => setFareBookingFee(e.target.value)}
              className={`${EXECUTIVE_INPUT_CLASS} mt-1`}
            />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
              Tax Override %
            </span>
            <input
              type="number"
              min={0}
              max={100}
              step="0.1"
              value={fareTaxRatePct}
              onChange={(e) => setFareTaxRatePct(e.target.value)}
              placeholder="Inherit platform default"
              className={`${EXECUTIVE_INPUT_CLASS} mt-1`}
            />
          </label>
          <label className="block">
            <span className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
              Commission Override %
            </span>
            <input
              type="number"
              min={0}
              max={100}
              step="0.1"
              value={fareCommissionRatePct}
              onChange={(e) => setFareCommissionRatePct(e.target.value)}
              placeholder="Inherit platform default"
              className={`${EXECUTIVE_INPUT_CLASS} mt-1`}
            />
          </label>
        </div>

        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={fareIsActive}
            onChange={(e) => setFareIsActive(e.target.checked)}
            className="rounded border-slate-300 text-[#1F2B6D]"
          />
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Fare card active
          </span>
        </label>

        {fareFormError && (
          <p className="text-xs font-semibold text-rose-600 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 rounded-lg">
            {fareFormError}
          </p>
        )}
      </FormModal>

      {/* ─── Clone Fares Between Packages FormModal ───────────────────────── */}
      <FormModal
        isOpen={cloneModalOpen}
        onClose={() => setCloneModalOpen(false)}
        icon={<Copy className="w-5 h-5" />}
        title="Clone Vehicle Fares Between Packages"
        subtitle="Duplicate existing vehicle fare cards onto a new package tier with an optional base-fare multiplier."
        maxWidthClass="max-w-lg"
        onSubmit={(e) => void handleCloneFares(e)}
        submitLabel={
          clonePreviewList.length > 0
            ? `Clone ${pluralize(clonePreviewList.length, 'Fare', 'Fares')}`
            : 'Nothing to Clone'
        }
        submitDisabled={clonePreviewList.length === 0}
        isSubmitting={cloneBusy}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block">
            <span className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
              Source Package *
            </span>
            <select
              value={cloneSourcePkgId}
              onChange={(e) => setCloneSourcePkgId(e.target.value)}
              className={`${EXECUTIVE_INPUT_CLASS} mt-1`}
            >
              {allPackages.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.fares.length} fares)
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
              Target Package *
            </span>
            <select
              value={cloneTargetPkgId}
              onChange={(e) => setCloneTargetPkgId(e.target.value)}
              className={`${EXECUTIVE_INPUT_CLASS} mt-1`}
            >
              {allPackages.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.fares.length} existing)
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="block">
          <span className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
            Package Base Fare Multiplier
          </span>
          <input
            type="number"
            min={0.1}
            max={20}
            step="0.05"
            value={cloneMultiplier}
            onChange={(e) => setCloneMultiplier(e.target.value)}
            className={`${EXECUTIVE_INPUT_CLASS} mt-1`}
          />
        </label>

        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs space-y-1.5">
          <div className="font-bold text-[#1F2B6D] dark:text-blue-300">
            Ready to create {pluralize(clonePreviewList.length, 'vehicle fare', 'vehicle fares')}
          </div>
          {clonePreviewList.length > 0 ? (
            <ul className="space-y-1 text-slate-600 dark:text-slate-300">
              {clonePreviewList.map((item) => {
                const vt = vehicleTypes.find((v) => v.id === item.vehicleTypeId)
                return (
                  <li key={`${item.vehicleTypeId}-${item.cityCode}`} className="flex justify-between">
                    <span>
                      {vt ? vehicleTypeLabel(vt) : item.vehicleTypeId} ({item.cityCode})
                    </span>
                    <span className="font-bold text-[#1F2B6D] dark:text-white">
                      ₹{item.packageBaseFare} base • ₹{item.extraKmRate}/km
                    </span>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="text-slate-500">
              All vehicle fares from source already exist on target, or select two distinct packages.
            </p>
          )}
        </div>

        {cloneError && (
          <p className="text-xs font-semibold text-rose-600 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 rounded-lg">
            {cloneError}
          </p>
        )}
      </FormModal>

      {/* ─── Confirmation Modal & Success Modal ───────────────────────────── */}
      <ConfirmationModal
        isOpen={confirmTarget !== null}
        onCancel={() => setConfirmTarget(null)}
        onConfirm={() => void handleConfirmAction()}
        title={
          confirmTarget?.kind === 'package-delete'
            ? 'Delete Rental Package'
            : confirmTarget?.kind === 'fare-delete'
              ? 'Delete Vehicle Rental Fare'
              : 'Update Rental Status'
        }
        description={
          confirmTarget?.kind === 'package-delete'
            ? `Delete rental package '${confirmTarget.item.name}' (${confirmTarget.item.code})? Packages attached to historical rides cannot be removed.`
            : confirmTarget?.kind === 'package-toggle'
              ? `${confirmTarget.item.isActive ? 'Deactivate' : 'Activate'} rental package '${confirmTarget.item.name}'?`
              : confirmTarget?.kind === 'fare-delete'
                ? `Delete ${confirmTarget.item.vehicleTypeName} rental fare from ${confirmTarget.item.packageName}?`
                : confirmTarget?.kind === 'fare-toggle'
                  ? `${confirmTarget.item.isActive ? 'Deactivate' : 'Activate'} ${confirmTarget.item.vehicleTypeName} rental fare?`
                  : ''
        }
        confirmText="Confirm"
        variant={
          confirmTarget?.kind === 'package-delete' || confirmTarget?.kind === 'fare-delete'
            ? 'danger'
            : 'warning'
        }
        loading={isMutating}
      />

      <PricingSuccessModal
        isOpen={Boolean(successNotice)}
        onClose={() => setSuccessNotice(null)}
        title={successNotice?.title}
        message={successNotice?.message}
        primaryButtonText="Done"
      />
    </PageWrapper>
  )
}
