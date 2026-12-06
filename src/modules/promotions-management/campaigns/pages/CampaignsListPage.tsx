import React, { useMemo, useState } from 'react'
import {
  AlertCircle,
  Bell,
  CalendarClock,
  CheckCircle2,
  Edit2,
  Eye,
  FileText,
  IndianRupee,
  Pause,
  Play,
  Plus,
  Target,
  XCircle,
} from 'lucide-react'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { ConfirmationModal } from '@/shared/components/ConfirmationModal'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { InfoCard, InfoCardGrid } from '@/shared/components/InfoCard'
import { Pagination } from '@/shared/components/Pagination'
import { SuccessModal } from '@/shared/components/SuccessModal'
import { ActionDropdown, type DropdownAction } from '@/modules/driver-management/components/ActionDropdown'
import {
  ExecutiveFilterBar,
  ExecutiveFilterSelect,
  ExecutivePageHeader,
  ExecutiveSearchInput,
  PillTabs,
  SectionCard,
  EXECUTIVE_PAGE_WRAPPER_CLASS,
  EXECUTIVE_PRIMARY_BTN_CLASS,
  formatExecutiveTimestamp,
  formatStatusLabel,
  type ExecutiveTabItem,
} from '@/shared/components/executive'
import { useAuthStore } from '@/store/auth.store'
import { hasPermission, hasRole } from '@/infrastructure/permissions'
import {
  CampaignDetailsModal,
  CampaignFormModal,
  CampaignStatusPill,
  extractPromoApiError,
} from '../../components'
import {
  useCampaigns,
  useCreateCampaign,
  usePromotions,
  useSegments,
  useSetCampaignTargets,
  useUpdateCampaign,
} from '../../hooks'
import type { Campaign, CampaignInput } from '../../types'

type CampaignTab = 'all' | 'RUNNING' | 'SCHEDULED' | 'DRAFT' | 'PAUSED' | 'COMPLETED' | 'CANCELLED'

