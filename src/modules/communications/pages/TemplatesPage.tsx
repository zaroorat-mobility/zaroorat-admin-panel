import React, { useMemo, useState } from 'react'
import { CheckCircle2, Edit2, FileText, Hash, Mail, Plus } from 'lucide-react'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { InfoCard, InfoCardGrid } from '@/shared/components/InfoCard'
import { SuccessModal } from '@/shared/components/SuccessModal'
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
  ActiveStatusPill,
  ChannelPill,
  TemplateDetailsModal,
  TemplateFormModal,
} from '../components'
import { useCreateTemplate, useTemplates, useUpdateTemplate } from '../hooks'
import type { NotificationChannel, NotificationTemplate, TemplateInput } from '../types'

const CHANNELS: NotificationChannel[] = ['PUSH', 'SMS', 'EMAIL', 'IN_APP', 'WHATSAPP']

export const TemplatesPage: React.FC = () => {
  const canWrite = hasPermission(useAuthStore((s) => s.user), 'communications:write')
  const [channelFilter, setChannelFilter] = useState<NotificationChannel | 'all'>('all')
  const [activeFilter, setActiveFilter] = useState<'all' | 'true' | 'false'>('all')
  const [search, setSearch] = useState('')
  const [lastUpdated, setLastUpdated] = useState(() => formatExecutiveTimestamp())

  const [formModalOpen, setFormModalOpen] = useState(false)
  const [editingTemplate, setEditingTemplate] = useState<NotificationTemplate | null>(null)
  const [detailTemplate, setDetailTemplate] = useState<NotificationTemplate | null>(null)
  const [successNotice, setSuccessNotice] = useState<{ title: string; message: string } | null>(
    null,
  )

  const { data, isLoading, isFetching, isError, refetch } = useTemplates({
    limit: 50,
    channel: channelFilter === 'all' ? undefined : channelFilter,
    isActive: activeFilter,
  })
  const create = useCreateTemplate()
  const update = useUpdateTemplate()

  const apiRows = data?.data ?? []

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return apiRows
    return apiRows.filter(
      (r) =>
        r.eventKey.toLowerCase().includes(q) ||
        (r.subject ?? '').toLowerCase().includes(q) ||
        r.body.toLowerCase().includes(q),
    )
  }, [apiRows, search])

  const activeCount = apiRows.filter((r) => r.isActive).length
  const pushSmsCount = apiRows.filter((r) => r.channel === 'PUSH' || r.channel === 'SMS').length
  const otherChannelCount = apiRows.filter((r) =>
    ['EMAIL', 'IN_APP', 'WHATSAPP'].includes(r.channel),
  ).length

  const handleRefresh = async () => {
    await refetch()
    setLastUpdated(formatExecutiveTimestamp())
  }

  const openCreate = () => {
    setEditingTemplate(null)
    setFormModalOpen(true)
  }

  const openEdit = (row: NotificationTemplate) => {
    setEditingTemplate(row)
    setFormModalOpen(true)
  }

  const handleSaveTemplate = async (payload: TemplateInput, editingId: string | null) => {
    if (editingId) {
      await update.mutateAsync({ id: editingId, updates: payload })
      setFormModalOpen(false)
      setSuccessNotice({
        title: 'Template Updated',
        message: `Template "${payload.eventKey}" (${payload.channel}) has been updated.`,
      })
    } else {
      await create.mutateAsync(payload)
      setFormModalOpen(false)
      setSuccessNotice({
        title: 'Template Created',
        message: `Template "${payload.eventKey}" (${payload.channel}) is now saved in your catalog.`,
      })
    }
    void handleRefresh()
  }

  const hasFilters = Boolean(search.trim() || activeFilter !== 'all' || channelFilter !== 'all')
  const handleReset = () => {
    setSearch('')
    setActiveFilter('all')
    setChannelFilter('all')
  }

  const tabs: ExecutiveTabItem[] = [
    { id: 'all', label: 'All Channels' },
    ...CHANNELS.map((ch) => ({ id: ch, label: ch.replace('_', ' ') })),
  ]

  const columns: DataTableColumn<NotificationTemplate>[] = [
    {
      key: 'eventKey',
      label: 'Event Key',
      sortable: true,
      align: 'left',
      render: (val: string) => (
        <span className="font-mono font-bold text-[#1F2B6D] dark:text-blue-400 text-xs">
          {val}
        </span>
      ),
    },
    {
      key: 'channel',
      label: 'Channel',
      align: 'center',
      render: (val: NotificationChannel) => <ChannelPill channel={val} />,
    },
    {
      key: 'body',
      label: 'Template Body',
      align: 'left',
      render: (val: string, row) => (
        <div className="max-w-xs text-left">
          {row.subject && (
            <p className="text-[11px] font-bold text-slate-800 dark:text-slate-200 truncate">
              {row.subject}
            </p>
          )}
          <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">{val}</p>
        </div>
      ),
    },
    {
      key: 'variables',
      label: 'Variables',
      align: 'left',
      render: (_: unknown, row) =>
        row.variables.length ? (
          <span className="text-[11px] font-mono text-slate-600 dark:text-slate-300">
            {row.variables.join(', ')}
          </span>
        ) : (
          <span className="text-slate-400">—</span>
        ),
    },
    {
      key: 'isActive',
      label: 'Status',
      align: 'center',
      render: (val: boolean) => <ActiveStatusPill isActive={val} />,
    },
    {
      key: 'updatedAt',
      label: 'Updated',
      sortable: true,
      align: 'center',
      render: (val: string) => (
        <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">
          {new Date(val).toLocaleString('en-IN')}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'center',
      render: (_: unknown, row: NotificationTemplate) => (
        <div
          className="flex items-center justify-center gap-1.5"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => setDetailTemplate(row)}
            className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[#1F2B6D] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition shadow-2xs cursor-pointer"
          >
            View
          </button>
          {canWrite && (
            <button
              type="button"
              onClick={() => openEdit(row)}
              className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition shadow-2xs inline-flex items-center gap-1 cursor-pointer"
            >
              <Edit2 className="h-3 w-3" />
              <span>Edit</span>
            </button>
          )}
        </div>
      ),
    },
  ]

  return (
    <PageWrapper className={EXECUTIVE_PAGE_WRAPPER_CLASS}>
      <ExecutivePageHeader
        title="Notification Templates"
        description="Manage multi-channel notification templates keyed by event identifiers and dynamic variables."
        lastUpdated={lastUpdated}
        onRefresh={() => void handleRefresh()}
        isRefreshing={isFetching}
        actions={
          canWrite ? (
            <button type="button" onClick={openCreate} className={EXECUTIVE_PRIMARY_BTN_CLASS}>
              <Plus className="w-4 h-4" />
              <span>New Template</span>
            </button>
          ) : undefined
        }
      />

      <InfoCardGrid cols={4} className="gap-3.5 w-full min-w-0">
        <InfoCard
          label="Total Templates"
          value={apiRows.length}
          icon={FileText}
          variant="blue"
          loading={isLoading}
          subtitle="Matching current filter"
        />
        <InfoCard
          label="Active Templates"
          value={activeCount}
          icon={CheckCircle2}
          variant="green"
          loading={isLoading}
          subtitle="Enabled for dispatch"
        />
        <InfoCard
          label="Push & SMS"
          value={pushSmsCount}
          icon={Hash}
          variant="blue"
          loading={isLoading}
          subtitle="Mobile instant channels"
        />
        <InfoCard
          label="Email / WhatsApp / In-App"
          value={otherChannelCount}
          icon={Mail}
          variant="amber"
          loading={isLoading}
          subtitle="Rich notification channels"
        />
      </InfoCardGrid>

      <PillTabs
        tabs={tabs}
        activeTab={channelFilter}
        onChange={(id) => setChannelFilter(id as NotificationChannel | 'all')}
      />

      <ExecutiveFilterBar hasActiveFilters={hasFilters} onReset={handleReset}>
        <ExecutiveFilterSelect
          label="Template Status"
          value={activeFilter}
          onChange={(v) => setActiveFilter(v as 'all' | 'true' | 'false')}
          options={[
            { value: 'all', label: 'All Statuses' },
            { value: 'true', label: 'Active Only' },
            { value: 'false', label: 'Inactive Only' },
          ]}
          className="lg:col-span-4"
        />
        <ExecutiveSearchInput
          label="Search Templates"
          value={search}
          onChange={setSearch}
          placeholder="Search event key, subject, or message body..."
          className="lg:col-span-8"
        />
      </ExecutiveFilterBar>

      <SectionCard
        title={`NOTIFICATION TEMPLATES (${filteredRows.length})`}
        subtitle="Click any row to inspect template variables and preview copy."
        icon={<FileText className="w-[18px] h-[18px]" strokeWidth={2} />}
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
          onRowClick={(row) => setDetailTemplate(row)}
          resultLabel="templates"
          pageSizeOptions={[5, 10, 25, 50]}
        />
      </SectionCard>

      <TemplateFormModal
        isOpen={formModalOpen}
        initialTemplate={editingTemplate}
        isPending={create.isPending || update.isPending}
        onClose={() => setFormModalOpen(false)}
        onSubmit={handleSaveTemplate}
      />

      <TemplateDetailsModal
        template={detailTemplate}
        canWrite={canWrite}
        onClose={() => setDetailTemplate(null)}
        onEdit={openEdit}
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

export default TemplatesPage
