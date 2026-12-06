import React, { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Activity, AlertCircle, Edit2, IndianRupee, Sparkles, Tag, Users } from 'lucide-react'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { InfoCard, InfoCardGrid } from '@/shared/components/InfoCard'
import { SuccessModal } from '@/shared/components/SuccessModal'
import DatePicker from '@/shared/components/ui/DatePicker'
import {
  DetailsModal,
  ExecutiveDetailsKpiCard,
  ExecutiveFilterBar,
  ExecutivePageHeader,
  ExecutiveSearchInput,
  SectionCard,
  SpecList,
  SpecRow,
  EXECUTIVE_OUTLINE_BTN_CLASS,
  EXECUTIVE_PAGE_WRAPPER_CLASS,
  formatExecutiveTimestamp,
} from '@/shared/components/executive'
import { api, API_ENDPOINTS } from '@/infrastructure/api'
import { hasPermission, hasRole } from '@/infrastructure/permissions'
import { useAuthStore } from '@/store/auth.store'
import { PromotionFormModal } from '../../components'
import {
  useCities,
  usePromoReportOverview,
  usePromotion,
  usePromotionPerformance,
  useUpdatePromotion,
} from '../../hooks'
import type { PromotionInput, ReportOverview } from '../../types'

type PromoRow = ReportOverview['promotions'][number]

