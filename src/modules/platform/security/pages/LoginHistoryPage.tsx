import React, { useMemo, useState } from 'react'
import { CheckCircle2, Clock, Eye, Globe, KeyRound, Monitor, RefreshCw, Users } from 'lucide-react'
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
  type InlineSegmentOption,
} from '../../components'
import { usePlatformPageActions } from '../../layout/platform-page-context'
import { useLoginHistory } from '../hooks'
import type { LoginHistoryEntry } from '../types'

type SessionStateFilter = 'all' | 'active' | 'ended'

export const LoginHistoryPage: React.FC = () => {
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [methodFilter, setMethodFilter] = useState<string>('all')
  const [stateFilter, setStateFilter] = useState<SessionStateFilter>('all')
  const [detailEntry, setDetailEntry] = useState<LoginHistoryEntry | null>(null)
  const limit = 20

  const { data, isLoading, isError, refetch, isFetching } = useLoginHistory({ page, limit })

  const entries = useMemo(() => data?.data ?? [], [data?.data])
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

  const activeCount = useMemo(() => entries.filter((e) => e.active).length, [entries])
  const endedCount = entries.length - activeCount
  const methodOptions = useMemo(() => {
    const methods = Array.from(new Set(entries.map((e) => e.loginMethod || 'password')))
    return [
      { value: 'all', label: 'All methods' },
      ...methods.map((m) => ({ value: m, label: m })),
    ]
  }, [entries])

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase()
    return entries.filter((e) => {
      if (stateFilter === 'active' && !e.active) return false
      if (stateFilter === 'ended' && e.active) return false
      if (methodFilter !== 'all' && (e.loginMethod || 'password') !== methodFilter) return false
      if (!q) return true
      return (
        (e.userEmail ?? '').toLowerCase().includes(q) ||
        e.userId.toLowerCase().includes(q) ||
        (e.ipAddress ?? '').toLowerCase().includes(q) ||
        (e.loginMethod ?? 'password').toLowerCase().includes(q)
      )
    })
  }, [entries, stateFilter, methodFilter, search])

  const columns: DataTableColumn<LoginHistoryEntry>[] = useMemo(
    () => [
      {
        key: 'userEmail',
        label: 'Administrator',
        align: 'left',
        render: (_val: string | null, row) => (
          <div className="text-left">
            <p className="font-bold text-xs text-[#1F2B6D] dark:text-white">
              {row.userEmail || row.userId}
            </p>
            <p className="text-[10.5px] font-mono text-slate-400">{row.userId.slice(0, 8)}…</p>
          </div>
        ),
      },
      {
        key: 'loginMethod',
        label: 'Auth Method',
        align: 'center',
        render: (val: string | null) => (
          <StatusPill label={val || 'password'} tone="blue" showDot={false} />
        ),
      },
      {
        key: 'ipAddress',
        label: 'IP Address',
        align: 'left',
        render: (val: string | null) => (
          <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-200">
            {val || '—'}
          </span>
        ),
      },
      {
        key: 'createdAt',
        label: 'Login Time',
        align: 'left',
        render: (val: string) => (
          <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
            {formatPlatformTimestamp(val)}
          </span>
        ),
      },
      {
        key: 'active',
        label: 'Session',
        align: 'center',
        render: (val: boolean) => (
          <StatusPill label={val ? 'Active' : 'Ended'} tone={val ? 'emerald' : 'slate'} />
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
              onClick={() => setDetailEntry(row)}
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

  const stateSegments: InlineSegmentOption<SessionStateFilter>[] = [
    { id: 'all', label: 'All', count: entries.length },
    { id: 'active', label: 'Active', count: activeCount, dotTone: 'emerald' },
    { id: 'ended', label: 'Ended', count: endedCount },
  ]
  const hasFilters = Boolean(search.trim() || methodFilter !== 'all' || stateFilter !== 'all')

  return (
    <div className="space-y-4">
      <InfoCardGrid cols={4} className="gap-3.5 w-full min-w-0">
        <InfoCard
          label="Total Login Events"
          value={meta?.total ?? entries.length}
          icon={Users}
          variant="blue"
          loading={isLoading}
          subtitle={`Page ${page} of ${totalPages}`}
        />
        <InfoCard
          label="Active on Page"
          value={activeCount}
          icon={CheckCircle2}
          variant={activeCount > 0 ? 'green' : 'blue'}
          loading={isLoading}
          subtitle="Currently open sessions"
        />
        <InfoCard
          label="Ended on Page"
          value={endedCount}
          icon={Clock}
          variant="slate"
          loading={isLoading}
          subtitle="Expired or signed out"
        />
        <InfoCard
          label="Auth Methods"
          value={Math.max(0, methodOptions.length - 1)}
          icon={KeyRound}
          variant="indigo"
          loading={isLoading}
          subtitle="Unique sign-in channels"
        />
      </InfoCardGrid>

      <ExecutiveFilterBar
        hasActiveFilters={hasFilters}
        onReset={() => {
          setSearch('')
          setMethodFilter('all')
          setStateFilter('all')
        }}
      >
        <ExecutiveSearchInput
          label="Search History"
          value={search}
          onChange={setSearch}
          placeholder="Search admin email, user ID, IP address, or method..."
          className="lg:col-span-8"
        />
        <ExecutiveFilterSelect
          label="Auth Method"
          value={methodFilter}
          onChange={setMethodFilter}
          options={methodOptions}
          className="lg:col-span-4"
        />
      </ExecutiveFilterBar>

      <SectionCard
        title={`Authentication History (${meta?.total ?? filteredEntries.length})`}
        subtitle="Click any authentication record to view device user agent and revocation timestamps"
        icon={<Clock className="w-4 h-4" />}
        hideDividers
        className="rounded-2xl"
        headerRight={
          <InlineSegmentFilter
            options={stateSegments}
            value={stateFilter}
            onChange={(next) => setStateFilter(next)}
          />
        }
        bodyClassName="p-0"
        footer={
          meta && meta.total > limit ? (
            <PlatformPaginationFooter
              page={page}
              totalPages={totalPages}
              totalItems={meta.total}
              itemLabel="logins"
              isFetching={isFetching}
              onPrevious={() => setPage((p) => Math.max(1, p - 1))}
              onNext={() => setPage((p) => Math.min(totalPages, p + 1))}
            />
          ) : undefined
        }
      >
        <DataTable
          columns={columns}
          data={filteredEntries}
          isLoading={isLoading}
          isError={isError}
          onRetry={() => void refetch()}
          onRowClick={(row) => setDetailEntry(row)}
          hideToolbar
          hidePagination
          compact
          resultLabel="logins"
          emptyState={{
            title: 'No login history recorded',
            description: hasFilters
              ? 'No login events match your filter criteria on this page.'
              : 'Admin login records will appear here.',
          }}
        />
      </SectionCard>

      <DetailsModal
        isOpen={Boolean(detailEntry)}
        onClose={() => setDetailEntry(null)}
        badge={<KeyRound className="w-4 h-4" />}
        title={detailEntry?.userEmail || detailEntry?.userId || 'Login Record'}
        subtitle={detailEntry ? `Signed in ${formatPlatformTimestamp(detailEntry.createdAt)}` : undefined}
        statusBadges={
          detailEntry
            ? [
                {
                  label: detailEntry.active ? 'Active Session' : 'Ended',
                  tone: detailEntry.active ? 'emerald' : 'slate',
                },
                {
                  label: detailEntry.loginMethod || 'password',
                  tone: 'blue',
                },
              ]
            : []
        }
      >
        {detailEntry && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <ExecutiveDetailsKpiCard
                highlighted
                mono={false}
                icon={<KeyRound className="w-3.5 h-3.5" />}
                label="Method"
                value={detailEntry.loginMethod || 'password'}
              />
              <ExecutiveDetailsKpiCard
                mono={false}
                icon={<Globe className="w-3.5 h-3.5" />}
                label="IP Address"
                value={detailEntry.ipAddress || 'Unknown'}
              />
              <ExecutiveDetailsKpiCard
                mono={false}
                icon={<Clock className="w-3.5 h-3.5" />}
                label="Signed In"
                value={formatPlatformTimestamp(detailEntry.createdAt)}
              />
            </div>

            <SpecList>
              <SpecRow label="Entry ID" value={detailEntry.id} valueClassName="font-mono text-[11px]" />
              <SpecRow label="User ID" value={detailEntry.userId} valueClassName="font-mono text-[11px]" />
              <SpecRow
                label="Revoked At"
                value={detailEntry.revokedAt ? formatPlatformTimestamp(detailEntry.revokedAt) : '—'}
              />
              <SpecRow
                icon={<Monitor className="w-3.5 h-3.5" />}
                label="User Agent"
                value={detailEntry.userAgent || '—'}
                valueClassName="text-[11px] font-normal"
              />
            </SpecList>
          </>
        )}
      </DetailsModal>
    </div>
  )
}

export default LoginHistoryPage
