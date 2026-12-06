import React, { useMemo, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuthStore } from '@/store/auth.store'
import { hasPermission } from '@/infrastructure/permissions'
import { useChargebacks, useDisputes, useResolveDispute } from '../../hooks'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { SuccessModal } from '@/shared/components/SuccessModal'
import {
  CreateDisputeModal,
  DisputeDetailsModal,
  DisputeStatusBadge,
  ResolveDisputeModal,
} from '../components'
import { ActionDropdown, type DropdownAction } from '@/modules/driver-management/components/ActionDropdown'
import { InfoCard, InfoCardGrid } from '@/shared/components/InfoCard'
import {
  FinanceFilterBar,
  FinanceFilterSelect,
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
  CheckCircle,
  Clock,
  CreditCard,
  DollarSign,
  Eye,
  Plus,
  ShieldAlert,
  User,
} from 'lucide-react'
import {
  DISPUTE_DEPARTMENTS,
  type DisputeDepartment,
  type DisputeResolutionType,
  type GatewayChargeback,
  type PaymentDispute,
} from '../types'

export const DisputesListPage: React.FC = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const user = useAuthStore((s) => s.user)
  const disputesBasePath = location.pathname.startsWith('/operations/disputes')
    ? '/operations/disputes'
    : '/financial-operations/disputes'
  const canTriageDisputes =
    hasPermission(user, 'finance:execute') ||
    hasPermission(user, 'operations:write') ||
    hasPermission(user, 'support:write')
  const canResolveDisputes = hasPermission(user, 'finance:execute')
  const canViewChargebacks =
    !location.pathname.startsWith('/operations/disputes') && hasPermission(user, 'finance:read')

  const [search, setSearch] = useState('')
  const [departmentFilter, setDepartmentFilter] = useState<'all' | DisputeDepartment>('all')
  const [activeTab, setActiveTab] = useState<'all' | 'active' | 'resolved' | 'chargebacks'>(() =>
    searchParams.get('tab') === 'chargebacks' && canViewChargebacks ? 'chargebacks' : 'all',
  )
  const [page, setPage] = useState(1)
  const [chargebackPage, setChargebackPage] = useState(1)
  const [limit] = useState(20)
  const [lastUpdated, setLastUpdated] = useState(() => formatFinanceTimestamp())

  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [detailDispute, setDetailDispute] = useState<PaymentDispute | null>(null)
  const [resolveTarget, setResolveTarget] = useState<PaymentDispute | null>(null)
  const [actionError, setActionError] = useState('')
  const [successNotice, setSuccessNotice] = useState<{
    title: string
    message: string
    targetId?: string
  } | null>(null)

  const { data, isLoading, isFetching, isError, refetch } = useDisputes({
    page,
    limit,
    search,
    ...(departmentFilter !== 'all' ? { concernedDepartment: departmentFilter } : {}),
  })
  const {
    data: chargebackRes,
    isLoading: isChargebacksLoading,
    isFetching: isChargebacksFetching,
    isError: isChargebacksError,
    refetch: refetchChargebacks,
  } = useChargebacks({ page: chargebackPage, limit, search }, canViewChargebacks)
  const { mutate: resolveDispute, isPending: isResolving } = useResolveDispute()
  const allDisputes = data?.data || []
  const chargebacks = chargebackRes?.data || []

  const handleRefresh = async () => {
    await Promise.all([refetch(), canViewChargebacks ? refetchChargebacks() : Promise.resolve()])
    setLastUpdated(formatFinanceTimestamp())
  }

  const activeDisputes = useMemo(
    () =>
      allDisputes.filter((d) =>
        ['open', 'assigned', 'investigating', 'pending_approval'].includes(d.status),
      ),
    [allDisputes],
  )

  const resolvedToday = useMemo(() => {
    const startOfToday = new Date()
    startOfToday.setHours(0, 0, 0, 0)
    return allDisputes.filter(
      (d) =>
        (d.status === 'resolved' || d.status === 'closed') &&
        new Date(d.updatedAt).getTime() >= startOfToday.getTime(),
    )
  }, [allDisputes])

  const disputes = useMemo(() => {
    switch (activeTab) {
      case 'active':
        return activeDisputes
      case 'resolved':
        return allDisputes.filter((d) => d.status === 'resolved' || d.status === 'closed')
      default:
        return allDisputes
    }
  }, [activeTab, activeDisputes, allDisputes])

  const openCount = allDisputes.filter((d) => d.status === 'open').length
  const investigatingCount = allDisputes.filter(
    (d) => d.status === 'investigating' || d.status === 'assigned',
  ).length
  const pendingApprovalCount = allDisputes.filter((d) => d.status === 'pending_approval').length
  const totalAmountInDispute = activeDisputes.reduce((sum, d) => sum + d.amount, 0)

  const columns: DataTableColumn<PaymentDispute>[] = [
    {
      key: 'id',
      label: 'Dispute ID',
      sortable: true,
      align: 'left',
      render: (val: string) => (
        <span className="font-mono font-bold text-[#1F2B6D] dark:text-blue-400 text-xs">
          {val}
        </span>
      ),
    },
    {
      key: 'rideId',
      label: 'Ride ID',
      align: 'left',
      render: (val: string) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            navigate(`/operations/ride-monitor/${val}`)
          }}
          className="text-[#1F2B6D] dark:text-blue-400 hover:underline font-mono font-bold text-xs cursor-pointer"
        >
          #{val}
        </button>
      ),
    },
    {
      key: 'type',
      label: 'Dispute Type',
      sortable: true,
      align: 'left',
      render: (val: string) => (
        <span className="font-semibold text-slate-800 dark:text-slate-200 text-xs whitespace-nowrap">
          {val.replace(/_/g, ' ')}
        </span>
      ),
    },
    {
      key: 'riderName',
      label: 'Rider / Passenger',
      align: 'left',
      render: (val: string) => (
        <span className="font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 text-xs whitespace-nowrap">
          <User className="h-3.5 w-3.5 text-slate-400 shrink-0" />
          {val}
        </span>
      ),
    },
    {
      key: 'driverName',
      label: 'Driver / Partner',
      align: 'left',
      render: (val: string) => (
        <span className="font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 text-xs whitespace-nowrap">
          <User className="h-3.5 w-3.5 text-slate-400 shrink-0" />
          {val}
        </span>
      ),
    },
    {
      key: 'amount',
      label: 'Disputed Amount',
      sortable: true,
      align: 'right',
      render: (val: number) => (
        <span className="font-mono font-bold text-slate-900 dark:text-white text-xs whitespace-nowrap">
          ₹{val.toFixed(2)}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      align: 'center',
      render: (val) => <DisputeStatusBadge status={val} />,
    },
    {
      key: 'assignedTo',
      label: 'Assigned To',
      align: 'center',
      render: (val?: string) => (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-md font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] whitespace-nowrap">
          {val || 'Unassigned'}
        </span>
      ),
    },
    {
      key: 'concernedDepartment',
      label: 'Department',
      align: 'center',
      render: (val?: string) => (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-md font-semibold text-[#1F2B6D] dark:text-blue-300 bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-900/60 text-[11px] whitespace-nowrap">
          {val || 'Unassigned'}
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
        const dropActions: DropdownAction[] = [
          {
            label: 'Investigate Dispute',
            icon: <Eye className="h-3.5 w-3.5" />,
            onClick: () => navigate(`${disputesBasePath}/${row.id}`),
          },
          {
            label: 'View Linked Ride',
            icon: <Eye className="h-3.5 w-3.5" />,
            onClick: () => navigate(`/operations/ride-monitor/${row.rideId}`),
          },
        ]
        if (
          canResolveDisputes &&
          ['assigned', 'investigating', 'pending_approval'].includes(row.status)
        ) {
          dropActions.push({
            label: 'Resolve Dispute',
            icon: <CheckCircle className="h-3.5 w-3.5" />,
            onClick: () => setResolveTarget(row),
          })
        }
        return (
          <div
            className="flex items-center justify-center gap-1.5"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setDetailDispute(row)}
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

  const handleConfirmResolve = (payload: {
    resolutionType: DisputeResolutionType
    adjustmentAmount?: number
    notes: string
  }) => {
    if (!resolveTarget || !canResolveDisputes) return
    const targetId = resolveTarget.id
    setActionError('')
    resolveDispute(
      {
        id: targetId,
        resolutionType: payload.resolutionType,
        notes: payload.notes,
        adjustmentAmount: payload.adjustmentAmount,
      },
      {
        onSuccess: () => {
          setResolveTarget(null)
          setSuccessNotice({
            title: 'Dispute Resolved',
            message: `Dispute #${targetId} has been resolved as "${payload.resolutionType}".`,
            targetId,
          })
          void refetch()
        },
        onError: (err) => {
          const maybe = err as {
            response?: { data?: { error?: { message?: string }; message?: string } }
            message?: string
          }
          setActionError(
            maybe?.response?.data?.error?.message ||
              maybe?.response?.data?.message ||
              (err instanceof Error ? err.message : 'Failed to resolve dispute.'),
          )
        },
      },
    )
  }

  const chargebackColumns: DataTableColumn<GatewayChargeback>[] = [
    {
      key: 'gatewayCaseId',
      label: 'Gateway Case',
      align: 'left',
      render: (val: string | null, row) => (
        <div className="flex flex-col">
          <span className="font-mono font-bold text-[#1F2B6D] dark:text-blue-400 text-xs">
            {val || row.id.slice(0, 12)}
          </span>
          {row.gateway ? (
            <span className="text-[10px] uppercase text-slate-400">{row.gateway}</span>
          ) : null}
        </div>
      ),
    },
    {
      key: 'accountHolderName',
      label: 'Account Holder',
      align: 'left',
      render: (val: string, row) => (
        <div className="flex flex-col">
          <span className="font-semibold text-slate-800 dark:text-slate-100 text-xs">{val}</span>
          <span className="font-mono text-[10px] text-slate-400">{row.purpose}</span>
        </div>
      ),
    },
    {
      key: 'gatewayTxnId',
      label: 'Gateway Txn ID',
      align: 'left',
      render: (val: string | null, row) => (
        <span className="font-mono text-xs text-slate-600 dark:text-slate-300">
          {val || row.transactionId}
        </span>
      ),
    },
    {
      key: 'amount',
      label: 'Amount',
      sortable: true,
      align: 'right',
      render: (val: number) => (
        <span className="font-mono font-bold text-slate-900 dark:text-white text-xs whitespace-nowrap">
          ₹{val.toFixed(2)}
        </span>
      ),
    },
    {
      key: 'reasonCode',
      label: 'Reason Code',
      align: 'center',
      render: (val: string | null) => (
        <span className="font-mono text-xs text-slate-500">{val || '—'}</span>
      ),
    },
    {
      key: 'evidenceDueAt',
      label: 'Evidence Due',
      align: 'center',
      render: (val: string | null) => (
        <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
          {val ? new Date(val).toLocaleDateString('en-IN') : '—'}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      align: 'center',
      render: (val: string) => (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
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
  ]

  const tabs: FinanceTabItem[] = [
    { id: 'all', label: 'All Disputes', count: allDisputes.length },
    { id: 'active', label: 'Active Queue', count: activeDisputes.length },
    { id: 'resolved', label: 'Resolved Today', count: resolvedToday.length },
    ...(canViewChargebacks
      ? [
          {
            id: 'chargebacks',
            label: 'Gateway Chargebacks',
            count: chargebackRes?.meta?.totalCount ?? chargebacks.length,
          },
        ]
      : []),
  ]

  return (
    <PageWrapper className={FINANCE_PAGE_WRAPPER_CLASS}>
      <FinancePageHeader
        title="Payment Disputes & Chargebacks"
        description="Investigate fare disputes, driver-charge gateway disputes, and Razorpay chargebacks across recharges and subscriptions."
        lastUpdated={lastUpdated}
        onRefresh={handleRefresh}
        isRefreshing={isFetching || isChargebacksFetching}
        actions={
          canTriageDisputes ? (
            <button
              type="button"
              onClick={() => setIsCreateOpen(true)}
              className={FINANCE_PRIMARY_BTN_CLASS}
            >
              <Plus className="w-4 h-4" />
              <span>Log Dispute</span>
            </button>
          ) : undefined
        }
      />

      {actionError && (
        <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-xs font-semibold text-rose-700 dark:text-rose-300 flex items-center justify-between gap-2">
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

      <InfoCardGrid cols={5} className="gap-3.5 w-full min-w-0">
        <InfoCard
          label="Open Disputes"
          value={openCount}
          icon={ShieldAlert}
          variant="blue"
          loading={isLoading}
          subtitle="Needs investigation"
        />
        <InfoCard
          label="Investigating"
          value={investigatingCount}
          icon={Clock}
          variant="blue"
          loading={isLoading}
          subtitle="Assigned & in review"
        />
        <InfoCard
          label="Pending Approval"
          value={pendingApprovalCount}
          icon={CreditCard}
          variant="blue"
          loading={isLoading}
          subtitle="Waiting for sign-off"
        />
        <InfoCard
          label="Resolved Today"
          value={resolvedToday.length}
          icon={CheckCircle}
          variant="blue"
          loading={isLoading}
          subtitle="Successfully settled"
        />
        <InfoCard
          label="Total In Dispute"
          value={`₹${totalAmountInDispute.toFixed(2)}`}
          icon={DollarSign}
          variant="blue"
          loading={isLoading}
          subtitle="Cumulative open dispute value"
        />
      </InfoCardGrid>

      <FinancePillTabs
        tabs={tabs}
        activeTab={activeTab}
        onChange={(id) => {
          const next = id as 'all' | 'active' | 'resolved' | 'chargebacks'
          setActiveTab(next)
          setPage(1)
          setChargebackPage(1)
          if (next === 'chargebacks') {
            setSearchParams({ tab: 'chargebacks' })
          } else if (searchParams.get('tab')) {
            setSearchParams({})
          }
        }}
      />

      <FinanceFilterBar
        hasActiveFilters={Boolean(
          search.trim() || (activeTab !== 'chargebacks' && departmentFilter !== 'all'),
        )}
        onReset={() => {
          setSearch('')
          setDepartmentFilter('all')
          setPage(1)
          setChargebackPage(1)
        }}
      >
        {activeTab !== 'chargebacks' && (
          <FinanceFilterSelect
            label="Concerned Department"
            value={departmentFilter}
            onChange={(v) => {
              setDepartmentFilter(v as 'all' | DisputeDepartment)
              setPage(1)
            }}
            options={[
              { value: 'all', label: 'All Departments' },
              ...DISPUTE_DEPARTMENTS.map((dept) => ({ value: dept, label: dept })),
            ]}
            className="lg:col-span-4"
          />
        )}
        <FinanceSearchInput
          label={activeTab === 'chargebacks' ? 'Search Chargebacks' : 'Search Disputes'}
          value={search}
          onChange={(val) => {
            setSearch(val)
            setPage(1)
            setChargebackPage(1)
          }}
          placeholder={
            activeTab === 'chargebacks'
              ? 'Search Gateway Case ID, Reason Code, or Gateway Txn ID...'
              : 'Search Dispute ID, Ride ID, Rider, Driver or Type...'
          }
          className={activeTab === 'chargebacks' ? 'lg:col-span-12' : 'lg:col-span-8'}
        />
      </FinanceFilterBar>

      {activeTab === 'chargebacks' && canViewChargebacks ? (
        <FinanceSectionCard
          title={`GATEWAY CHARGEBACKS (${chargebackRes?.meta?.totalCount ?? chargebacks.length})`}
          subtitle="Razorpay chargeback cases raised on driver commission recharges, subscription payments, or rider top-ups."
          icon={<CreditCard className="w-[18px] h-[18px]" strokeWidth={2} />}
        >
          <DataTable
            columns={chargebackColumns}
            data={chargebacks}
            compact={true}
            isLoading={isChargebacksLoading}
            isError={isChargebacksError}
            onRetry={() => void refetchChargebacks()}
            selectable={false}
            hideToolbar={true}
            hidePagination={true}
            className="border-0 shadow-none rounded-none bg-transparent"
            resultLabel="chargebacks"
            pageSizeOptions={[5, 10, 25, 50]}
          />
          <FinanceServerPagination
            currentPage={chargebackRes?.meta?.currentPage ?? chargebackPage}
            pageSize={chargebackRes?.meta?.pageSize ?? limit}
            totalCount={chargebackRes?.meta?.totalCount ?? chargebacks.length}
            totalPages={chargebackRes?.meta?.totalPages ?? 1}
            onPageChange={setChargebackPage}
            label="chargebacks"
          />
        </FinanceSectionCard>
      ) : (
        <FinanceSectionCard
          title={`PAYMENT DISPUTES (${data?.meta?.totalCount ?? disputes.length})`}
          subtitle="Click any row to review fare comparison telemetry, linked rides, and resolution options."
          icon={<ShieldAlert className="w-[18px] h-[18px]" strokeWidth={2} />}
        >
          <DataTable
            columns={columns}
            data={disputes}
            compact={true}
            isLoading={isLoading}
            isError={isError}
            onRetry={() => void refetch()}
            selectable={false}
            hideToolbar={true}
            hidePagination={true}
            className="border-0 shadow-none rounded-none bg-transparent"
            onRowClick={(row) => setDetailDispute(row)}
            resultLabel="disputes"
            pageSizeOptions={[5, 10, 25, 50]}
          />
          <FinanceServerPagination
            currentPage={data?.meta?.currentPage ?? page}
            pageSize={data?.meta?.pageSize ?? limit}
            totalCount={data?.meta?.totalCount ?? disputes.length}
            totalPages={data?.meta?.totalPages ?? 1}
            onPageChange={setPage}
            label="disputes"
          />
        </FinanceSectionCard>
      )}

      <CreateDisputeModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onCreated={(created) => {
          setSuccessNotice({
            title: 'Dispute Ticket Logged',
            message: `Dispute${created?.id ? ` #${created.id}` : ''} has been logged and queued for financial review.`,
            targetId: created?.id,
          })
          void refetch()
        }}
      />

      <DisputeDetailsModal
        dispute={detailDispute}
        onClose={() => setDetailDispute(null)}
        onInvestigate={(id) => navigate(`${disputesBasePath}/${id}`)}
        onViewRide={(rideId) => navigate(`/operations/ride-monitor/${rideId}`)}
        onResolve={canResolveDisputes ? (d) => setResolveTarget(d) : undefined}
      />

      <ResolveDisputeModal
        isOpen={Boolean(resolveTarget)}
        isSubmitting={isResolving}
        defaultAmount={resolveTarget?.requestedAmount || resolveTarget?.amount || 0}
        onClose={() => setResolveTarget(null)}
        onConfirm={handleConfirmResolve}
      />

      <SuccessModal
        isOpen={Boolean(successNotice)}
        onClose={() => setSuccessNotice(null)}
        title={successNotice?.title}
        message={successNotice?.message}
        primaryButtonText="Back to Disputes"
        onPrimaryAction={() => setSuccessNotice(null)}
        secondaryButtonText={successNotice?.targetId ? 'Inspect Dispute' : undefined}
        onSecondaryAction={
          successNotice?.targetId
            ? () => {
                const targetId = successNotice.targetId!
                setSuccessNotice(null)
                navigate(`${disputesBasePath}/${targetId}`)
              }
            : undefined
        }
      />
    </PageWrapper>
  )
}

export default DisputesListPage
