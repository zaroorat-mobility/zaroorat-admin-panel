import React, { useMemo, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Edit2,
  Eye,
  Image as ImageIcon,
  Layers,
  Plus,
  Sparkles,
  ToggleLeft,
  ToggleRight,
  Trash2,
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
  type ExecutiveTabItem,
} from '@/shared/components/executive'
import { useAuthStore } from '@/store/auth.store'
import { hasPermission } from '@/infrastructure/permissions'
import {
  BANNER_PLACEMENTS,
  BannerDetailsModal,
  BannerFormModal,
  BannerImagePreview,
  PlacementPill,
  PromoActivePill,
  extractPromoApiError,
} from '../../components'
import {
  useActivateBanner,
  useBanners,
  useCampaigns,
  useCreateBanner,
  useDeactivateBanner,
  useDeleteBanner,
  useUpdateBanner,
} from '../../hooks'
import type { BannerInput, PromoBanner } from '../../types'

export const BannersListPage: React.FC = () => {
  const canWrite = hasPermission(useAuthStore((s) => s.user), 'campaigns:write')

  const [placementTab, setPlacementTab] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [lastUpdated, setLastUpdated] = useState(() => formatExecutiveTimestamp())

  const [formModalOpen, setFormModalOpen] = useState(false)
  const [editingBanner, setEditingBanner] = useState<PromoBanner | null>(null)
  const [detailBanner, setDetailBanner] = useState<PromoBanner | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<PromoBanner | null>(null)
  const [errorNotice, setErrorNotice] = useState<string | null>(null)
  const [successNotice, setSuccessNotice] = useState<{ title: string; message: string } | null>(
    null,
  )

  const { data, isLoading, isFetching, isError, refetch } = useBanners({
    page,
    limit: 25,
    ...(placementTab !== 'all' ? { placement: placementTab } : {}),
  })
  const { data: campaigns } = useCampaigns({ limit: 100 })
  const create = useCreateBanner()
  const update = useUpdateBanner()
  const activate = useActivateBanner()
  const deactivate = useDeactivateBanner()
  const remove = useDeleteBanner()

  const rows = data?.data ?? []
  const meta = data?.meta
  const campaignCodeById = useMemo(
    () => new Map((campaigns?.data ?? []).map((c) => [c.id, c.code])),
    [campaigns?.data],
  )

  const handleRefresh = async () => {
    await refetch()
    setLastUpdated(formatExecutiveTimestamp())
  }

  const activeCount = useMemo(() => rows.filter((r) => r.isActive).length, [rows])
  const linkedCampaignCount = useMemo(() => rows.filter((r) => Boolean(r.campaignId)).length, [rows])
  const distinctPlacements = useMemo(
    () => new Set(rows.map((r) => r.placement)).size,
    [rows],
  )

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return rows.filter((r) => {
      if (placementTab !== 'all' && r.placement !== placementTab) return false
      if (statusFilter === 'active' && !r.isActive) return false
      if (statusFilter === 'inactive' && r.isActive) return false
      if (q) {
        const hit =
          (r.title ?? '').toLowerCase().includes(q) ||
          (r.actionUrl ?? '').toLowerCase().includes(q) ||
          r.placement.toLowerCase().includes(q)
        if (!hit) return false
      }
      return true
    })
  }, [rows, placementTab, statusFilter, search])

  const handleSaveBanner = async (payload: BannerInput, editingId: string | null) => {
    const saved = editingId
      ? await update.mutateAsync({ id: editingId, updates: payload })
      : await create.mutateAsync(payload)
    setFormModalOpen(false)
    setEditingBanner(null)
    setSuccessNotice({
      title: editingId ? 'Banner Updated' : 'Banner Created',
      message: `Promo banner "${saved.title || saved.placement}" is saved cleanly.`,
    })
    void handleRefresh()
  }

  const handleToggleBanner = (row: PromoBanner) => {
    const callbacks = {
      onSuccess: () => {
        setSuccessNotice({
          title: row.isActive ? 'Banner Deactivated' : 'Banner Activated',
          message: `Banner "${row.title || row.placement}" is now ${row.isActive ? 'inactive' : 'active'}.`,
        })
        void handleRefresh()
      },
      onError: (err: unknown) => {
        setErrorNotice(extractPromoApiError(err, 'Could not update banner status.'))
      },
    }
    if (row.isActive) deactivate.mutate(row.id, callbacks)
    else activate.mutate(row.id, callbacks)
  }

  const handleConfirmDelete = () => {
    if (!deleteTarget) return
    const target = deleteTarget
    remove.mutate(target.id, {
      onSuccess: () => {
        setDeleteTarget(null)
        setSuccessNotice({
          title: 'Banner Deleted',
          message: `Promo banner "${target.title || target.placement}" was deleted.`,
        })
        void handleRefresh()
      },
      onError: (err: unknown) => {
        setDeleteTarget(null)
        setErrorNotice(extractPromoApiError(err, 'Could not delete banner.'))
      },
    })
  }

  const columns: DataTableColumn<PromoBanner>[] = [
    {
      key: 'imageFileId',
      label: 'Preview',
      align: 'left',
      render: (val: string) => <BannerImagePreview fileId={val} />,
    },
    {
      key: 'title',
      label: 'Banner Details',
      sortable: true,
      align: 'left',
      render: (val: string | null, row) => (
        <div className="text-left">
          <p className="font-bold text-xs text-[#1F2B6D] dark:text-white">
            {val || 'Untitled Banner'}
          </p>
          {row.actionUrl && (
            <p className="text-[11px] font-mono text-slate-500 truncate max-w-[180px]">
              {row.actionUrl}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'placement',
      label: 'Placement',
      align: 'center',
      render: (val: string) => <PlacementPill placement={val} />,
    },
    {
      key: 'campaignId',
      label: 'Campaign',
      align: 'left',
      render: (val: string | null) => (
        <span className="font-mono text-xs text-slate-600 dark:text-slate-300">
          {val ? campaignCodeById.get(val) ?? val.slice(0, 8) : 'Standalone'}
        </span>
      ),
    },
    {
      key: 'priority',
      label: 'Priority',
      sortable: true,
      align: 'center',
      render: (val: number) => (
        <span className="font-mono font-bold text-xs text-[#1F2B6D] dark:text-white">{val}</span>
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
      key: 'isActive',
      label: 'Status',
      align: 'center',
      render: (val: boolean) => <PromoActivePill isActive={val} />,
    },
    {
      key: 'id',
      label: 'Actions',
      align: 'right',
      render: (_: string, row) => {
        const dropActions: DropdownAction[] = [
          {
            label: 'Inspect Creative',
            icon: <Eye className="h-3.5 w-3.5" />,
            onClick: () => setDetailBanner(row),
          },
        ]
        if (canWrite) {
          dropActions.push({
            label: 'Edit Banner',
            icon: <Edit2 className="h-3.5 w-3.5" />,
            onClick: () => {
              setEditingBanner(row)
              setFormModalOpen(true)
            },
          })
          dropActions.push({
            label: row.isActive ? 'Deactivate' : 'Activate',
            icon: row.isActive ? (
              <ToggleLeft className="h-3.5 w-3.5" />
            ) : (
              <ToggleRight className="h-3.5 w-3.5" />
            ),
            onClick: () => handleToggleBanner(row),
          })
          dropActions.push({
            label: 'Delete Banner',
            icon: <Trash2 className="h-3.5 w-3.5 text-rose-500" />,
            onClick: () => setDeleteTarget(row),
            variant: 'danger',
          })
        }

        return (
          <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setDetailBanner(row)}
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
    { id: 'all', label: 'All Placements', icon: ImageIcon },
    ...BANNER_PLACEMENTS.map((p) => ({
      id: p,
      label: p,
    })),
  ]

  const hasFilters = Boolean(search.trim() || statusFilter !== 'all')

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
        title="In-App Promo Banners"
        description="Manage promotional artwork, screen placements, sort priority, and campaign links."
        lastUpdated={lastUpdated}
        onRefresh={() => void handleRefresh()}
        isRefreshing={isFetching}
        actions={
          canWrite ? (
            <button
              type="button"
              onClick={() => {
                setEditingBanner(null)
                setFormModalOpen(true)
              }}
              className={EXECUTIVE_PRIMARY_BTN_CLASS}
            >
              <Plus className="w-4 h-4" />
              <span>New Banner</span>
            </button>
          ) : undefined
        }
      />

      <InfoCardGrid cols={4} className="gap-3.5 w-full min-w-0">
        <InfoCard
          label="Total Banners"
          value={rows.length}
          icon={ImageIcon}
          variant="blue"
          loading={isLoading}
          subtitle="Uploaded promo creatives"
        />
        <InfoCard
          label="Active Creatives"
          value={activeCount}
          icon={CheckCircle2}
          variant="blue"
          loading={isLoading}
          subtitle="Live in mobile slots"
        />
        <InfoCard
          label="Placements Covered"
          value={distinctPlacements}
          icon={Layers}
          variant="blue"
          loading={isLoading}
          subtitle="Active surface slots"
        />
        <InfoCard
          label="Campaign-Linked"
          value={linkedCampaignCount}
          icon={Sparkles}
          variant="blue"
          loading={isLoading}
          subtitle="Tied to growth campaigns"
        />
      </InfoCardGrid>

      <PillTabs
        tabs={tabs}
        activeTab={placementTab}
        onChange={(id) => {
          setPlacementTab(id)
          setPage(1)
        }}
      />

      <ExecutiveFilterBar
        hasActiveFilters={hasFilters}
        onReset={() => {
          setStatusFilter('all')
          setSearch('')
          setPage(1)
        }}
      >
        <ExecutiveFilterSelect
          label="Banner Status"
          value={statusFilter}
          onChange={(v) => setStatusFilter(v as 'all' | 'active' | 'inactive')}
          options={[
            { value: 'all', label: 'All Statuses' },
            { value: 'active', label: 'Active Only' },
            { value: 'inactive', label: 'Inactive Only' },
          ]}
          className="lg:col-span-4"
        />
        <ExecutiveSearchInput
          label="Search Banners"
          value={search}
          onChange={setSearch}
          placeholder="Search title, placement slot, or deep link URL..."
          className="lg:col-span-8"
        />
      </ExecutiveFilterBar>

      <SectionCard
        title={`PROMO BANNERS (${meta?.totalCount ?? filteredRows.length})`}
        subtitle="Click any row to preview uploaded artwork and inspect deep link targets."
        icon={<ImageIcon className="w-[18px] h-[18px]" strokeWidth={2} />}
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
          onRowClick={(row) => setDetailBanner(row)}
          resultLabel="banners"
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

      <BannerFormModal
        isOpen={formModalOpen}
        editingBanner={editingBanner}
        campaigns={campaigns?.data ?? []}
        isPending={create.isPending || update.isPending}
        onClose={() => {
          setFormModalOpen(false)
          setEditingBanner(null)
        }}
        onSave={handleSaveBanner}
      />

      <BannerDetailsModal
        banner={detailBanner}
        campaignCode={
          detailBanner?.campaignId ? campaignCodeById.get(detailBanner.campaignId) : null
        }
        canWrite={canWrite}
        onClose={() => setDetailBanner(null)}
        onEdit={(b) => {
          setEditingBanner(b)
          setFormModalOpen(true)
        }}
      />

      <ConfirmationModal
        isOpen={Boolean(deleteTarget)}
        title="Delete Promo Banner"
        itemName={deleteTarget?.title || deleteTarget?.placement}
        description="Permanently delete this creative banner from all in-app placements?"
        confirmText="Delete Banner"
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

export default BannersListPage
