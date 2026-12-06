import React, { useMemo, useState } from 'react'
import { Clock, Eye, Globe, Layers, RefreshCw, ShieldAlert, ShieldCheck, Users } from 'lucide-react'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { InfoCard, InfoCardGrid } from '@/shared/components/InfoCard'
import {
  DetailsModal,
  ExecutiveDetailsKpiCard,
  ExecutiveFilterBar,
  ExecutiveFilterSelect,
  ExecutiveSearchInput,
  SectionCard,
  SpecList,
  SpecRow,
  StatusPill,
  EXECUTIVE_OUTLINE_BTN_CLASS,
} from '@/shared/components/executive'
import { cn } from '@/shared/utils'
import {
  formatPlatformTimestamp,
  InlineSegmentFilter,
  PlatformPaginationFooter,
  SecurityActionPill,
  type InlineSegmentOption,
} from '../../components'
import { usePlatformPageActions } from '../../layout/platform-page-context'
import { useSecurityEvents } from '../hooks'
import type { SecurityEvent } from '../types'

const ACTION_OPTIONS = [
  'all',
  'CREATE',
  'UPDATE',
  'DELETE',
  'LOGIN',
  'LOGOUT',
  'EXPORT',
  'APPROVE',
  'REJECT',
] as const

type QuickActionChip = 'all' | 'LOGIN' | 'CREATE' | 'UPDATE' | 'DELETE'

const QUICK_CHIPS: InlineSegmentOption<QuickActionChip>[] = [
  { id: 'all', label: 'All' },
  { id: 'LOGIN', label: 'Logins', dotTone: 'blue' },
  { id: 'CREATE', label: 'Creates', dotTone: 'emerald' },
  { id: 'UPDATE', label: 'Updates', dotTone: 'blue' },
  { id: 'DELETE', label: 'Deletes', dotTone: 'rose' },
]

