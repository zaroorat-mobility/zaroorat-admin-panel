import React, { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '@/store/auth.store'
import { hasPermission } from '@/infrastructure/permissions'
import { useRefunds } from '../hooks'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { SuccessModal } from '@/shared/components/SuccessModal'
import {
  CreateRefundModal,
  RefundDetailsModal,
  RefundProcessModal,
  RefundReviewModal,
  RefundStatusBadge,
} from '../components'
import { ActionDropdown, type DropdownAction } from '@/modules/driver-management/components/ActionDropdown'
import { InfoCard, InfoCardGrid } from '@/shared/components/InfoCard'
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
  Ban,
  CheckCircle,
  Clock,
  CreditCard,
  DollarSign,
  Eye,
  Plus,
  RefreshCw,
  ShieldAlert,
  Tag,
  User,
} from 'lucide-react'
import type { RefundRequest } from '../types'

type TabKey =
  | 'all'
  | 'requested'
  | 'under_review'
  | 'approved'
  | 'processing'
  | 'failed'
  | 'completed'
  | 'rejected'

export const RefundsListPage: React.FC = () => {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const canProcessRefunds =
    hasPermission(user, 'finance:execute') || hasPermission(user, 'refunds:process_any')
  const [search, setSearch] = useState('')
  const [activeTab, setActiveTab] = useState<TabKey>('all')
  const [page, setPage] = useState(1)
  const [limit] = useState(20)
  const [lastUpdated, setLastUpdated] = useState(() => formatFinanceTimestamp())

  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [detailRefund, setDetailRefund] = useState<RefundRequest | null>(null)
  const [reviewTarget, setReviewTarget] = useState<RefundRequest | null>(null)
  const [processTarget, setProcessTarget] = useState<RefundRequest | null>(null)
  const [successNotice, setSuccessNotice] = useState<{
    title: string
    message: string
    targetId?: string
  } | null>(null)

  const { data, isLoading, isFetching, isError, refetch } = useRefunds({
    page,
    limit,
    search,
    ...(activeTab !== 'all' ? { status: activeTab } : {}),
  })
  const allRefunds = data?.data || []

  const handleRefresh = async () => {
    await refetch()
    setLastUpdated(formatFinanceTimestamp())
  }

  const refunds = useMemo(() => {
    if (activeTab === 'all') return allRefunds
    return allRefunds.filter((r) => r.status === activeTab)
  }, [allRefunds, activeTab])

  const requestedCount = allRefunds.filter((r) => r.status === 'requested').length
  const underReviewCount = allRefunds.filter((r) => r.status === 'under_review').length
  const approvedCount = allRefunds.filter((r) => r.status === 'approved').length
  const processingCount = allRefunds.filter((r) => r.status === 'processing').length
  const failedCount = allRefunds.filter((r) => r.status === 'failed').length
  const completedCount = allRefunds.filter((r) => r.status === 'completed').length
  const rejectedCount = allRefunds.filter((r) => r.status === 'rejected').length

  const totalRefundAmount = allRefunds
    .filter((r) => r.status === 'completed')
    .reduce((sum, r) => sum + (r.approvedAmount || 0), 0)

  const columns: DataTableColumn<RefundRequest>[] = [
    {
      key: 'refundId',
      label: 'Refund ID',
      sortable: true,
      align: 'left',
      render: (val: string, row) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            navigate(`/financial-operations/refunds/${row.id}`)
          }}
          className="font-mono font-bold text-[#1F2B6D] dark:text-blue-400 hover:underline text-xs cursor-pointer"
        >
          {val}
        </button>
      ),
    },
    {
      key: 'gatewayTxnId',
      label: 'Payment / Reference',
      align: 'left',
      render: (val: string | undefined, row) => (
        <div className="space-y-0.5 text-left">
          {row.transactionId ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                navigate(`/financial-operations/transactions/${row.transactionId}`)
              }}
              className="text-[#1F2B6D] dark:text-blue-400 hover:underline font-mono font-bold text-xs cursor-pointer"
            >
              {val || row.transactionId.slice(0, 12)}
            </button>
          ) : row.rideId ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                navigate(`/operations/ride-monitor/${row.rideId}`)
              }}
              className="text-[#1F2B6D] dark:text-blue-400 hover:underline font-mono font-bold text-xs cursor-pointer"
            >
              Ride #{row.rideId.slice(0, 8)}
            </button>
          ) : (
            <span className="text-slate-400 font-mono text-xs">—</span>
          )}
          {row.purpose ? (
            <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
              {row.purpose.replace(/_/g, ' ')}
            </div>
          ) : null}
        </div>
      ),
    },
    {
      key: 'disputeId',
      label: 'Dispute ID',
      align: 'left',
      render: (val?: string) =>
        val ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              navigate(`/financial-operations/disputes/${val}`)
            }}
            className="text-[#1F2B6D] dark:text-blue-400 hover:underline font-mono font-bold text-xs cursor-pointer"
          >
            #{val}
          </button>
        ) : (
          <span className="text-slate-400 font-mono">—</span>
        ),
    },
    {
      key: 'riderName',
      label: 'Account Holder / Driver',
      align: 'left',
      render: (val: string, row) => {
        const display = row.accountHolderName || val
        return row.driverId ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              navigate(`/financial-operations/driver-statement/${row.driverId}`)
            }}
            className="font-semibold text-[#1F2B6D] dark:text-blue-400 hover:underline inline-flex items-center gap-1.5 text-xs whitespace-nowrap cursor-pointer"
          >
            <User className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            <span>{row.driverCode ? `${display} (${row.driverCode})` : display}</span>
          </button>
        ) : (
          <span className="font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 text-xs whitespace-nowrap">
            <User className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            {display}
          </span>
        )
      },
    },
    {
      key: 'refundType',
      label: 'Category Type',
      sortable: true,
      align: 'left',
      render: (val: string) => (
        <span className="font-semibold text-slate-800 dark:text-slate-200 text-xs whitespace-nowrap">
          {val.replace(/_/g, ' ')}
        </span>
      ),
    },
    {
      key: 'refundSource',
      label: 'Source',
      align: 'center',
      render: (val: string) => (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 capitalize">
          {val}
        </span>
      ),
    },
    {
      key: 'requestedAmount',
      label: 'Requested',
      sortable: true,
      align: 'right',
      render: (val: number) => (
        <span className="font-mono text-xs text-slate-500 dark:text-slate-400 font-semibold whitespace-nowrap">
          ₹{val.toFixed(2)}
        </span>
      ),
    },
    {
      key: 'approvedAmount',
      label: 'Approved',
      sortable: true,
      align: 'right',
      render: (val?: number) => (
        <span className="font-mono font-bold text-slate-900 dark:text-white text-xs whitespace-nowrap">
          {val !== undefined ? `₹${val.toFixed(2)}` : '—'}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      align: 'center',
      render: (val) => <RefundStatusBadge status={val} />,
    },
    {
      key: 'requestedAt',
      label: 'Requested Date',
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
        const dropActions: DropdownAction[] = [
          {
            label: 'View Refund Details',
            icon: <Eye className="h-3.5 w-3.5" />,
            onClick: () => navigate(`/financial-operations/refunds/${row.id}`),
          },
        ]

        if (canProcessRefunds && (row.status === 'requested' || row.status === 'under_review')) {
          dropActions.push({
            label: 'Review Request',
            icon: <Tag className="h-3.5 w-3.5" />,
            onClick: () => setReviewTarget(row),
          })
        }

        if (canProcessRefunds && ['approved', 'processing', 'failed'].includes(row.status)) {
          dropActions.push({
            label: row.status === 'failed' ? 'Retry Gateway Refund' : 'Process Gateway Refund',
            icon: <CreditCard className="h-3.5 w-3.5" />,
            onClick: () => setProcessTarget(row),
          })
        }

        return (
          <div
            className="flex items-center justify-center gap-1.5"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setDetailRefund(row)}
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

  const tabs: FinanceTabItem[] = [
    { id: 'all', label: 'All Requests', count: allRefunds.length },
    { id: 'requested', label: 'Requested', count: requestedCount },
    { id: 'under_review', label: 'Under Review', count: underReviewCount },
    { id: 'approved', label: 'Approved', count: approvedCount },
    { id: 'processing', label: 'Processing', count: processingCount },
    { id: 'failed', label: 'Failed', count: failedCount },
    { id: 'completed', label: 'Completed', count: completedCount },
    { id: 'rejected', label: 'Rejected', count: rejectedCount },
  ]

  return (
    <PageWrapper className={FINANCE_PAGE_WRAPPER_CLASS}>
      <FinancePageHeader
        title="Refund Management Center"
        description="Manage Razorpay refunds for driver commission wallet recharges, subscription plans, and payment exceptions."
        lastUpdated={lastUpdated}
        onRefresh={handleRefresh}
        isRefreshing={isFetching}
        actions={
          canProcessRefunds ? (
            <button
              type="button"
              onClick={() => setIsCreateOpen(true)}
              className={FINANCE_PRIMARY_BTN_CLASS}
            >
              <Plus className="w-4 h-4" />
              <span>Create Refund</span>
            </button>
          ) : undefined
        }
      />

      <InfoCardGrid cols={6} className="gap-3.5 w-full min-w-0">
        <InfoCard
          label="Refund Requests"
          value={requestedCount}
          icon={ShieldAlert}
          variant="blue"
          loading={isLoading}
          subtitle="Initial claims submitted"
        />
        <InfoCard
          label="Under Review"
          value={underReviewCount}
          icon={Clock}
          variant="blue"
          loading={isLoading}
          subtitle="Pending finance audit"
        />
        <InfoCard
          label="Approved"
          value={approvedCount}
          icon={CreditCard}
          variant="blue"
          loading={isLoading}
          subtitle="Queued for gateway refund"
        />
        <InfoCard
          label="Completed"
          value={completedCount}
          icon={CheckCircle}
          variant="blue"
          loading={isLoading}
          subtitle="Successfully disbursed"
        />
        <InfoCard
          label="Rejected"
          value={rejectedCount}
          icon={Ban}
          variant="blue"
          loading={isLoading}
          subtitle="Declined or invalid"
        />
        <InfoCard
          label="Total Settled"
          value={`₹${totalRefundAmount.toFixed(2)}`}
          icon={DollarSign}
          variant="blue"
          loading={isLoading}
          subtitle="Disbursed refunds value"
        />
      </InfoCardGrid>

      <FinancePillTabs
        tabs={tabs}
        activeTab={activeTab}
        onChange={(id) => {
          setActiveTab(id as TabKey)
          setPage(1)
        }}
      />

      <FinanceFilterBar
        hasActiveFilters={Boolean(search.trim())}
        onReset={() => {
          setSearch('')
          setPage(1)
        }}
      >
        <FinanceSearchInput
          label="Search Refunds"
          value={search}
          onChange={(val) => {
            setSearch(val)
            setPage(1)
          }}
          placeholder="Search Refund Ref, Pay ID, Driver Code, Account Holder, or Ride ID..."
          className="lg:col-span-12"
        />
      </FinanceFilterBar>

      <FinanceSectionCard
        title={`REFUND REQUESTS (${data?.meta?.totalCount ?? refunds.length})`}
        subtitle="Click any row to inspect financial breakdown, approval tier, and payout timeline."
        icon={<RefreshCw className="w-[18px] h-[18px]" strokeWidth={2} />}
      >
        <DataTable
          columns={columns}
          data={refunds}
          compact={true}
          isLoading={isLoading}
          isError={isError}
          onRetry={() => void refetch()}
          selectable={false}
          hideToolbar={true}
          hidePagination={true}
          className="border-0 shadow-none rounded-none bg-transparent"
          onRowClick={(row) => setDetailRefund(row)}
          resultLabel="refund requests"
          pageSizeOptions={[5, 10, 25, 50]}
        />
        <FinanceServerPagination
          currentPage={data?.meta?.currentPage ?? page}
          pageSize={data?.meta?.pageSize ?? limit}
          totalCount={data?.meta?.totalCount ?? refunds.length}
          totalPages={data?.meta?.totalPages ?? 1}
          onPageChange={setPage}
          label="refund requests"
        />
      </FinanceSectionCard>

      <CreateRefundModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onCreated={(created) => {
          setSuccessNotice({
            title: 'Refund Request Created',
            message: `Refund${created?.refundId ? ` #${created.refundId}` : ''} has been logged and queued for approval.`,
            targetId: created?.id,
          })
          void refetch()
        }}
      />

      <RefundDetailsModal
        request={detailRefund}
        onClose={() => setDetailRefund(null)}
        onViewDetails={(id) => navigate(`/financial-operations/refunds/${id}`)}
        onReview={(req) => setReviewTarget(req)}
        onProcess={(req) => setProcessTarget(req)}
        onViewRide={(rideId) => navigate(`/operations/ride-monitor/${rideId}`)}
      />

      <RefundReviewModal
        request={reviewTarget}
        onClose={() => setReviewTarget(null)}
        onCompleted={(outcome, updated) => {
          setSuccessNotice({
            title: outcome === 'approved' ? 'Refund Approved' : 'Refund Rejected',
            message: `Refund #${updated.refundId} has been ${outcome === 'approved' ? 'approved and queued for payout' : 'rejected'}.`,
            targetId: updated.id,
          })
          void refetch()
        }}
      />

      <RefundProcessModal
        request={processTarget}
        onClose={() => setProcessTarget(null)}
        onProcessingStarted={(updated) => {
          setProcessTarget(updated)
          void refetch()
        }}
        onCompleted={(updated) => {
          setSuccessNotice({
            title: 'Refund Settlement Completed',
            message: `Refund #${updated.refundId} payout has been marked Completed.`,
            targetId: updated.id,
          })
          void refetch()
        }}
      />

      <SuccessModal
        isOpen={Boolean(successNotice)}
        onClose={() => setSuccessNotice(null)}
        title={successNotice?.title}
        message={successNotice?.message}
        primaryButtonText="Back to Refunds"
        onPrimaryAction={() => setSuccessNotice(null)}
        secondaryButtonText={successNotice?.targetId ? 'Inspect Refund' : undefined}
        onSecondaryAction={
          successNotice?.targetId
            ? () => {
                const targetId = successNotice.targetId!
                setSuccessNotice(null)
                navigate(`/financial-operations/refunds/${targetId}`)
              }
            : undefined
        }
      />
    </PageWrapper>
  )
}

export default RefundsListPage
