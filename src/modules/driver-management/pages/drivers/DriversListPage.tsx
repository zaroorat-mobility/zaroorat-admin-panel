import React, { useState, useMemo, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useDrivers, useUpdateDriver, useSuspendDriver, useBlockDriver, useActivateDriver } from '../../hooks'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { ConfirmationModal } from '@/shared/components/ConfirmationModal'
import { SuccessModal } from '@/shared/components/SuccessModal'
import { InfoCard, InfoCardGrid } from '@/shared/components/InfoCard'
import { Button } from '@/shared/components/ui/Button'
import {
  ExecutiveDateInput,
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
import { useToast } from '@/shared/context/toast'
import { useAuthStore } from '@/store/auth.store'
import { hasPermission } from '@/infrastructure/permissions'
import {
  Users,
  UserCheck,
  UserX,
  Eye,
  ShieldAlert,
  Ban,
  ShieldCheck,
  Star,
  Check,
  Pencil,
  Car,
  Bike,
} from 'lucide-react'
import {
  ActionDropdown,
  EditDriverModal,
  SuspendDriverModal,
  ReactivateDriverModal,
} from '../../components'
import { FileImage } from '@/shared/components/FileImage'
import { cn } from '@/shared/utils'
import type { DriverEntity } from '../../types'

type DriverTab = 'all' | 'active' | 'offline' | 'suspended' | 'blocked'

export const DriversListPage: React.FC = () => {
  const navigate = useNavigate()
  const { error: showError } = useToast()
  const user = useAuthStore((state) => state.user)
  const canSuspend = hasPermission(user, 'drivers:write')
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())

  // Executive filter states
  const [activeTab, setActiveTab] = useState<DriverTab>('all')
  const [search, setSearch] = useState('')
  const [vehicleFilter, setVehicleFilter] = useState('all')
  const [planFilter, setPlanFilter] = useState('all')
  const [joinedFrom, setJoinedFrom] = useState('')
  const [joinedTo, setJoinedTo] = useState('')

  const [lastUpdated, setLastUpdated] = useState(() => formatExecutiveTimestamp())

  // Action modal states
  const [activeDriver, setActiveDriver] = useState<DriverEntity | null>(null)
  const [actionType, setActionType] = useState<'suspend' | 'block' | 'activate' | null>(null)
  const [actionNotes, setActionNotes] = useState('')

  // Custom modal states matching template components
  const [isEditModalOpen, setIsEditModalOpen] = useState(false)
  const [isSuspendModalOpen, setIsSuspendModalOpen] = useState(false)
  const [isReactivateModalOpen, setIsReactivateModalOpen] = useState(false)
  const [isUpdating, setIsUpdating] = useState(false)
  const [successNotice, setSuccessNotice] = useState<{ title: string; message: string } | null>(null)

  const { data, isLoading, isFetching, isError, refetch } = useDrivers({ limit: 100 })
  const { mutateAsync: updateDrv, isPending: isUpdatingDrv } = useUpdateDriver()
  const { mutate: suspendDrv, isPending: isSuspending } = useSuspendDriver()
  const { mutate: blockDrv, isPending: isBlocking } = useBlockDriver()
  const { mutate: activateDrv, isPending: isActivating } = useActivateDriver()

  // Keep last updated timestamp synchronized whenever realtime data arrives
  useEffect(() => {
    if (data) {
      setLastUpdated(formatExecutiveTimestamp())
    }
  }, [data])

  const handleRefresh = () => {
    void refetch()
    setLastUpdated(formatExecutiveTimestamp())
  }

  // Vehicle Icon Helper
  const renderVehicleIcon = (type?: string, make?: string, model?: string) => {
    const t = (type || '').toLowerCase()
    const m = `${make || ''} ${model || ''}`.toLowerCase()
    if (
      t === 'bike' ||
      m.includes('bike') ||
      m.includes('splendor') ||
      m.includes('pulsar') ||
      m.includes('scooter')
    ) {
      return <Bike className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
    }
    return <Car className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
  }

  const getMakeModelText = (row: DriverEntity) => {
    if (row.vehicleMake || row.vehicleModel) {
      return `${row.vehicleMake || ''} ${row.vehicleModel || ''}`.trim()
    }
    if (row.vehicleType === 'auto') return 'Auto'
    if (row.vehicleType === 'bike') return 'Bike'
    if (row.vehicleType === 'cab') return 'Cab'
    return '-'
  }

  const getCategoryText = (type?: string) => {
    const t = (type || '').trim().toLowerCase()
    if (!t) return '-'
    if (t === 'auto') return 'Auto'
    if (t === 'bike') return 'Bike'
    if (t === 'cab') return 'Cab'
    return t.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
  }

  const formatPhoneNumber = (phone?: string) => {
    if (!phone) return '-'
    const clean = phone.trim()
    if (clean.startsWith('+91') && clean.length >= 13) {
      return `+91 ${clean.slice(3, 8)} ${clean.slice(8)}`
    }
    if (clean.length === 10) {
      return `+91 ${clean.slice(0, 5)} ${clean.slice(5)}`
    }
    return clean
  }

  // Status Badge Helper matching screenshot
  const renderStatusBadge = (status?: string) => {
    const s = (status || '').toLowerCase()
    if (s === 'on_trip' || s === 'on_duty' || s === 'busy') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#EFF6FF] text-[#2563EB] border border-[#BFDBFE] dark:bg-blue-950/50 dark:text-blue-400 dark:border-blue-900 shadow-2xs whitespace-nowrap">
          <span className="w-1.5 h-1.5 rounded-full bg-[#2563EB]" />
          On Duty
        </span>
      )
    }
    if (s === 'active' || s === 'online') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#E8F8EE] text-[#16A34A] border border-[#BBF7D0] dark:bg-emerald-950/50 dark:text-emerald-400 dark:border-emerald-900 shadow-2xs whitespace-nowrap">
          <Check className="w-2.5 h-2.5 stroke-[3]" />
          Active
        </span>
      )
    }
    if (s === 'inactive' || s === 'offline') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#FFF7ED] text-[#EA580C] border border-[#FED7AA] dark:bg-orange-950/50 dark:text-orange-400 dark:border-orange-900 shadow-2xs whitespace-nowrap">
          <span className="w-1.5 h-1.5 rounded-full bg-[#EA580C]" />
          Inactive
        </span>
      )
    }
    if (s === 'suspended' || s === 'blocked') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#FEF2F2] text-[#DC2626] border border-[#FECACA] dark:bg-rose-950/50 dark:text-rose-400 dark:border-rose-900 shadow-2xs whitespace-nowrap">
          <span className="w-1.5 h-1.5 rounded-full bg-[#DC2626]" />
          Suspended
        </span>
      )
    }
    // Under review / pending
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#FFFBEB] text-[#D97706] border border-[#FDE68A] dark:bg-amber-950/50 dark:text-amber-400 dark:border-amber-900 shadow-2xs whitespace-nowrap">
        <span className="w-1.5 h-1.5 rounded-full bg-[#D97706]" />
        Under Review
      </span>
    )
  }

  // Subscription Badge Helper matching screenshot
  const renderSubscriptionBadge = (
    sub?: DriverEntity['subscription'],
    vehicleType?: string,
    paymentModel?: string,
  ) => {
    if (paymentModel === 'COMMISSION') {
      return (
        <div className="flex flex-col items-start leading-tight">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-950/50 dark:text-blue-400 dark:border-blue-900 shadow-2xs whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />
            Commission
          </span>
          <span className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 font-medium whitespace-nowrap">
            Per-ride model
          </span>
        </div>
      )
    }
    const status = sub?.status?.toLowerCase()
    if (status === 'active') {
      const subtitle =
        sub?.planName ||
        (vehicleType === 'auto'
          ? 'Auto Monthly'
          : vehicleType === 'bike'
            ? 'Bike Monthly'
            : 'Cab Monthly')
      return (
        <div className="flex flex-col items-start leading-tight">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#E8F8EE] text-[#16A34A] border border-[#BBF7D0] dark:bg-emerald-950/50 dark:text-emerald-400 dark:border-emerald-900 shadow-2xs whitespace-nowrap">
            <Check className="w-2.5 h-2.5 stroke-[3]" />
            Active Plan
          </span>
          <span className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 font-medium whitespace-nowrap">
            {subtitle}
          </span>
        </div>
      )
    }
    if (status === 'expired') {
      const expText = sub?.expiryDate
        ? `Expired ${new Date(sub.expiryDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`
        : 'Expired'
      return (
        <div className="flex flex-col items-start leading-tight">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#FEF2F2] text-[#DC2626] border border-[#FECACA] dark:bg-rose-950/50 dark:text-rose-400 dark:border-rose-900 shadow-2xs whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-[#DC2626]" />
            Expired
          </span>
          <span className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 font-medium whitespace-nowrap">
            {expText}
          </span>
        </div>
      )
    }
    // Not Subscribed / none
    return (
      <div className="flex flex-col items-start leading-tight">
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#F1F5F9] text-[#64748B] border border-[#E2E8F0] dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700 shadow-2xs whitespace-nowrap">
          <span className="w-1.5 h-1.5 rounded-full bg-[#64748B]" />
          Not Subscribed
        </span>
      </div>
    )
  }

  // Wallet Balance Helper
  const renderWalletBalance = (balance?: number) => {
    const val = balance ?? 0
    const isHealthy = val > 150
    return (
      <div className="inline-flex items-center gap-1.5 whitespace-nowrap">
        <span
          className={cn(
            'w-1.5 h-1.5 rounded-full flex-shrink-0',
            isHealthy ? 'bg-emerald-500' : 'bg-rose-500',
          )}
        />
        <span className="font-semibold text-xs text-slate-900 dark:text-slate-100">
          ₹{' '}
          {val.toLocaleString('en-IN', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}
        </span>
      </div>
    )
  }

  // Rating Helper
  const renderRating = (score?: number) => {
    if (!score || score <= 0) {
      return <span className="text-xs text-slate-400 font-semibold tracking-wider">- -</span>
    }
    return (
      <span className="inline-flex items-center justify-center gap-1 text-xs font-semibold text-slate-800 dark:text-slate-200">
        <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400" />
        {Number(score).toFixed(1)}
      </span>
    )
  }

  // Joined Date Helper
  const renderJoinedOn = (dateStr?: string) => {
    if (!dateStr) return <span className="text-xs text-slate-400">-</span>
    const d = new Date(dateStr)
    return (
      <span className="text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap font-medium">
        {d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
      </span>
    )
  }

  // DataTable Columns definition matching the template fields
  const columns: DataTableColumn<DriverEntity>[] = [
    {
      key: 'rowIndex',
      label: '#',
      sortable: false,
      align: 'center',
      width: '32px',
      render: (_, row) => (
        <span className="text-xs text-slate-500 dark:text-slate-400 font-normal">
          {row.rowIndex ?? 1}
        </span>
      ),
    },
    {
      key: 'driverName',
      label: 'Driver',
      sortable: true,
      align: 'left',
      width: '140px',
      render: (value, row) => (
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-full overflow-hidden flex-shrink-0 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-2xs">
            <FileImage
              src={row.profilePhotoUrl}
              alt={String(value || '')}
              className="w-full h-full object-cover"
              fallback={
                <span className="w-full h-full flex items-center justify-center font-bold text-xs text-slate-700 dark:text-slate-200 bg-slate-200 dark:bg-slate-700">
                  {String(value || 'D').charAt(0).toUpperCase()}
                </span>
              }
            />
          </div>
          <div className="flex flex-col text-left min-w-0 leading-tight">
            <p className="font-bold text-xs text-slate-900 dark:text-white hover:text-[#1F2B6D] dark:hover:text-[#8B93D9] transition-colors truncate">
              {value}
            </p>
            <p className="text-[10px] text-slate-400 dark:text-slate-500 font-mono tracking-tight uppercase truncate">
              {row.driverCode || `DRV_${row.id.replace(/-/g, '').slice(0, 8).toUpperCase()}`}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'mobileNumber',
      label: 'Phone Number',
      sortable: true,
      align: 'left',
      width: '120px',
      render: (value) => (
        <span className="text-xs text-slate-600 dark:text-slate-300 font-normal whitespace-nowrap">
          {formatPhoneNumber(value)}
        </span>
      ),
    },
    {
      key: 'vehicleDetails',
      label: 'Vehicle Details',
      sortable: false,
      align: 'left',
      width: '145px',
      render: (_, row) => (
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-[#1F2B6D]/[0.07] dark:bg-slate-800 flex items-center justify-center flex-shrink-0">
            {renderVehicleIcon(row.vehicleType, row.vehicleMake, row.vehicleModel)}
          </div>
          <div className="flex flex-col text-left min-w-0 leading-tight">
            <span className="font-bold text-xs text-slate-900 dark:text-white uppercase tracking-wide truncate">
              {row.registrationPlate || '-'}
            </span>
            <span className="text-[10px] text-slate-600 dark:text-slate-400 truncate">
              {getMakeModelText(row)}
            </span>
            <span className="text-[10px] text-slate-400 capitalize">
              {getCategoryText(row.vehicleType)}
            </span>
          </div>
        </div>
      ),
    },
    {
      key: 'driverStatus',
      label: 'Status',
      sortable: true,
      align: 'left',
      width: '95px',
      render: (value) => renderStatusBadge(value),
    },
    {
      key: 'subscription',
      label: 'Subscription',
      sortable: false,
      align: 'left',
      width: '110px',
      render: (_, row) =>
        renderSubscriptionBadge(row.subscription, row.vehicleType, row.paymentModel),
    },
    {
      key: 'walletBalance',
      label: 'Wallet Balance',
      sortable: true,
      align: 'left',
      width: '95px',
      render: (value) => renderWalletBalance(value),
    },
    {
      key: 'totalTrips',
      label: 'Total Rides',
      sortable: true,
      align: 'center',
      width: '70px',
      render: (value) => (
        <span className="text-xs text-slate-700 dark:text-slate-300 font-normal">
          {value ?? 0}
        </span>
      ),
    },
    {
      key: 'ratingAvg',
      label: 'Rating',
      sortable: true,
      align: 'center',
      width: '60px',
      render: (value) => renderRating(value),
    },
    {
      key: 'joinedAt',
      label: 'Joined On',
      sortable: true,
      align: 'left',
      width: '85px',
      render: (value) => renderJoinedOn(value),
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'center',
      width: '85px',
      render: (_, row) => {
        const isSuspendedOrBlocked =
          row.driverStatus === 'suspended' || row.driverStatus === 'blocked'

        const actions = [
          {
            label: 'View Profile',
            icon: <Eye className="h-3.5 w-3.5 text-[#1F2B6D] dark:text-blue-400" />,
            onClick: () => navigate(`/driver-management/drivers/${row.id}`),
          },
          {
            label: 'Edit Driver',
            icon: <Pencil className="h-3.5 w-3.5 text-[#1F2B6D] dark:text-blue-400" />,
            onClick: () => {
              setActiveDriver(row)
              setIsEditModalOpen(true)
            },
          },
        ]

        if (canSuspend) {
          if (isSuspendedOrBlocked) {
            actions.push({
              label: 'Reactivate Driver',
              icon: <ShieldCheck className="h-3.5 w-3.5 text-[#1F2B6D] dark:text-blue-400" />,
              onClick: () => {
                setActiveDriver(row)
                setIsReactivateModalOpen(true)
              },
            })
          } else {
            actions.push(
              {
                label: 'Suspend Driver',
                icon: <ShieldAlert className="h-3.5 w-3.5 text-[#1F2B6D] dark:text-blue-400" />,
                onClick: () => {
                  setActiveDriver(row)
                  setIsSuspendModalOpen(true)
                },
              },
              {
                label: 'Block Partner',
                icon: <Ban className="h-3.5 w-3.5 text-[#1F2B6D] dark:text-blue-400" />,
                onClick: () => {
                  setActiveDriver(row)
                  setActionType('block')
                },
              },
            )
          }
        }

        return (
          <div
            className="flex items-center justify-center gap-1.5"
            onClick={(e) => e.stopPropagation()}
          >
            <Button
              type="button"
              variant="outline"
              size="sm"
              icon={<Eye className="w-3.5 h-3.5" />}
              onClick={() => navigate(`/driver-management/drivers/${row.id}`)}
            >
              View
            </Button>
            <ActionDropdown actions={actions} />
          </div>
        )
      },
    },
  ]

  // Determine source data: use live API drivers only
  const apiDrivers = data?.data ?? []
  const enrichedData: DriverEntity[] = useMemo(() => {
    return apiDrivers.map((d, i) => ({
      ...d,
      rowIndex: i + 1,
      driverCode: d.driverCode || `DRV_${d.id.replace(/-/g, '').slice(0, 8).toUpperCase()}`,
      vehicleMake: d.vehicleMake,
      vehicleModel: d.vehicleModel,
      registrationPlate: d.registrationPlate,
      subscription: d.subscription,
    }))
  }, [apiDrivers])

  // Summary counts for KPI cards
  const totalDrivers = data?.meta?.totalCount ?? enrichedData.length
  const activeCount = useMemo(
    () =>
      enrichedData.filter(
        (d) =>
          d.driverStatus === 'active' ||
          d.driverStatus === 'online' ||
          d.driverStatus === 'on_trip',
      ).length,
    [enrichedData],
  )
  const suspendedCount = useMemo(
    () => enrichedData.filter((d) => d.driverStatus === 'suspended').length,
    [enrichedData],
  )
  const blockedCount = useMemo(
    () => enrichedData.filter((d) => d.driverStatus === 'blocked').length,
    [enrichedData],
  )
  const offlineCount = useMemo(
    () =>
      enrichedData.filter((d) => {
        const s = (d.driverStatus || '').toLowerCase()
        return s === 'offline' || s === 'inactive'
      }).length,
    [enrichedData],
  )

  const filteredData = useMemo(() => {
    const q = search.trim().toLowerCase()
    const fromBound = joinedFrom ? new Date(`${joinedFrom}T00:00:00`) : null
    const toBound = joinedTo ? new Date(`${joinedTo}T23:59:59.999`) : null

    return enrichedData.filter((d) => {
      const s = (d.driverStatus || '').toLowerCase()
      if (activeTab === 'active' && s !== 'active' && s !== 'online' && s !== 'on_trip') {
        return false
      }
      if (activeTab === 'offline' && s !== 'offline' && s !== 'inactive') return false
      if (activeTab === 'suspended' && s !== 'suspended') return false
      if (activeTab === 'blocked' && s !== 'blocked') return false

      if (vehicleFilter !== 'all' && (d.vehicleType || '').toLowerCase() !== vehicleFilter) {
        return false
      }

      if (planFilter !== 'all') {
        const isCommission = d.paymentModel === 'COMMISSION'
        const subStatus = (d.subscription?.status || '').toLowerCase()
        if (planFilter === 'commission' && !isCommission) return false
        if (planFilter === 'active' && (isCommission || subStatus !== 'active')) return false
        if (planFilter === 'expired' && (isCommission || subStatus !== 'expired')) return false
        if (
          planFilter === 'none' &&
          (isCommission || subStatus === 'active' || subStatus === 'expired')
        ) {
          return false
        }
      }

      if (fromBound || toBound) {
        const joinedDate = d.joinedAt ? new Date(d.joinedAt) : null
        if (!joinedDate || Number.isNaN(joinedDate.getTime())) return false
        if (fromBound && joinedDate < fromBound) return false
        if (toBound && joinedDate > toBound) return false
      }

      if (q) {
        const hit =
          (d.driverName || '').toLowerCase().includes(q) ||
          (d.driverCode || '').toLowerCase().includes(q) ||
          (d.mobileNumber || '').toLowerCase().includes(q) ||
          (d.registrationPlate || '').toLowerCase().includes(q)
        if (!hit) return false
      }

      return true
    })
  }, [enrichedData, activeTab, vehicleFilter, planFilter, joinedFrom, joinedTo, search])

  const tabs: ExecutiveTabItem[] = useMemo(
    () => [
      { id: 'all', label: 'All Drivers', count: enrichedData.length, icon: Users },
      { id: 'active', label: 'Active', count: activeCount, icon: UserCheck },
      { id: 'offline', label: 'Offline', count: offlineCount, icon: Car },
      { id: 'suspended', label: 'Suspended', count: suspendedCount, icon: ShieldAlert },
      { id: 'blocked', label: 'Blocked', count: blockedCount, icon: UserX },
    ],
    [enrichedData.length, activeCount, offlineCount, suspendedCount, blockedCount],
  )

  const hasFilters = Boolean(
    search.trim() || vehicleFilter !== 'all' || planFilter !== 'all' || joinedFrom || joinedTo,
  )

  // Custom Modal Handlers for Edit, Suspend, and Reactivate
  const handleEditSave = async (updatedData: any) => {
    if (!activeDriver?.id) return
    setIsUpdating(true)
    try {
      await updateDrv({ id: activeDriver.id, data: updatedData })
      setIsEditModalOpen(false)
      setActiveDriver(null)
      void refetch()
      setSuccessNotice({
        title: 'Driver Profile Updated',
        message: `${updatedData.driverName || 'Driver'} profile details have been saved successfully.`,
      })
    } catch (err: unknown) {
      showError('Failed to update driver', err instanceof Error ? err.message : 'Request failed')
    } finally {
      setIsUpdating(false)
    }
  }

  const handleCustomSuspendConfirm = (reason: string, details?: string) => {
    if (!activeDriver) return
    const formattedNotes = details ? `${reason}: ${details}` : reason
    suspendDrv(
      { id: activeDriver.id, notes: formattedNotes },
      {
        onSuccess: () => {
          const driverLabel = activeDriver.driverName
          setIsSuspendModalOpen(false)
          setActiveDriver(null)
          void refetch()
          setSuccessNotice({
            title: 'Driver Suspended',
            message: `Account for ${driverLabel} has been suspended.`,
          })
        },
        onError: (err: unknown) => {
          showError('Could not suspend driver', err instanceof Error ? err.message : 'Request failed')
        },
      },
    )
  }

  const handleCustomReactivateConfirm = (reason: string, details?: string) => {
    if (!activeDriver) return
    const formattedNotes = details ? `${reason}: ${details}` : reason
    activateDrv(
      { id: activeDriver.id, notes: formattedNotes },
      {
        onSuccess: () => {
          const driverLabel = activeDriver.driverName
          setIsReactivateModalOpen(false)
          setActiveDriver(null)
          void refetch()
          setSuccessNotice({
            title: 'Driver Reactivated',
            message: `Account for ${driverLabel} is now active and ready for dispatch.`,
          })
        },
        onError: (err: unknown) => {
          showError('Could not reactivate driver', err instanceof Error ? err.message : 'Request failed')
        },
      },
    )
  }

  // Suspend/Block/Activate Modal Actions
  const handleActionConfirm = () => {
    if (!activeDriver || !actionType) return
    const payload = { id: activeDriver.id, notes: actionNotes || undefined }
    const callback = {
      onSuccess: () => {
        const verb =
          actionType === 'activate'
            ? 'Reactivated'
            : actionType === 'block'
              ? 'Blocked'
              : 'Suspended'
        const driverLabel = activeDriver.driverName
        setActiveDriver(null)
        setActionType(null)
        setActionNotes('')
        void refetch()
        setSuccessNotice({
          title: `Driver ${verb}`,
          message: `Account for ${driverLabel} has been marked as ${actionType === 'activate' ? 'active' : actionType}.`,
        })
      },
      onError: (err: unknown) => {
        showError('Could not update driver', err instanceof Error ? err.message : 'Request failed')
      },
    }

    if (actionType === 'suspend') suspendDrv(payload, callback)
    else if (actionType === 'block') blockDrv(payload, callback)
    else activateDrv(payload, callback)
  }

  const actionText = {
    suspend: {
      title: 'Suspend Driver Partner',
      desc: 'Suspension takes the driver offline and temporarily halts operational dispatch.',
      label: 'Suspend',
    },
    block: {
      title: 'Block Driver Partner',
      desc: 'Blocking terminates active driver sessions and revokes platform app access.',
      label: 'Block',
    },
    activate: {
      title: 'Activate Driver Partner',
      desc: 'Restore this driver so they can log in and take passenger booking dispatch requests.',
      label: 'Activate',
    },
  }

  return (
    <PageWrapper className={EXECUTIVE_PAGE_WRAPPER_CLASS}>
      <ExecutivePageHeader
        title="Drivers Directory"
        description="Monitor verified partners, ratings, duty statuses, subscriptions, and manage operational suspensions."
        liveIndicator
        lastUpdated={lastUpdated}
        onRefresh={handleRefresh}
        isRefreshing={isFetching}
      />

      {/* ─── 2. Top 4 Metric KPI Cards (Single-Color Brand Navy) ────────────── */}
      <InfoCardGrid cols={4} className="gap-3.5">
        <InfoCard
          label="Total Partners"
          value={totalDrivers}
          icon={Users}
          variant="blue"
          loading={isLoading}
          subtitle={`${activeCount} active • ${suspendedCount + blockedCount} inactive`}
        />
        <InfoCard
          label="Operable & Active"
          value={activeCount}
          icon={UserCheck}
          variant="blue"
          loading={isLoading}
          subtitle="Verified driver partners"
        />
        <InfoCard
          label="Suspended"
          value={suspendedCount}
          icon={ShieldAlert}
          variant="blue"
          loading={isLoading}
          subtitle="Temporary compliance holds"
        />
        <InfoCard
          label="Blocked Partners"
          value={blockedCount}
          icon={UserX}
          variant="blue"
          loading={isLoading}
          subtitle="Flagged • Needs attention"
        />
      </InfoCardGrid>

      <PillTabs
        tabs={tabs}
        activeTab={activeTab}
        onChange={(id) => setActiveTab(id as DriverTab)}
      />

      <ExecutiveFilterBar
        hasActiveFilters={hasFilters}
        onReset={() => {
          setSearch('')
          setVehicleFilter('all')
          setPlanFilter('all')
          setJoinedFrom('')
          setJoinedTo('')
        }}
      >
        <ExecutiveSearchInput
          label="Search"
          value={search}
          onChange={setSearch}
          placeholder="Search by driver name, code, mobile, or plate..."
          className="lg:col-span-4"
        />
        <ExecutiveFilterSelect
          label="Vehicle Type"
          value={vehicleFilter}
          onChange={setVehicleFilter}
          options={[
            { value: 'all', label: 'All vehicles' },
            { value: 'cab', label: 'Cab' },
            { value: 'auto', label: 'Auto' },
            { value: 'bike', label: 'Bike' },
          ]}
          className="lg:col-span-2"
        />
        <ExecutiveFilterSelect
          label="Subscription / Model"
          value={planFilter}
          onChange={setPlanFilter}
          options={[
            { value: 'all', label: 'All models' },
            { value: 'active', label: 'Active Plan' },
            { value: 'commission', label: 'Commission' },
            { value: 'expired', label: 'Expired' },
            { value: 'none', label: 'Not Subscribed' },
          ]}
          className="lg:col-span-2"
        />
        <ExecutiveDateInput
          label="Joined From"
          placeholder="From date"
          value={joinedFrom}
          onChange={setJoinedFrom}
          className="lg:col-span-2"
        />
        <ExecutiveDateInput
          label="Joined To"
          placeholder="To date"
          value={joinedTo}
          onChange={setJoinedTo}
          className="lg:col-span-2"
        />
      </ExecutiveFilterBar>

      {/* ─── 3. Drivers Table ───────────────────────────────────────────────── */}
      <SectionCard
        title={`Drivers Directory (${filteredData.length})`}
        subtitle="Click any partner row to inspect documents, trips, wallet balance, and operational status"
        icon={<Users className="w-4 h-4" />}
      >
        <DataTable
          data={filteredData}
          columns={columns}
          hideToolbar
          compact
          isLoading={isLoading}
          isError={isError}
          onRetry={handleRefresh}
          selectedIds={selectedIds}
          onSelectionChange={setSelectedIds}
          onRowClick={(row) => navigate(`/driver-management/drivers/${row.id}`)}
          resultLabel="drivers"
          emptyState={{
            title: 'No drivers found',
            description: hasFilters
              ? 'No driver partners match the active search or filter criteria.'
              : 'Approved driver partners will appear here once onboarded.',
          }}
        />
      </SectionCard>

      {/* Confirmation Modal for Suspend/Block/Activate */}
      <ConfirmationModal
        isOpen={!!actionType}
        onCancel={() => {
          setActiveDriver(null)
          setActionType(null)
          setActionNotes('')
        }}
        onConfirm={handleActionConfirm}
        title={actionType ? actionText[actionType].title : ''}
        description={
          <div className="space-y-4">
            <p className="text-xs text-muted-foreground">
              {actionType ? actionText[actionType].desc : ''}
            </p>
            <div className="mt-4 space-y-2 text-left">
              <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                Operation Notes / Action Reason
              </label>
              <textarea
                value={actionNotes}
                onChange={(e) => setActionNotes(e.target.value)}
                placeholder="Provide context for audit timeline logs..."
                className="w-full h-20 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-800 dark:text-slate-100 focus:border-[#1F2B6D] focus:outline-none focus:ring-1 focus:ring-[#1F2B6D]"
              />
            </div>
          </div>
        }
        confirmText={actionType ? actionText[actionType].label : ''}
        variant={actionType === 'activate' ? 'info' : 'danger'}
        loading={isSuspending || isBlocking || isActivating}
      />

      {/* ─── 4. Custom Modals Matching Screenshot Specifications ──────────── */}
      {/* 1. Edit Driver Modal */}
      <EditDriverModal
        isOpen={isEditModalOpen}
        onClose={() => {
          setIsEditModalOpen(false)
          setActiveDriver(null)
        }}
        driver={activeDriver}
        onSave={handleEditSave}
        loading={isUpdating || isUpdatingDrv}
      />

      {/* 2. Suspend Driver Modal */}
      <SuspendDriverModal
        isOpen={isSuspendModalOpen}
        onClose={() => {
          setIsSuspendModalOpen(false)
          setActiveDriver(null)
        }}
        driver={activeDriver}
        onConfirm={handleCustomSuspendConfirm}
        loading={isSuspending}
      />

      {/* 3. Reactivate Driver Modal */}
      <ReactivateDriverModal
        isOpen={isReactivateModalOpen}
        onClose={() => {
          setIsReactivateModalOpen(false)
          setActiveDriver(null)
        }}
        driver={activeDriver}
        onConfirm={handleCustomReactivateConfirm}
        loading={isActivating}
      />

      <SuccessModal
        isOpen={Boolean(successNotice)}
        onClose={() => setSuccessNotice(null)}
        title={successNotice?.title}
        message={successNotice?.message}
        primaryButtonText="Back to Drivers"
      />
    </PageWrapper>
  )
}

export default DriversListPage
