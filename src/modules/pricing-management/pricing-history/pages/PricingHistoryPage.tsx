import React, { useMemo, useState } from 'react'
import { usePricingHistory } from '../../hooks'
import { PRICING_AUDIT_ENTITY_TYPES } from '../../api/governance.api'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { Pagination } from '@/shared/components/Pagination'
import {
  ExecutiveDateInput,
  ExecutiveFilterBar,
  ExecutiveFilterSelect,
  ExecutivePageHeader,
  ExecutiveSearchInput,
  PillTabs,
  SectionCard,
  EXECUTIVE_PAGE_WRAPPER_CLASS,
  formatExecutiveTimestamp,
  type ExecutiveTabItem,
} from '@/shared/components/executive'
import type { AuditLogEntry } from '@/shared/services/auditLogger'
import { History, Eye } from 'lucide-react'
import {
  AuditEventDetailsModal,
  classifyAuditModule,
  classifyAuditAction,
} from '../components/AuditEventDetailsModal'

type HistoryScopeTab = 'all' | 'rates' | 'cancellation' | 'tax_commission' | 'fiscal_settlement'

const SCOPE_ENTITY_TYPES: Record<HistoryScopeTab, readonly string[]> = {
  all: PRICING_AUDIT_ENTITY_TYPES,
  rates: ['pricing_rule', 'surge_window', 'surge_zone'],
  cancellation: ['cancellation_policy'],
  tax_commission: [
    'commission_configuration',
    'commission_configuration_scope',
    'tax_configuration',
    'gst_recovery_configuration',
    'legal_entity',
    'company_gst_registration',
    'city_supply_registration',
  ],
  fiscal_settlement: [
    'fiscal_document',
    'document_series',
    'compliance_template',
    'commission_collection_failure',
  ],
}

const MODULE_ENTITY_TYPES: Record<string, readonly string[]> = {
  'Fare Rule': ['pricing_rule'],
  'Surge Rule': ['surge_window', 'surge_zone'],
  'Cancellation Rule': ['cancellation_policy'],
  Commission: ['commission_configuration', 'commission_configuration_scope'],
  'Tax / GST': ['tax_configuration'],
  'GST Recovery': ['gst_recovery_configuration'],
  'Legal / GSTIN': ['legal_entity', 'company_gst_registration', 'city_supply_registration'],
  Settlement: ['commission_collection_failure'],
  'Fiscal / Invoices': ['fiscal_document', 'document_series', 'compliance_template'],
}

const ACTION_TO_SERVER_ACTION: Record<string, string | undefined> = {
  Created: 'CREATE',
  Updated: 'UPDATE',
  Activated: 'UPDATE',
  Deactivated: 'UPDATE',
  Approved: 'APPROVE',
  Recovered: 'UPDATE',
  Waived: 'UPDATE',
  Deleted: 'DELETE',
}

const SCOPE_TAB_MODULES: Record<HistoryScopeTab, readonly string[]> = {
  all: [],
  rates: ['Fare Rule', 'Surge Rule'],
  cancellation: ['Cancellation Rule'],
  tax_commission: ['Commission', 'Tax / GST', 'GST Recovery', 'Legal / GSTIN'],
  fiscal_settlement: ['Fiscal / Invoices', 'Settlement'],
}