export const PromoReportsPage: React.FC = () => {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const canWrite = hasPermission(user, 'campaigns:write')
  const isSuperAdmin = hasRole(user, ['system_admin'])
  const [search, setSearch] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [selectedPromoId, setSelectedPromoId] = useState<string | null>(null)
  const [editingPromoId, setEditingPromoId] = useState<string | null>(null)
  const [successNotice, setSuccessNotice] = useState<{ title: string; message: string } | null>(
    null,
  )
  const [lastUpdated, setLastUpdated] = useState(() => formatExecutiveTimestamp())

  const reportParams = useMemo(
    () => ({
      ...(fromDate ? { from: `${fromDate}T00:00:00.000Z` } : {}),
      ...(toDate ? { to: `${toDate}T00:00:00.000Z` } : {}),
    }),
    [fromDate, toDate],
  )
  const dateRangeInvalid = Boolean(fromDate && toDate && toDate < fromDate)

  const { data, isLoading, isFetching, isError, refetch } = usePromoReportOverview(
    dateRangeInvalid ? undefined : reportParams,
  )
  const {
    data: perfDetail,
    isLoading: isLoadingPerf,
    isError: isPerfError,
  } = usePromotionPerformance(selectedPromoId, dateRangeInvalid ? undefined : reportParams)
  const { data: cities } = useCities()
  const { data: vehicleTypes } = useQuery({
    queryKey: ['vehicle-types'],
    queryFn: async () => {
      const res = await api.get<{ data: Array<{ id: string; code: string; name: string }> }>(
        API_ENDPOINTS.vehicleTypes.list,
      )
      return res.data.data
    },
    enabled: Boolean(editingPromoId),
  })
  const {
    data: editingPromo,
    isLoading: isLoadingEditPromo,
    isError: isEditPromoError,
    refetch: refetchEditPromo,
  } = usePromotion(editingPromoId ?? '')
  const updatePromo = useUpdatePromotion()
  const rows = data?.promotions ?? []

  const handleSavePromotion = async (payload: PromotionInput, editingId: string | null) => {
    if (!editingId) return
    await updatePromo.mutateAsync({ id: editingId, updates: payload })
    setEditingPromoId(null)
    setSuccessNotice({
      title: 'Promotion Updated',
      message: `Rules for promotion code "${payload.code}" have been updated cleanly.`,
    })
  }

  const handleRefresh = async () => {
    await refetch()
    setLastUpdated(formatExecutiveTimestamp())
  }

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return rows
    return rows.filter(
      (r) =>
        r.code.toLowerCase().includes(q) ||
        (r.title ?? '').toLowerCase().includes(q),
    )
  }, [rows, search])

  const columns: DataTableColumn<PromoRow>[] = [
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
      label: 'Promotion Title',
      sortable: true,
      align: 'left',
      render: (val: string | null) => (
        <span className="font-semibold text-xs text-[#1F2B6D] dark:text-white">{val || '—'}</span>
      ),
    },
    {
      key: 'usedCount',
      label: 'Redemption Utilization',
      sortable: true,
      align: 'left',
      render: (val: number, row) => {
        const pct =
          row.usageLimitTotal && row.usageLimitTotal > 0
            ? Math.min(100, Math.round((val / row.usageLimitTotal) * 100))
            : null
        return (
          <div className="space-y-1 min-w-[140px]">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="font-bold text-[#1F2B6D] dark:text-white">{val}</span>
              <span className="text-slate-500">
                {row.usageLimitTotal != null ? `/ ${row.usageLimitTotal}` : '/ ∞'}
              </span>
            </div>
            {pct !== null && (
              <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#1F2B6D] dark:bg-blue-500"
                  style={{ width: `${pct}%` }}
                />
              </div>
            )}
          </div>
        )
      },
    },
    {
      key: 'discountAmount',
      label: 'Discount Given',
      sortable: true,
      align: 'right',
      render: (val: number) => (
        <span className="font-mono font-bold text-xs text-[#1F2B6D] dark:text-white">
          ₹{val.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
        </span>
      ),
    },
    {
      key: 'uniqueUsers',
      label: 'Unique Riders',
      sortable: true,
      align: 'right',
      render: (val: number) => (
        <span className="font-mono font-semibold text-xs text-slate-700 dark:text-slate-200">
          {val.toLocaleString('en-IN')}
        </span>
      ),
    },
    ...(isSuperAdmin
      ? [
          {
            key: 'id',
            label: 'Actions',
            align: 'right' as const,
            render: (_: string, row: PromoRow) => (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  setEditingPromoId(row.id)
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[#1F2B6D] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition shadow-2xs cursor-pointer"
              >
                <Edit2 className="w-3 h-3" />
                <span>Edit</span>
              </button>
            ),
          },
        ]
      : []),
  ]

  return (
    <PageWrapper className={EXECUTIVE_PAGE_WRAPPER_CLASS}>
      <ExecutivePageHeader
        title="Promotions & Coupon Performance"
        description="Analyze redemption utilization, discount spend velocity, revenue impact, and rider reach."
        lastUpdated={lastUpdated}
        onRefresh={() => void handleRefresh()}
        isRefreshing={isFetching}
        actions={
          <button
            type="button"
            onClick={() => navigate('/promotions-management/promotions')}
            className={EXECUTIVE_OUTLINE_BTN_CLASS}
          >
            <Tag className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
            <span>Manage Promos</span>
          </button>
        }
      />

      {dateRangeInvalid && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-amber-800 dark:text-amber-200 text-xs font-semibold flex items-center gap-2"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>End date must be on or after start date.</span>
        </div>
      )}

      {isError && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center justify-between gap-2"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>Failed to load promotion analytics from server.</span>
          </span>
          <button
            type="button"
            onClick={() => void refetch()}
            className="underline cursor-pointer shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      <InfoCardGrid cols={5} className="gap-3.5 w-full min-w-0">
        <InfoCard
          label="Total Redemptions"
          value={(data?.totalUsage ?? 0).toLocaleString('en-IN')}
          icon={Activity}
          variant="blue"
          loading={isLoading}
          subtitle="Applied promo bookings"
        />
        <InfoCard
          label="Total Discount Given"
          value={`₹${(data?.totalDiscountAmount ?? 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`}
          icon={IndianRupee}
          variant="blue"
          loading={isLoading}
          subtitle="Cumulative subsidy cost"
        />
        <InfoCard
          label="Revenue Impact"
          value={`₹${(data?.revenueImpact ?? 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`}
          icon={Tag}
          variant="blue"
          loading={isLoading}
          subtitle="Net fare on redeemed trips"
        />
        <InfoCard
          label="Unique Riders"
          value={(data?.uniqueUsers ?? 0).toLocaleString('en-IN')}
          icon={Users}
          variant="blue"
          loading={isLoading}
          subtitle="Distinct customers reached"
        />
        <InfoCard
          label="Active Promotions"
          value={data?.activePromotions ?? 0}
          icon={Sparkles}
          variant="blue"
          loading={isLoading}
          subtitle="Currently redeemable rules"
        />
      </InfoCardGrid>

      <ExecutiveFilterBar
        hasActiveFilters={Boolean(search.trim() || fromDate || toDate)}
        onReset={() => {
          setSearch('')
          setFromDate('')
          setToDate('')
        }}
      >
        <div className="lg:col-span-3 space-y-1">
          <label className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 block">
            From Date
          </label>
          <DatePicker value={fromDate} onChange={setFromDate} placeholder="All start dates" iconPosition="left" />
        </div>
        <div className="lg:col-span-3 space-y-1">
          <label className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 block">
            To Date
          </label>
          <DatePicker value={toDate} onChange={setToDate} placeholder="All end dates" iconPosition="left" />
        </div>
        <ExecutiveSearchInput
          label="Search Performance Ledger"
          value={search}
          onChange={setSearch}
          placeholder="Search promo code or title..."
          className="lg:col-span-6"
        />
      </ExecutiveFilterBar>

      <SectionCard
        title={`PROMOTION ATTRIBUTION BREAKDOWN (${filteredRows.length})`}
        subtitle="Click any row to view per-promotion redemption rate and recent redemptions."
        icon={<Activity className="w-[18px] h-[18px]" strokeWidth={2} />}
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
          onRowClick={(row) => setSelectedPromoId(row.id)}
          resultLabel="promotions"
          pageSizeOptions={[25, 50]}
        />
      </SectionCard>

      <DetailsModal
        isOpen={Boolean(selectedPromoId)}
        onClose={() => setSelectedPromoId(null)}
        maxWidthClass="max-w-2xl"
        badge={<Activity className="w-4 h-4" />}
        title={perfDetail ? `Performance · ${perfDetail.code}` : 'Promotion Performance'}
        subtitle={perfDetail?.title || 'Detailed redemption rate and recent rider redemptions'}
      >
        {isLoadingPerf ? (
          <div className="py-10 text-center text-xs text-slate-400">Loading performance metrics…</div>
        ) : isPerfError || !perfDetail ? (
          <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-xs font-semibold text-rose-700 dark:text-rose-300">
            Could not load promotion performance details.
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <ExecutiveDetailsKpiCard
                highlighted
                icon={<IndianRupee className="w-3.5 h-3.5" />}
                label="Subsidy Given"
                value={`₹${perfDetail.totalDiscountAmount.toLocaleString('en-IN')}`}
                sublabel={`Ride revenue: ₹${perfDetail.revenueImpact.toLocaleString('en-IN')}`}
              />
              <ExecutiveDetailsKpiCard
                icon={<Activity className="w-3.5 h-3.5" />}
                label="Used / Limit"
                value={
                  perfDetail.usageLimitTotal != null
                    ? `${perfDetail.usedCount}/${perfDetail.usageLimitTotal}`
                    : String(perfDetail.usedCount)
                }
                sublabel={
                  perfDetail.redemptionRate != null
                    ? `${perfDetail.redemptionRate}% utilization`
                    : 'Unlimited total cap'
                }
              />
              <ExecutiveDetailsKpiCard
                icon={<Users className="w-3.5 h-3.5" />}
                label="Unique Riders"
                value={perfDetail.uniqueUsers.toLocaleString('en-IN')}
                sublabel={
                  perfDetail.usageLimitPerUser != null
                    ? `${perfDetail.usageLimitPerUser} max per rider`
                    : 'Unlimited per rider'
                }
              />
            </div>

            <div className="space-y-2">
              <h4 className="text-[11px] font-bold uppercase tracking-wider text-[#1F2B6D] dark:text-slate-300">
                Recent Redemptions ({perfDetail.recentRedemptions.length})
              </h4>
              {perfDetail.recentRedemptions.length === 0 ? (
                <p className="text-xs text-slate-400">No redemptions recorded in this range.</p>
              ) : (
                <SpecList>
                  {perfDetail.recentRedemptions.map((item) => (
                    <SpecRow
                      key={item.id}
                      label={`Rider ${item.userId.slice(0, 8)} · ${new Date(item.redeemedAt).toLocaleString('en-IN')}`}
                      value={`-₹${item.discountAmount.toFixed(2)}${item.rideId ? ` · Ride ${item.rideId.slice(0, 8)}` : ''}`}
                      valueClassName="font-mono text-emerald-600 dark:text-emerald-400"
                    />
                  ))}
                </SpecList>
              )}
            </div>
          </div>
        )}
      </DetailsModal>

      <PromotionFormModal
        isOpen={Boolean(editingPromoId)}
        editingPromotion={editingPromo ?? null}
        isLoadingPromotion={isLoadingEditPromo}
        isErrorPromotion={isEditPromoError}
        onRetryPromotion={() => {
          void refetchEditPromo()
        }}
        cities={cities ?? []}
        vehicleTypes={vehicleTypes ?? []}
        canWrite={canWrite}
        isSuperAdmin={isSuperAdmin}
        isPending={updatePromo.isPending}
        onClose={() => setEditingPromoId(null)}
        onSave={handleSavePromotion}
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

export default PromoReportsPage
