import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api, API_ENDPOINTS } from '@/infrastructure/api'
import {
  CheckCircle2,
  Edit2,
  Eye,
  Percent,
  Plus,
  Sparkles,
  Tag,
  ToggleLeft,
  ToggleRight,
  Users,
} from 'lucide-react'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { ConfirmationModal } from '@/shared/components/ConfirmationModal'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { InfoCard, InfoCardGrid } from '@/shared/components/InfoCard'
import { Pagination } from '@/shared/components/Pagination'
import { SuccessModal } from '@/shared/components/SuccessModal'
import { ActionDropdown, type DropdownAction } from '@/modules/driver-management/components/ActionDropdown'
import {
  ExecutiveFilterBar,
  ExecutiveFilterSelect,
  ExecutivePageHeader,
  ExecutiveSearchInput,
  PillTabs,
  SectionCard,
  StatusPill,
  EXECUTIVE_PAGE_WRAPPER_CLASS,
  EXECUTIVE_PRIMARY_BTN_CLASS,
  formatExecutiveTimestamp,
  type ExecutiveTabItem,
} from '@/shared/components/executive'
import { useAuthStore } from '@/store/auth.store'
import { hasPermission, hasRole } from '@/infrastructure/permissions'
import {
  DiscountTypePill,
  PromoActivePill,
  PromotionDetailsModal,
  PromotionFormModal,
  extractPromoApiError,
} from '../../components'
import { AlertCircle } from 'lucide-react'
import {
  useActivatePromotion,
  useCities,
  useCreatePromotion,
  useDeactivatePromotion,
  usePromotion,
  usePromotions,
  useUpdatePromotion,
} from '../../hooks'
import type { Promotion, PromotionInput } from '../../types'

type PromoTab = 'all' | 'active' | 'inactive' | 'ride_limited'

function formatRideLimitLabel(maxEligibleRides?: number | null, firstRideOnly?: boolean): string | null {
  const limit = maxEligibleRides ?? (firstRideOnly ? 1 : null)
  if (!limit) return null
  return limit === 1 ? 'First 1 Ride' : `First ${limit} Rides`
}

export interface PromotionsListPageProps {
  initialCreate?: boolean
  initialEditId?: string
  onFormModalClose?: () => void
}