export const PricingHistoryPage: React.FC = () => {
  const [scopeTab, setScopeTab] = useState<HistoryScopeTab>('all')
  const [search, setSearch] = useState('')
  const [moduleFilter, setModuleFilter] = useState('all')
  const [actionFilter, setActionFilter] = useState('all')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [page, setPage] = useState(1)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [selectedLog, setSelectedLog] = useState<AuditLogEntry | null>(null)
  const [lastUpdated, setLastUpdated] = useState(() => formatExecutiveTimestamp())

  const serverEntityTypes = useMemo(() => {
    const scopeTypes = SCOPE_ENTITY_TYPES[scopeTab]
    if (moduleFilter !== 'all' && MODULE_ENTITY_TYPES[moduleFilter]) {
      const specific = MODULE_ENTITY_TYPES[moduleFilter]
      const intersection = specific.filter((t) => scopeTypes.includes(t))
      return intersection.length > 0 ? intersection : specific
    }
    return scopeTypes
  }, [moduleFilter, scopeTab])

  const queryParams = useMemo(
    () => ({
      page,
      limit: 25,
      entityTypes: serverEntityTypes,
      ...(search.trim() ? { search: search.trim() } : {}),
      ...(actionFilter !== 'all' && ACTION_TO_SERVER_ACTION[actionFilter]
        ? { action: ACTION_TO_SERVER_ACTION[actionFilter] }
        : {}),
      ...(dateFrom ? { from: `${dateFrom}T00:00:00.000Z` } : {}),
      ...(dateTo ? { to: `${dateTo}T23:59:59.999Z` } : {}),
    }),
    [actionFilter, dateFrom, dateTo, page, search, serverEntityTypes],
  )

  const { data, isLoading, isFetching, isError, refetch } = usePricingHistory(queryParams)
  const logs = useMemo(() => data?.data ?? [], [data?.data])

  const getModule = classifyAuditModule
  const getActionType = classifyAuditAction

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase()
    const allowedByTab = SCOPE_TAB_MODULES[scopeTab]
    return logs.filter((log) => {
      const mod = getModule(log.action, log.notes)
      if (allowedByTab.length > 0 && !allowedByTab.includes(mod)) {
        return false
      }
      if (moduleFilter !== 'all' && mod !== moduleFilter) {
        return false
      }
      if (actionFilter !== 'all' && getActionType(log.action, log.notes) !== actionFilter) {
        return false
      }
      if (dateFrom) {
        const day = log.timestamp.slice(0, 10)
        if (day < dateFrom) return false
      }
      if (dateTo) {
        const day = log.timestamp.slice(0, 10)
        if (day > dateTo) return false
      }
      if (q) {
        const hay = `${log.action} ${log.actor} ${log.notes ?? ''}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [actionFilter, dateFrom, dateTo, getActionType, getModule, logs, moduleFilter, scopeTab, search])

  const hasFilters = Boolean(
    scopeTab !== 'all' ||
      search.trim() ||
      moduleFilter !== 'all' ||
      actionFilter !== 'all' ||
      dateFrom ||
      dateTo,
  )

  const scopeTabs: ExecutiveTabItem[] = [
    { id: 'all', label: 'All Events' },
    { id: 'rates', label: 'Fare & Surge' },
    { id: 'cancellation', label: 'Cancellation' },
    { id: 'tax_commission', label: 'Tax & Commission' },
    { id: 'fiscal_settlement', label: 'Invoices & Settlement' },
  ]

  const handleRefresh = async () => {
    await refetch()
    setLastUpdated(formatExecutiveTimestamp())
  }

  const handleResetFilters = () => {
    setScopeTab('all')
    setSearch('')
    setModuleFilter('all')
    setActionFilter('all')
    setDateFrom('')
    setDateTo('')
    setPage(1)
  }

  const getEntityName = (action: string) => {
    const parts = action.split(': ')
    if (parts.length > 1) {
      return parts[1].split(' (')[0]
    }
    const toParts = action.split(' to ')
    if (toParts.length > 1) {
      return toParts[1].split(' (')[0]
    }
    return action
  }

  const columns: DataTableColumn<AuditLogEntry>[] = [
    {
      key: 'timestamp',
      label: 'Date & Time',
      sortable: true,
      align: 'left',
      render: (_: unknown, log: AuditLogEntry) => (
        <span className="font-mono text-[11px] text-slate-500 whitespace-nowrap">
          {new Date(log.timestamp).toLocaleString('en-IN', {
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
      key: 'actor',
      label: 'Actor / Operator',
      sortable: true,
      align: 'left',
      render: (_: unknown, log: AuditLogEntry) => (
        <span className="font-semibold text-slate-800 dark:text-slate-200 text-xs whitespace-nowrap">
          {log.actor}
        </span>
      ),
    },
    {
      key: 'entityType',
      label: 'Module',
      align: 'center',
      render: (_: unknown, log: AuditLogEntry) => {
        const mod = getModule(log.action, log.notes)
        return (
          <span
            className={`px-2 py-0.5 rounded-full font-bold text-[10px] border whitespace-nowrap ${
              mod === 'Fare Rule'
                ? 'bg-blue-50 border-blue-100 text-blue-700 dark:bg-blue-950/20 dark:text-blue-400'
                : mod === 'Surge Rule'
                  ? 'bg-amber-50 border-amber-100 text-amber-700 dark:bg-amber-950/20 dark:text-amber-400'
                  : 'bg-rose-50 border-rose-100 text-rose-700 dark:bg-rose-950/20 dark:text-rose-400'
            }`}
          >
            {mod}
          </span>
        )
      },
    },
    {
      key: 'action',
      label: 'Action',
      align: 'center',
      render: (_: unknown, log: AuditLogEntry) => {
        const act = getActionType(log.action, log.notes)
        return (
          <span
            className={`px-2 py-0.5 rounded-full font-bold text-[10.5px] whitespace-nowrap ${
              act === 'Created'
                ? 'text-emerald-700 bg-[#E8FAF0] dark:bg-emerald-950/20'
                : act === 'Deleted'
                  ? 'text-rose-700 bg-rose-50 dark:bg-rose-950/20'
                  : act === 'Activated'
                    ? 'text-[#1F2B6D] bg-indigo-50 dark:bg-indigo-950/20'
                    : 'text-amber-700 bg-amber-50 dark:bg-amber-950/20'
            }`}
          >
            {act}
          </span>
        )
      },
    },
    {
      key: 'entityId',
      label: 'Target Entity',
      align: 'left',
      render: (_: unknown, log: AuditLogEntry) => (
        <span className="font-bold text-slate-800 dark:text-white text-xs">
          {getEntityName(log.action)}
        </span>
      ),
    },
    {
      key: 'notes',
      label: 'Change Details / Notes',
      align: 'left',
      render: (_: unknown, log: AuditLogEntry) => (
        <span className="text-slate-600 dark:text-slate-400 text-xs">
          {log.notes || '—'}
        </span>
      ),
    },
    {
      key: 'inspect',
      label: 'Details',
      align: 'center',
      render: (_: unknown, log: AuditLogEntry) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            setSelectedLog(log)
          }}
          title="View Full Audit Details"
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-[#1F2B6D] hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
        >
          <Eye className="w-3.5 h-3.5" />
          <span>View</span>
        </button>
      ),
    },
  ]

  const totalCount =
    filteredLogs.length < logs.length
      ? filteredLogs.length
      : (data?.meta.totalCount ?? filteredLogs.length)

  return (
    <PageWrapper className={EXECUTIVE_PAGE_WRAPPER_CLASS}>
      <ExecutivePageHeader
        title="Pricing Audit History"
        description="Chronological audit trail tracking tariff formulas, surge shifts, commission changes, and tax governance."
        backTo="/pricing-management"
        backTitle="Back to Pricing Control Center"
        lastUpdated={lastUpdated}
        onRefresh={handleRefresh}
        isRefreshing={isFetching}
      />

      <PillTabs
        tabs={scopeTabs}
        activeTab={scopeTab}
        onChange={(id) => {
          setScopeTab(id as HistoryScopeTab)
          setModuleFilter('all')
          setPage(1)
        }}
      />

      <ExecutiveFilterBar hasActiveFilters={hasFilters} onReset={handleResetFilters}>
        <ExecutiveSearchInput
          label="Search"
          value={search}
          onChange={(val) => {
            setSearch(val)
            setPage(1)
          }}
          placeholder="Search keyword, actor, rule, or notes..."
          className="lg:col-span-4"
        />
        <ExecutiveFilterSelect
          label="Module"
          value={moduleFilter}
          onChange={(val) => {
            setModuleFilter(val)
            setPage(1)
          }}
          options={[
            { value: 'all', label: 'All modules' },
            { value: 'Fare Rule', label: 'Fare Rule' },
            { value: 'Surge Rule', label: 'Surge Rule' },
            { value: 'Cancellation Rule', label: 'Cancellation Rule' },
            { value: 'Commission', label: 'Commission' },
            { value: 'Tax / GST', label: 'Tax / GST' },
            { value: 'GST Recovery', label: 'GST Recovery' },
            { value: 'Legal / GSTIN', label: 'Legal / GSTIN' },
            { value: 'Fiscal / Invoices', label: 'Fiscal / Invoices' },
            { value: 'Settlement', label: 'Settlement' },
          ]}
          className="lg:col-span-2"
        />
        <ExecutiveFilterSelect
          label="Action"
          value={actionFilter}
          onChange={(val) => {
            setActionFilter(val)
            setPage(1)
          }}
          options={[
            { value: 'all', label: 'All actions' },
            { value: 'Created', label: 'Created' },
            { value: 'Updated', label: 'Updated' },
            { value: 'Activated', label: 'Activated' },
            { value: 'Deactivated', label: 'Deactivated' },
            { value: 'Approved', label: 'Approved' },
            { value: 'Recovered', label: 'Recovered' },
            { value: 'Waived', label: 'Waived' },
            { value: 'Deleted', label: 'Deleted' },
          ]}
          className="lg:col-span-2"
        />
        <ExecutiveDateInput
          label="From Date"
          placeholder="Start date"
          value={dateFrom}
          onChange={(val) => {
            setDateFrom(val)
            setPage(1)
          }}
          className="lg:col-span-2"
        />
        <ExecutiveDateInput
          label="To Date"
          placeholder="End date"
          value={dateTo}
          onChange={(val) => {
            setDateTo(val)
            setPage(1)
          }}
          className="lg:col-span-2"
        />
      </ExecutiveFilterBar>

      {/* ─── 2. Consistent SectionCard + DataTable (Matching Customer Management) ── */}
      <SectionCard
        title={`Audit Trail Events (${totalCount})`}
        subtitle="Every rate revision, surge activation, GST update, and cancellation modification with administrative attribution"
        icon={<History className="w-4 h-4" />}
      >
        <DataTable
          data={filteredLogs}
          columns={columns}
          hideToolbar
          hidePagination
          compact
          isLoading={isLoading}
          isError={isError}
          onRetry={handleRefresh}
          selectable={false}
          selectedIds={selectedIds}
          onSelectionChange={setSelectedIds}
          onRowClick={(log) => setSelectedLog(log)}
          resultLabel="audit records"
          emptyState={{
            title: 'No audit trail events found',
            description: hasFilters
              ? 'No pricing governance events match the active search or filter criteria.'
              : 'Administrative pricing and tax changes will appear here.',
          }}
        />
        <Pagination
          currentPage={data?.meta.currentPage ?? page}
          totalPages={
            filteredLogs.length < logs.length ? 1 : (data?.meta.totalPages ?? 1)
          }
          pageSize={data?.meta.pageSize ?? 25}
          totalCount={totalCount}
          onPageChange={setPage}
        />
      </SectionCard>

      <AuditEventDetailsModal log={selectedLog} onClose={() => setSelectedLog(null)} />
    </PageWrapper>
  )
}

export default PricingHistoryPage
