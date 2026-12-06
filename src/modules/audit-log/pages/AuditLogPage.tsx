import React, { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  Car,
  CheckCircle2,
  CreditCard,
  Download,
  Eye,
  FileText,
  Layers,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  UserCheck,
  Users,
} from 'lucide-react'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { InfoCard, InfoCardGrid } from '@/shared/components/InfoCard'
import DatePicker from '@/shared/components/ui/DatePicker'
import {
  ExecutiveFilterBar,
  ExecutiveFilterSelect,
  ExecutivePageHeader,
  ExecutiveSearchInput,
  PillTabs,
  SectionCard,
  StatusPill,
  EXECUTIVE_OUTLINE_BTN_CLASS,
  EXECUTIVE_PAGE_WRAPPER_CLASS,
  formatExecutiveTimestamp,
  type ExecutiveTabItem,
} from '@/shared/components/executive'
import {
  AuditActionPill,
  AuditEntityPill,
  AuditLogDetailsModal,
  formatAuditTimestamp,
  resolveAuditEntityRoute,
} from '../components'
import { useAuditLogs } from '../hooks'
import type { AuditLogItem } from '../types'

const CATEGORY_TABS: ExecutiveTabItem[] = [
  { id: 'all', label: 'All Logs', icon: Layers },
  { id: 'staff_user', label: 'Staff & Admin', icon: ShieldCheck },
  { id: 'driver', label: 'Drivers', icon: UserCheck },
  { id: 'rider', label: 'Riders', icon: Users },
  { id: 'vehicle', label: 'Vehicles', icon: Car },
  { id: 'fare_config', label: 'Fare Config', icon: SlidersHorizontal },
  { id: 'sos', label: 'SOS', icon: AlertTriangle },
  { id: 'payment', label: 'Payments', icon: CreditCard },
  { id: 'promotion', label: 'Promotions', icon: Layers },
]

const CATEGORY_OPTIONS = [
  { value: 'all', label: 'All categories' },
  { value: 'staff_user', label: 'Staff & Admin Users' },
  { value: 'driver', label: 'Driver Ops' },
  { value: 'rider', label: 'Rider Ops' },
  { value: 'vehicle', label: 'Vehicle Docs' },
  { value: 'fare_config', label: 'Fare Config' },
  { value: 'sos', label: 'SOS Events' },
  { value: 'payment', label: 'Payments' },
  { value: 'promotion', label: 'Promotions & Rules' },
  { value: 'promo_campaign', label: 'Promo Campaigns' },
  { value: 'audience_segment', label: 'Audience Segments' },
  { value: 'coupon_batch', label: 'Coupon Batches' },
  { value: 'coupon', label: 'Coupons' },
  { value: 'promo_banner', label: 'Promo Banners' },
  { value: 'referral_program', label: 'Referral Programs' },
  { value: 'referral_milestone', label: 'Referral Milestones' },
  { value: 'referral_code', label: 'Referral Codes' },
]

const ACTION_OPTIONS = [
  { value: 'all', label: 'All actions' },
  { value: 'CREATE', label: 'Create' },
  { value: 'UPDATE', label: 'Update' },
  { value: 'APPROVE', label: 'Approve' },
  { value: 'REJECT', label: 'Reject' },
  { value: 'DELETE', label: 'Delete' },
  { value: 'EXPORT', label: 'Export' },
  { value: 'LOGIN', label: 'Login' },
  { value: 'LOGOUT', label: 'Logout' },
]

function escapeCsvCell(raw: string): string {
  return `"${raw.replace(/"/g, '""')}"`
}

