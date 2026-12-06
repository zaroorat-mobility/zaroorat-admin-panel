import React, { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useTransactions } from '../hooks'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { InfoCard, InfoCardGrid } from '@/shared/components/InfoCard'
import { SuccessModal } from '@/shared/components/SuccessModal'
import { ActionDropdown, type DropdownAction } from '@/modules/driver-management/components/ActionDropdown'
import {
  PaymentMethodBadge,
  TransactionDetailsModal,
  TransactionStatusBadge,
} from '../components'
import { CreateDisputeModal } from '../../disputes/components'
import { CreateRefundModal } from '../../refunds/components'
import {
  FinanceFilterBar,
  FinanceFilterSelect,
  FinancePageHeader,
  FinancePillTabs,
  FinanceSearchInput,
  FinanceSectionCard,
  FinanceServerPagination,
  FINANCE_OUTLINE_BTN_CLASS,
  FINANCE_PAGE_WRAPPER_CLASS,
  FINANCE_PRIMARY_BTN_CLASS,
  formatFinanceTimestamp,
  type FinanceTabItem,
} from '../../components'
import { ExportService } from '../../services'
import {
  Activity,
  Clock,
  CreditCard,
  DollarSign,
  Eye,
  FileSpreadsheet,
  FileText,
  Landmark,
  Scale,
  ShieldAlert,
} from 'lucide-react'
import type { Transaction, TransactionStatus } from '../types'

type TabKey = TransactionStatus | 'all' | 'refunded'

