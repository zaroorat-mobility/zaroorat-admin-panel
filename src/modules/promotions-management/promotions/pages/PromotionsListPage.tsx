import React, { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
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
import { hasPermission } from '@/infrastructure/permissions'
import {
  DiscountTypePill,
  PromoActivePill,
  PromotionDetailsModal,
} from '../../components'
import {
  useActivatePromotion,
  useCities,
  useDeactivatePromotion,
  usePromotions,
} from '../../hooks'
import type { Promotion } from '../../types'

type PromoTab = 'all' | 'active' | 'inactive' | 'first_ride'

export const PromotionsListPage: React.FC = () => {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const canWrite = hasPermission(user, 'campaigns:write')

  const [activeTab, setActiveTab] = useState<PromoTab>('all')
  const [discountFilter, setDiscountFilter] = useState<'all' | 'PERCENT' | 'FIXED'>('all')
  const [cityFilter, setCityFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [lastUpdated, setLastUpdated] = useState(() => formatExecutiveTimestamp())

  const [detailPromo, setDetailPromo] = useState<Promotion | null>(null)
  const [toggleTarget, setToggleTarget] = useState<Promotion | null>(null)
  const [successNotice, setSuccessNotice] = useState<{ title: string; message: string } | null>(
    null,
  )

  const { data, isLoading, isFetching, isError, refetch } = usePromotions()
  const { data: cities } = useCities()
  const activate = useActivatePromotion()
  const deactivate = useDeactivatePromotion()

  const rows = data?.data ?? []

  const handleRefresh = async () => {
    await refetch()
    setLastUpdated(formatExecutiveTimestamp())
  }

  const activeCount = useMemo(() => rows.filter((r) => r.isActive).length, [rows])
  const inactiveCount = rows.length - activeCount
  const firstRideCount = useMemo(() => rows.filter((r) => r.firstRideOnly).length, [rows])
  const totalUsed = useMemo(() => rows.reduce((s, r) => s + r.usedCount, 0), [rows])

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return rows.filter((r) => {
      if (activeTab === 'active' && !r.isActive) return false
      if (activeTab === 'inactive' && r.isActive) return false
      if (activeTab === 'first_ride' && !r.firstRideOnly) return false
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
      render: (val: string | null, row) => (
        <div className="space-y-1 text-left text-xs">
          <span className="font-mono font-semibold text-slate-700 dark:text-slate-200 block">
            {val || 'All Cities'} · {row.applicableVehicleTypeId ? 'Vehicle Restricted' : 'All Vehicles'}
          </span>
          {row.firstRideOnly && <StatusPill label="1st Ride Only" tone="indigo" showDot={false} />}
        </div>
      ),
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
        if (canWrite) {
          dropActions.push({
            label: 'Edit Configuration',
            icon: <Edit2 className="h-3.5 w-3.5" />,
            onClick: () => navigate(`/promotions-management/promotions/${row.id}/edit`),
          })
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
    { id: 'all', label: 'All Promotions', count: rows.length, icon: Tag },
    { id: 'active', label: 'Active', count: activeCount, icon: CheckCircle2 },
    { id: 'inactive', label: 'Inactive', count: inactiveCount, icon: ToggleLeft },
    { id: 'first_ride', label: 'First Ride Only', count: firstRideCount, icon: Sparkles },
  ]

  const hasFilters = Boolean(search.trim() || discountFilter !== 'all' || cityFilter !== 'all')

  return (
    <PageWrapper className={EXECUTIVE_PAGE_WRAPPER_CLASS}>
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
              onClick={() => navigate('/promotions-management/promotions/new')}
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
          label="Total Promotions"
          value={rows.length}
          icon={Tag}
          variant="blue"
          loading={isLoading}
          subtitle={`${activeCount} active · ${inactiveCount} inactive`}
        />
        <InfoCard
          label="Active Offers"
          value={activeCount}
          icon={Percent}
          variant="blue"
          loading={isLoading}
          subtitle="Live in rider apps"
        />
        <InfoCard
          label="First-Ride Promos"
          value={firstRideCount}
          icon={Sparkles}
          variant="blue"
          loading={isLoading}
          subtitle="New user acquisition offers"
        />
        <InfoCard
          label="Total Redemptions"
          value={totalUsed.toLocaleString('en-IN')}
          icon={Users}
          variant="blue"
          loading={isLoading}
          subtitle="Redeemed across rides"
        />
      </InfoCardGrid>

      <PillTabs
        tabs={tabs}
        activeTab={activeTab}
        onChange={(id) => setActiveTab(id as PromoTab)}
      />

      <ExecutiveFilterBar
        hasActiveFilters={hasFilters}
        onReset={() => {
          setDiscountFilter('all')
          setCityFilter('all')
          setSearch('')
        }}
      >
        <ExecutiveFilterSelect
          label="Discount Type"
          value={discountFilter}
          onChange={(v) => setDiscountFilter(v as 'all' | 'PERCENT' | 'FIXED')}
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
          onChange={setCityFilter}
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
          onChange={setSearch}
          placeholder="Search promo code, title, or description..."
          className="lg:col-span-6"
        />
      </ExecutiveFilterBar>

      <SectionCard
        title={`PROMOTION CATALOG (${filteredRows.length})`}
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
          pageSizeOptions={[5, 10, 25, 50]}
        />
      </SectionCard>

      <PromotionDetailsModal
        promotion={detailPromo}
        canWrite={canWrite}
        onClose={() => setDetailPromo(null)}
        onEdit={(id) => navigate(`/promotions-management/promotions/${id}/edit`)}
        onToggleActive={(promo) => setToggleTarget(promo)}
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
      />
    </PageWrapper>
  )
}

export default PromotionsListPage