export const CampaignsListPage: React.FC = () => {
  const user = useAuthStore((s) => s.user)
  const canWrite = hasPermission(user, 'campaigns:write')
  const isSuperAdmin = hasRole(user, ['system_admin'])

  const [activeTab, setActiveTab] = useState<CampaignTab>('all')
  const [objectiveFilter, setObjectiveFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [lastUpdated, setLastUpdated] = useState(() => formatExecutiveTimestamp())

  const [formModalOpen, setFormModalOpen] = useState(false)
  const [editingCampaign, setEditingCampaign] = useState<Campaign | null>(null)
  const [detailCampaign, setDetailCampaign] = useState<Campaign | null>(null)
  const [cancelTarget, setCancelTarget] = useState<Campaign | null>(null)
  const [errorNotice, setErrorNotice] = useState<string | null>(null)
  const [successNotice, setSuccessNotice] = useState<{ title: string; message: string } | null>(
    null,
  )

  const { data, isLoading, isFetching, isError, refetch } = useCampaigns({
    page,
    limit: 25,
    ...(activeTab !== 'all' ? { status: activeTab } : {}),
    ...(search.trim() ? { search: search.trim() } : {}),
  })
  const { data: segmentsData } = useSegments({ limit: 100 })
  const { data: promotionsData } = usePromotions({ limit: 100 })
  const create = useCreateCampaign()
  const update = useUpdateCampaign()
  const setTargets = useSetCampaignTargets()

  const rows = data?.data ?? []
  const meta = data?.meta
  const segments = segmentsData?.data ?? []
  const promotions = promotionsData?.data ?? []

  const handleRefresh = async () => {
    await refetch()
    setLastUpdated(formatExecutiveTimestamp())
  }

  const runningCount = useMemo(
    () => rows.filter((r) => r.status === 'RUNNING').length,
    [rows],
  )
  const scheduledCount = useMemo(
    () => rows.filter((r) => r.status === 'SCHEDULED').length,
    [rows],
  )
  const totalBudget = useMemo(
    () => rows.reduce((s, r) => s + (r.budget ?? 0), 0),
    [rows],
  )

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return rows.filter((r) => {
      if (activeTab !== 'all' && r.status !== activeTab) return false
      if (objectiveFilter !== 'all' && r.objective !== objectiveFilter) return false
      if (q) {
        const hit =
          r.code.toLowerCase().includes(q) ||
          r.name.toLowerCase().includes(q) ||
          r.objective.toLowerCase().includes(q)
        if (!hit) return false
      }
      return true
    })
  }, [rows, activeTab, objectiveFilter, search])

  const handleSaveCampaign = async (
    payload: CampaignInput,
    targets: Array<{ segmentId: string; promotionId?: string | null }>,
    editingId: string | null,
  ) => {
    const saved = editingId
      ? await update.mutateAsync({ id: editingId, updates: payload })
      : await create.mutateAsync(payload)
    if (isSuperAdmin && (editingId || targets.length > 0)) {
      await setTargets.mutateAsync({ id: saved.id, targets })
    }
    setFormModalOpen(false)
    setEditingCampaign(null)
    setSuccessNotice({
      title: editingId ? 'Campaign Updated' : 'Campaign Created',
      message: `Campaign "${saved.name}" (${saved.code}) saved cleanly.`,
    })
    void handleRefresh()
  }

  const applyStatus = (row: Campaign, status: string) => {
    setErrorNotice(null)
    update.mutate(
      { id: row.id, updates: { status } },
      {
        onSuccess: () => {
          setCancelTarget(null)
          setSuccessNotice({
            title: 'Campaign Status Updated',
            message: `Campaign "${row.name}" moved to ${formatStatusLabel(status)}.`,
          })
          void handleRefresh()
        },
        onError: (err: unknown) => {
          setCancelTarget(null)
          setErrorNotice(extractPromoApiError(err, 'Could not update campaign status.'))
        },
      },
    )
  }

  const columns: DataTableColumn<Campaign>[] = [
    {
      key: 'code',
      label: 'Code',
      sortable: true,
      align: 'left',
      render: (val: string) => (
        <span className="font-mono font-bold text-[#1F2B6D] dark:text-blue-400 text-xs">
          {val}
        </span>
      ),
    },
    {
      key: 'name',
      label: 'Campaign Name',
      sortable: true,
      align: 'left',
      render: (val: string, row) => (
        <div className="text-left">
          <p className="font-bold text-xs text-[#1F2B6D] dark:text-white">{val}</p>
          <p className="text-[11px] text-slate-500">{formatStatusLabel(row.objective)}</p>
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      align: 'center',
      render: (val: string) => <CampaignStatusPill status={val} />,
    },
    {
      key: 'targets',
      label: 'Targets',
      align: 'left',
      render: (_: unknown, row) => (
        <div className="text-xs text-left">
          <span className="font-semibold text-[#1F2B6D] dark:text-white">
            {row.targets?.length ?? 0} target(s)
          </span>
          {(row.targets?.length ?? 0) > 0 && (
            <p className="text-[11px] text-slate-500 font-mono truncate max-w-[180px]">
              {row.targets.map((t) => t.segmentCode).join(', ')}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'budget',
      label: 'Budget & Spend',
      align: 'right',
      render: (val: number | null, row) =>
        val != null ? (
          <div className="font-mono text-xs text-right">
            <div className="font-bold text-[#1F2B6D] dark:text-white">
              ₹{val.toLocaleString('en-IN')}
            </div>
            <div className="text-[10.5px] text-slate-500">
              Spent ₹{row.spent.toLocaleString('en-IN')}
            </div>
          </div>
        ) : (
          <span className="text-xs text-slate-400">Uncapped</span>
        ),
    },
    {
      key: 'startsAt',
      label: 'Schedule Window',
      align: 'left',
      render: (_: unknown, row) => (
        <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">
          <div>{row.startsAt ? new Date(row.startsAt).toLocaleDateString('en-IN') : 'Immediate'}</div>
          <div>→ {row.endsAt ? new Date(row.endsAt).toLocaleDateString('en-IN') : 'Ongoing'}</div>
        </div>
      ),
    },
    {
      key: 'id',
      label: 'Actions',
      align: 'right',
      render: (_: string, row) => {
        const dropActions: DropdownAction[] = [
          {
            label: 'Inspect Details',
            icon: <Eye className="h-3.5 w-3.5" />,
            onClick: () => setDetailCampaign(row),
          },
        ]
        if (isSuperAdmin) {
          dropActions.push({
            label: 'Edit Campaign',
            icon: <Edit2 className="h-3.5 w-3.5" />,
            onClick: () => {
              setEditingCampaign(row)
              setFormModalOpen(true)
            },
          })
          if (row.status !== 'DRAFT') {
            dropActions.push({
              label: 'Set Draft',
              icon: <FileText className="h-3.5 w-3.5" />,
              onClick: () => applyStatus(row, 'DRAFT'),
            })
          }
          if (row.status !== 'SCHEDULED') {
            dropActions.push({
              label: 'Set Scheduled',
              icon: <CalendarClock className="h-3.5 w-3.5" />,
              onClick: () => applyStatus(row, 'SCHEDULED'),
            })
          }
          if (row.status !== 'RUNNING') {
            dropActions.push({
              label: 'Set Running',
              icon: <Play className="h-3.5 w-3.5" />,
              onClick: () => applyStatus(row, 'RUNNING'),
            })
          }
          if (row.status === 'RUNNING' || row.status === 'SCHEDULED') {
            dropActions.push({
              label: 'Pause Campaign',
              icon: <Pause className="h-3.5 w-3.5" />,
              onClick: () => applyStatus(row, 'PAUSED'),
            })
          }
          if (row.status !== 'COMPLETED' && row.status !== 'CANCELLED') {
            dropActions.push({
              label: 'Mark Completed',
              icon: <CheckCircle2 className="h-3.5 w-3.5" />,
              onClick: () => applyStatus(row, 'COMPLETED'),
            })
          }
          if (row.status !== 'CANCELLED') {
            dropActions.push({
              label: 'Cancel Campaign',
              icon: <XCircle className="h-3.5 w-3.5 text-rose-500" />,
              onClick: () => setCancelTarget(row),
              variant: 'danger',
            })
          }
        }

        return (
          <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setDetailCampaign(row)}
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

  const tabs: ExecutiveTabItem[] = [
    { id: 'all', label: 'All Campaigns', icon: Bell },
    { id: 'RUNNING', label: 'Running', icon: Play },
    { id: 'SCHEDULED', label: 'Scheduled', icon: CalendarClock },
    { id: 'DRAFT', label: 'Drafts', icon: FileText },
    { id: 'PAUSED', label: 'Paused', icon: Pause },
    { id: 'COMPLETED', label: 'Completed', icon: CheckCircle2 },
    { id: 'CANCELLED', label: 'Cancelled', icon: XCircle },
  ]

  const hasFilters = Boolean(search.trim() || objectiveFilter !== 'all')
  const pending = create.isPending || update.isPending || setTargets.isPending

  return (
    <PageWrapper className={EXECUTIVE_PAGE_WRAPPER_CLASS}>
      {errorNotice && (
        <div
          role="alert"
          className="mb-3 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center justify-between gap-2"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorNotice}</span>
          </span>
          <button
            type="button"
            onClick={() => setErrorNotice(null)}
            className="underline cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}
      <ExecutivePageHeader
        title="Growth Campaigns"
        description="Orchestrate acquisition and retention budgets, launch schedules, and segment-to-promo targets."
        lastUpdated={lastUpdated}
        onRefresh={() => void handleRefresh()}
        isRefreshing={isFetching}
        actions={
          canWrite ? (
            <button
              type="button"
              onClick={() => {
                setEditingCampaign(null)
                setFormModalOpen(true)
              }}
              className={EXECUTIVE_PRIMARY_BTN_CLASS}
            >
              <Plus className="w-4 h-4" />
              <span>New Campaign</span>
            </button>
          ) : undefined
        }
      />

      <InfoCardGrid cols={4} className="gap-3.5 w-full min-w-0">
        <InfoCard
          label="Total Matching"
          value={meta?.totalCount ?? rows.length}
          icon={Bell}
          variant="blue"
          loading={isLoading}
          subtitle={
            (meta?.totalPages ?? 1) > 1
              ? `Page ${meta?.currentPage ?? page} of ${meta?.totalPages}`
              : 'All campaign records'
          }
        />
        <InfoCard
          label="Running Now"
          value={runningCount}
          icon={Play}
          variant="blue"
          loading={isLoading}
          subtitle="Running on this page"
        />
        <InfoCard
          label="Scheduled Queue"
          value={scheduledCount}
          icon={Target}
          variant="blue"
          loading={isLoading}
          subtitle="Scheduled on this page"
        />
        <InfoCard
          label="Page Budget Caps"
          value={`₹${totalBudget.toLocaleString('en-IN')}`}
          icon={IndianRupee}
          variant="blue"
          loading={isLoading}
          subtitle="Budget caps on page"
        />
      </InfoCardGrid>

      <PillTabs
        tabs={tabs}
        activeTab={activeTab}
        onChange={(id) => {
          setActiveTab(id as CampaignTab)
          setPage(1)
        }}
      />

      <ExecutiveFilterBar
        hasActiveFilters={hasFilters}
        onReset={() => {
          setObjectiveFilter('all')
          setSearch('')
          setPage(1)
        }}
      >
        <ExecutiveFilterSelect
          label="Objective"
          value={objectiveFilter}
          onChange={(val) => {
            setObjectiveFilter(val)
            setPage(1)
          }}
          options={[
            { value: 'all', label: 'All Objectives' },
            { value: 'ACQUISITION', label: 'Acquisition' },
            { value: 'RETENTION', label: 'Retention' },
            { value: 'REACTIVATION', label: 'Reactivation' },
            { value: 'AWARENESS', label: 'Awareness' },
          ]}
          className="lg:col-span-4"
        />
        <ExecutiveSearchInput
          label="Search Campaigns"
          value={search}
          onChange={(val) => {
            setSearch(val)
            setPage(1)
          }}
          placeholder="Search campaign code, name, or objective..."
          className="lg:col-span-8"
        />
      </ExecutiveFilterBar>

      <SectionCard
        title={`CAMPAIGNS LEDGER (${meta?.totalCount ?? filteredRows.length})`}
        subtitle="Click any campaign row to inspect budget progress and linked segment targets."
        icon={<Bell className="w-[18px] h-[18px]" strokeWidth={2} />}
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
          onRowClick={(row) => setDetailCampaign(row)}
          resultLabel="campaigns"
          pageSizeOptions={[25, 50]}
        />
        {meta && meta.totalPages > 1 && (
          <Pagination
            currentPage={meta.currentPage}
            totalPages={meta.totalPages}
            pageSize={meta.pageSize}
            totalCount={meta.totalCount}
            onPageChange={setPage}
          />
        )}
      </SectionCard>

      <CampaignFormModal
        isOpen={formModalOpen}
        editingCampaign={editingCampaign}
        segments={segments}
        promotions={promotions}
        canEditTargets={isSuperAdmin}
        isPending={pending}
        onClose={() => {
          setFormModalOpen(false)
          setEditingCampaign(null)
        }}
        onSave={handleSaveCampaign}
      />

      <CampaignDetailsModal
        campaign={detailCampaign}
        canWrite={isSuperAdmin}
        onClose={() => setDetailCampaign(null)}
        onEdit={(camp) => {
          setEditingCampaign(camp)
          setFormModalOpen(true)
        }}
      />

      <ConfirmationModal
        isOpen={Boolean(cancelTarget)}
        title="Cancel Campaign"
        itemName={cancelTarget?.name}
        description="Permanently cancel this campaign and stop all linked segment promotions from running."
        confirmText="Cancel Campaign"
        variant="danger"
        loading={update.isPending}
        onConfirm={() => {
          if (cancelTarget) applyStatus(cancelTarget, 'CANCELLED')
        }}
        onCancel={() => setCancelTarget(null)}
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

export default CampaignsListPage
