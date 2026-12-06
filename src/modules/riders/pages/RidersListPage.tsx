import React, { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  useRiders,
  useSuspendRider,
  useBlockRider,
  useActivateRider,
} from '../hooks'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { ConfirmationModal } from '@/shared/components/ConfirmationModal'
import { SuccessModal } from '@/shared/components/SuccessModal'
import { InfoCard, InfoCardGrid } from '@/shared/components/InfoCard'
import { Pagination } from '@/shared/components/Pagination'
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
import { ActionDropdown } from '@/modules/driver-management/components/ActionDropdown'
import { useToast } from '@/shared/context/toast'
import { useAuthStore } from '@/store/auth.store'
import { hasPermission } from '@/infrastructure/permissions'
import {
  Users,
  UserCheck,
  UserMinus,
  UserX,
  Eye,
  AlertTriangle,
  Ban,
  ShieldCheck,
  Star,
} from 'lucide-react'
import { cn } from '@/shared/utils'
import { CustomerLtvCard, formatInrAmount } from '../components'
import type { CustomerLtvMetric, CustomerLtvSummary, RiderEntity } from '../types'

type RiderTab = 'all' | 'active' | 'suspended' | 'blocked'

export const RidersListPage: React.FC = () => {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { error: showError } = useToast()
  const user = useAuthStore((state) => state.user)
  const canWrite = hasPermission(user, 'riders:write')
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())

  const statusParam = searchParams.get('status')
  const initialTab: RiderTab =
    statusParam === 'active' || statusParam === 'suspended' || statusParam === 'blocked'
      ? statusParam
      : 'all'

  const [page, setPage] = useState(1)
  // Executive filter states
  const [activeTab, setActiveTabState] = useState<RiderTab>(initialTab)
  useEffect(() => {
    if (
      statusParam === 'active' ||
      statusParam === 'suspended' ||
      statusParam === 'blocked'
    ) {
      setActiveTabState(statusParam)
    } else if (!statusParam) {
      setActiveTabState('all')
    }
    setPage(1)
  }, [statusParam])

  const setActiveTab = (tab: RiderTab) => {
    setActiveTabState(tab)
    setPage(1)
    const next = new URLSearchParams(searchParams)
    if (tab === 'all') {
      next.delete('status')
    } else {
      next.set('status', tab)
    }
    setSearchParams(next, { replace: true })
  }
  const [search, setSearchState] = useState('')
  const [activityFilter, setActivityFilterState] = useState('all')
  const [joinedFrom, setJoinedFromState] = useState('')
  const [joinedTo, setJoinedToState] = useState('')
  const [ltvMetric, setLtvMetric] = useState<CustomerLtvMetric>('gmv')

  const setSearch = (value: string) => {
    setSearchState(value)
    setPage(1)
  }
  const setActivityFilter = (value: string) => {
    setActivityFilterState(value)
    setPage(1)
  }
  const setJoinedFrom = (value: string) => {
    setJoinedFromState(value)
    setPage(1)
  }
  const setJoinedTo = (value: string) => {
    setJoinedToState(value)
    setPage(1)
  }

  const [lastUpdated, setLastUpdated] = useState(() => formatExecutiveTimestamp())

  const [isModalOpen, setIsModalOpen] = useState(false)
  const [actionRider, setActionRider] = useState<RiderEntity | null>(null)
  const [actionType, setActionType] = useState<'suspend' | 'block' | 'activate' | null>(null)
  const [actionNotes, setActionNotes] = useState('')
  const [successNotice, setSuccessNotice] = useState<{ title: string; message: string } | null>(null)

  const { data, isLoading, isFetching, isError, refetch } = useRiders({
    page,
    limit: 25,
    status: activeTab,
    ...(search.trim() ? { search: search.trim() } : {}),
    ...(activityFilter !== 'all' ? { activity: activityFilter } : {}),
    ...(joinedFrom ? { joinedFrom } : {}),
    ...(joinedTo ? { joinedTo } : {}),
  })

  const { mutate: suspendRider, isPending: isSuspending } = useSuspendRider()
  const { mutate: blockRider, isPending: isBlocking } = useBlockRider()
  const { mutate: activateRider, isPending: isActivating } = useActivateRider()

  useEffect(() => {
    if (data) {
      setLastUpdated(formatExecutiveTimestamp())
    }
  }, [data])

  const isUnavailable = isError && !data
  const riders = useMemo(() => data?.data ?? [], [data?.data])
  const isSinglePageLoaded = (data?.meta.totalCount ?? riders.length) <= riders.length

  const totalRiders = isUnavailable
    ? null
    : data?.counts?.all ?? data?.meta.totalCount ?? riders.length
  const activeCount = useMemo(() => {
    if (isUnavailable) return null
    if (data?.counts) return data.counts.active
    return isSinglePageLoaded ? riders.filter((r) => r.riderStatus === 'active').length : null
  }, [isUnavailable, data?.counts, isSinglePageLoaded, riders])
  const suspendedCount = useMemo(() => {
    if (isUnavailable) return null
    if (data?.counts) return data.counts.suspended
    return isSinglePageLoaded ? riders.filter((r) => r.riderStatus === 'suspended').length : null
  }, [isUnavailable, data?.counts, isSinglePageLoaded, riders])
  const blockedCount = useMemo(() => {
    if (isUnavailable) return null
    if (data?.counts) return data.counts.blocked
    return isSinglePageLoaded ? riders.filter((r) => r.riderStatus === 'blocked').length : null
  }, [isUnavailable, data?.counts, isSinglePageLoaded, riders])

  const filteredRiders = useMemo(() => {
    const q = search.trim().toLowerCase()
    const fromBound = joinedFrom ? new Date(`${joinedFrom}T00:00:00`) : null
    const toBound = joinedTo ? new Date(`${joinedTo}T23:59:59.999`) : null

    return riders.filter((r) => {
      if (activeTab === 'active' && r.riderStatus !== 'active') return false
      if (activeTab === 'suspended' && r.riderStatus !== 'suspended') return false
      if (activeTab === 'blocked' && r.riderStatus !== 'blocked') return false

      if (activityFilter === 'with_trips' && (r.totalRides ?? 0) === 0) return false
      if (activityFilter === 'no_trips' && (r.totalRides ?? 0) > 0) return false
      if (activityFilter === 'rated' && (r.ratingAvg ?? 0) <= 0) return false

      if (fromBound || toBound) {
        const joinedDate = r.joinedAt ? new Date(r.joinedAt) : null
        if (!joinedDate || Number.isNaN(joinedDate.getTime())) return false
        if (fromBound && joinedDate < fromBound) return false
        if (toBound && joinedDate > toBound) return false
      }

      if (q) {
        const hit =
          (r.fullName || '').toLowerCase().includes(q) ||
          (r.riderId || '').toLowerCase().includes(q) ||
          (r.mobileNumber || '').toLowerCase().includes(q) ||
          (r.email || '').toLowerCase().includes(q)
        if (!hit) return false
      }

      return true
    })
  }, [riders, activeTab, activityFilter, joinedFrom, joinedTo, search])

  const tabs: ExecutiveTabItem[] = useMemo(
    () => [
      { id: 'all', label: 'All Customers', count: totalRiders ?? undefined, icon: Users },
      { id: 'active', label: 'Active', count: activeCount ?? undefined, icon: UserCheck },
      { id: 'suspended', label: 'Suspended', count: suspendedCount ?? undefined, icon: UserMinus },
      { id: 'blocked', label: 'Blocked', count: blockedCount ?? undefined, icon: UserX },
    ],
    [totalRiders, activeCount, suspendedCount, blockedCount],
  )

  const hasFilters = Boolean(
    search.trim() || activityFilter !== 'all' || joinedFrom || joinedTo,
  )

  const directoryLtvSummary: CustomerLtvSummary | null = useMemo(() => {
    if (isUnavailable) return null
    if (data?.cohortLtv) return data.cohortLtv
    if (!isSinglePageLoaded) return null
    if (filteredRiders.length === 0) {
      return { totalGmv: 0, commission: 0, gst: 0, completedRides: 0 }
    }
    const withLtv = filteredRiders.filter((r) => r.ltv !== undefined && r.ltv !== null)
    if (withLtv.length === 0) return null
    const round2 = (n: number) => Math.round(n * 100) / 100
    return {
      totalGmv: round2(withLtv.reduce((sum, r) => sum + (Number(r.ltv?.totalGmv) || 0), 0)),
      commission: round2(withLtv.reduce((sum, r) => sum + (Number(r.ltv?.commission) || 0), 0)),
      gst: round2(withLtv.reduce((sum, r) => sum + (Number(r.ltv?.gst) || 0), 0)),
      completedRides: withLtv.reduce((sum, r) => sum + (Number(r.ltv?.completedRides) || 0), 0),
    }
  }, [isUnavailable, data?.cohortLtv, isSinglePageLoaded, filteredRiders])

  const displayedCohortCount = data?.counts
    ? (data.meta.totalCount ?? filteredRiders.length)
    : filteredRiders.length

  const joinedPeriodLabel =
    joinedFrom && joinedTo
      ? `Joined ${joinedFrom} to ${joinedTo}`
      : joinedFrom
        ? `Joined from ${joinedFrom}`
        : joinedTo
          ? `Joined up to ${joinedTo}`
          : 'All joined dates'

  const getInitials = (name?: string) => {
    if (!name) return 'CU'
    const parts = name.trim().split(/\s+/)
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
  }

  const handleRefresh = () => {
    void refetch()
    setLastUpdated(formatExecutiveTimestamp())
  }

  const handleConfirmAction = () => {
    if (!actionRider || !actionType) return

    const actionMap = {
      suspend: suspendRider,
      block: blockRider,
      activate: activateRider,
    }

    actionMap[actionType](
      { id: actionRider.id, notes: actionNotes || undefined },
      {
        onSuccess: () => {
          const riderName = actionRider.fullName || 'Customer account'
          const verb =
            actionType === 'activate'
              ? 'Activated'
              : actionType === 'block'
                ? 'Blocked'
                : 'Suspended'
          setIsModalOpen(false)
          setActionNotes('')
          setActionRider(null)
          setActionType(null)
          void refetch()
          setSuccessNotice({
            title: `Customer ${verb}`,
            message: `${riderName} has been marked as ${actionType === 'activate' ? 'active' : actionType}.`,
          })
        },
        onError: (err) => {
          showError(
            'Could not update rider',
            err instanceof Error ? err.message : 'Request failed',
          )
        },
      },
    )
  }

  const columns: DataTableColumn<RiderEntity>[] = [
    {
      key: 'fullName',
      label: 'Customer',
      align: 'left',
      render: (val: string, row) => (
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-md bg-[#1F2B6D] flex items-center justify-center text-white text-[10px] font-bold flex-shrink-0">
            {getInitials(val)}
          </div>
          <div className="flex flex-col text-left min-w-0">
            <span className="font-bold text-xs text-slate-800 dark:text-white hover:text-[#1F2B6D] dark:hover:text-[#8B93D9] transition-colors truncate">
              {val}
            </span>
            {row.email ? (
              <span className="text-[10px] text-slate-400 truncate">{row.email}</span>
            ) : (
              <span className="text-[10px] text-slate-400 italic">No email registered</span>
            )}
          </div>
        </div>
      ),
    },
    {
      key: 'riderId',
      label: 'Customer ID',
      align: 'center',
      render: (val: string) => (
        <span className="font-mono text-xs font-bold text-[#1F2B6D] dark:text-[#8B93D9]">{val}</span>
      ),
    },
    {
      key: 'mobileNumber',
      label: 'Mobile No',
      align: 'center',
      render: (val: string) => (
        <span className="font-mono text-xs font-semibold text-slate-650 dark:text-slate-300">{val}</span>
      ),
    },
    {
      key: 'joinedAt',
      label: 'Registration Date',
      align: 'center',
      render: (val: string) => (
        <span className="text-xs text-slate-600 dark:text-slate-400">
          {new Date(val).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
        </span>
      ),
    },
    {
      key: 'totalRides',
      label: 'Total Trips',
      align: 'center',
      render: (val: number) => (
        <span className="font-extrabold text-xs text-slate-800 dark:text-slate-200">{val}</span>
      ),
    },
    {
      key: 'ltv',
      label:
        ltvMetric === 'gmv'
          ? 'LTV (Total GMV)'
          : ltvMetric === 'commission'
            ? 'LTV (Commission)'
            : 'LTV (GST)',
      align: 'right',
      render: (_, row) => {
        if (!row.ltv) {
          return <span className="text-xs text-slate-400">—</span>
        }
        const value =
          ltvMetric === 'gmv'
            ? row.ltv.totalGmv
            : ltvMetric === 'commission'
              ? row.ltv.commission
              : row.ltv.gst
        return (
          <span className="font-bold text-xs text-[#1F2B6D] dark:text-[#8B93D9]">
            {formatInrAmount(value)}
          </span>
        )
      },
    },
    {
      key: 'ratingAvg',
      label: 'Rating',
      align: 'center',
      render: (val: number) => {
        const hasScore = typeof val === 'number' && val > 0
        return (
          <span className="inline-flex items-center justify-center gap-1 font-bold text-xs text-slate-700 dark:text-slate-200">
            <Star
              className={cn(
                'h-3.5 w-3.5',
                hasScore
                  ? 'fill-[#1F2B6D] text-[#1F2B6D] dark:fill-blue-400 dark:text-blue-400'
                  : 'text-slate-300 dark:text-slate-600',
              )}
            />
            {hasScore ? Number(val).toFixed(1) : '0.0'}
          </span>
        )
      },
    },
    {
      key: 'riderStatus',
      label: 'Status',
      align: 'center',
      render: (val: string) => {
        if (val === 'active') {
          return (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              Active
            </span>
          )
        }
        if (val === 'suspended') {
          return (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-600 dark:text-amber-400">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
              Suspended
            </span>
          )
        }
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-500 dark:text-rose-400">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
            {val ? val.charAt(0).toUpperCase() + val.slice(1) : 'Blocked'}
          </span>
        )
      },
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'center',
      render: (_, row) => {
        const dropActions = [
          {
            label: 'View Profile',
            icon: <Eye className="h-3.5 w-3.5 text-[#1F2B6D] dark:text-blue-400" />,
            onClick: () => navigate(`/riders/${row.id}`),
          },
        ]

        if (canWrite && row.riderStatus === 'active') {
          dropActions.push(
            {
              label: 'Suspend Account',
              icon: <AlertTriangle className="h-3.5 w-3.5 text-[#1F2B6D] dark:text-blue-400" />,
              onClick: () => {
                setActionRider(row)
                setActionType('suspend')
                setIsModalOpen(true)
              },
            },
            {
              label: 'Block Account',
              icon: <Ban className="h-3.5 w-3.5 text-[#1F2B6D] dark:text-blue-400" />,
              onClick: () => {
                setActionRider(row)
                setActionType('block')
                setIsModalOpen(true)
              },
            },
          )
        } else if (canWrite) {
          dropActions.push({
            label: 'Reactivate Account',
            icon: <ShieldCheck className="h-3.5 w-3.5 text-[#1F2B6D] dark:text-blue-400" />,
            onClick: () => {
              setActionRider(row)
              setActionType('activate')
              setIsModalOpen(true)
            },
          })
        }

        return (
          <div className="flex items-center justify-center gap-1.5" onClick={(e) => e.stopPropagation()}>
            <Button
              type="button"
              variant="outline"
              size="sm"
              icon={<Eye className="w-3.5 h-3.5" />}
              onClick={() => navigate(`/riders/${row.id}`)}
            >
              Manage
            </Button>
            <ActionDropdown actions={dropActions} />
          </div>
        )
      },
    },
  ]

  return (
    <PageWrapper className={EXECUTIVE_PAGE_WRAPPER_CLASS}>
      <ExecutivePageHeader
        title="Customers Directory"
        description="Monitor passenger accounts from the Customer App, trip histories, safety timelines, and account status."
        lastUpdated={lastUpdated}
        onRefresh={handleRefresh}
        isRefreshing={isFetching}
      />

      {/* ─── 2. Top 4 Metric KPI Cards (Single-Color Brand Navy) ────────────── */}
      <InfoCardGrid cols={4} className="gap-3.5">
        <InfoCard
          label="Total Customers"
          value={totalRiders ?? '—'}
          icon={Users}
          variant="blue"
          loading={isLoading}
          subtitle={
            isUnavailable || activeCount === null
              ? 'Unavailable'
              : `${activeCount} active • ${(suspendedCount ?? 0) + (blockedCount ?? 0)} inactive`
          }
        />
        <InfoCard
          label="Active Accounts"
          value={activeCount ?? '—'}
          icon={UserCheck}
          variant="blue"
          loading={isLoading}
          subtitle={isUnavailable ? 'Unavailable' : 'Verified customer accounts'}
        />
        <InfoCard
          label="Suspended Accounts"
          value={suspendedCount ?? '—'}
          icon={UserMinus}
          variant="blue"
          loading={isLoading}
          subtitle={isUnavailable ? 'Unavailable' : 'Temporary compliance holds'}
        />
        <InfoCard
          label="Blocked Accounts"
          value={blockedCount ?? '—'}
          icon={UserX}
          variant="blue"
          loading={isLoading}
          subtitle={isUnavailable ? 'Unavailable' : 'Flagged • Needs attention'}
        />
      </InfoCardGrid>

      <PillTabs
        tabs={tabs}
        activeTab={activeTab}
        onChange={(id) => setActiveTab(id as RiderTab)}
      />

      <ExecutiveFilterBar
        hasActiveFilters={hasFilters}
        onReset={() => {
          setSearch('')
          setActivityFilter('all')
          setJoinedFrom('')
          setJoinedTo('')
        }}
      >
        <ExecutiveSearchInput
          label="Search"
          value={search}
          onChange={setSearch}
          placeholder="Search by customer name, ID, email, or mobile..."
          className="lg:col-span-5"
        />
        <ExecutiveFilterSelect
          label="Trip Activity"
          value={activityFilter}
          onChange={setActivityFilter}
          options={[
            { value: 'all', label: 'All customers' },
            { value: 'with_trips', label: 'Has completed trips' },
            { value: 'no_trips', label: 'No trips yet' },
            { value: 'rated', label: 'With ratings' },
          ]}
          className="lg:col-span-3"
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

      <CustomerLtvCard
        title="Customer Lifetime Value"
        subtitle="Filtered cohort contribution across completed rides (Direct P2P GMV, Commission, and separate GST)."
        ltv={directoryLtvSummary}
        selectedMetric={ltvMetric}
        onMetricChange={setLtvMetric}
        isLoading={isLoading}
        isFetching={isFetching}
        isError={isError}
        onRetry={handleRefresh}
        periodSummary={joinedPeriodLabel}
        cohortNote={`${displayedCohortCount} ${displayedCohortCount === 1 ? 'customer' : 'customers'}`}
      />

      {/* ─── 3. Customer Directory Data Table ──────────────────────────────── */}
      <SectionCard
        title={`Customers Directory (${displayedCohortCount})`}
        subtitle="Click any customer row to inspect trip history, saved places, safety timeline, and account controls"
        icon={<Users className="w-4 h-4" />}
      >
        <DataTable
          data={filteredRiders}
          columns={columns}
          hideToolbar
          hidePagination
          compact
          isLoading={isLoading}
          isError={isError}
          onRetry={handleRefresh}
          selectedIds={selectedIds}
          onSelectionChange={setSelectedIds}
          onRowClick={(row) => navigate(`/riders/${row.id}`)}
          resultLabel="riders"
          emptyState={{
            title: 'No customers found',
            description: hasFilters
              ? 'No customer accounts match the active search or filter criteria.'
              : 'Registered customer accounts will appear here.',
          }}
        />
        <Pagination
          currentPage={data?.meta.currentPage ?? page}
          totalPages={data?.meta.totalPages ?? 1}
          pageSize={data?.meta.pageSize ?? 25}
          totalCount={data?.meta.totalCount ?? filteredRiders.length}
          onPageChange={setPage}
        />
      </SectionCard>

      <ConfirmationModal
        isOpen={isModalOpen}
        onCancel={() => {
          setIsModalOpen(false)
          setActionNotes('')
          setActionRider(null)
          setActionType(null)
        }}
        onConfirm={handleConfirmAction}
        title={`${actionType === 'suspend' ? 'Suspend' : actionType === 'block' ? 'Block' : 'Activate'} Rider Account`}
        description={
          <div className="space-y-4 w-full">
            <p className="text-xs text-muted-foreground">
              Are you sure you want to perform this operational status change on{' '}
              <strong>{actionRider?.fullName}</strong>?
            </p>
            <textarea
              value={actionNotes}
              onChange={(e) => setActionNotes(e.target.value)}
              placeholder="Provide comments or compliance reasons for this change..."
              className="w-full min-h-[85px] p-2.5 rounded-lg border border-border bg-slate-50 dark:bg-slate-950 text-xs focus:ring-1 focus:ring-[#1F2B6D] focus:outline-none"
            />
          </div>
        }
        confirmText="Confirm Action"
        variant={actionType === 'block' ? 'danger' : 'warning'}
        loading={isSuspending || isBlocking || isActivating}
      />

      <SuccessModal
        isOpen={Boolean(successNotice)}
        onClose={() => setSuccessNotice(null)}
        title={successNotice?.title}
        message={successNotice?.message}
        primaryButtonText="Back to Customers"
      />
    </PageWrapper>
  )
}

export default RidersListPage