export const TransactionsListPage: React.FC = () => {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [activeTab, setActiveTab] = useState<TabKey>(
    () => (searchParams.get('status') as TabKey) || 'all',
  )
  const [search, setSearch] = useState(() => searchParams.get('search') || '')
  const [gatewayFilter, setGatewayFilter] = useState(
    () => searchParams.get('gateway') || 'all',
  )
  const [purposeFilter, setPurposeFilter] = useState(
    () => searchParams.get('purpose') || 'all',
  )
  const [fromDate, setFromDate] = useState(() => searchParams.get('from') || '')
  const [toDate, setToDate] = useState(() => searchParams.get('to') || '')
  const [page, setPage] = useState(1)
  const [limit] = useState(20)
  const [lastUpdated, setLastUpdated] = useState(() => formatFinanceTimestamp())

  const fromIso = useMemo(() => {
    if (!fromDate) return undefined
    const d = new Date(`${fromDate}T00:00:00.000`)
    return Number.isNaN(d.getTime()) ? undefined : d.toISOString()
  }, [fromDate])
  const toIso = useMemo(() => {
    if (!toDate) return undefined
    const d = new Date(`${toDate}T23:59:59.999`)
    return Number.isNaN(d.getTime()) ? undefined : d.toISOString()
  }, [toDate])

  const [selectedTxn, setSelectedTxn] = useState<Transaction | null>(null)
  const [refundTarget, setRefundTarget] = useState<{
    transactionId?: string
    rideId?: string
    amount?: number
  } | null>(null)
  const [disputeRideId, setDisputeRideId] = useState<string | null>(null)
  const [successNotice, setSuccessNotice] = useState<{
    title: string
    message: string
    targetPath?: string
    targetLabel?: string
  } | null>(null)

  const { data: res, isLoading, isFetching, isError, refetch } = useTransactions({
    page,
    limit,
    search,
    status: activeTab === 'refunded' ? 'all' : activeTab,
    gateway: gatewayFilter,
    ...(purposeFilter !== 'all' ? { purpose: purposeFilter } : {}),
    ...(fromIso ? { from: fromIso } : {}),
    ...(toIso ? { to: toIso } : {}),
  })
  const allTxns = res?.data || []

  const filteredTxns = useMemo(() => {
    if (activeTab === 'refunded') {
      return allTxns.filter(
        (t) => t.status === 'fully_refunded' || t.status === 'partially_refunded',
      )
    }
    return allTxns
  }, [allTxns, activeTab])

  const handleRefresh = async () => {
    await refetch()
    setLastUpdated(formatFinanceTimestamp())
  }

  const capturedCount = allTxns.filter((t) => t.status === 'captured').length
  const processingCount = allTxns.filter((t) => t.status === 'processing').length
  const failedCount = allTxns.filter((t) => t.status === 'failed').length
  const refundedCount = allTxns.filter(
    (t) => t.status === 'fully_refunded' || t.status === 'partially_refunded',
  ).length
  const reversedCount = allTxns.filter((t) => t.status === 'reversed').length

  const gtv = allTxns.filter((t) => t.status === 'captured').reduce((sum, t) => sum + t.amount, 0)
  const refundTotal = allTxns.reduce((sum, t) => sum + t.refundAmount, 0)
  const netCollection = gtv - refundTotal
  const failedTotalAmount = allTxns
    .filter((t) => t.status === 'failed')
    .reduce((sum, t) => sum + (t.amountCharged || t.amount), 0)
  const averageValue = capturedCount > 0 ? gtv / capturedCount : null
  const successRate =
    allTxns.length > 0 ? Math.round((capturedCount / allTxns.length) * 100) : null

  const handleExport = (format: 'csv' | 'xlsx') => {
    const reportData = filteredTxns.map((t) => ({
      'Transaction ID': t.transactionId,
      'Gateway Reference': t.gatewayReference || 'N/A',
      'Transaction Type': t.type,
      Purpose: t.purpose || 'N/A',
      'Account Holder': t.accountHolderName || 'N/A',
      'Payment Method': t.paymentMethod,
      'Linked Entity ID': t.entityId,
      'Linked Entity Type': t.entityType,
      Gateway: t.paymentGateway || 'N/A',
      'Charged Amount (INR)': t.amountCharged,
      'Captured Amount (INR)': t.amountCaptured,
      'Refunded Amount (INR)': t.refundAmount,
      'Variance (INR)': t.variance,
      Status: t.status,
      'Created At': t.createdAt,
    }))
    if (format === 'csv') {
      ExportService.exportToCSV('transactions_ledger_report', reportData)
    } else {
      ExportService.exportToCSV('transactions_ledger_report', reportData)
    }
  }

  const handleOpenDetails = (txn: Transaction) => {
    setSelectedTxn(txn)
  }

  const hasFilters = Boolean(
    search.trim() || gatewayFilter !== 'all' || purposeFilter !== 'all' || fromDate || toDate,
  )
  const handleResetFilters = () => {
    setSearch('')
    setGatewayFilter('all')
    setPurposeFilter('all')
    setFromDate('')
    setToDate('')
    setActiveTab('all')
    setPage(1)
    setSearchParams({})
  }

  const columns: DataTableColumn<Transaction>[] = [
    {
      key: 'transactionId',
      label: 'Transaction ID',
      sortable: true,
      align: 'left',
      render: (val: string, row) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            handleOpenDetails(row)
          }}
          className="font-mono font-bold text-[#1F2B6D] dark:text-blue-400 hover:underline text-xs cursor-pointer"
        >
          {val}
        </button>
      ),
    },
    {
      key: 'gatewayReference',
      label: 'Gateway Ref',
      align: 'left',
      render: (val?: string) => (
        <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
          {val || '—'}
        </span>
      ),
    },
    {
      key: 'type',
      label: 'Type / Purpose',
      sortable: true,
      align: 'left',
      render: (val: string, row) => (
        <div className="flex flex-col">
          <span className="font-semibold text-slate-800 dark:text-slate-200 capitalize text-xs whitespace-nowrap">
            {val.replace(/_/g, ' ')}
          </span>
          {row.purpose ? (
            <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
              {row.purpose}
            </span>
          ) : null}
        </div>
      ),
    },
    {
      key: 'paymentMethod',
      label: 'Method',
      align: 'center',
      render: (val) => <PaymentMethodBadge method={val} />,
    },
    {
      key: 'entityId',
      label: 'Linked Entity',
      align: 'left',
      render: (val: string, row) => (
        <div className="flex flex-col">
          {row.accountHolderName ? (
            <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
              {row.accountHolderName}
            </span>
          ) : null}
          <span className="font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 text-xs">
            {row.entityType === 'ride' ? (
              <Activity className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            ) : (
              <Landmark className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            )}
            <span className="font-mono">{val}</span>
          </span>
        </div>
      ),
    },
    {
      key: 'paymentGateway',
      label: 'Gateway',
      align: 'center',
      render: (val?: string) => (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 capitalize">
          {val || '—'}
        </span>
      ),
    },
    {
      key: 'amountCaptured',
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
      key: 'gatewayFee',
      label: 'PG Fee',
      sortable: true,
      align: 'right',
      render: (val: number | undefined, row) => (
        <div className="text-right whitespace-nowrap">
          <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-200">
            ₹{(val ?? 0).toFixed(2)}
          </span>
          {(row.gatewayTax ?? 0) > 0 && (
            <div className="text-[10px] font-mono text-slate-400">
              Tax ₹{(row.gatewayTax ?? 0).toFixed(2)}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      align: 'center',
      render: (val) => <TransactionStatusBadge status={val} />,
    },
    {
      key: 'variance',
      label: 'Variance',
      sortable: true,
      align: 'right',
      render: (val: number) => (
        <span
          className={`font-mono text-xs font-bold whitespace-nowrap ${
            val !== 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-400'
          }`}
        >
          ₹{val.toFixed(2)}
        </span>
      ),
    },
    {
      key: 'createdAt',
      label: 'Created At',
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
            label: 'Quick Summary',
            icon: <Eye className="h-3.5 w-3.5" />,
            onClick: () => handleOpenDetails(row),
          },
          {
            label: 'View Detailed Ledger',
            icon: <FileText className="h-3.5 w-3.5" />,
            onClick: () => navigate(`/financial-operations/transactions/${row.id}`),
          },
        ]

        if (row.rideId) {
          dropActions.push({
            label: 'View Linked Ride',
            icon: <Activity className="h-3.5 w-3.5" />,
            onClick: () => navigate(`/operations/ride-monitor/${row.rideId}`),
          })
        }

        if (row.driverId && !row.rideId) {
          dropActions.push({
            label: 'View Driver Statement',
            icon: <Landmark className="h-3.5 w-3.5" />,
            onClick: () => navigate(`/financial-operations/driver-statement/${row.driverId}`),
          })
        }

        if (row.linkedRefundId || row.entityType === 'refund') {
          const targetRefundId = row.linkedRefundId
          dropActions.push({
            label: targetRefundId ? 'View Linked Refund' : 'View Refunds Queue',
            icon: <Landmark className="h-3.5 w-3.5" />,
            onClick: () =>
              navigate(
                targetRefundId
                  ? `/financial-operations/refunds/${targetRefundId}`
                  : `/financial-operations/refunds?search=${encodeURIComponent(row.transactionId)}`,
              ),
          })
        } else if (row.status === 'captured' && row.rideId) {
          dropActions.push({
            label: 'Create Refund Request',
            icon: <Landmark className="h-3.5 w-3.5" />,
            onClick: () =>
              setRefundTarget({ rideId: row.rideId, amount: row.amountCaptured || row.amountCharged }),
          })
        } else if (
          row.status === 'captured' &&
          !row.rideId &&
          ['DRIVER_COMMISSION_RECHARGE', 'DRIVER_SUBSCRIPTION_PAYMENT', 'DRIVER_WALLET_RECHARGE'].includes(
            row.purpose || row.type,
          )
        ) {
          dropActions.push({
            label: 'Create Gateway Refund',
            icon: <Landmark className="h-3.5 w-3.5" />,
            onClick: () =>
              setRefundTarget({
                transactionId: row.id,
                amount: row.amountCaptured || row.amountCharged,
              }),
          })
        }

        if (row.entityType === 'dispute' && row.entityId) {
          dropActions.push({
            label: 'View Dispute Ticket',
            icon: <ShieldAlert className="h-3.5 w-3.5" />,
            onClick: () => navigate(`/financial-operations/disputes/${row.entityId}`),
          })
        } else if (row.status === 'captured' && row.rideId) {
          dropActions.push({
            label: 'Create Dispute',
            icon: <ShieldAlert className="h-3.5 w-3.5" />,
            onClick: () => setDisputeRideId(row.rideId || ''),
          })
        }

        return (
          <div
            className="flex items-center justify-center gap-1.5"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => handleOpenDetails(row)}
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
    { id: 'all', label: 'All Transactions', count: allTxns.length },
    { id: 'captured', label: 'Captured', count: capturedCount },
    { id: 'processing', label: 'Processing', count: processingCount },
    { id: 'failed', label: 'Failed', count: failedCount },
    { id: 'refunded', label: 'Refunded', count: refundedCount },
    { id: 'reversed', label: 'Reversed', count: reversedCount },
  ]

  return (
    <PageWrapper className={FINANCE_PAGE_WRAPPER_CLASS}>
      <FinancePageHeader
        title="Transaction Ledger"
        description="Immutable financial ledger log containing payment captures, gateway references, and reconciliation variances."
        lastUpdated={lastUpdated}
        onRefresh={handleRefresh}
        isRefreshing={isFetching}
        actions={
          <>
            <button
              type="button"
              onClick={() => handleExport('csv')}
              className={FINANCE_OUTLINE_BTN_CLASS}
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/financial-operations/reconciliation')}
              className={FINANCE_PRIMARY_BTN_CLASS}
            >
              <Scale className="w-4 h-4" />
              <span>Reconciliation</span>
            </button>
          </>
        }
      />

      {/* KPI Strip */}
      <InfoCardGrid cols={6} className="gap-3.5 w-full min-w-0">
        <InfoCard
          label="Gross GTV Vol"
          value={`₹${gtv.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`}
          icon={DollarSign}
          variant="blue"
          loading={isLoading}
          subtitle="Total captured volume"
        />
        <InfoCard
          label="Net Collection"
          value={`₹${netCollection.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`}
          icon={Landmark}
          variant="blue"
          loading={isLoading}
          subtitle="GTV minus refunds"
        />
        <InfoCard
          label="Total Refunded"
          value={`₹${refundTotal.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`}
          icon={Clock}
          variant="blue"
          loading={isLoading}
          subtitle="Processed refunds"
        />
        <InfoCard
          label="Failed Attempts"
          value={`₹${failedTotalAmount.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`}
          icon={ShieldAlert}
          variant="blue"
          loading={isLoading}
          subtitle="Declined or timed out"
        />
        <InfoCard
          label="Avg Ticket Value"
          value={
            averageValue !== null
              ? `₹${averageValue.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`
              : '—'
          }
          icon={CreditCard}
          variant="blue"
          loading={isLoading}
          subtitle="Per captured txn"
        />
        <InfoCard
          label="PG Success Rate"
          value={successRate !== null ? `${successRate}%` : '—'}
          icon={Activity}
          variant="blue"
          loading={isLoading}
          subtitle="Successful captures"
        />
      </InfoCardGrid>

      {/* Segmented Status Tabs */}
      <FinancePillTabs
        tabs={tabs}
        activeTab={activeTab}
        onChange={(id) => {
          setActiveTab(id as TabKey)
          setPage(1)
        }}
      />

      {/* Filter Bar */}
      <FinanceFilterBar hasActiveFilters={hasFilters} onReset={handleResetFilters}>
        <FinanceFilterSelect
          label="Purpose"
          value={purposeFilter}
          onChange={(val) => {
            setPurposeFilter(val)
            setPage(1)
          }}
          options={[
            { value: 'all', label: 'All Purposes' },
            { value: 'DRIVER_COMMISSION_RECHARGE', label: 'Commission Recharge' },
            { value: 'DRIVER_SUBSCRIPTION_PAYMENT', label: 'Subscription Payment' },
            { value: 'CUSTOMER_WALLET_TOPUP', label: 'Historical Wallet Top-Up' },
          ]}
          className="lg:col-span-3"
        />
        <FinanceFilterSelect
          label="Gateway"
          value={gatewayFilter}
          onChange={(val) => {
            setGatewayFilter(val)
            setPage(1)
          }}
          options={[
            { value: 'all', label: 'All Gateways' },
            { value: 'razorpay', label: 'Razorpay' },
            { value: 'stripe', label: 'Stripe' },
          ]}
          className="lg:col-span-2"
        />
        <div className="lg:col-span-2 flex flex-col gap-1">
          <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            From Date
          </label>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => {
              setFromDate(e.target.value)
              setPage(1)
            }}
            className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs text-slate-800 dark:text-slate-100"
          />
        </div>
        <div className="lg:col-span-2 flex flex-col gap-1">
          <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            To Date
          </label>
          <input
            type="date"
            value={toDate}
            onChange={(e) => {
              setToDate(e.target.value)
              setPage(1)
            }}
            className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs text-slate-800 dark:text-slate-100"
          />
        </div>
        <FinanceSearchInput
          label="Search Ledger"
          value={search}
          onChange={(val) => {
            setSearch(val)
            setPage(1)
          }}
          placeholder="Search Payment ID, Gateway Ref, or Holder..."
          className="lg:col-span-3"
        />
      </FinanceFilterBar>

      {/* Card-Wrapped DataTable */}
      <FinanceSectionCard
        title={`TRANSACTIONS LEDGER (${res?.meta?.totalCount ?? filteredTxns.length})`}
        subtitle="Click any row to open quick details popup or inspect the full ledger."
        icon={<CreditCard className="w-[18px] h-[18px]" strokeWidth={2} />}
      >
        <DataTable
          columns={columns}
          data={filteredTxns}
          compact={true}
          isLoading={isLoading}
          isError={isError}
          onRetry={() => void refetch()}
          selectable={false}
          hideToolbar={true}
          hidePagination={true}
          className="border-0 shadow-none rounded-none bg-transparent"
          onRowClick={handleOpenDetails}
          resultLabel="transactions"
          pageSizeOptions={[5, 10, 25, 50]}
        />
        <FinanceServerPagination
          currentPage={res?.meta?.currentPage ?? page}
          pageSize={res?.meta?.pageSize ?? limit}
          totalCount={res?.meta?.totalCount ?? filteredTxns.length}
          totalPages={res?.meta?.totalPages ?? 1}
          onPageChange={setPage}
          label="transactions"
        />
      </FinanceSectionCard>

      <TransactionDetailsModal
        txn={selectedTxn}
        onClose={() => setSelectedTxn(null)}
        onViewDetails={(id) => navigate(`/financial-operations/transactions/${id}`)}
        onCreateRefund={(txn) =>
          setRefundTarget(
            txn.rideId
              ? { rideId: txn.rideId, amount: txn.amountCaptured || txn.amountCharged }
              : { transactionId: txn.id, amount: txn.amountCaptured || txn.amountCharged },
          )
        }
        onCreateDispute={(txn) => setDisputeRideId(txn.rideId || '')}
      />

      <CreateRefundModal
        isOpen={refundTarget !== null}
        initialTransactionId={refundTarget?.transactionId || ''}
        initialRideId={refundTarget?.rideId || ''}
        initialAmount={refundTarget?.amount || 0}
        initialSource="manual"
        onClose={() => setRefundTarget(null)}
        onCreated={(created) => {
          setSuccessNotice({
            title: 'Refund Request Created',
            message: `Refund${created?.refundId ? ` #${created.refundId}` : ''} has been logged from transaction ledger.`,
            targetPath: created?.id ? `/financial-operations/refunds/${created.id}` : undefined,
            targetLabel: 'Inspect Refund',
          })
          void refetch()
        }}
      />

      <CreateDisputeModal
        isOpen={disputeRideId !== null}
        initialRideId={disputeRideId || ''}
        onClose={() => setDisputeRideId(null)}
        onCreated={(created) => {
          setSuccessNotice({
            title: 'Dispute Ticket Logged',
            message: `Dispute${created?.id ? ` #${created.id}` : ''} has been logged for review.`,
            targetPath: created?.id ? `/financial-operations/disputes/${created.id}` : undefined,
            targetLabel: 'Inspect Dispute',
          })
          void refetch()
        }}
      />

      <SuccessModal
        isOpen={Boolean(successNotice)}
        onClose={() => setSuccessNotice(null)}
        title={successNotice?.title}
        message={successNotice?.message}
        primaryButtonText="Done"
        onPrimaryAction={() => setSuccessNotice(null)}
        secondaryButtonText={successNotice?.targetLabel}
        onSecondaryAction={
          successNotice?.targetPath
            ? () => {
                const path = successNotice.targetPath!
                setSuccessNotice(null)
                navigate(path)
              }
            : undefined
        }
      />
    </PageWrapper>
  )
}

export default TransactionsListPage
