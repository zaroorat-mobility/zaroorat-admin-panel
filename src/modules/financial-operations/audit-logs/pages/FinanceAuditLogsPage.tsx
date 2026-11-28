import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useFinanceAuditLogs } from '../../transactions/hooks'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import {
  FinanceFilterBar,
  FinanceFilterSelect,
  FinancePageHeader,
  FinanceSearchInput,
  FinanceSectionCard,
  FinanceStatusPill,
  formatStatusLabel,
  FINANCE_OUTLINE_BTN_CLASS,
  FINANCE_PAGE_WRAPPER_CLASS,
  formatFinanceTimestamp,
  type FinancePillTone,
} from '../../components'
import { ArrowLeft, ArrowUpRight, History } from 'lucide-react'
import type { FinanceAuditLog } from '../../transactions/types'

const SEVERITY_TONE: Record<FinanceAuditLog['severity'], FinancePillTone> = {
  critical: 'rose',
  warning: 'amber',
  info: 'blue',
}

export const FinanceAuditLogsPage: React.FC = () => {
  const navigate = useNavigate()
  const [moduleFilter, setModuleFilter] = useState('all')
  const [severityFilter, setSeverityFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [lastUpdated, setLastUpdated] = useState(() => formatFinanceTimestamp())

  const { data: res, isLoading, isFetching, isError, refetch } = useFinanceAuditLogs({
    module: moduleFilter,
    severity: severityFilter,
    search,
  })
  const logs = res?.data || []

  const handleRefresh = async () => {
    await refetch()
    setLastUpdated(formatFinanceTimestamp())
  }

  const handleEntityClick = (type: string, id: string) => {
    if (type === 'ride') {
      navigate(`/operations/ride-monitor/${id}`)
    } else if (type === 'refund') {
      navigate('/financial-operations/refunds')
    } else if (type === 'dispute') {
      navigate('/financial-operations/disputes')
    } else if (type === 'settlement') {
      navigate('/financial-operations/settlements')
    } else if (type === 'adjustment') {
      navigate('/financial-operations/transactions')
    }
  }

  const hasFilters = Boolean(search.trim() || moduleFilter !== 'all' || severityFilter !== 'all')
  const handleReset = () => {
    setModuleFilter('all')
    setSeverityFilter('all')
    setSearch('')
  }

  const columns: DataTableColumn<FinanceAuditLog>[] = [
    {
      key: 'createdAt',
      label: 'Date & Time',
      sortable: true,
      align: 'left',
      render: (val: string) => (
        <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
          {new Date(val).toLocaleString('en-IN', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
            hour12: true,
          })}
        </span>
      ),
    },
    {
      key: 'correlationId',
      label: 'Correlation ID',
      align: 'left',
      render: (val: string) => (
        <span className="font-mono font-bold text-[#1F2B6D] dark:text-blue-400 text-xs">
          {val}
        </span>
      ),
    },
    {
      key: 'user',
      label: 'Operator',
      sortable: true,
      align: 'left',
      render: (val: string, row) => (
        <div className="text-xs">
          <span className="font-bold text-slate-900 dark:text-white block">{val}</span>
          <span className="text-[11px] text-slate-400 block font-mono">IP: {row.ipAddress}</span>
        </div>
      ),
    },
    {
      key: 'action',
      label: 'Action',
      sortable: true,
      align: 'left',
      render: (val: string) => (
        <span className="font-semibold text-xs text-slate-800 dark:text-slate-200 whitespace-nowrap">
          {val.replace(/_/g, ' ')}
        </span>
      ),
    },
    {
      key: 'module',
      label: 'Module',
      align: 'center',
      render: (val: string) => (
        <FinanceStatusPill label={formatStatusLabel(val)} tone="indigo" showDot={false} />
      ),
    },
    {
      key: 'entityId',
      label: 'Linked Entity',
      align: 'left',
      render: (val: string, row) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            handleEntityClick(row.entityType, val)
          }}
          className="text-[#1F2B6D] dark:text-blue-400 hover:underline font-mono font-bold text-xs inline-flex items-center gap-0.5 cursor-pointer"
        >
          <span>{val}</span>
          <ArrowUpRight className="h-3 w-3" />
        </button>
      ),
    },
    {
      key: 'oldValue',
      label: 'Diff State',
      align: 'left',
      render: (_, row) => {
        if (!row.oldValue && !row.newValue) {
          return <span className="text-slate-400 font-mono">—</span>
        }
        return (
          <div className="text-[11px] font-mono px-2 py-1 bg-slate-50 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 space-y-0.5">
            {row.oldValue && <span className="text-rose-600 dark:text-rose-400 block">-{row.oldValue}</span>}
            {row.newValue && (
              <span className="text-emerald-600 dark:text-emerald-400 block">+{row.newValue}</span>
            )}
          </div>
        )
      },
    },
    {
      key: 'severity',
      label: 'Severity',
      align: 'center',
      render: (val: FinanceAuditLog['severity']) => (
        <FinanceStatusPill
          label={formatStatusLabel(val)}
          tone={SEVERITY_TONE[val] ?? 'slate'}
        />
      ),
    },
    {
      key: 'notes',
      label: 'Audit Notes',
      align: 'left',
      render: (val?: string) => (
        <span className="text-slate-600 dark:text-slate-400 text-xs leading-relaxed max-w-xs block">
          {val || '—'}
        </span>
      ),
    },
  ]

  return (
    <PageWrapper className={FINANCE_PAGE_WRAPPER_CLASS}>
      <FinancePageHeader
        title="Finance Audit History"
        description="Chronological compliance trail tracking operator overrides, settlement changes, IP attribution, and correlation codes."
        backTo="/financial-operations"
        backTitle="Back to Financial Dashboard"
        lastUpdated={lastUpdated}
        onRefresh={handleRefresh}
        isRefreshing={isFetching}
        actions={
          <button
            type="button"
            onClick={() => navigate('/financial-operations')}
            className={FINANCE_OUTLINE_BTN_CLASS}
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
            <span>Dashboard</span>
          </button>
        }
      />

      <FinanceFilterBar hasActiveFilters={hasFilters} onReset={handleReset}>
        <FinanceFilterSelect
          label="Finance Module"
          value={moduleFilter}
          onChange={setModuleFilter}
          options={[
            { value: 'all', label: 'All Modules' },
            { value: 'transactions', label: 'Transactions' },
            { value: 'disputes', label: 'Disputes' },
            { value: 'refunds', label: 'Refunds' },
            { value: 'settlements', label: 'Settlements' },
            { value: 'dashboard', label: 'Dashboard' },
          ]}
          className="lg:col-span-3"
        />
        <FinanceFilterSelect
          label="Severity"
          value={severityFilter}
          onChange={setSeverityFilter}
          options={[
            { value: 'all', label: 'All Severities' },
            { value: 'info', label: 'Info' },
            { value: 'warning', label: 'Warning' },
            { value: 'critical', label: 'Critical' },
          ]}
          className="lg:col-span-3"
        />
        <FinanceSearchInput
          label="Search Logs"
          value={search}
          onChange={setSearch}
          placeholder="Search action, operator, correlation ID..."
          className="lg:col-span-6"
        />
      </FinanceFilterBar>

      <FinanceSectionCard
        title={`AUDIT TRAIL EVENTS (${logs.length})`}
        subtitle="Every settlement mutation, dispute resolution, and refund decision with administrative attribution."
        icon={<History className="w-[18px] h-[18px]" strokeWidth={2} />}
      >
        <DataTable
          columns={columns}
          data={logs}
          compact={true}
          isLoading={isLoading}
          isError={isError}
          onRetry={() => void refetch()}
          selectable={false}
          hideToolbar={true}
          className="border-0 shadow-none rounded-none bg-transparent"
          resultLabel="audit logs"
          pageSizeOptions={[5, 10, 25, 50]}
        />
      </FinanceSectionCard>
    </PageWrapper>
  )
}

export default FinanceAuditLogsPage
