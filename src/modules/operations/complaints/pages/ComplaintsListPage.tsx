import React, { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Eye,
  LifeBuoy,
  Navigation,
  Plus,
  ShieldAlert,
} from 'lucide-react'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { useAuthStore } from '@/store/auth.store'
import { hasPermission } from '@/infrastructure/permissions'
import { InfoCard, InfoCardGrid } from '@/shared/components/InfoCard'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { SuccessModal } from '@/shared/components/SuccessModal'
import { ActionDropdown, type DropdownAction } from '@/modules/driver-management/components/ActionDropdown'
import {
  ExecutiveFilterBar,
  ExecutiveFilterSelect,
  ExecutivePageHeader,
  ExecutiveSearchInput,
  PillTabs,
  SectionCard,
  StatusPill,
  EXECUTIVE_PAGE_WRAPPER_CLASS,
  EXECUTIVE_PRIMARY_BTN_CLASS,
  formatExecutiveTimestamp,
  type ExecutiveTabItem,
} from '@/shared/components/executive'
import { useComplaints } from '../../hooks'
import {
  ComplaintDetailsModal,
  ComplaintPriorityPill,
  ComplaintStatusBadge,
  CreateComplaintModal,
  isComplaintSlaBreached,
} from '../components'
import type { Complaint } from '../types'

type ComplaintTab = 'all' | 'open' | 'in_progress' | 'resolved' | 'sla_breached'