export const SecurityEventsPage: React.FC = () => {
  const [page, setPage] = useState(1)
  const [action, setAction] = useState<string>('all')
  const [search, setSearch] = useState('')
  const [detailEvent, setDetailEvent] = useState<SecurityEvent | null>(null)
  const limit = 20

  const { data, isLoading, isError, refetch, isFetching } = useSecurityEvents({
    page,
    limit,
    ...(action !== 'all' ? { action } : {}),
  })

  const events = useMemo(() => data?.data ?? [], [data?.data])
  const meta = data?.meta
  const totalPages = meta ? Math.max(1, Math.ceil(meta.total / limit)) : 1

  usePlatformPageActions(
    useMemo(
      () => (
        <button
          type="button"
          onClick={() => void refetch()}
          disabled={isFetching}
          className={EXECUTIVE_OUTLINE_BTN_CLASS}
        >
          <RefreshCw
            className={cn(
              'w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400',
              isFetching && 'animate-spin',
            )}
          />
          <span>Refresh</span>
        </button>
      ),
      [isFetching, refetch],
    ),
  )

  const writeCount = useMemo(
    () => events.filter((e) => ['CREATE', 'UPDATE', 'DELETE'].includes(e.action)).length,
    [events],
  )
  const destructiveCount = useMemo(
    () => events.filter((e) => ['DELETE', 'REJECT'].includes(e.action)).length,
    [events],
  )
  const distinctEntities = useMemo(
    () => new Set(events.map((e) => e.entityType).filter(Boolean)).size,
    [events],
  )

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return events
    return events.filter(
      (e) =>
        e.action.toLowerCase().includes(q) ||
        (e.entityType ?? '').toLowerCase().includes(q) ||
        (e.entityId ?? '').toLowerCase().includes(q) ||
        (e.actorId ?? '').toLowerCase().includes(q) ||
        (e.summary ?? '').toLowerCase().includes(q) ||
        (e.ipAddress ?? '').toLowerCase().includes(q),
    )
  }, [events, search])

  const columns: DataTableColumn<SecurityEvent>[] = useMemo(
    () => [
      {
        key: 'createdAt',
        label: 'Timestamp',
        align: 'left',
        render: (val: string) => (
          <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
            {formatPlatformTimestamp(val)}
          </span>
        ),
      },
      {
        key: 'action',
        label: 'Action',
        align: 'center',
        render: (val: string) => <SecurityActionPill action={val} />,
      },
      {
        key: 'actorId',
        label: 'Actor',
        align: 'left',
        render: (val: string | null) => (
          <span className="font-mono text-xs font-semibold text-[#1F2B6D] dark:text-blue-400">
            {val ? `${val.slice(0, 8)}…` : 'System'}
          </span>
        ),
      },
      {
        key: 'entityType',
        label: 'Entity',
        align: 'left',
        render: (_val: string | null, row) => (
          <div className="space-y-1 text-left">
            {row.entityType && <StatusPill label={row.entityType} tone="slate" showDot={false} />}
            {row.entityId && (
              <p className="text-[10.5px] font-mono text-slate-400 block">
                {row.entityId.slice(0, 12)}…
              </p>
            )}
          </div>
        ),
      },
      {
        key: 'summary',
        label: 'Summary & Source IP',
        align: 'left',
        render: (val: string | null, row) => (
          <div className="max-w-md text-left">
            <p className="text-xs text-slate-700 dark:text-slate-200 line-clamp-2">{val || '—'}</p>
            {row.ipAddress && (
              <p className="text-[10.5px] font-mono text-slate-400 mt-0.5">{row.ipAddress}</p>
            )}
          </div>
        ),
      },
      {
        key: 'id',
        label: 'Details',
        align: 'right',
        render: (_val: string, row) => (
          <div className="flex items-center justify-end" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setDetailEvent(row)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[#1F2B6D] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition shadow-2xs cursor-pointer"
            >
              <Eye className="w-3 h-3" />
              <span>View</span>
            </button>
          </div>
        ),
      },
    ],
    [],
  )

  const hasFilters = Boolean(search.trim() || action !== 'all')
  const quickValue: QuickActionChip = QUICK_CHIPS.some((c) => c.id === action)
    ? (action as QuickActionChip)
    : 'all'

  return (
    <div className="space-y-4">
      <InfoCardGrid cols={4} className="gap-3.5 w-full min-w-0">
        <InfoCard
          label="Total Events"
          value={meta?.total ?? events.length}
          icon={ShieldCheck}
          variant="blue"
          loading={isLoading}
          subtitle={action === 'all' ? 'All action categories' : `Filtered: ${action}`}
        />
        <InfoCard
          label="Mutations on Page"
          value={writeCount}
          icon={Layers}
          variant="indigo"
          loading={isLoading}
          subtitle="CREATE, UPDATE, or DELETE"
        />
        <InfoCard
          label="Deletes / Rejects"
          value={destructiveCount}
          icon={ShieldAlert}
          variant={destructiveCount > 0 ? 'amber' : 'green'}
          loading={isLoading}
          subtitle={destructiveCount > 0 ? 'High-privilege changes' : 'No destructive actions'}
        />
        <InfoCard
          label="Entity Types"
          value={distinctEntities}
          icon={Users}
          variant="blue"
          loading={isLoading}
          subtitle={`Page ${page} of ${totalPages} · ${limit}/page`}
        />
      </InfoCardGrid>

      <ExecutiveFilterBar
        hasActiveFilters={hasFilters}
        onReset={() => {
          setSearch('')
          setAction('all')
          setPage(1)
        }}
      >
        <ExecutiveSearchInput
          label="Search Events"
          value={search}
          onChange={setSearch}
          placeholder="Search summary, actor UUID, entity, or IP..."
          className="lg:col-span-8"
        />
        <ExecutiveFilterSelect
          label="Action Filter"
          value={action}
          onChange={(val) => {
            setAction(val)
            setPage(1)
          }}
          options={ACTION_OPTIONS.map((opt) => ({
            value: opt,
            label: opt === 'all' ? 'All actions' : opt,
          }))}
          className="lg:col-span-4"
        />
      </ExecutiveFilterBar>

      <SectionCard
        title={`Security Events (${meta?.total ?? filteredEvents.length})`}
        subtitle="Click any security event to inspect complete actor IDs, entity references, and source IP"
        icon={<ShieldCheck className="w-4 h-4" />}
        hideDividers
        className="rounded-2xl"
        headerRight={
          <InlineSegmentFilter
            options={QUICK_CHIPS}
            value={quickValue}
            onChange={(next) => {
              setAction(next)
              setPage(1)
            }}
          />
        }
        bodyClassName="p-0"
        footer={
          meta && meta.total > limit ? (
            <PlatformPaginationFooter
              page={page}
              totalPages={totalPages}
              totalItems={meta.total}
              itemLabel="events"
              isFetching={isFetching}
              onPrevious={() => setPage((p) => Math.max(1, p - 1))}
              onNext={() => setPage((p) => Math.min(totalPages, p + 1))}
            />
          ) : undefined
        }
      >
        <DataTable
          columns={columns}
          data={filteredEvents}
          isLoading={isLoading}
          isError={isError}
          onRetry={() => void refetch()}
          onRowClick={(row) => setDetailEvent(row)}
          hideToolbar
          hidePagination
          compact
          resultLabel="events"
          emptyState={{
            title: 'No security events found',
            description: hasFilters
              ? 'No events match the selected action or search filter.'
              : 'Security events will appear here.',
          }}
        />
      </SectionCard>

      <DetailsModal
        isOpen={Boolean(detailEvent)}
        onClose={() => setDetailEvent(null)}
        badge={<ShieldCheck className="w-4 h-4" />}
        title={`Security Event · ${detailEvent?.action || ''}`}
        subtitle={
          detailEvent ? `Recorded ${formatPlatformTimestamp(detailEvent.createdAt)}` : undefined
        }
        statusBadges={
          detailEvent
            ? [
                {
                  label: detailEvent.action,
                  tone:
                    detailEvent.action === 'DELETE' || detailEvent.action === 'REJECT'
                      ? 'rose'
                      : detailEvent.action === 'CREATE' || detailEvent.action === 'APPROVE'
                        ? 'emerald'
                        : 'blue',
                },
                ...(detailEvent.entityType
                  ? [{ label: detailEvent.entityType, tone: 'slate' as const }]
                  : []),
              ]
            : []
        }
      >
        {detailEvent && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <ExecutiveDetailsKpiCard
                highlighted
                mono={false}
                icon={<ShieldCheck className="w-3.5 h-3.5" />}
                label="Action"
                value={detailEvent.action}
              />
              <ExecutiveDetailsKpiCard
                mono={false}
                icon={<Globe className="w-3.5 h-3.5" />}
                label="IP Address"
                value={detailEvent.ipAddress || '—'}
              />
              <ExecutiveDetailsKpiCard
                mono={false}
                icon={<Clock className="w-3.5 h-3.5" />}
                label="Timestamp"
                value={formatPlatformTimestamp(detailEvent.createdAt)}
              />
            </div>

            <SpecList>
              <SpecRow label="Event ID" value={detailEvent.id} valueClassName="font-mono text-[11px]" />
              <SpecRow
                label="Actor ID"
                value={detailEvent.actorId || 'System'}
                valueClassName="font-mono text-[11px]"
              />
              <SpecRow label="Entity Type" value={detailEvent.entityType || '—'} />
              <SpecRow label="Entity ID" value={detailEvent.entityId || '—'} valueClassName="font-mono text-[11px]" />
              <SpecRow label="Summary" value={detailEvent.summary || '—'} highlight />
            </SpecList>
          </>
        )}
      </DetailsModal>
    </div>
  )
}

export default SecurityEventsPage
