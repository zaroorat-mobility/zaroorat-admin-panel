import React, { useMemo, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Eye,
  Hash,
  Plus,
  Ticket,
  ToggleLeft,
  ToggleRight,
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
  ExecutivePageHeader,
  ExecutiveSearchInput,
  PillTabs,
  SectionCard,
  EXECUTIVE_PAGE_WRAPPER_CLASS,
  EXECUTIVE_PRIMARY_BTN_CLASS,
  formatExecutiveTimestamp,
  type ExecutiveTabItem,
} from '@/shared/components/executive'
import { useAuthStore } from '@/store/auth.store'
import { hasPermission, hasRole } from '@/infrastructure/permissions'
import {
  BatchCouponsModal,
  BatchFormModal,
  PromoActivePill,
  extractPromoApiError,
} from '../../components'
import {
  useActivateCouponBatch,
  useCampaigns,
  useCouponBatches,
  useCoupons,
  useCreateCouponBatch,
  useCreateManualCoupon,
  useDeactivateCouponBatch,
  useGenerateCouponBatch,
  usePromotions,
  useUpdateCoupon,
} from '../../hooks'
import type { CouponBatch, CouponBatchInput } from '../../types'

type BatchTab = 'all' | 'active' | 'inactive'

export const BatchesListPage: React.FC = () => {
  const user = useAuthStore((s) => s.user)
  const canWrite = hasPermission(user, 'campaigns:write')
  const isSuperAdmin = hasRole(user, ['system_admin'])

  const [activeTab, setActiveTab] = useState<BatchTab>('all')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [couponPage, setCouponPage] = useState(1)
  const [couponSearch, setCouponSearch] = useState('')
  const [couponStatus, setCouponStatus] = useState('ALL')
  const [lastUpdated, setLastUpdated] = useState(() => formatExecutiveTimestamp())

  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [selectedBatch, setSelectedBatch] = useState<CouponBatch | null>(null)
  const [toggleTarget, setToggleTarget] = useState<CouponBatch | null>(null)
  const [errorNotice, setErrorNotice] = useState<string | null>(null)
  const [successNotice, setSuccessNotice] = useState<{ title: string; message: string } | null>(
    null,
  )

  const { data, isLoading, isFetching, isError, refetch } = useCouponBatches({
    page,
    limit: 25,
    ...(search.trim() ? { search: search.trim() } : {}),
  })
  const { data: promos } = usePromotions({ limit: 100 })
  const { data: campaigns } = useCampaigns({ limit: 100 })
  const {
    data: coupons,
    isLoading: isLoadingCoupons,
    isError: isErrorCoupons,
    refetch: refetchCoupons,
  } = useCoupons(
    selectedBatch
      ? {
          batchId: selectedBatch.id,
          page: couponPage,
          limit: 25,
          ...(couponSearch.trim() ? { search: couponSearch.trim() } : {}),
          ...(couponStatus !== 'ALL' ? { status: couponStatus } : {}),
        }
      : undefined,
  )

  const create = useCreateCouponBatch()
  const activate = useActivateCouponBatch()
  const deactivate = useDeactivateCouponBatch()
  const generateCoupons = useGenerateCouponBatch()
  const addManualCoupon = useCreateManualCoupon()
  const updateCoupon = useUpdateCoupon()

  const rows = data?.data ?? []
  const meta = data?.meta
  const couponsMeta = coupons?.meta
  const campaignCodeById = useMemo(
    () => new Map((campaigns?.data ?? []).map((c) => [c.id, c.code])),
    [campaigns?.data],
  )

  const handleRefresh = async () => {
    await refetch()
    setLastUpdated(formatExecutiveTimestamp())
  }

  const activeCount = useMemo(() => rows.filter((r) => r.isActive).length, [rows])
  const inactiveCount = rows.length - activeCount
  const totalQuota = useMemo(() => rows.reduce((s, r) => s + r.totalCount, 0), [rows])
  const totalGenerated = useMemo(() => rows.reduce((s, r) => s + r.generatedCount, 0), [rows])

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return rows.filter((r) => {
      if (activeTab === 'active' && !r.isActive) return false
      if (activeTab === 'inactive' && r.isActive) return false
      if (q) {
        const campaignCode = r.campaignId ? campaignCodeById.get(r.campaignId) ?? '' : ''
        const hit =
          (r.name ?? '').toLowerCase().includes(q) ||
          (r.prefix ?? '').toLowerCase().includes(q) ||
          r.promotionCode.toLowerCase().includes(q) ||
          campaignCode.toLowerCase().includes(q)
        if (!hit) return false
      }
      return true
    })
  }, [rows, activeTab, search, campaignCodeById])

  const handleCreateBatch = async (payload: CouponBatchInput) => {
    const created = await create.mutateAsync(payload)
    setIsCreateOpen(false)
    setSuccessNotice({
      title: 'Coupon Batch Generated',
      message: `Batch "${created.name || created.prefix || created.id.slice(0, 8)}" generated ${created.generatedCount} unique voucher codes.`,
    })
    void handleRefresh()
  }

  const handleConfirmToggle = () => {
    if (!toggleTarget) return
    const target = toggleTarget
    setErrorNotice(null)
    const callbacks = {
      onSuccess: () => {
        setToggleTarget(null)
        setSuccessNotice({
          title: target.isActive ? 'Batch Deactivated' : 'Batch Activated',
          message: `Coupon batch "${target.name || target.prefix || target.id.slice(0, 8)}" is now ${target.isActive ? 'inactive' : 'active'}.`,
        })
        void handleRefresh()
      },
      onError: (err: unknown) => {
        setToggleTarget(null)
        setErrorNotice(extractPromoApiError(err, 'Could not update coupon batch status.'))
      },
    }
    if (target.isActive) deactivate.mutate(target.id, callbacks)
    else activate.mutate(target.id, callbacks)
  }

  const columns: DataTableColumn<CouponBatch>[] = [
    {
      key: 'name',
      label: 'Batch & Prefix',
      sortable: true,
      align: 'left',
      render: (val: string | null, row) => (
        <div className="text-left">
          <p className="font-bold text-xs text-[#1F2B6D] dark:text-white">
            {val || row.prefix || row.id.slice(0, 8)}
          </p>
          {row.prefix && (
            <p className="text-[11px] font-mono text-slate-500">{row.prefix}-*</p>
          )}
        </div>
      ),
    },
    {
      key: 'promotionCode',
      label: 'Linked Promotion',
      align: 'left',
      render: (val: string) => (
        <span className="font-mono font-bold text-xs text-[#1F2B6D] dark:text-blue-400">
          {val}
        </span>
      ),
    },
    {
      key: 'campaignId',
      label: 'Campaign',
      align: 'left',
      render: (val: string | null) => (
        <span className="font-mono text-xs text-slate-600 dark:text-slate-300">
          {val ? campaignCodeById.get(val) ?? val.slice(0, 8) : 'Standalone'}
        </span>
      ),
    },
    {
      key: 'generatedCount',
      label: 'Codes Issued',
      align: 'center',
      render: (val: number, row) => (
        <span className="font-mono font-bold text-xs text-[#1F2B6D] dark:text-white">
          {val} / {row.totalCount}
        </span>
      ),
    },
    {
      key: 'perUserLimit',
      label: 'Per-User Limit',
      align: 'center',
      render: (val: number) => <span className="font-mono text-xs">{val}</span>,
    },
    {
      key: 'expiresAt',
      label: 'Expires At',
      align: 'left',
      render: (val: string | null) => (
        <span className="font-mono text-[11px] text-slate-500">
          {val ? new Date(val).toLocaleDateString('en-IN') : 'No expiry'}
        </span>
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
            label: 'Inspect Voucher Codes',
            icon: <Eye className="h-3.5 w-3.5" />,
            onClick: () => setSelectedBatch(row),
          },
        ]
        if (canWrite) {
          dropActions.push({
            label: row.isActive ? 'Deactivate Batch' : 'Activate Batch',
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
              onClick={() => setSelectedBatch(row)}
              className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[#1F2B6D] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition shadow-2xs cursor-pointer"
            >
              View Codes
            </button>
            <ActionDropdown actions={dropActions} />
          </div>
        )
      },
    },
  ]

  const tabs: ExecutiveTabItem[] = [
    { id: 'all', label: 'All Batches', count: rows.length, icon: CreditCard },
    { id: 'active', label: 'Active', count: activeCount, icon: CheckCircle2 },
    { id: 'inactive', label: 'Inactive', count: inactiveCount, icon: ToggleLeft },
  ]

  return (
    <PageWrapper className={EXECUTIVE_PAGE_WRAPPER_CLASS}>
      <ExecutivePageHeader
        title="Coupon Batches"
        description="Bulk-generate unique promo voucher codes tied to promotions, campaigns, and expiry limits."
        lastUpdated={lastUpdated}
        onRefresh={() => void handleRefresh()}
        isRefreshing={isFetching}
        actions={
          canWrite ? (
            <button
              type="button"
              onClick={() => setIsCreateOpen(true)}
              className={EXECUTIVE_PRIMARY_BTN_CLASS}
            >
              <Plus className="w-4 h-4" />
              <span>New Batch</span>
            </button>
          ) : undefined
        }
      />

      <InfoCardGrid cols={4} className="gap-3.5 w-full min-w-0">
        <InfoCard
          label="Total Batches"
          value={rows.length}
          icon={CreditCard}
          variant="blue"
          loading={isLoading}
          subtitle="Voucher generation runs"
        />
        <InfoCard
          label="Active Batches"
          value={activeCount}
          icon={CheckCircle2}
          variant="blue"
          loading={isLoading}
          subtitle="Live redeemable pools"
        />
        <InfoCard
          label="Codes Generated"
          value={totalGenerated.toLocaleString('en-IN')}
          icon={Ticket}
          variant="blue"
          loading={isLoading}
          subtitle="Unique issued codes"
        />
        <InfoCard
          label="Allocated Quota"
          value={totalQuota.toLocaleString('en-IN')}
          icon={Hash}
          variant="blue"
          loading={isLoading}
          subtitle="Maximum voucher volume"
        />
      </InfoCardGrid>

      <PillTabs
        tabs={tabs}
        activeTab={activeTab}
        onChange={(id) => setActiveTab(id as BatchTab)}
      />

      <ExecutiveFilterBar
        hasActiveFilters={Boolean(search.trim())}
        onReset={() => {
          setSearch('')
          setPage(1)
        }}
      >
        <ExecutiveSearchInput
          label="Search Batches"
          value={search}
          onChange={(val) => {
            setSearch(val)
            setPage(1)
          }}
          placeholder="Search batch label, prefix, promo code, or campaign..."
          className="lg:col-span-12"
        />
      </ExecutiveFilterBar>

      {errorNotice && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center justify-between gap-2"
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

      <SectionCard
        title={`COUPON BATCHES (${meta?.totalCount ?? filteredRows.length})`}
        subtitle="Click any batch row to inspect generated voucher codes and redemption limits."
        icon={<Ticket className="w-[18px] h-[18px]" strokeWidth={2} />}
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
          onRowClick={(row) => {
            setCouponPage(1)
            setCouponSearch('')
            setCouponStatus('ALL')
            setSelectedBatch(row)
          }}
          resultLabel="batches"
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

      <BatchFormModal
        isOpen={isCreateOpen}
        promotions={promos?.data ?? []}
        campaigns={campaigns?.data ?? []}
        isPending={create.isPending}
        onClose={() => setIsCreateOpen(false)}
        onCreate={handleCreateBatch}
      />

      <BatchCouponsModal
        batch={selectedBatch}
        coupons={coupons?.data ?? []}
        isLoadingCoupons={isLoadingCoupons}
        isErrorCoupons={isErrorCoupons}
        onRetryCoupons={() => void refetchCoupons()}
        campaignCode={
          selectedBatch?.campaignId ? campaignCodeById.get(selectedBatch.campaignId) : null
        }
        canAddCoupon={canWrite}
        canEditCoupon={isSuperAdmin}
        isMutatingCoupon={addManualCoupon.isPending || updateCoupon.isPending}
        isGeneratingCoupons={generateCoupons.isPending}
        searchQuery={couponSearch}
        onSearchChange={(q) => {
          setCouponSearch(q)
          setCouponPage(1)
        }}
        statusFilter={couponStatus}
        onStatusFilterChange={(st) => {
          setCouponStatus(st)
          setCouponPage(1)
        }}
        page={couponsMeta?.currentPage ?? couponPage}
        totalPages={couponsMeta?.totalPages ?? 1}
        totalCount={couponsMeta?.totalCount}
        pageSize={couponsMeta?.pageSize ?? 25}
        onPageChange={setCouponPage}
        onGenerateCoupons={async () => {
          if (!selectedBatch) return
          const res = await generateCoupons.mutateAsync({ id: selectedBatch.id })
          setSelectedBatch((prev) =>
            prev ? { ...prev, generatedCount: res.totalGenerated } : prev,
          )
          void handleRefresh()
        }}
        onAddManualCoupon={async (payload) => {
          await addManualCoupon.mutateAsync(payload)
          setSelectedBatch((prev) =>
            prev ? { ...prev, generatedCount: prev.generatedCount + 1 } : prev,
          )
          void handleRefresh()
        }}
        onUpdateCoupon={async (couponId, updates) => {
          await updateCoupon.mutateAsync({ id: couponId, updates })
          void handleRefresh()
        }}
        onClose={() => setSelectedBatch(null)}
      />

      <ConfirmationModal
        isOpen={Boolean(toggleTarget)}
        title={toggleTarget?.isActive ? 'Deactivate Coupon Batch' : 'Activate Coupon Batch'}
        itemName={toggleTarget?.name || toggleTarget?.prefix || undefined}
        description={
          toggleTarget?.isActive
            ? 'Suspend all unredeemed voucher codes in this batch.'
            : 'Re-enable unredeemed voucher codes in this batch.'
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

export default BatchesListPage