export const ComplaintsListPage: React.FC = () => {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const canWriteComplaints =
    hasPermission(user, 'operations:write') || hasPermission(user, 'support:write')
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [priorityFilter, setPriorityFilter] = useState('all')
  const [activeTab, setActiveTab] = useState<ComplaintTab>('all')
  const [lastUpdated, setLastUpdated] = useState(() => formatExecutiveTimestamp())

  const [detailTicket, setDetailTicket] = useState<Complaint | null>(null)
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [createdTicket, setCreatedTicket] = useState<{ id: string; label: string } | null>(null)

  const { data, isLoading, isFetching, isError, refetch } = useComplaints({
    search: search.trim() || undefined,
    limit: 100,
  })
  const allComplaints = data?.data || []

  const handleRefresh = async () => {
    await refetch()
    setLastUpdated(formatExecutiveTimestamp())
  }

  const openCount = useMemo(
    () => allComplaints.filter((c) => c.status === 'open').length,
    [allComplaints],
  )
  const investigatingCount = useMemo(
    () =>
      allComplaints.filter(
        (c) =>
          c.status === 'assigned' ||
          c.status === 'investigating' ||
          c.status === 'waiting_customer',
      ).length,
    [allComplaints],
  )
  const resolvedCount = useMemo(
    () => allComplaints.filter((c) => c.status === 'resolved' || c.status === 'closed').length,
    [allComplaints],
  )
  const criticalHighCount = useMemo(
    () =>
      allComplaints.filter(
        (c) =>
          (c.priority === 'critical' || c.priority === 'high') &&
          c.status !== 'resolved' &&
          c.status !== 'closed',
      ).length,
    [allComplaints],
  )
  const breachedCount = useMemo(
    () =>
      allComplaints.filter(
        (c) =>
          c.status !== 'resolved' &&
          c.status !== 'closed' &&
          isComplaintSlaBreached(c.createdAt, c.priority, c.resolvedAt),
      ).length,
    [allComplaints],
  )

  const filteredComplaints = useMemo(() => {
    return allComplaints.filter((c) => {
      if (activeTab === 'open' && c.status !== 'open') return false
      if (
        activeTab === 'in_progress' &&
        c.status !== 'assigned' &&
        c.status !== 'investigating' &&
        c.status !== 'waiting_customer'
      ) {
        return false
      }
      if (activeTab === 'resolved' && c.status !== 'resolved' && c.status !== 'closed') {
        return false
      }
      if (
        activeTab === 'sla_breached' &&
        (c.status === 'resolved' ||
          c.status === 'closed' ||
          !isComplaintSlaBreached(c.createdAt, c.priority, c.resolvedAt))
      ) {
        return false
      }
      if (categoryFilter !== 'all' && c.category !== categoryFilter) return false
      if (priorityFilter !== 'all' && c.priority !== priorityFilter) return false
      return true
    })
  }, [allComplaints, activeTab, categoryFilter, priorityFilter])

  const columns: DataTableColumn<Complaint>[] = [
    {
      key: 'id',
      label: 'Ticket',
      sortable: true,
      align: 'left',
      render: (val: string, row) => (
        <div className="space-y-0.5 text-left">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              navigate(`/operations/complaints/${row.id}`)
            }}
            className="font-mono font-bold text-[#1F2B6D] dark:text-blue-400 text-xs hover:underline cursor-pointer"
          >
            {row.ticketNumber || `#${val.slice(0, 8)}`}
          </button>
          {row.subject && (
            <div className="text-[11px] font-medium text-slate-600 dark:text-slate-300 truncate max-w-[190px]">
              {row.subject}
            </div>
          )}
          <div className="text-[10px] font-mono text-slate-400 truncate max-w-[190px]">{val}</div>
        </div>
      ),
    },
    {
      key: 'rideId',
      label: 'Ride',
      align: 'left',
      render: (val: string | undefined, row) =>
        val ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              navigate(`/operations/ride-monitor/${val}`)
            }}
            className="font-mono font-semibold text-xs text-[#1F2B6D] dark:text-blue-400 hover:underline cursor-pointer"
          >
            {row.rideCode || `#${val}`}
          </button>
        ) : (
          <span className="text-xs text-slate-400">General</span>
        ),
    },
    {
      key: 'raisedByName',
      label: 'Raised By',
      align: 'left',
      render: (val: string, row) => (
        <div className="space-y-0.5 text-left text-xs">
          <div className="font-semibold text-[#1F2B6D] dark:text-white">{val}</div>
          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            <span>{row.raisedBy}</span>
            {row.userPhoneNumber && (
              <span className="font-mono normal-case text-slate-400">· {row.userPhoneNumber}</span>
            )}
          </div>
        </div>
      ),
    },
    {
      key: 'driverName',
      label: 'Driver Partner',
      align: 'left',
      render: (val: string | undefined, row) => (
        <div className="space-y-0.5 text-left text-xs">
          <div className="font-semibold text-slate-700 dark:text-slate-200">
            {val || 'Unlinked'}
          </div>
          {row.driverPhone && (
            <div className="text-[11px] font-mono text-slate-500">{row.driverPhone}</div>
          )}
        </div>
      ),
    },
    {
      key: 'category',
      label: 'Category',
      align: 'left',
      render: (val: string) => (
        <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">{val}</span>
      ),
    },
    {
      key: 'priority',
      label: 'Priority',
      align: 'center',
      render: (val: string) => <ComplaintPriorityPill priority={val} />,
    },
    {
      key: 'status',
      label: 'Status',
      align: 'center',
      render: (val: Complaint['status']) => <ComplaintStatusBadge status={val} />,
    },
    {
      key: 'sla',
      label: 'SLA Health',
      align: 'center',
      render: (_, row) => {
        const breached = isComplaintSlaBreached(row.createdAt, row.priority, row.resolvedAt)
        return (
          <StatusPill
            label={breached ? 'Breached SLA' : 'Within SLA'}
            tone={breached ? 'rose' : 'emerald'}
            showDot={false}
          />
        )
      },
    },
    {
      key: 'createdAt',
      label: 'Logged At',
      sortable: true,
      align: 'left',
      render: (val: string) => (
        <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
          {new Date(val).toLocaleString('en-IN')}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (_, row) => {
        const dropActions: DropdownAction[] = [
          {
            label: 'View Ticket',
            icon: <Eye className="w-3.5 h-3.5" />,
            onClick: () => navigate(`/operations/complaints/${row.id}`),
          },
          ...(row.rideId
            ? [
                {
                  label: 'Investigate Ride',
                  icon: <Navigation className="w-3.5 h-3.5" />,
                  onClick: () => navigate(`/operations/ride-monitor/${row.rideId}`),
                },
              ]
            : []),
        ]

        return (
          <div className="flex items-center justify-end gap-2" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setDetailTicket(row)}
              className="px-2.5 py-1 text-[11px] font-semibold rounded-md border border-slate-200 dark:border-slate-700 text-[#1F2B6D] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              View
            </button>
            <ActionDropdown actions={dropActions} />
          </div>
        )
      },
    },
  ]

  const tabs: ExecutiveTabItem[] = [
    { id: 'all', label: 'All Tickets', count: allComplaints.length, icon: LifeBuoy },
    { id: 'open', label: 'Open Queue', count: openCount, icon: AlertTriangle },
    { id: 'in_progress', label: 'Investigating', count: investigatingCount, icon: Clock },
    { id: 'resolved', label: 'Resolved & Closed', count: resolvedCount, icon: CheckCircle2 },
    { id: 'sla_breached', label: 'SLA Breached', count: breachedCount, icon: ShieldAlert },
  ]

  const hasFilters = Boolean(search.trim() || categoryFilter !== 'all' || priorityFilter !== 'all')

  return (
    <PageWrapper className={EXECUTIVE_PAGE_WRAPPER_CLASS}>
      <ExecutivePageHeader
        title="Support & Complaints Desk"
        description="Track rider & driver escalations, enforce response SLAs, and audit dispute handoffs."
        lastUpdated={lastUpdated}
        onRefresh={() => void handleRefresh()}
        isRefreshing={isFetching}
        actions={
          canWriteComplaints ? (
            <button
              type="button"
              onClick={() => setIsCreateOpen(true)}
              className={EXECUTIVE_PRIMARY_BTN_CLASS}
            >
              <Plus className="w-4 h-4" />
              <span>New Complaint</span>
            </button>
          ) : undefined
        }
      />

      <InfoCardGrid cols={5}>
        <InfoCard
          label="Open Queue"
          value={openCount}
          icon={LifeBuoy}
          variant="blue"
          subtitle="Awaiting initial triage"
        />
        <InfoCard
          label="In Progress"
          value={investigatingCount}
          icon={Clock}
          variant="blue"
          subtitle="Investigating or awaiting customer"
        />
        <InfoCard
          label="Resolved & Closed"
          value={resolvedCount}
          icon={CheckCircle2}
          variant="blue"
          subtitle="Completed tickets"
        />
        <InfoCard
          label="Critical / High"
          value={criticalHighCount}
          icon={AlertTriangle}
          variant="blue"
          subtitle="Priority escalations"
        />
        <InfoCard
          label="SLA Breached"
          value={breachedCount}
          icon={ShieldAlert}
          variant="blue"
          subtitle="Past target window"
        />
      </InfoCardGrid>

      <PillTabs
        tabs={tabs}
        activeTab={activeTab}
        onChange={(id) => setActiveTab(id as ComplaintTab)}
      />

      <ExecutiveFilterBar
        hasActiveFilters={hasFilters}
        onReset={() => {
          setSearch('')
          setCategoryFilter('all')
          setPriorityFilter('all')
        }}
      >
        <ExecutiveFilterSelect
          label="Category"
          value={categoryFilter}
          onChange={setCategoryFilter}
          options={[
            { value: 'all', label: 'All Categories' },
            { value: 'Driver Behaviour', label: 'Driver Behaviour' },
            { value: 'Rider Behaviour', label: 'Rider Behaviour' },
            { value: 'Safety', label: 'Safety' },
            { value: 'SOS Related', label: 'SOS Related' },
            { value: 'Payment', label: 'Payment' },
            { value: 'Fare Dispute', label: 'Fare Dispute' },
            { value: 'Vehicle Condition', label: 'Vehicle Condition' },
            { value: 'Lost Item', label: 'Lost Item' },
            { value: 'App Issue', label: 'App Issue' },
            { value: 'Other', label: 'Other' },
          ]}
          className="lg:col-span-3"
        />
        <ExecutiveFilterSelect
          label="Priority SLA"
          value={priorityFilter}
          onChange={setPriorityFilter}
          options={[
            { value: 'all', label: 'All Priorities' },
            { value: 'critical', label: 'Critical (15m)' },
            { value: 'high', label: 'High (1h)' },
            { value: 'medium', label: 'Medium (4h)' },
            { value: 'low', label: 'Low (24h)' },
          ]}
          className="lg:col-span-3"
        />
        <ExecutiveSearchInput
          label="Search Tickets"
          value={search}
          onChange={setSearch}
          placeholder="Search TKT-..., Ticket UUID, Ride, Raiser, Phone, or Driver..."
          className="lg:col-span-6"
        />
      </ExecutiveFilterBar>

      <SectionCard
        title={`COMPLAINT TICKETS LEDGER (${filteredComplaints.length})`}
        subtitle="Click any row to open quick SLA preview or launch full case handling."
        icon={<LifeBuoy className="w-[18px] h-[18px]" strokeWidth={2} />}
      >
        <DataTable
          columns={columns}
          data={filteredComplaints}
          compact={true}
          isLoading={isLoading}
          isError={isError}
          onRetry={() => void refetch()}
          selectable={false}
          hideToolbar={true}
          className="border-0 shadow-none rounded-none bg-transparent"
          onRowClick={(row) => setDetailTicket(row)}
          resultLabel="complaints"
          pageSizeOptions={[5, 10, 25, 50]}
        />
      </SectionCard>

      <CreateComplaintModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onCreated={(created) => {
          void handleRefresh()
          setCreatedTicket({
            id: created.id,
            label: created.ticketNumber || `#${created.id}`,
          })
        }}
      />

      <ComplaintDetailsModal
        ticket={detailTicket}
        onClose={() => setDetailTicket(null)}
        onViewDetails={(id) => navigate(`/operations/complaints/${id}`)}
        onViewRide={(rideId) => navigate(`/operations/ride-monitor/${rideId}`)}
      />

      <SuccessModal
        isOpen={Boolean(createdTicket)}
        onClose={() => setCreatedTicket(null)}
        title="Complaint Ticket Logged"
        message={`Support ticket ${createdTicket?.label ?? ''} is now queued with SLA timers active.`}
        primaryButtonText="Inspect Ticket"
        onPrimaryAction={() => {
          const id = createdTicket?.id
          setCreatedTicket(null)
          if (id) navigate(`/operations/complaints/${id}`)
        }}
        secondaryButtonText="Stay on Desk"
        onSecondaryAction={() => setCreatedTicket(null)}
      />
    </PageWrapper>
  )
}

export default ComplaintsListPage