export const AuditLogPage: React.FC = () => {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [entityType, setEntityType] = useState('all')
  const [actionFilter, setActionFilter] = useState('all')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [page, setPage] = useState(1)
  const [lastUpdated, setLastUpdated] = useState(() => formatExecutiveTimestamp())
  const [selectedLog, setSelectedLog] = useState<AuditLogItem | null>(null)

  const { data, isLoading, isFetching, isError, refetch } = useAuditLogs({
    page,
    limit: 50,
    search,
    entityType,
    action: actionFilter,
    startDate,
    endDate,
  })

  const logs = useMemo(() => data?.data ?? [], [data?.data])
  const meta = data?.meta
  const totalCount = meta?.totalCount ?? logs.length
  const totalPages = meta?.totalPages ?? 1

  const handleRefresh = async () => {
    await refetch()
    setLastUpdated(formatExecutiveTimestamp())
  }

  const handleCategoryChange = (next: string) => {
    setEntityType(next)
    setPage(1)
  }

  const handleClearFilters = () => {
    setSearch('')
    setEntityType('all')
    setActionFilter('all')
    setStartDate('')
    setEndDate('')
    setPage(1)
  }

  const handleExportCsv = () => {
    if (!logs.length) return
    const headers = ['Timestamp', 'Operator', 'Action', 'Category', 'Target Reference', 'Remarks']
    const rows = logs.map((l) => [
      escapeCsvCell(l.timestamp),
      escapeCsvCell(l.actor),
      escapeCsvCell(l.action),
      escapeCsvCell(l.entityType ?? ''),
      escapeCsvCell(l.entityId ?? ''),
      escapeCsvCell(l.notes ?? ''),
    ])
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `audit-logs-${new Date().toISOString().slice(0, 10)}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  const createApproveCount = useMemo(
    () =>
      logs.filter((l) => {
        const a = l.action.toUpperCase()
        return a === 'CREATE' || a === 'APPROVE'
      }).length,
    [logs],
  )

  const updateExportCount = useMemo(
    () =>
      logs.filter((l) => {
        const a = l.action.toUpperCase()
        return a === 'UPDATE' || a === 'EXPORT'
      }).length,
    [logs],
  )

  const deleteRejectCount = useMemo(
    () =>
      logs.filter((l) => {
        const a = l.action.toUpperCase()
        return a === 'DELETE' || a === 'REJECT'
      }).length,
    [logs],
  )

  const columns: DataTableColumn<AuditLogItem>[] = useMemo(
    () => [
      {
        key: 'timestamp',
        label: 'Timestamp',
        sortable: true,
        align: 'left',
        render: (val: string) => (
          <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
            {formatAuditTimestamp(val)}
          </span>
        ),
      },
      {
        key: 'actor',
        label: 'Operator / System',
        sortable: true,
        align: 'left',
        render: (val: string, row) => (
          <div className="text-left">
            <p className="font-bold text-xs text-[#1F2B6D] dark:text-white">{val}</p>
            {row.actorId && (
              <p className="text-[10.5px] font-mono text-slate-400 truncate max-w-[140px]">
                {row.actorId.slice(0, 8)}
              </p>
            )}
          </div>
        ),
      },
      {
        key: 'action',
        label: 'Action',
        sortable: true,
        align: 'center',
        render: (val: string) => <AuditActionPill action={val} />,
      },
      {
        key: 'entityType',
        label: 'Category',
        align: 'center',
        render: (val: string | undefined) => <AuditEntityPill entityType={val} />,
      },
      {
        key: 'entityId',
        label: 'Target Reference',
        align: 'left',
        render: (val: string | undefined, row) => {
          if (!val) return <span className="text-xs text-slate-400">—</span>
          const route = resolveAuditEntityRoute(row.entityType, val)
          if (!route) {
            return (
              <span className="font-mono text-xs font-semibold text-slate-600 dark:text-slate-300">
                {val}
              </span>
            )
          }
          return (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                navigate(route)
              }}
              className="font-mono text-xs font-bold text-[#1F2B6D] dark:text-blue-400 hover:underline cursor-pointer"
            >
              {val}
            </button>
          )
        },
      },
      {
        key: 'notes',
        label: 'Action Remarks / Audit Notes',
        align: 'left',
        render: (val: string | undefined) => (
          <span className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 max-w-md block">
            {val || '—'}
          </span>
        ),
      },
      {
        key: 'id',
        label: 'Details',
        align: 'right',
        render: (_: string, row) => (
          <div className="flex items-center justify-end" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setSelectedLog(row)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[#1F2B6D] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition shadow-2xs cursor-pointer"
            >
              <Eye className="w-3 h-3" />
              <span>View</span>
            </button>
          </div>
        ),
      },
    ],
    [navigate],
  )

  const hasFilters = Boolean(
    search.trim() || entityType !== 'all' || actionFilter !== 'all' || startDate || endDate,
  )

  return (
    <PageWrapper className={EXECUTIVE_PAGE_WRAPPER_CLASS}>
      <ExecutivePageHeader
        title="Audit Logs Registry"
        description="Append-only immutable audit log recording operator actions, configuration changes, and compliance updates."
        badge={<StatusPill label="Immutable Ledger" tone="indigo" showDot={false} />}
        lastUpdated={lastUpdated}
        onRefresh={() => void handleRefresh()}
        isRefreshing={isFetching}
        actions={
          <button
            type="button"
            disabled={!logs.length}
            onClick={handleExportCsv}
            className={EXECUTIVE_OUTLINE_BTN_CLASS}
          >
            <Download className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
            <span>Export CSV</span>
          </button>
        }
      />

      <InfoCardGrid cols={4} className="gap-3.5 w-full min-w-0">
        <InfoCard
          label="Matching Audit Events"
          value={totalCount}
          icon={FileText}
          variant="blue"
          loading={isLoading}
          subtitle={`Showing ${logs.length} on page ${page} of ${totalPages}`}
        />
        <InfoCard
          label="Creates & Approvals"
          value={createApproveCount}
          icon={CheckCircle2}
          variant="blue"
          loading={isLoading}
          subtitle="CREATE & APPROVE in view"
        />
        <InfoCard
          label="Updates & Exports"
          value={updateExportCount}
          icon={SlidersHorizontal}
          variant="blue"
          loading={isLoading}
          subtitle="UPDATE & EXPORT in view"
        />
        <InfoCard
          label="Deletes & Rejections"
          value={deleteRejectCount}
          icon={ShieldAlert}
          variant="blue"
          loading={isLoading}
          subtitle="DELETE & REJECT in view"
        />
      </InfoCardGrid>

      <PillTabs
        tabs={CATEGORY_TABS}
        activeTab={CATEGORY_TABS.some((t) => t.id === entityType) ? entityType : 'all'}
        onChange={handleCategoryChange}
      />

      <ExecutiveFilterBar hasActiveFilters={hasFilters} onReset={handleClearFilters}>
        <ExecutiveSearchInput
          label="Search"
          value={search}
          onChange={(val) => {
            setSearch(val)
            setPage(1)
          }}
          placeholder="Search audit remarks or entity type..."
          className="lg:col-span-4"
        />
        <ExecutiveFilterSelect
          label="Category"
          value={entityType}
          onChange={handleCategoryChange}
          options={CATEGORY_OPTIONS}
          className="lg:col-span-2"
        />
        <ExecutiveFilterSelect
          label="Action"
          value={actionFilter}
          onChange={(val) => {
            setActionFilter(val)
            setPage(1)
          }}
          options={ACTION_OPTIONS}
          className="lg:col-span-2"
        />
        <div className="lg:col-span-2">
          <DatePicker
            compact
            label="Start Date"
            value={startDate}
            onChange={(val) => {
              setStartDate(val)
              setPage(1)
            }}
          />
        </div>
        <div className="lg:col-span-2">
          <DatePicker
            compact
            label="End Date"
            value={endDate}
            onChange={(val) => {
              setEndDate(val)
              setPage(1)
            }}
          />
        </div>
      </ExecutiveFilterBar>

      <SectionCard
        title={`Audit Trail Events (${totalCount})`}
        subtitle="Click any log entry to inspect source IP, user agent, target reference, and raw metadata"
        icon={<ShieldCheck className="w-4 h-4" />}
        footer={
          totalPages > 1 ? (
            <div className="flex items-center justify-between w-full">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Server Page <strong className="text-[#1F2B6D] dark:text-white">{page}</strong> of{' '}
                <strong>{totalPages}</strong> · {totalCount} total events
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1 || isFetching}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className={EXECUTIVE_OUTLINE_BTN_CLASS}
                >
                  Previous Page
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages || isFetching}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className={EXECUTIVE_OUTLINE_BTN_CLASS}
                >
                  Next Page
                </button>
              </div>
            </div>
          ) : undefined
        }
      >
        <DataTable
          columns={columns}
          data={logs}
          isLoading={isLoading}
          isError={isError}
          onRetry={() => void handleRefresh()}
          onRowClick={(row) => setSelectedLog(row)}
          hideToolbar
          compact
          resultLabel="audit logs"
          emptyState={{
            title: 'No audit logs match filters',
            description: hasFilters
              ? 'Adjust the category, action, date range, or search keyword to view records.'
              : 'Audit trail records will appear here as operators interact with the system.',
            actionLabel: hasFilters ? 'Reset Filters' : undefined,
            onAction: hasFilters ? handleClearFilters : undefined,
          }}
        />
      </SectionCard>

      <AuditLogDetailsModal
        log={selectedLog}
        onClose={() => setSelectedLog(null)}
        onNavigateTarget={(path) => navigate(path)}
      />
    </PageWrapper>
  )
}

export default AuditLogPage
