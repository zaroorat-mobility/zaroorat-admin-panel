import React, { useState, useEffect, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { ConfirmationModal } from '@/shared/components/ConfirmationModal'
import { SuccessModal } from '@/shared/components/SuccessModal'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { InfoCard, InfoCardGrid } from '@/shared/components/InfoCard'
import { Button, IconButton } from '@/shared/components/ui/Button'
import {
  ExecutiveFilterBar,
  ExecutiveFilterSelect,
  ExecutivePageHeader,
  ExecutiveSearchInput,
  PillTabs,
  SectionCard,
  EXECUTIVE_PAGE_WRAPPER_CLASS,
  formatExecutiveTimestamp,
  type ExecutiveTabItem,
} from '@/shared/components/executive'
import { api, API_ENDPOINTS } from '@/infrastructure/api'
import { useAuthStore } from '@/store/auth.store'
import { hasPermission } from '@/infrastructure/permissions'
import { VehicleTypeModal, type VehicleTypeFormData } from './VehicleTypeModal'
import { VehicleTypeDetailsModal } from './VehicleTypeDetailsModal'
import { CustomerHomeTilesSection } from './CustomerHomeTilesSection'
import {
  getGeneralSettings,
  updateGeneralSettings,
} from '@/modules/platform/system-settings/api'
import {
  buildHomeRideTilesUpdatePayload,
  normalizeAdminHomeRideTiles,
} from '@/modules/platform/system-settings/services/general-branding.service'
import {
  classifyVehicleService,
  formatCategoryLabel,
  formatMoneyAmount,
  normalizeCategoryKey,
  resolveBadge,
  resolveServiceImage,
  type ServiceTab,
  type VehicleTypeItem,
} from './vehicleTypeHelpers'
import { useToast } from '@/shared/context/toast'
import { cn } from '@/shared/utils'
import {
  Car,
  Bike,
  Plus,
  Edit2,
  Trash2,
  Power,
  ChevronUp,
  ChevronDown,
  LayoutGrid,
  Table as TableIcon,
  Users,
  Briefcase,
  AlertCircle,
  Loader2,
  Snowflake,
  Wind,
  CheckCircle2,
  MapPin,
  Eye,
} from 'lucide-react'

export type { VehicleTypeItem } from './vehicleTypeHelpers'

const VehicleImageThumbnail: React.FC<{
  src: string | null
  alt: string
  category: string
  className?: string
  fallbackClassName?: string
}> = ({
  src,
  alt,
  category,
  className = 'w-full h-full object-contain p-0.5',
  fallbackClassName = 'w-4 h-4 text-[#1F2B6D] dark:text-blue-400',
}) => {
  const [error, setError] = useState(false)

  useEffect(() => {
    setError(false)
  }, [src])

  if (!src || error) {
    return normalizeCategoryKey(category) === 'bike' ? (
      <Bike className={fallbackClassName} />
    ) : (
      <Car className={fallbackClassName} />
    )
  }

  return (
    <img
      src={src}
      alt={alt}
      className={className}
      onError={() => setError(true)}
      loading="lazy"
    />
  )
}

export const VehicleTypesListPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams()
  const queryClient = useQueryClient()
  const toast = useToast()
  const user = useAuthStore((state) => state.user)
  const canWrite = hasPermission(user, 'vehicles:write')
  const canViewSettings = hasPermission(user, 'settings:read')
  const canWriteSettings = hasPermission(user, 'settings:write')
  const [workspaceView, setWorkspaceView] = useState<'fleet' | 'home_tiles'>(() =>
    searchParams.get('tab') === 'home_tiles' ? 'home_tiles' : 'fleet',
  )
  const [services, setServices] = useState<VehicleTypeItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selectedService, setSelectedService] = useState<VehicleTypeFormData | null>(null)
  const [detailsService, setDetailsService] = useState<VehicleTypeItem | null>(null)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [toggleConfirmItem, setToggleConfirmItem] = useState<VehicleTypeItem | null>(null)
  const [toggling, setToggling] = useState(false)
  const [deleteConfirmItem, setDeleteConfirmItem] = useState<VehicleTypeItem | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [successNotice, setSuccessNotice] = useState<{ title: string; message: string } | null>(null)
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('table')
  const [reordering, setReordering] = useState(false)
  const [filterTab, setFilterTab] = useState<ServiceTab>('all')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [lastUpdated, setLastUpdated] = useState(() => formatExecutiveTimestamp())

  const fetchServices = async () => {
    setLoading(true)
    setError(null)
    try {
      const response = await api.get<VehicleTypeItem[] | { data?: VehicleTypeItem[] }>(
        API_ENDPOINTS.vehicleTypes.adminList,
      )
      const data = Array.isArray(response.data) ? response.data : (response.data?.data ?? [])
      const sorted = [...data].sort((a, b) => a.displayOrder - b.displayOrder)
      setServices(sorted)
      setLastUpdated(formatExecutiveTimestamp())
    } catch (err: any) {
      const message =
        err?.response?.data?.message || err?.message || 'Failed to load vehicle services.'
      setError(message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void fetchServices()
  }, [])

  useEffect(() => {
    if (canViewSettings && searchParams.get('tab') === 'home_tiles') {
      setWorkspaceView('home_tiles')
    }
  }, [canViewSettings, searchParams])

  const switchWorkspaceView = (nextView: 'fleet' | 'home_tiles') => {
    setWorkspaceView(nextView)
    const nextParams = new URLSearchParams(searchParams)
    if (nextView === 'home_tiles') {
      nextParams.set('tab', 'home_tiles')
    } else {
      nextParams.delete('tab')
    }
    setSearchParams(nextParams, { replace: true })
  }

  const stats = useMemo(() => {
    let ac = 0
    let nonAc = 0
    let other = 0
    for (const s of services) {
      const kind = classifyVehicleService(s)
      if (kind === 'ac') ac += 1
      else if (kind === 'non_ac') nonAc += 1
      else other += 1
    }
    return { total: services.length, ac, nonAc, other }
  }, [services])

  const categoryOptions = useMemo(() => {
    const keys = new Set<string>(['car', 'auto', 'bike'])
    for (const s of services) {
      keys.add(normalizeCategoryKey(s.category))
    }
    return [
      { value: 'all', label: 'All categories' },
      ...Array.from(keys).map((key) => ({ value: key, label: formatCategoryLabel(key) })),
    ]
  }, [services])

  const hasFilters = Boolean(search.trim() || statusFilter !== 'all' || categoryFilter !== 'all')
  const canReorder = canWrite && filterTab === 'all' && !hasFilters

  const displayedServices = useMemo(() => {
    const q = search.trim().toLowerCase()
    return services.filter((item) => {
      if (filterTab !== 'all' && classifyVehicleService(item) !== filterTab) return false
      if (statusFilter === 'active' && !item.isActive) return false
      if (statusFilter === 'inactive' && item.isActive) return false
      if (categoryFilter !== 'all' && normalizeCategoryKey(item.category) !== categoryFilter) {
        return false
      }

      if (q) {
        const hay = [
          item.name,
          item.code,
          item.description,
          item.badge,
          item.category,
          formatCategoryLabel(item.category),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [services, filterTab, search, statusFilter, categoryFilter])

  const handleConfirmToggle = async () => {
    if (!toggleConfirmItem) return
    const item = toggleConfirmItem
    try {
      setToggling(true)
      await api.patch(API_ENDPOINTS.vehicleTypes.toggle(item.id))
      const willBeActive = !item.isActive
      setServices((prev) =>
        prev.map((s) => (s.id === item.id ? { ...s, isActive: willBeActive } : s)),
      )
      setToggleConfirmItem(null)
      setSuccessNotice({
        title: willBeActive ? 'Fleet Service Activated' : 'Fleet Service Deactivated',
        message: `"${item.name}" is now ${willBeActive ? 'available' : 'hidden'} in mobile apps.`,
      })
    } catch (err: any) {
      toast.error(
        'Action Failed',
        err?.response?.data?.message || err?.message || 'Failed to toggle service status.',
      )
    } finally {
      setToggling(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteConfirmItem) return
    try {
      setDeleting(true)
      const res = await api.delete<{
        success?: boolean
        data?: { outcome?: 'deleted' | 'archived' }
      }>(API_ENDPOINTS.vehicleTypes.delete(deleteConfirmItem.id))
      const outcome = res.data?.data?.outcome ?? 'deleted'
      const deletedName = deleteConfirmItem.name
      const targetId = deleteConfirmItem.id
      if (outcome === 'archived') {
        setServices((prev) =>
          prev.map((s) => (s.id === targetId ? { ...s, isActive: false, displayOrder: -1 } : s)),
        )
        setDeleteConfirmItem(null)
        setSuccessNotice({
          title: 'Fleet Service Archived',
          message: `"${deletedName}" has existing vehicles, rides, quotes, rental fares, or outstation plans, so it was deactivated and archived instead of permanently deleted.`,
        })
      } else {
        setServices((prev) => prev.filter((s) => s.id !== targetId))
        setDeleteConfirmItem(null)
        setSuccessNotice({
          title: 'Fleet Service Deleted',
          message: `"${deletedName}" has been permanently removed from the catalog.`,
        })
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
            'Failed to delete service.'
      toast.error('Delete Failed', msg)
    } finally {
      setDeleting(false)
    }
  }

  const handleMoveOrder = async (itemId: string, direction: 'up' | 'down') => {
    const index = services.findIndex((s) => s.id === itemId)
    if (index === -1) return
    const targetIndex = direction === 'up' ? index - 1 : index + 1
    if (targetIndex < 0 || targetIndex >= services.length) return

    const newServices = [...services]
    const temp = newServices[index]
    newServices[index] = newServices[targetIndex]
    newServices[targetIndex] = temp

    const reordered = newServices.map((item, idx) => ({
      ...item,
      displayOrder: idx + 1,
    }))
    setServices(reordered)

    setReordering(true)
    try {
      await api.put(API_ENDPOINTS.vehicleTypes.reorder, {
        orderings: reordered.map((item) => ({
          id: item.id,
          displayOrder: item.displayOrder,
        })),
      })
      toast.info('Priority Order Saved', 'Fleet display order updated.')
    } catch (err: any) {
      toast.error('Reorder Failed', 'Could not save priority order.')
      console.error('Failed to save reordering:', err)
      void fetchServices()
    } finally {
      setReordering(false)
    }
  }

  const handleEdit = (item: VehicleTypeItem) => {
    setSelectedService({
      id: item.id,
      code: item.code,
      name: item.name,
      category: normalizeCategoryKey(item.category),
      hasAc: Boolean(item.hasAc),
      badge: item.badge ?? '',
      description: item.description ?? '',
      imageUrl: item.imageUrl || '',
      imageFileId: item.imageFileId || '',
      icon: item.icon || '',
      passengerCapacity: item.passengerCapacity ?? 4,
      luggageCapacity: item.luggageCapacity ?? 0,
      displayOrder: item.displayOrder,
      isActive: item.isActive,
    })
    setIsModalOpen(true)
  }

  const handleCreateNew = () => {
    setSelectedService(null)
    setIsModalOpen(true)
  }

  const tabs: ExecutiveTabItem[] = [
    { id: 'all', label: 'All Services', count: stats.total },
    { id: 'ac', label: 'AC Rides', count: stats.ac },
    { id: 'non_ac', label: 'Non-AC Rides', count: stats.nonAc },
    { id: 'other', label: 'Other (Auto & Bike)', count: stats.other },
  ]

  const columns: DataTableColumn<VehicleTypeItem>[] = [
    {
      key: 'displayOrder',
      label: 'Order',
      sortable: true,
      render: (_, item) => {
        const serviceIndex = services.findIndex((s) => s.id === item.id)
        return (
          <div className="flex items-center gap-1 font-mono font-bold text-xs text-slate-600 dark:text-slate-300">
            <span>#{item.displayOrder}</span>
            {canWrite && (
              <div className="flex flex-col">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    void handleMoveOrder(item.id, 'up')
                  }}
                  disabled={!canReorder || serviceIndex <= 0 || reordering}
                  className="text-slate-400 hover:text-[#1F2B6D] dark:hover:text-white disabled:opacity-25 cursor-pointer"
                  title={canReorder ? 'Move up' : 'Clear filters to reorder'}
                  aria-label={`Move ${item.name} up`}
                >
                  <ChevronUp className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    void handleMoveOrder(item.id, 'down')
                  }}
                  disabled={!canReorder || serviceIndex >= services.length - 1 || reordering}
                  className="text-slate-400 hover:text-[#1F2B6D] dark:hover:text-white disabled:opacity-25 cursor-pointer"
                  title={canReorder ? 'Move down' : 'Clear filters to reorder'}
                  aria-label={`Move ${item.name} down`}
                >
                  <ChevronDown className="w-3 h-3" />
                </button>
              </div>
            )}
          </div>
        )
      },
    },
    {
      key: 'name',
      label: 'Service',
      sortable: true,
      align: 'left',
      render: (_, item) => {
        const imgSrc = resolveServiceImage(item)
        const hasCustomMapIcon = Boolean(
          item.icon && (item.icon.startsWith('http') || item.icon.startsWith('/')),
        )
        return (
          <div className="flex items-center gap-3">
            <div className="w-10 h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-[#1F2B6D]/[0.04] dark:bg-slate-800 overflow-hidden shrink-0 flex items-center justify-center">
              <VehicleImageThumbnail
                src={imgSrc}
                alt={item.name}
                category={item.category}
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-bold text-xs text-slate-900 dark:text-slate-100">
                  {item.name}
                </span>
                {hasCustomMapIcon && (
                  <span
                    className="inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded bg-[#1F2B6D]/[0.07] text-[#1F2B6D] dark:bg-slate-800 dark:text-blue-400 font-semibold"
                    title="Custom Top-View GPS Marker Active"
                  >
                    <MapPin className="w-2.5 h-2.5" />
                    Map Icon
                  </span>
                )}
              </div>
              {item.description ? (
                <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-xs block">
                  {item.description}
                </span>
              ) : (
                <span className="text-[10.5px] text-slate-400 italic block">No description</span>
              )}
            </div>
          </div>
        )
      },
    },
    {
      key: 'code',
      label: 'Code',
      sortable: true,
      render: (value) => (
        <span className="font-mono font-semibold text-xs text-slate-700 dark:text-slate-300">
          {value}
        </span>
      ),
    },
    {
      key: 'category',
      label: 'Category',
      sortable: true,
      render: (_, item) => (
        <span className="font-medium text-xs text-slate-700 dark:text-slate-300">
          {formatCategoryLabel(item.category)}
        </span>
      ),
    },
    {
      key: 'badge',
      label: 'Badge',
      align: 'center',
      render: (_, item) => {
        const badge = resolveBadge(item)
        return badge ? (
          <span className="font-semibold text-xs text-[#1F2B6D] dark:text-blue-400">
            {badge}
          </span>
        ) : (
          <span className="text-slate-400 text-[11px]">—</span>
        )
      },
    },
    {
      key: 'passengerCapacity',
      label: 'Seats',
      sortable: true,
      align: 'center',
      render: (value) => (
        <span className="text-xs text-slate-700 dark:text-slate-300">{value ?? 4} seats</span>
      ),
    },
    {
      key: 'luggageCapacity',
      label: 'Luggage',
      sortable: true,
      align: 'center',
      render: (value) => {
        const count = value ?? 0
        return (
          <span className="text-xs text-slate-700 dark:text-slate-300">
            {count} {count === 1 ? 'bag' : 'bags'}
          </span>
        )
      },
    },
    {
      key: 'baseFare',
      label: 'Pricing Summary',
      align: 'left',
      render: (_, item) => {
        const pricing = item.pricingSummary
        const base = pricing?.baseFare ?? item.baseFare
        const perKm = pricing?.perKmRate ?? item.perKmRate
        const currency = pricing?.currency || 'INR'
        if (base === null || base === undefined) {
          return <span className="text-[11px] text-slate-400">Not configured</span>
        }
        return (
          <div className="text-xs leading-snug">
            <span className="font-semibold text-slate-800 dark:text-slate-200 block">
              Base {formatMoneyAmount(base, currency)}
              {perKm !== null && perKm !== undefined ? ` • ${formatMoneyAmount(perKm, currency)}/km` : ''}
            </span>
            {pricing && (
              <span className="text-[10.5px] text-slate-500 dark:text-slate-400">
                Min {formatMoneyAmount(pricing.minimumFare, currency)} • {pricing.cityCode}
              </span>
            )}
          </div>
        )
      },
    },
    {
      key: 'isActive',
      label: 'Status',
      sortable: true,
      align: 'center',
      render: (value) => (
        <span
          className={cn(
            'inline-flex items-center gap-1.5 font-semibold text-xs',
            value ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400',
          )}
        >
          <span
            className={cn(
              'w-1.5 h-1.5 rounded-full',
              value ? 'bg-emerald-500' : 'bg-slate-400',
            )}
          />
          {value ? 'Active' : 'Inactive'}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (_, item) => (
        <div
          className="flex items-center justify-end gap-1.5"
          onClick={(e) => e.stopPropagation()}
        >
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setDetailsService(item)}
            icon={<Eye className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />}
          >
            View
          </Button>
          {canWrite && (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleEdit(item)}
                icon={<Edit2 className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />}
              >
                Edit
              </Button>
              <IconButton
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setToggleConfirmItem(item)}
                title={item.isActive ? 'Deactivate' : 'Activate'}
                aria-label={`${item.isActive ? 'Deactivate' : 'Activate'} ${item.name}`}
                className={cn(
                  'h-8 w-8',
                  item.isActive ? 'text-[#1F2B6D] dark:text-blue-400' : 'text-slate-400',
                )}
                icon={<Power className="w-3.5 h-3.5" />}
              />
              <IconButton
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setDeleteConfirmItem(item)}
                title="Delete Service"
                aria-label={`Delete ${item.name}`}
                className="h-8 w-8 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-900/60 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                icon={<Trash2 className="w-3.5 h-3.5" />}
              />
            </>
          )}
        </div>
      ),
    },
  ]

  return (
    <PageWrapper className={EXECUTIVE_PAGE_WRAPPER_CLASS}>
      <ExecutivePageHeader
        title="Fleet Services & Vehicle Types"
        description="Manage dispatchable vehicle tiers, passenger capacities, pricing summaries, and Customer Home Book a ride tiles in one place."
        lastUpdated={lastUpdated}
        onRefresh={() => void fetchServices()}
        isRefreshing={loading}
        actions={
          <div className="flex items-center gap-2.5 flex-wrap justify-end">
            {workspaceView === 'fleet' && (
              <div className="flex bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  className={cn(
                    'px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer',
                    viewMode === 'grid'
                      ? 'bg-white dark:bg-slate-900 text-[#1F2B6D] dark:text-blue-400 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200',
                  )}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  Grid
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('table')}
                  className={cn(
                    'px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer',
                    viewMode === 'table'
                      ? 'bg-white dark:bg-slate-900 text-[#1F2B6D] dark:text-blue-400 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200',
                  )}
                >
                  <TableIcon className="w-3.5 h-3.5" />
                  Table
                </button>
              </div>
            )}

            {canWrite && (
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={handleCreateNew}
                icon={<Plus className="w-4 h-4" />}
              >
                Add New Service
              </Button>
            )}
          </div>
        }
      />

      {canViewSettings && (
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="inline-flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => switchWorkspaceView('fleet')}
              className={cn(
                'px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer',
                workspaceView === 'fleet'
                  ? 'bg-white dark:bg-slate-900 text-[#1F2B6D] dark:text-blue-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200',
              )}
            >
              <Car className="w-3.5 h-3.5" />
              Fleet Services ({services.length})
            </button>
            <button
              type="button"
              onClick={() => switchWorkspaceView('home_tiles')}
              className={cn(
                'px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer',
                workspaceView === 'home_tiles'
                  ? 'bg-white dark:bg-slate-900 text-[#1F2B6D] dark:text-blue-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200',
              )}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Home Ride Tiles
            </button>
          </div>
        </div>
      )}

      {workspaceView === 'home_tiles' && canViewSettings ? (
        <CustomerHomeTilesSection
          fleetServices={services}
          canWriteSettings={canWriteSettings}
          canEditFleet={canWrite}
          onEditFleetService={handleEdit}
        />
      ) : (
        <>

      {/* ───── METRIC STATS (Single-Color Brand Navy) ───── */}
      <InfoCardGrid cols={4} className="gap-3.5">
        <InfoCard
          label="Total Fleet"
          value={stats.total}
          icon={Car}
          variant="blue"
          subtitle="Registered fleet services"
          loading={loading}
        />
        <InfoCard
          label="AC Rides"
          value={stats.ac}
          icon={Snowflake}
          variant="blue"
          subtitle="Air-conditioned cab options"
          loading={loading}
        />
        <InfoCard
          label="Non-AC Rides"
          value={stats.nonAc}
          icon={Wind}
          variant="blue"
          subtitle="Economical cab options"
          loading={loading}
        />
        <InfoCard
          label="Other Rides"
          value={stats.other}
          icon={CheckCircle2}
          variant="blue"
          subtitle="Auto Rickshaws & Bikes"
          loading={loading}
        />
      </InfoCardGrid>

      <PillTabs
        tabs={tabs}
        activeTab={filterTab}
        onChange={(id) => setFilterTab(id as ServiceTab)}
      />

      <ExecutiveFilterBar
        hasActiveFilters={hasFilters}
        onReset={() => {
          setSearch('')
          setStatusFilter('all')
          setCategoryFilter('all')
        }}
      >
        <ExecutiveSearchInput
          label="Search"
          value={search}
          onChange={setSearch}
          placeholder="Search by service name, code, badge, or description..."
          className="lg:col-span-6"
        />
        <ExecutiveFilterSelect
          label="Category"
          value={categoryFilter}
          onChange={setCategoryFilter}
          options={categoryOptions}
          className="lg:col-span-3"
        />
        <ExecutiveFilterSelect
          label="Status"
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { value: 'all', label: 'All statuses' },
            { value: 'active', label: 'Active' },
            { value: 'inactive', label: 'Inactive' },
          ]}
          className="lg:col-span-3"
        />
      </ExecutiveFilterBar>

      {error && (
        <div className="p-4 text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-xl flex items-center justify-between dark:bg-rose-950/30 dark:text-rose-400 dark:border-rose-900">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={() => void fetchServices()}>
            Retry
          </Button>
        </div>
      )}

      {viewMode === 'table' ? (
        <SectionCard
          title="Fleet Services Catalog"
          description="Configured fleet service tiers, capacities, pricing summaries, and display order"
          count={displayedServices.length}
        >
          <DataTable
            data={displayedServices}
            columns={columns}
            isLoading={loading}
            isError={Boolean(error)}
            onRowClick={(item) => setDetailsService(item)}
            hideToolbar
            compact
            emptyMessage="No vehicle services match the selected filters."
          />
        </SectionCard>
      ) : loading ? (
        <div className="flex flex-col items-center justify-center py-20 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
          <Loader2 className="w-8 h-8 animate-spin text-[#1F2B6D] mb-2" />
          <p className="text-sm text-slate-500">Loading fleet services catalog...</p>
        </div>
      ) : displayedServices.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 text-center">
          <Car className="w-12 h-12 text-[#1F2B6D]/40 mb-3" />
          <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">
            No Services Found
          </h3>
          <p className="text-sm text-slate-500 max-w-sm mt-1">
            {services.length === 0
              ? 'Get started by adding your first service (e.g. Auto, Cab Mini, Bike, Cab Economy).'
              : 'No vehicle services match the active tab or filters.'}
          </p>
          {services.length === 0 && canWrite && (
            <div className="mt-4">
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={handleCreateNew}
                icon={<Plus className="w-4 h-4" />}
              >
                Add Service
              </Button>
            </div>
          )}
        </div>
      ) : (
        <SectionCard
          title="Fleet Services Grid"
          description="Visual overview of configured fleet services and display order"
          count={displayedServices.length}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 p-4">
            {displayedServices.map((item) => {
              const imgSrc = resolveServiceImage(item)
              const badge = resolveBadge(item)
              const serviceIndex = services.findIndex((s) => s.id === item.id)
              const hasCustomMapIcon = Boolean(
                item.icon && (item.icon.startsWith('http') || item.icon.startsWith('/')),
              )
              const pricing = item.pricingSummary
              const baseFare = pricing?.baseFare ?? item.baseFare
              const perKm = pricing?.perKmRate ?? item.perKmRate
              const currency = pricing?.currency || 'INR'
              const luggage = item.luggageCapacity ?? 0

              return (
                <div
                  key={item.id}
                  onClick={() => setDetailsService(item)}
                  className={cn(
                    'relative flex flex-col justify-between p-4 bg-white dark:bg-slate-900 rounded-2xl border transition-all duration-200 hover:shadow-md cursor-pointer',
                    item.isActive
                      ? 'border-slate-200 dark:border-slate-800'
                      : 'border-slate-200/60 dark:border-slate-800/60 opacity-60 bg-slate-50/50',
                  )}
                >
                  {/* Order & Reorder Controls */}
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                        #{item.displayOrder}
                      </span>
                      <span className="text-xs font-mono font-bold text-slate-400">
                        {item.code}
                      </span>
                    </div>

                    {canWrite && (
                      <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => void handleMoveOrder(item.id, 'up')}
                          disabled={!canReorder || serviceIndex <= 0 || reordering}
                          className="p-1 text-slate-400 hover:text-[#1F2B6D] dark:hover:text-slate-200 disabled:opacity-30 cursor-pointer"
                          title={canReorder ? 'Move up' : 'Clear filters to reorder'}
                        >
                          <ChevronUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleMoveOrder(item.id, 'down')}
                          disabled={!canReorder || serviceIndex >= services.length - 1 || reordering}
                          className="p-1 text-slate-400 hover:text-[#1F2B6D] dark:hover:text-slate-200 disabled:opacity-30 cursor-pointer"
                          title={canReorder ? 'Move down' : 'Clear filters to reorder'}
                        >
                          <ChevronDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Mobile Preview Visual Card */}
                  <div className="flex flex-col items-center justify-center py-4 bg-slate-50/70 dark:bg-slate-950/40 rounded-xl mb-4 px-2">
                    <div className="relative w-[74px] h-[61px] rounded-xl border border-[#D4DAE9] dark:border-slate-700 bg-[#F4F6FB] dark:bg-slate-900 overflow-hidden shadow-xs">
                      {badge && (
                        <span className="absolute top-1.5 right-2 font-semibold text-[8.5px] text-[#1F2B6D] dark:text-[#93C5FD] tracking-tight z-10 leading-none">
                          {badge}
                        </span>
                      )}

                      <VehicleImageThumbnail
                        src={imgSrc}
                        alt={item.name}
                        category={item.category}
                        className="w-full h-full object-contain p-1"
                        fallbackClassName="w-7 h-7 text-[#1F2B6D]/60 dark:text-blue-400"
                      />
                    </div>
                    <h4 className="mt-1.5 text-[11px] font-medium leading-none tracking-normal text-[#1F2B6D] dark:text-slate-100 text-center truncate w-full px-2">
                      {item.name}
                    </h4>
                    {item.description && (
                      <p className="mt-1 text-[10.5px] text-slate-500 dark:text-slate-400 text-center line-clamp-2 px-1">
                        {item.description}
                      </p>
                    )}
                  </div>

                  {/* Details */}
                  <div className="space-y-2 mb-4 text-xs text-slate-600 dark:text-slate-400">
                    <div className="flex items-center justify-between">
                      <span>Category:</span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {formatCategoryLabel(item.category)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1">
                        <Users className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
                        Seats:
                      </span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {item.passengerCapacity ?? 4}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1">
                        <Briefcase className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
                        Luggage:
                      </span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {luggage} {luggage === 1 ? 'bag' : 'bags'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Pricing:</span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200 text-[11px]">
                        {baseFare !== null && baseFare !== undefined
                          ? `${formatMoneyAmount(baseFare, currency)}${perKm !== null && perKm !== undefined ? ` • ${formatMoneyAmount(perKm, currency)}/km` : ''}`
                          : 'Not configured'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span>Map Marker:</span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200 text-[11px]">
                        {hasCustomMapIcon ? (
                          <span className="text-[#1F2B6D] dark:text-blue-400 font-medium">
                            Custom Top-View
                          </span>
                        ) : (
                          <span className="text-slate-400 font-normal">Native Vector</span>
                        )}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span>Status:</span>
                      <span
                        className={cn(
                          'inline-flex items-center gap-1.5 text-xs font-semibold',
                          item.isActive
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-400',
                        )}
                      >
                        <span
                          className={cn(
                            'w-1.5 h-1.5 rounded-full',
                            item.isActive ? 'bg-emerald-500' : 'bg-slate-400',
                          )}
                        />
                        {item.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div
                    className="flex items-center gap-2 pt-3 border-t border-slate-100 dark:border-slate-800"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setDetailsService(item)}
                      icon={<Eye className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />}
                      className="flex-1"
                    >
                      Details
                    </Button>
                    {canWrite && (
                      <>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleEdit(item)}
                          icon={<Edit2 className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />}
                          className="flex-1"
                        >
                          Edit
                        </Button>
                        <IconButton
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setToggleConfirmItem(item)}
                          title={item.isActive ? 'Deactivate' : 'Activate'}
                          className={cn(
                            item.isActive
                              ? 'text-[#1F2B6D] dark:text-blue-400'
                              : 'text-slate-400',
                          )}
                          icon={<Power className="w-3.5 h-3.5" />}
                        />
                        <IconButton
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setDeleteConfirmItem(item)}
                          title="Delete Service"
                          className="text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-900/60 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                          icon={<Trash2 className="w-3.5 h-3.5" />}
                        />
                      </>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </SectionCard>
      )}
        </>
      )}

      <VehicleTypeDetailsModal
        isOpen={Boolean(detailsService)}
        onClose={() => setDetailsService(null)}
        service={detailsService}
        canWrite={canWrite}
        onEdit={handleEdit}
      />

      {/* ───── DRAWER FOR ADD / EDIT ───── */}
      <VehicleTypeModal
        isOpen={canWrite && isModalOpen}
        onClose={() => setIsModalOpen(false)}
        vehicleType={selectedService}
        servicesCount={services.length}
        existingCodes={services.map((s) => s.code)}
        onSuccess={(info) => {
          void fetchServices()
          if (
            canWriteSettings &&
            info?.hasImage &&
            (info.category === 'auto' || info.category === 'bike')
          ) {
            const targetKey = info.category
            const singleMatchInCategory =
              services.filter((s) => normalizeCategoryKey(s.category) === targetKey).length <= 1
            if (singleMatchInCategory) {
              void (async () => {
                try {
                  const general = await getGeneralSettings()
                  const normalizedTiles = normalizeAdminHomeRideTiles(general?.homeRideTiles?.value)
                  const matchingTile = normalizedTiles.find((t) => t.key === targetKey)
                  if (matchingTile && (matchingTile.iconUrl.trim() || matchingTile.label.trim())) {
                    const synced = normalizedTiles.map((t) =>
                      t.key === targetKey ? { ...t, label: '', iconUrl: '' } : t,
                    )
                    const updated = await updateGeneralSettings(
                      buildHomeRideTilesUpdatePayload(synced),
                    )
                    queryClient.setQueryData(['settings', 'general'], updated)
                    void queryClient.invalidateQueries({ queryKey: ['settings', 'general'] })
                  }
                } catch {
                  // Non-fatal sync cleanup; Home tab shows manual Reset option if needed
                }
              })()
            }
          }
          setSuccessNotice({
            title: info?.isEditing ? 'Fleet Service Updated' : 'Fleet Service Created',
            message: info?.name
              ? `"${info.name}" has been ${info.isEditing ? 'updated' : 'created'} successfully.`
              : 'Fleet service configuration saved successfully.',
          })
        }}
      />

      {/* ───── CONFIRM TOGGLE MODAL ───── */}
      <ConfirmationModal
        isOpen={Boolean(toggleConfirmItem)}
        title={toggleConfirmItem?.isActive ? 'Deactivate Fleet Service' : 'Activate Fleet Service'}
        description={
          toggleConfirmItem?.isActive
            ? 'Deactivating hides this vehicle service type from riders in the Customer App.'
            : 'Activating makes this vehicle service type visible and bookable in the Customer App.'
        }
        itemName={
          toggleConfirmItem ? `${toggleConfirmItem.name} (${toggleConfirmItem.code})` : undefined
        }
        confirmText={toggleConfirmItem?.isActive ? 'Deactivate' : 'Activate'}
        variant={toggleConfirmItem?.isActive ? 'warning' : 'info'}
        loading={toggling}
        onConfirm={handleConfirmToggle}
        onCancel={() => setToggleConfirmItem(null)}
      />

      {/* ───── CONFIRM DELETE MODAL ───── */}
      <ConfirmationModal
        isOpen={Boolean(deleteConfirmItem)}
        title="Delete Fleet Service"
        description="Deleting removes this vehicle service type and its associated rate cards from the catalog."
        itemName={
          deleteConfirmItem ? `${deleteConfirmItem.name} (${deleteConfirmItem.code})` : undefined
        }
        confirmText="Delete Service"
        variant="danger"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteConfirmItem(null)}
      />

      <SuccessModal
        isOpen={Boolean(successNotice)}
        onClose={() => setSuccessNotice(null)}
        title={successNotice?.title}
        message={successNotice?.message}
        primaryButtonText="Back to Services"
      />
    </PageWrapper>
  )
}

export default VehicleTypesListPage