export const PromotionsListPage: React.FC<PromotionsListPageProps> = ({
  initialCreate = false,
  initialEditId,
  onFormModalClose,
}) => {
  const user = useAuthStore((s) => s.user)
  const canWrite = hasPermission(user, 'campaigns:write')
  const isSuperAdmin = hasRole(user, ['system_admin'])

  const [activeTab, setActiveTab] = useState<PromoTab>('all')
  const [discountFilter, setDiscountFilter] = useState<'all' | 'PERCENT' | 'FIXED'>('all')
  const [cityFilter, setCityFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [lastUpdated, setLastUpdated] = useState(() => formatExecutiveTimestamp())

  const [detailPromo, setDetailPromo] = useState<Promotion | null>(null)
  const [formModalOpen, setFormModalOpen] = useState(Boolean(initialCreate || initialEditId))
  const [editingPromo, setEditingPromo] = useState<Promotion | null>(null)
  const [pendingEditId, setPendingEditId] = useState(initialEditId ?? '')
  const [toggleTarget, setToggleTarget] = useState<Promotion | null>(null)
  const [errorNotice, setErrorNotice] = useState<string | null>(null)
  const [successNotice, setSuccessNotice] = useState<{
    title: string
    message: string
    allowCreateAnother?: boolean
  } | null>(null)

  useEffect(() => {
    if (initialCreate) {
      setEditingPromo(null)
      setPendingEditId('')
      setFormModalOpen(true)
    } else if (initialEditId) {
      setEditingPromo(null)
      setPendingEditId(initialEditId)
      setFormModalOpen(true)
    }
  }, [initialCreate, initialEditId])

  const serverStatus = activeTab === 'active' || activeTab === 'inactive' ? activeTab : 'all'
  const { data, isLoading, isFetching, isError, refetch } = usePromotions({
    page,
    limit: 25,
    status: serverStatus,
    ...(search.trim() ? { search: search.trim() } : {}),
  })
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
  const activate = useActivatePromotion()
  const deactivate = useDeactivatePromotion()
  const createPromo = useCreatePromotion()
  const updatePromo = useUpdatePromotion()

  const rows = data?.data ?? []
  const meta = data?.meta

  const resolvedEditingPromo = useMemo(() => {
    if (editingPromo) return editingPromo
    if (!pendingEditId) return null
    return rows.find((r) => r.id === pendingEditId) ?? null
  }, [editingPromo, pendingEditId, rows])

  const {
    data: fetchedPromo,
    isLoading: isLoadingFetchedPromo,
    isError: isFetchedPromoError,
    refetch: refetchFetchedPromo,
  } = usePromotion(pendingEditId && !resolvedEditingPromo ? pendingEditId : '')

  const modalEditingPromo = resolvedEditingPromo ?? fetchedPromo ?? null

  const openCreateModal = () => {
    setEditingPromo(null)
    setPendingEditId('')
    setFormModalOpen(true)
  }

  const openEditModal = (promo: Promotion) => {
    setDetailPromo(null)
    setEditingPromo(promo)
    setPendingEditId(promo.id)
    setFormModalOpen(true)
  }

  const openEditById = (id: string) => {
    setDetailPromo(null)
    const found = rows.find((r) => r.id === id) ?? null
    setEditingPromo(found)
    setPendingEditId(id)
    setFormModalOpen(true)
  }

  const closeFormModal = () => {
    setFormModalOpen(false)
    setEditingPromo(null)
    setPendingEditId('')
    onFormModalClose?.()
  }

  const handleSavePromotion = async (payload: PromotionInput, editingId: string | null) => {
    if (editingId) {
      await updatePromo.mutateAsync({ id: editingId, updates: payload })
      closeFormModal()
      setSuccessNotice({
        title: 'Promotion Updated',
        message: `Rules for promotion code "${payload.code}" have been saved cleanly.`,
      })
    } else {
      await createPromo.mutateAsync(payload)
      closeFormModal()
      setSuccessNotice({
        title: 'Promotion Created',
        message: `Promotion code "${payload.code}" is live and ready for eligible bookings.`,
        allowCreateAnother: true,
      })
    }
  }

  const handleRefresh = async () => {
    await refetch()
    setLastUpdated(formatExecutiveTimestamp())
  }

  const activeCount = useMemo(() => rows.filter((r) => r.isActive).length, [rows])
  const inactiveCount = rows.length - activeCount
  const rideLimitedCount = useMemo(
    () => rows.filter((r) => Boolean(r.maxEligibleRides ?? (r.firstRideOnly ? 1 : null))).length,
    [rows],
  )
  const totalUsed = useMemo(() => rows.reduce((s, r) => s + r.usedCount, 0), [rows])

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return rows.filter((r) => {
      if (activeTab === 'active' && !r.isActive) return false
      if (activeTab === 'inactive' && r.isActive) return false
      if (
        activeTab === 'ride_limited' &&
        !(r.maxEligibleRides ?? (r.firstRideOnly ? 1 : null))
      ) {
        return false
      }
      if (discountFilter !== 'all' && r.discountType !== discountFilter) return false
      if (cityFilter !== 'all' && (r.applicableCity ?? 'ALL') !== cityFilter) return false
      if (q) {
        const hit =
          r.code.toLowerCase().includes(q) ||
          (r.title ?? '').toLowerCase().includes(q) ||
          (r.description ?? '').toLowerCase().includes(q)
        if (!hit) return false
      }
      return true
    })
  }, [rows, activeTab, discountFilter, cityFilter, search])

  const handleConfirmToggle = () => {
    if (!toggleTarget) return
    const target = toggleTarget
    const callbacks = {
      onSuccess: () => {
        setToggleTarget(null)
        setSuccessNotice({
          title: target.isActive ? 'Promotion Deactivated' : 'Promotion Activated',
          message: `Promo code ${target.code} is now ${target.isActive ? 'inactive' : 'active'}.`,
        })
        void handleRefresh()
      },
      onError: (err: unknown) => {
        setToggleTarget(null)
        setErrorNotice(extractPromoApiError(err, 'Could not update promotion status.'))
      },
    }
    if (target.isActive) deactivate.mutate(target.id, callbacks)
    else activate.mutate(target.id, callbacks)
  }

  const columns: DataTableColumn<Promotion>[] = [
    {
      key: 'code',
      label: 'Promo Code',
      sortable: true,
      align: 'left',
      render: (val: string) => (
        <span className="font-mono font-bold text-[#1F2B6D] dark:text-blue-400 text-xs">
          {val}
        </span>
      ),
    },
    {
      key: 'title',
      label: 'Title & Description',
      align: 'left',
      render: (val: string | null, row) => (
        <div className="max-w-xs text-left">
          <p className="font-bold text-xs text-[#1F2B6D] dark:text-white truncate">{val || '—'}</p>
          {row.description && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
              {row.description}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'discountType',
      label: 'Discount Benefit',
      align: 'left',
      render: (_: unknown, row) => (
        <div className="space-y-1 text-left">
          <div className="flex items-center gap-1.5">
            <span className="font-mono font-bold text-xs text-[#1F2B6D] dark:text-white">
              {row.discountType === 'PERCENT' ? `${row.discountValue}%` : `₹${row.discountValue}`}
            </span>
            {row.maxDiscount != null && (
              <span className="text-[11px] text-slate-500 font-mono">
                (cap ₹{row.maxDiscount})
              </span>
            )}
          </div>
          <DiscountTypePill discountType={row.discountType} />
        </div>
      ),
    },
    {
      key: 'minFare',
      label: 'Min Fare',
      sortable: true,
      align: 'right',
      render: (val: number) => (
        <span className="font-mono font-semibold text-xs text-slate-800 dark:text-slate-200">
          ₹{val}
        </span>
      ),
    },
    {
      key: 'applicableCity',
      label: 'Eligibility',
      align: 'left',
      render: (val: string | null, row) => {
        const rideLimitLabel = formatRideLimitLabel(row.maxEligibleRides, row.firstRideOnly)
        return (
          <div className="space-y-1 text-left text-xs">
            <span className="font-mono font-semibold text-slate-700 dark:text-slate-200 block">
              {val || 'All Cities'} · {row.applicableVehicleTypeId ? 'Vehicle Restricted' : 'All Vehicles'}
            </span>
            {rideLimitLabel && <StatusPill label={rideLimitLabel} tone="indigo" showDot={false} />}
          </div>
        )
      },
    },
    {
      key: 'usedCount',
      label: 'Redemptions',
      sortable: true,
      align: 'center',
      render: (val: number, row) => (
        <div className="text-xs font-mono">
          <span className="font-bold text-[#1F2B6D] dark:text-white">{val}</span>
          <span className="text-slate-500">
            {row.usageLimitTotal != null ? ` / ${row.usageLimitTotal}` : ' / ∞'}
          </span>
          <div className="text-[10.5px] text-slate-400">{row.usageLimitPerUser}/user</div>
        </div>
      ),
    },
    {
      key: 'validFrom',
      label: 'Validity Window',
      align: 'left',
      render: (_: unknown, row) => (
        <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">
          <div>{new Date(row.validFrom).toLocaleDateString('en-IN')}</div>
          <div>→ {new Date(row.validTo).toLocaleDateString('en-IN')}</div>
        </div>
      ),
    },
    {
      key: 'isActive',
      label: 'Status',
      align: 'center',
      render: (val: boolean) => <PromoActivePill isActive={val} />,
    },
    {
      key: 'id',
      label: 'Actions',
      align: 'right',
      render: (_: string, row) => {
        const dropActions: DropdownAction[] = [
          {
            label: 'Inspect Details',
            icon: <Eye className="h-3.5 w-3.5" />,
            onClick: () => setDetailPromo(row),
          },
        ]
        if (isSuperAdmin) {
          dropActions.push({
            label: 'Edit Configuration',
            icon: <Edit2 className="h-3.5 w-3.5" />,
            onClick: () => openEditModal(row),
          })
        }
        if (canWrite) {
          dropActions.push({
            label: row.isActive ? 'Deactivate' : 'Activate',
            icon: row.isActive ? (
              <ToggleLeft className="h-3.5 w-3.5" />
            ) : (
              <ToggleRight className="h-3.5 w-3.5" />
            ),
            onClick: () => setToggleTarget(row),
          })
        }

        return (
          <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setDetailPromo(row)}
              className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[#1F2B6D] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition shadow-2xs cursor-pointer"
            >
              View
            </button>
            <ActionDropdown actions={dropActions} />
          </div>
        )
      },
    },
  ]

  const tabs: ExecutiveTabItem[] = [
    { id: 'all', label: 'All Promotions', icon: Tag },
    { id: 'active', label: 'Active', icon: CheckCircle2 },
    { id: 'inactive', label: 'Inactive', icon: ToggleLeft },
    { id: 'ride_limited', label: 'Ride-Limited', icon: Sparkles },
  ]

  const hasFilters = Boolean(search.trim() || discountFilter !== 'all' || cityFilter !== 'all')

  return (
    <PageWrapper className={EXECUTIVE_PAGE_WRAPPER_CLASS}>
      {errorNotice && (
        <div
          role="alert"
          className="mb-3 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center justify-between gap-2"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorNotice}</span>
          </span>
          <button
            type="button"
            onClick={() => setErrorNotice(null)}
            className="underline cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}
      <ExecutivePageHeader
        title="Promotions & Promo Codes"
        description="Configure discount rules, fare thresholds, redemption limits, and city/vehicle eligibility."
        lastUpdated={lastUpdated}
        onRefresh={() => void handleRefresh()}
        isRefreshing={isFetching}
        actions={
          canWrite ? (
            <button
              type="button"
              onClick={openCreateModal}
              className={EXECUTIVE_PRIMARY_BTN_CLASS}
            >
              <Plus className="w-4 h-4" />
              <span>Create Promotion</span>
            </button>
          ) : undefined
        }
      />

      <InfoCardGrid cols={4} className="gap-3.5 w-full min-w-0">
        <InfoCard
          label="Total Matching"
          value={meta?.totalCount ?? rows.length}
          icon={Tag}
          variant="blue"
          loading={isLoading}
          subtitle={
            (meta?.totalPages ?? 1) > 1
              ? `Page ${meta?.currentPage ?? page} of ${meta?.totalPages}`
              : `${activeCount} active · ${inactiveCount} inactive`
          }
        />
        <InfoCard
          label="Active Offers"
          value={activeCount}
          icon={Percent}
          variant="blue"
          loading={isLoading}
          subtitle="Active on this page"
        />
        <InfoCard
          label="Ride-Limited Promos"
          value={rideLimitedCount}
          icon={Sparkles}
          variant="blue"
          loading={isLoading}
          subtitle="Capped on this page"
        />
        <InfoCard
          label="Page Redemptions"
          value={totalUsed.toLocaleString('en-IN')}
          icon={Users}
          variant="blue"
          loading={isLoading}
          subtitle="Redemptions on page"
        />
      </InfoCardGrid>

      <PillTabs
        tabs={tabs}
        activeTab={activeTab}
        onChange={(id) => {
          setActiveTab(id as PromoTab)
          setPage(1)
        }}
      />

      <ExecutiveFilterBar
        hasActiveFilters={hasFilters}
        onReset={() => {
          setDiscountFilter('all')
          setCityFilter('all')
          setSearch('')
          setPage(1)
        }}
      >
        <ExecutiveFilterSelect
          label="Discount Type"
          value={discountFilter}
          onChange={(v) => {
            setDiscountFilter(v as 'all' | 'PERCENT' | 'FIXED')
            setPage(1)
          }}
          options={[
            { value: 'all', label: 'All Types' },
            { value: 'PERCENT', label: 'Percentage (%)' },
            { value: 'FIXED', label: 'Fixed Amount (₹)' },
          ]}
          className="lg:col-span-3"
        />
        <ExecutiveFilterSelect
          label="City Scope"
          value={cityFilter}
          onChange={(v) => {
            setCityFilter(v)
            setPage(1)
          }}
          options={[
            { value: 'all', label: 'All City Filters' },
            { value: 'ALL', label: 'Global (All Cities)' },
            ...(cities ?? [])
              .filter((c) => c.code !== 'GLOBAL')
              .map((c) => ({ value: c.code, label: `${c.code} — ${c.name}` })),
          ]}
          className="lg:col-span-3"
        />
        <ExecutiveSearchInput
          label="Search Promotions"
          value={search}
          onChange={(val) => {
            setSearch(val)
            setPage(1)
          }}
          placeholder="Search promo code, title, or description..."
          className="lg:col-span-6"
        />
      </ExecutiveFilterBar>

      <SectionCard
        title={`PROMOTION CATALOG (${meta?.totalCount ?? filteredRows.length})`}
        subtitle="Click any promo code row to inspect eligibility bounds or adjust configuration."
        icon={<Tag className="w-[18px] h-[18px]" strokeWidth={2} />}
      >
        <DataTable
          columns={columns}
          data={filteredRows}
          compact={true}
          isLoading={isLoading}
          isError={isError}
          onRetry={() => void refetch()}
          selectable={false}
          hideToolbar={true}
          className="border-0 shadow-none rounded-none bg-transparent"
          onRowClick={(row) => setDetailPromo(row)}
          resultLabel="promotions"
          pageSizeOptions={[25, 50]}
        />
        {meta && meta.totalPages > 1 && (
          <Pagination
            currentPage={meta.currentPage}
            totalPages={meta.totalPages}
            pageSize={meta.pageSize}
            totalCount={meta.totalCount}
            onPageChange={setPage}
          />
        )}
      </SectionCard>

      <PromotionDetailsModal
        promotion={detailPromo}
        cityLabel={
          detailPromo?.applicableCity
            ? (() => {
                const c = cities?.find((item) => item.code === detailPromo.applicableCity)
                return c ? `${c.code} — ${c.name}` : detailPromo.applicableCity
              })()
            : null
        }
        vehicleLabel={
          detailPromo?.applicableVehicleTypeId
            ? (() => {
                const vt = vehicleTypes?.find(
                  (item) => item.id === detailPromo.applicableVehicleTypeId,
                )
                return vt ? `${vt.code} — ${vt.name}` : detailPromo.applicableVehicleTypeId
              })()
            : null
        }
        canWrite={canWrite}
        canEdit={isSuperAdmin}
        onClose={() => setDetailPromo(null)}
        onEdit={(id) => openEditById(id)}
        onToggleActive={(promo) => setToggleTarget(promo)}
      />

      <PromotionFormModal
        isOpen={formModalOpen}
        editingPromotion={modalEditingPromo}
        isLoadingPromotion={Boolean(pendingEditId && !modalEditingPromo && isLoadingFetchedPromo)}
        isErrorPromotion={Boolean(pendingEditId && !modalEditingPromo && isFetchedPromoError)}
        onRetryPromotion={() => {
          void refetchFetchedPromo()
        }}
        cities={cities ?? []}
        vehicleTypes={vehicleTypes ?? []}
        canWrite={canWrite}
        isSuperAdmin={isSuperAdmin}
        isPending={createPromo.isPending || updatePromo.isPending}
        onClose={closeFormModal}
        onSave={handleSavePromotion}
      />

      <ConfirmationModal
        isOpen={Boolean(toggleTarget)}
        title={toggleTarget?.isActive ? 'Deactivate Promotion' : 'Activate Promotion'}
        itemName={toggleTarget?.code}
        description={
          toggleTarget?.isActive
            ? 'Suspend this promo code so riders can no longer apply it to new bookings.'
            : 'Enable this promo code for redemption by eligible riders during its validity window.'
        }
        confirmText={toggleTarget?.isActive ? 'Deactivate' : 'Activate'}
        variant={toggleTarget?.isActive ? 'warning' : 'info'}
        loading={activate.isPending || deactivate.isPending}
        onConfirm={handleConfirmToggle}
        onCancel={() => setToggleTarget(null)}
      />

      <SuccessModal
        isOpen={Boolean(successNotice)}
        onClose={() => setSuccessNotice(null)}
        title={successNotice?.title}
        message={successNotice?.message}
        primaryButtonText="Done"
        onPrimaryAction={() => setSuccessNotice(null)}
        secondaryButtonText={successNotice?.allowCreateAnother ? 'Create Another Promotion' : undefined}
        onSecondaryAction={
          successNotice?.allowCreateAnother
            ? () => {
                setSuccessNotice(null)
                openCreateModal()
              }
            : undefined
        }
      />
    </PageWrapper>
  )
}

export default PromotionsListPage
