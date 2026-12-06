import React, { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  AlertCircle,
  CheckCircle2,
  Edit2,
  Eye,
  Layers,
  Plus,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { ConfirmationModal } from '@/shared/components/ConfirmationModal'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { InfoCard, InfoCardGrid } from '@/shared/components/InfoCard'
import { Pagination } from '@/shared/components/Pagination'
import { SuccessModal } from '@/shared/components/SuccessModal'
import { ActionDropdown, type DropdownAction } from '@/modules/driver-management/components/ActionDropdown'
import { api, API_ENDPOINTS } from '@/infrastructure/api'
import {
  ExecutiveFilterBar,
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
import { useAuthStore } from '@/store/auth.store'
import { hasPermission, hasRole } from '@/infrastructure/permissions'
import {
  SegmentDetailsModal,
  SegmentFormModal,
  extractPromoApiError,
  formatSegmentRulesSummary,
  type MultiCheckOption,
} from '../../components'
import {
  useCities,
  useCreateSegment,
  useDeleteSegment,
  useSegments,
  useUpdateSegment,
} from '../../hooks'
import type { AudienceSegment, SegmentInput } from '../../types'

type SegmentTab = 'all' | 'dynamic' | 'static'

export const SegmentsListPage: React.FC = () => {
  const user = useAuthStore((s) => s.user)
  const canWrite = hasPermission(user, 'campaigns:write')
  const isSuperAdmin = hasRole(user, ['system_admin'])

  const [activeTab, setActiveTab] = useState<SegmentTab>('all')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [lastUpdated, setLastUpdated] = useState(() => formatExecutiveTimestamp())

  const [formModalOpen, setFormModalOpen] = useState(false)
  const [editingSegment, setEditingSegment] = useState<AudienceSegment | null>(null)
  const [detailSegment, setDetailSegment] = useState<AudienceSegment | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<AudienceSegment | null>(null)
  const [errorNotice, setErrorNotice] = useState<string | null>(null)
  const [successNotice, setSuccessNotice] = useState<{ title: string; message: string } | null>(
    null,
  )

  const { data, isLoading, isFetching, isError, refetch } = useSegments({
    page,
    limit: 25,
    ...(search.trim() ? { search: search.trim() } : {}),
  })
  const { data: cities } = useCities()
  const { data: vehicleTypes } = useQuery({
    queryKey: ['vehicle-types'],
    queryFn: async () => {
      const res = await api.get<{ data: Array<{ id: string; code: string; name: string }> }>(
        API_ENDPOINTS.vehicleTypes.list,
      )
      return res.data.data
    },
  })

  const create = useCreateSegment()
  const update = useUpdateSegment()
  const remove = useDeleteSegment()

  const rows = data?.data ?? []
  const meta = data?.meta

  const handleRefresh = async () => {
    await refetch()
    setLastUpdated(formatExecutiveTimestamp())
  }

  const dynamicCount = useMemo(() => rows.filter((r) => r.isDynamic).length, [rows])
  const staticCount = rows.length - dynamicCount
  const rideLimitedCount = useMemo(
    () => rows.filter((r) => Boolean(r.rules?.maxEligibleRides ?? r.rules?.firstRideOnly)).length,
    [rows],
  )
  const totalReach = useMemo(
    () => rows.reduce((s, r) => s + (r.estimatedSize ?? 0), 0),
    [rows],
  )

  const cityOptions: MultiCheckOption[] = useMemo(
    () =>
      (cities ?? [])
        .filter((c) => c.code !== 'GLOBAL')
        .map((c) => ({
          value: c.code,
          label: c.code,
          hint: c.state ? `${c.name} · ${c.state}` : c.name,
        })),
    [cities],
  )

  const vehicleOptions: MultiCheckOption[] = useMemo(
    () =>
      (vehicleTypes ?? []).map((vt) => ({
        value: vt.id,
        label: vt.code,
        hint: vt.name,
      })),
    [vehicleTypes],
  )

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return rows.filter((r) => {
      if (activeTab === 'dynamic' && !r.isDynamic) return false
      if (activeTab === 'static' && r.isDynamic) return false
      if (q) {
        const hit =
          r.code.toLowerCase().includes(q) ||
          r.name.toLowerCase().includes(q) ||
          (r.description ?? '').toLowerCase().includes(q)
        if (!hit) return false
      }
      return true
    })
  }, [rows, activeTab, search])

  const handleSaveSegment = async (payload: SegmentInput, editingId: string | null) => {
    const saved = editingId
      ? await update.mutateAsync({ id: editingId, updates: payload })
      : await create.mutateAsync(payload)
    setFormModalOpen(false)
    setEditingSegment(null)
    setSuccessNotice({
      title: editingId ? 'Segment Updated' : 'Audience Segment Created',
      message: `Segment "${saved.name}" (${saved.code}) has been saved cleanly.`,
    })
    void handleRefresh()
  }

  const handleConfirmDelete = () => {
    if (!deleteTarget) return
    const target = deleteTarget
    setErrorNotice(null)
    remove.mutate(target.id, {
      onSuccess: () => {
        setDeleteTarget(null)
        setSuccessNotice({
          title: 'Segment Deleted',
          message: `Audience segment "${target.name}" (${target.code}) was removed.`,
        })
        void handleRefresh()
      },
      onError: (err: unknown) => {
        setDeleteTarget(null)
        setErrorNotice(extractPromoApiError(err, 'Could not delete audience segment.'))
      },
    })
  }

  const columns: DataTableColumn<AudienceSegment>[] = [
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
      label: 'Segment Name',
      sortable: true,
      align: 'left',
      render: (val: string, row) => (
        <div className="max-w-xs text-left">
          <p className="font-bold text-xs text-[#1F2B6D] dark:text-white truncate">{val}</p>
          {row.description && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
              {row.description}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'rules',
      label: 'Targeting Rules',
      align: 'left',
      render: (val: AudienceSegment['rules']) => (
        <span className="text-xs text-slate-600 dark:text-slate-300">
          {formatSegmentRulesSummary(val)}
        </span>
      ),
    },
    {
      key: 'estimatedSize',
      label: 'Est. Reach',
      sortable: true,
      align: 'right',
      render: (val: number | null) => (
        <span className="font-mono font-bold text-xs text-[#1F2B6D] dark:text-white">
          {val != null ? val.toLocaleString('en-IN') : 'Dynamic'}
        </span>
      ),
    },
    {
      key: 'isDynamic',
      label: 'Mode',
      align: 'center',
      render: (val: boolean) => (
        <StatusPill label={val ? 'Dynamic' : 'Static'} tone={val ? 'blue' : 'slate'} showDot={false} />
      ),
    },
    {
      key: 'id',
      label: 'Actions',
      align: 'right',
      render: (_: string, row) => {
        const dropActions: DropdownAction[] = [
          {
            label: 'Inspect Segment',
            icon: <Eye className="h-3.5 w-3.5" />,
            onClick: () => setDetailSegment(row),
          },
        ]
        if (isSuperAdmin) {
          dropActions.push({
            label: 'Edit Segment',
            icon: <Edit2 className="h-3.5 w-3.5" />,
            onClick: () => {
              setEditingSegment(row)
              setFormModalOpen(true)
            },
          })
          dropActions.push({
            label: 'Delete Segment',
            icon: <Trash2 className="h-3.5 w-3.5 text-rose-500" />,
            onClick: () => setDeleteTarget(row),
            variant: 'danger',
          })
        }

        return (
          <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setDetailSegment(row)}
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
    { id: 'all', label: 'All Segments', count: rows.length, icon: Users },
    { id: 'dynamic', label: 'Dynamic Rules', count: dynamicCount, icon: Layers },
    { id: 'static', label: 'Static Snapshots', count: staticCount, icon: CheckCircle2 },
  ]

  return (
    <PageWrapper className={EXECUTIVE_PAGE_WRAPPER_CLASS}>
      <ExecutivePageHeader
        title="Audience Segments"
        description="Define targeted rider cohorts by operating city, vehicle class, and eligible ride limits."
        lastUpdated={lastUpdated}
        onRefresh={() => void handleRefresh()}
        isRefreshing={isFetching}
        actions={
          canWrite ? (
            <button
              type="button"
              onClick={() => {
                setEditingSegment(null)
                setFormModalOpen(true)
              }}
              className={EXECUTIVE_PRIMARY_BTN_CLASS}
            >
              <Plus className="w-4 h-4" />
              <span>New Segment</span>
            </button>
          ) : undefined
        }
      />

      <InfoCardGrid cols={4} className="gap-3.5 w-full min-w-0">
        <InfoCard
          label="Total Segments"
          value={rows.length}
          icon={Users}
          variant="blue"
          loading={isLoading}
          subtitle="Reusable targeting groups"
        />
        <InfoCard
          label="Dynamic Cohorts"
          value={dynamicCount}
          icon={Layers}
          variant="blue"
          loading={isLoading}
          subtitle="Evaluated live by rules"
        />
        <InfoCard
          label="Ride-Limited Segments"
          value={rideLimitedCount}
          icon={Sparkles}
          variant="blue"
          loading={isLoading}
          subtitle="Cohorts capped by trip count"
        />
        <InfoCard
          label="Estimated Total Reach"
          value={totalReach.toLocaleString('en-IN')}
          icon={CheckCircle2}
          variant="blue"
          loading={isLoading}
          subtitle="Combined estimated reach"
        />
      </InfoCardGrid>

      <PillTabs
        tabs={tabs}
        activeTab={activeTab}
        onChange={(id) => setActiveTab(id as SegmentTab)}
      />

      <ExecutiveFilterBar
        hasActiveFilters={Boolean(search.trim())}
        onReset={() => {
          setSearch('')
          setPage(1)
        }}
      >
        <ExecutiveSearchInput
          label="Search Segments"
          value={search}
          onChange={(val) => {
            setSearch(val)
            setPage(1)
          }}
          placeholder="Search segment code, name, or description..."
          className="lg:col-span-12"
        />
      </ExecutiveFilterBar>

      {errorNotice && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center justify-between gap-2"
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

      <SectionCard
        title={`AUDIENCE SEGMENTS (${meta?.totalCount ?? filteredRows.length})`}
        subtitle="Click any row to inspect city/vehicle rule predicates or modify targeting."
        icon={<Users className="w-[18px] h-[18px]" strokeWidth={2} />}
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
          onRowClick={(row) => setDetailSegment(row)}
          resultLabel="segments"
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

      <SegmentFormModal
        isOpen={formModalOpen}
        editingSegment={editingSegment}
        cityOptions={cityOptions}
        vehicleOptions={vehicleOptions}
        isPending={create.isPending || update.isPending}
        onClose={() => {
          setFormModalOpen(false)
          setEditingSegment(null)
        }}
        onSave={handleSaveSegment}
      />

      <SegmentDetailsModal
        segment={detailSegment}
        vehicleLabelMap={Object.fromEntries(
          (vehicleTypes ?? []).map((vt) => [vt.id, `${vt.code} — ${vt.name}`]),
        )}
        canWrite={isSuperAdmin}
        onClose={() => setDetailSegment(null)}
        onEdit={(seg) => {
          setEditingSegment(seg)
          setFormModalOpen(true)
        }}
      />

      <ConfirmationModal
        isOpen={Boolean(deleteTarget)}
        title="Delete Audience Segment"
        itemName={deleteTarget?.name}
        description="Permanently delete this segment? Campaigns referencing it will lose this targeting rule."
        confirmText="Delete Segment"
        variant="danger"
        loading={remove.isPending}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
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

export default SegmentsListPage
