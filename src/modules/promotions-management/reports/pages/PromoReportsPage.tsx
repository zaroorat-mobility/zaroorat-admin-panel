import React, { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Activity, Edit2, IndianRupee, Sparkles, Tag, Users } from 'lucide-react'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { InfoCard, InfoCardGrid } from '@/shared/components/InfoCard'
import {
  ExecutiveFilterBar,
  ExecutivePageHeader,
  ExecutiveSearchInput,
  SectionCard,
  EXECUTIVE_OUTLINE_BTN_CLASS,
  EXECUTIVE_PAGE_WRAPPER_CLASS,
  formatExecutiveTimestamp,
} from '@/shared/components/executive'
import { usePromoReportOverview } from '../../hooks'
import type { ReportOverview } from '../../types'

type PromoRow = ReportOverview['promotions'][number]

export const PromoReportsPage: React.FC = () => {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [lastUpdated, setLastUpdated] = useState(() => formatExecutiveTimestamp())

  const { data, isLoading, isFetching, isError, refetch } = usePromoReportOverview()
  const rows = data?.promotions ?? []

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
    {
      key: 'id',
      label: 'Actions',
      align: 'right',
      render: (_: string, row) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            navigate(`/promotions-management/promotions/${row.id}/edit`)
          }}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[#1F2B6D] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition shadow-2xs cursor-pointer"
        >
          <Edit2 className="w-3 h-3" />
          <span>Edit</span>
        </button>
      ),
    },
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
          subtitle="Gross ride value attributed"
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

      <ExecutiveFilterBar hasActiveFilters={Boolean(search.trim())} onReset={() => setSearch('')}>
        <ExecutiveSearchInput
          label="Search Performance Ledger"
          value={search}
          onChange={setSearch}
          placeholder="Search promo code or title..."
          className="lg:col-span-12"
        />
      </ExecutiveFilterBar>

      <SectionCard
        title={`PROMOTION ATTRIBUTION BREAKDOWN (${filteredRows.length})`}
        subtitle="Click Edit on any promotion to adjust quota caps or validity window."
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
          resultLabel="promotions"
          pageSizeOptions={[5, 10, 25, 50]}
        />
      </SectionCard>
    </PageWrapper>
  )
}

export default PromoReportsPage
