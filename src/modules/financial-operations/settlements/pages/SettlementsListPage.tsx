import React, { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '@/store/auth.store'
import { hasPermission } from '@/infrastructure/permissions'
import { useSettlements, useUpdateSettlementStatus } from '../hooks'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { ConfirmationModal } from '@/shared/components/ConfirmationModal'
import { SuccessModal } from '@/shared/components/SuccessModal'
import { ActionDropdown, type DropdownAction } from '@/modules/driver-management/components/ActionDropdown'
import { InfoCard, InfoCardGrid } from '@/shared/components/InfoCard'
import {
  GenerateSettlementModal,
  SettlementDetailsModal,
  SettlementStatusBadge,
} from '../components'
import {
  FinanceFilterBar,
  FinancePageHeader,
  FinancePillTabs,
  FinanceSearchInput,
  FinanceSectionCard,
  FinanceServerPagination,
  FINANCE_PAGE_WRAPPER_CLASS,
  FINANCE_PRIMARY_BTN_CLASS,
  formatFinanceTimestamp,
  type FinanceTabItem,
} from '../../components'
import {
  CheckCircle2,
  Clock,
  DollarSign,
  Eye,
  Landmark,
  Play,
  Plus,
  TrendingUp,
  Users,
} from 'lucide-react'
import type { SettlementBatch, SettlementStatus } from '../types'

type TabKey = SettlementStatus | 'all'

export const SettlementsListPage: React.FC = () => {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const canExecuteSettlements = hasPermission(user, 'finance:execute')

  const [activeTab, setActiveTab] = useState<TabKey>('all')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [limit] = useState(20)
  const [lastUpdated, setLastUpdated] = useState(() => formatFinanceTimestamp())
  const [actionError, setActionError] = useState('')

  const [isGenerateOpen, setIsGenerateOpen] = useState(false)
  const [detailBatch, setDetailBatch] = useState<SettlementBatch | null>(null)
  const [statusTarget, setStatusTarget] = useState<{
    batch: SettlementBatch
    nextStatus: 'pending' | 'processing' | 'completed'
  } | null>(null)
  const [successNotice, setSuccessNotice] = useState<{
    title: string
    message: string
    targetId?: string
  } | null>(null)

  const { data, isLoading, isFetching, isError, refetch } = useSettlements({
    page,
    limit,
    ...(activeTab !== 'all' ? { status: activeTab } : {}),
  })
  const updateStatus = useUpdateSettlementStatus()
  const batches = data?.data ?? []

  const handleRefresh = async () => {
    await refetch()
    setLastUpdated(formatFinanceTimestamp())
  }

  const filtered = useMemo(
    () =>
      batches.filter((b) => {
        const matchTab = activeTab === 'all' || b.status === activeTab
        const matchSearch =
          !search.trim() ||
          b.batchNumber.toLowerCase().includes(search.toLowerCase()) ||
          b.generatedBy.toLowerCase().includes(search.toLowerCase())
        return matchTab && matchSearch
      }),
    [batches, activeTab, search],
  )

  const draftCount = batches.filter((b) => b.status === 'draft').length
  const pendingCount = batches.filter((b) => b.status === 'pending').length
  const processingCount = batches.filter((b) => b.status === 'processing').length
  const completedCount = batches.filter((b) => b.status === 'completed').length
  const failedCount = batches.filter((b) => b.status === 'failed').length
  const totalDrivers = batches.reduce((s, b) => s + b.totalDrivers, 0)
  const totalPayable = batches
    .filter((b) => b.status !== 'completed')
    .reduce((s, b) => s + b.totalNetPayable, 0)
  const totalSettled = batches
    .filter((b) => b.status === 'completed')
    .reduce((s, b) => s + b.totalNetPayable, 0)

  const tabs: FinanceTabItem[] = [
    { id: 'all', label: 'All Batches', count: batches.length },
    { id: 'draft', label: 'Draft', count: draftCount },
    { id: 'pending', label: 'Pending', count: pendingCount },
    { id: 'processing', label: 'Processing', count: processingCount },
    { id: 'completed', label: 'Completed', count: completedCount },
    { id: 'failed', label: 'Failed', count: failedCount },
  ]

  const columns: DataTableColumn<SettlementBatch>[] = [
    {
      key: 'batchNumber',
      label: 'Batch Reference',
      sortable: true,
      align: 'left',
      render: (val: string, row) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            navigate(`/financial-operations/settlements/${row.id}`)
          }}
          className="font-mono font-bold text-[#1F2B6D] dark:text-blue-400 hover:underline text-xs cursor-pointer"
        >
          {val}
        </button>
      ),
    },
    {
      key: 'periodStart',
      label: 'Period',
      align: 'left',
      render: (val: string, row) => (
        <span className="font-mono text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
          {val} → {row.periodEnd}
        </span>
      ),
    },
    {
      key: 'totalDrivers',
      label: 'Drivers',
      sortable: true,
      align: 'center',
      render: (val: number) => (
        <span className="font-bold text-slate-700 dark:text-slate-200 inline-flex items-center justify-center gap-1.5 text-xs">
          <Users className="h-3.5 w-3.5 text-slate-400" />
          {val}
        </span>
      ),
    },
    {
      key: 'totalGrossAmount',
      label: 'Gross Earnings',
      sortable: true,
      align: 'right',
      render: (val: number) => (
        <span className="font-mono text-xs text-slate-500 dark:text-slate-400 font-semibold whitespace-nowrap">
          ₹{val.toLocaleString('en-IN')}
        </span>
      ),
    },
    {
      key: 'totalCommission',
      label: 'Commission',
      sortable: true,
      align: 'right',
      render: (val: number) => (
        <span className="font-mono text-xs text-rose-600 dark:text-rose-400 font-semibold whitespace-nowrap">
          -₹{val.toLocaleString('en-IN')}
        </span>
      ),
    },
    {
      key: 'totalNetPayable',
      label: 'Net Payable',
      sortable: true,
      align: 'right',
      render: (val: number) => (
        <span className="font-mono font-bold text-xs text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
          ₹{val.toLocaleString('en-IN')}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      align: 'center',
      render: (val) => <SettlementStatusBadge status={val} />,
    },
    {
      key: 'generatedBy',
      label: 'Generated By',
      align: 'center',
      render: (val: string) => (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-md font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] whitespace-nowrap">
          {val}
        </span>
      ),
    },
    {
      key: 'createdAt',
      label: 'Created',
      sortable: true,
      align: 'center',
      render: (val: string) => (
        <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
          {new Date(val).toLocaleDateString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          })}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'center',
      render: (_, row) => {
        const actions: DropdownAction[] = [
          {
            label: 'View Settlement Details',
            icon: <Eye className="h-3.5 w-3.5" />,
            onClick: () => navigate(`/financial-operations/settlements/${row.id}`),
          },
        ]
        if (canExecuteSettlements && row.status === 'pending') {
          actions.push({
            label: 'Start Processing',
            icon: <Play className="h-3.5 w-3.5" />,
            onClick: () => setStatusTarget({ batch: row, nextStatus: 'processing' }),
          })
        }
        if (row.status === 'completed') {
          actions.push({
            label: 'View Analytics',
            icon: <TrendingUp className="h-3.5 w-3.5" />,
            onClick: () => navigate(`/financial-operations/settlements/${row.id}`),
          })
        }
        return (
          <div
            className="flex items-center justify-center gap-1.5"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setDetailBatch(row)}
              className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[#1F2B6D] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition shadow-2xs cursor-pointer"
            >
              View
            </button>
            <ActionDropdown actions={actions} />
          </div>
        )
      },
    },
  ]

  const handleConfirmStatusChange = () => {
    if (!statusTarget || !canExecuteSettlements) return
    setActionError('')
    const { batch, nextStatus } = statusTarget
    updateStatus.mutate(
      { id: batch.id, status: nextStatus },
      {
        onSuccess: () => {
          setStatusTarget(null)
          setSuccessNotice({
            title: 'Settlement Batch Updated',
            message: `Batch ${batch.batchNumber} has been transitioned to ${nextStatus.toUpperCase()}.`,
            targetId: batch.id,
          })
          void refetch()
        },
        onError: (err) => {
          setStatusTarget(null)
          const maybe = err as {
            response?: { data?: { error?: { message?: string }; message?: string } }
            message?: string
          }
          setActionError(
            maybe?.response?.data?.error?.message ||
              maybe?.response?.data?.message ||
              (err instanceof Error ? err.message : 'Failed to update settlement status.'),
          )
        },
      },
    )
  }

  return (
    <PageWrapper className={FINANCE_PAGE_WRAPPER_CLASS}>
      <FinancePageHeader
        title="Settlement Management"
        description="Manage driver settlement batches, earnings reconciliation, and payout processing across the fleet."
        lastUpdated={lastUpdated}
        onRefresh={handleRefresh}
        isRefreshing={isFetching}
        actions={
          canExecuteSettlements ? (
            <button
              type="button"
              onClick={() => setIsGenerateOpen(true)}
              className={FINANCE_PRIMARY_BTN_CLASS}
            >
              <Plus className="w-4 h-4" />
              <span>Generate Settlement</span>
            </button>
          ) : undefined
        }
      />

      {actionError && (
        <div
          role="alert"
          className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-xs font-semibold text-rose-700 dark:text-rose-300 flex items-center justify-between gap-2"
        >
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError('')}
            className="text-[11px] underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      <InfoCardGrid cols={6} className="gap-3.5 w-full min-w-0">
        <InfoCard
          label="Pending Approval"
          value={pendingCount}
          icon={Clock}
          variant="blue"
          loading={isLoading}
          subtitle="Awaiting operator review"
        />
        <InfoCard
          label="Processing"
          value={processingCount}
          icon={Play}
          variant="blue"
          loading={isLoading}
          subtitle="Currently executing"
        />
        <InfoCard
          label="Completed"
          value={completedCount}
          icon={CheckCircle2}
          variant="blue"
          loading={isLoading}
          subtitle="Successfully settled"
        />
        <InfoCard
          label="Total Drivers"
          value={totalDrivers}
          icon={Users}
          variant="blue"
          loading={isLoading}
          subtitle="Across active batches"
        />
        <InfoCard
          label="Outstanding Payable"
          value={`₹${totalPayable.toLocaleString('en-IN')}`}
          icon={DollarSign}
          variant="blue"
          loading={isLoading}
          subtitle="Pending batch payouts"
        />
        <InfoCard
          label="Total Settled"
          value={`₹${totalSettled.toLocaleString('en-IN')}`}
          icon={Landmark}
          variant="blue"
          loading={isLoading}
          subtitle="Disbursed to drivers"
        />
      </InfoCardGrid>

      <FinancePillTabs
        tabs={tabs}
        activeTab={activeTab}
        onChange={(id) => setActiveTab(id as TabKey)}
      />

      <FinanceFilterBar hasActiveFilters={Boolean(search.trim())} onReset={() => setSearch('')}>
        <FinanceSearchInput
          label="Search Settlements"
          value={search}
          onChange={setSearch}
          placeholder="Search batch reference or generated by..."
          className="lg:col-span-12"
        />
      </FinanceFilterBar>

      <FinanceSectionCard
        title={`SETTLEMENT BATCHES (${data?.meta?.totalCount ?? filtered.length})`}
        subtitle="Click any settlement batch to inspect driver payouts, deductions, and timeline history."
        icon={<Landmark className="w-[18px] h-[18px]" strokeWidth={2} />}
      >
        <DataTable
          columns={columns}
          data={filtered}
          compact={true}
          isLoading={isLoading}
          isError={isError}
          onRetry={() => void refetch()}
          selectable={false}
          hideToolbar={true}
          hidePagination={true}
          className="border-0 shadow-none rounded-none bg-transparent"
          onRowClick={(row) => setDetailBatch(row)}
          resultLabel="settlement batches"
        />
        {data?.meta && (
          <FinanceServerPagination
            currentPage={data.meta.currentPage}
            totalPages={data.meta.totalPages}
            totalCount={data.meta.totalCount}
            pageSize={data.meta.pageSize}
            label="settlement batches"
            onPageChange={setPage}
          />
        )}
      </FinanceSectionCard>

      {canExecuteSettlements && (
        <GenerateSettlementModal
          isOpen={isGenerateOpen}
          onClose={() => setIsGenerateOpen(false)}
          onCreated={(batch, count) => {
            setSuccessNotice({
              title: 'Settlement Run Successful',
              message: `Settlement batch${batch?.batchNumber ? ` ${batch.batchNumber}` : ''} with ${count} drivers has been created in Draft status.`,
              targetId: batch?.id,
            })
            void refetch()
          }}
        />
      )}

      <SettlementDetailsModal
        batch={detailBatch}
        onClose={() => setDetailBatch(null)}
        onViewDetails={(id) => navigate(`/financial-operations/settlements/${id}`)}
        onRequestStatusChange={
          canExecuteSettlements
            ? (batch, nextStatus) => setStatusTarget({ batch, nextStatus })
            : undefined
        }
      />

      <ConfirmationModal
        isOpen={Boolean(statusTarget)}
        onCancel={() => setStatusTarget(null)}
        onConfirm={handleConfirmStatusChange}
        loading={updateStatus.isPending}
        title={
          statusTarget?.nextStatus === 'completed'
            ? 'Complete Settlement Batch'
            : statusTarget?.nextStatus === 'processing'
              ? 'Start Batch Processing'
              : 'Submit Batch for Approval'
        }
        itemName={statusTarget?.batch.batchNumber}
        description={
          <span>
            Confirm transitioning this settlement batch to{' '}
            <strong className="uppercase">{statusTarget?.nextStatus}</strong> status.
          </span>
        }
        confirmText="Confirm Transition"
        variant={statusTarget?.nextStatus === 'completed' ? 'warning' : 'info'}
      />

      <SuccessModal
        isOpen={Boolean(successNotice)}
        onClose={() => setSuccessNotice(null)}
        title={successNotice?.title}
        message={successNotice?.message}
        primaryButtonText="Back to Settlements"
        onPrimaryAction={() => setSuccessNotice(null)}
        secondaryButtonText={successNotice?.targetId ? 'Inspect Batch' : undefined}
        onSecondaryAction={
          successNotice?.targetId
            ? () => {
                const targetId = successNotice.targetId!
                setSuccessNotice(null)
                navigate(`/financial-operations/settlements/${targetId}`)
              }
            : undefined
        }
      />
    </PageWrapper>
  )
}

export default SettlementsListPage
