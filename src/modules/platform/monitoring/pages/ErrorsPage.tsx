import React, { useMemo, useState } from 'react'
import { AlertCircle, Clock, Eye, FileWarning, Layers, RefreshCw, ShieldAlert } from 'lucide-react'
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
  JsonPayloadViewer,
  SeverityStatusPill,
  type InlineSegmentOption,
} from '../../components'
import { usePlatformPageActions } from '../../layout/platform-page-context'
import { useMonitoringErrors } from '../hooks'
import type { StoredErrorEvent } from '../types'

type SeverityTab = 'all' | 'error' | 'warn'

export const ErrorsPage: React.FC = () => {
  const [limit, setLimit] = useState(50)
  const [severityFilter, setSeverityFilter] = useState<SeverityTab>('all')
  const [search, setSearch] = useState('')
  const [selectedError, setSelectedError] = useState<StoredErrorEvent | null>(null)

  const { data = [], isLoading, isError, refetch, isFetching } = useMonitoringErrors(limit)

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

  const errorCount = useMemo(() => data.filter((e) => e.severity === 'error').length, [data])
  const warnCount = useMemo(() => data.filter((e) => e.severity === 'warn').length, [data])
  const distinctSources = useMemo(() => new Set(data.map((e) => e.source)).size, [data])

  const filteredErrors = useMemo(() => {
    const q = search.trim().toLowerCase()
    return data.filter((e) => {
      if (severityFilter !== 'all' && e.severity !== severityFilter) return false
      if (q) {
        const hit =
          e.source.toLowerCase().includes(q) ||
          e.message.toLowerCase().includes(q)
        if (!hit) return false
      }
      return true
    })
  }, [data, severityFilter, search])

  const columns: DataTableColumn<StoredErrorEvent>[] = useMemo(
    () => [
      {
        key: 'occurredAt',
        label: 'Occurred At',
        sortable: true,
        align: 'left',
        render: (val: string) => (
          <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
            {formatPlatformTimestamp(val)}
          </span>
        ),
      },
      {
        key: 'severity',
        label: 'Severity',
        align: 'center',
        render: (val: string) => <SeverityStatusPill severity={val} />,
      },
      {
        key: 'source',
        label: 'Source',
        sortable: true,
        align: 'left',
        render: (val: string) => (
          <span className="font-mono font-bold text-xs text-[#1F2B6D] dark:text-blue-400">
            {val}
          </span>
        ),
      },
      {
        key: 'message',
        label: 'Error Message',
        align: 'left',
        render: (val: string, row) => {
          const metaCount = row.metadata ? Object.keys(row.metadata).length : 0
          return (
            <div className="max-w-lg space-y-1 text-left">
              <span className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 block">
                {val}
              </span>
              {metaCount > 0 && (
                <StatusPill
                  label={`${metaCount} metadata ${metaCount === 1 ? 'field' : 'fields'}`}
                  tone="slate"
                  showDot={false}
                />
              )}
            </div>
          )
        },
      },
      {
        key: 'id',
        label: 'Details',
        align: 'right',
        render: (_: string, row) => (
          <div className="flex items-center justify-end" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setSelectedError(row)}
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

  const segmentOptions: InlineSegmentOption<SeverityTab>[] = [
    { id: 'all', label: 'All Events', count: data.length },
    { id: 'error', label: 'Errors', count: errorCount, dotTone: 'rose' },
    { id: 'warn', label: 'Warnings', count: warnCount, dotTone: 'amber' },
  ]

  const hasFilters = Boolean(search.trim() || severityFilter !== 'all' || limit !== 50)

  return (
    <div className="space-y-4">
      <InfoCardGrid cols={4} className="gap-3.5 w-full min-w-0">
        <InfoCard
          label="Captured Events"
          value={data.length}
          icon={FileWarning}
          variant="blue"
          loading={isLoading}
          subtitle={`Fetch limit: ${limit} rows`}
        />
        <InfoCard
          label="Errors"
          value={errorCount}
          icon={ShieldAlert}
          variant={errorCount > 0 ? 'red' : 'green'}
          loading={isLoading}
          subtitle={errorCount > 0 ? 'Runtime & outbox exceptions' : 'No hard runtime errors'}
        />
        <InfoCard
          label="Warnings"
          value={warnCount}
          icon={AlertCircle}
          variant={warnCount > 0 ? 'amber' : 'blue'}
          loading={isLoading}
          subtitle="Non-fatal warnings"
        />
        <InfoCard
          label="Distinct Sources"
          value={distinctSources}
          icon={Layers}
          variant="indigo"
          loading={isLoading}
          subtitle="Unique reporting modules"
        />
      </InfoCardGrid>

      <ExecutiveFilterBar
        hasActiveFilters={hasFilters}
        onReset={() => {
          setSearch('')
          setSeverityFilter('all')
          setLimit(50)
        }}
      >
        <ExecutiveSearchInput
          label="Search"
          value={search}
          onChange={setSearch}
          placeholder="Search error message or source..."
          className="lg:col-span-9"
        />
        <ExecutiveFilterSelect
          label="Fetch Limit"
          value={String(limit)}
          onChange={(v) => setLimit(Number(v))}
          options={[
            { value: '25', label: '25 rows' },
            { value: '50', label: '50 rows' },
            { value: '100', label: '100 rows' },
            { value: '200', label: '200 rows' },
          ]}
          className="lg:col-span-3"
        />
      </ExecutiveFilterBar>

      <SectionCard
        title={`Error Events (${filteredErrors.length})`}
        subtitle="Click any error record to inspect message details and diagnostic metadata"
        icon={<FileWarning className="w-4 h-4" />}
        hideDividers
        className="rounded-2xl"
        headerRight={
          <InlineSegmentFilter
            options={segmentOptions}
            value={severityFilter}
            onChange={(next) => setSeverityFilter(next)}
          />
        }
        bodyClassName="p-0"
      >
        <DataTable
          columns={columns}
          data={filteredErrors}
          isLoading={isLoading}
          isError={isError}
          onRetry={() => void refetch()}
          onRowClick={(row) => setSelectedError(row)}
          hideToolbar
          compact
          resultLabel="errors"
          emptyState={{
            title: 'No error events captured',
            description: hasFilters
              ? 'No events match your severity or search filters.'
              : 'Application runtime and outbox errors will appear here.',
          }}
        />
      </SectionCard>

      <DetailsModal
        isOpen={Boolean(selectedError)}
        onClose={() => setSelectedError(null)}
        badge={<FileWarning className="w-4 h-4" />}
        title={selectedError?.source || 'Error Details'}
        subtitle={
          selectedError
            ? `Occurred ${formatPlatformTimestamp(selectedError.occurredAt)}`
            : undefined
        }
        statusBadges={
          selectedError
            ? [
                {
                  label: selectedError.severity.toUpperCase(),
                  tone: selectedError.severity === 'error' ? 'rose' : 'amber',
                },
              ]
            : []
        }
      >
        {selectedError && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <ExecutiveDetailsKpiCard
                highlighted
                mono={false}
                icon={<Layers className="w-3.5 h-3.5" />}
                label="Source"
                value={selectedError.source}
              />
              <ExecutiveDetailsKpiCard
                mono={false}
                icon={<ShieldAlert className="w-3.5 h-3.5" />}
                label="Severity"
                value={selectedError.severity.toUpperCase()}
              />
              <ExecutiveDetailsKpiCard
                mono={false}
                icon={<Clock className="w-3.5 h-3.5" />}
                label="Occurred"
                value={formatPlatformTimestamp(selectedError.occurredAt)}
              />
            </div>

            <SpecList>
              <SpecRow label="Event ID" value={selectedError.id} valueClassName="font-mono text-[11px]" />
              <SpecRow label="Message" value={selectedError.message} highlight />
            </SpecList>

            {selectedError.metadata && Object.keys(selectedError.metadata).length > 0 && (
              <JsonPayloadViewer
                title="Metadata Payload"
                data={selectedError.metadata}
              />
            )}
          </>
        )}
      </DetailsModal>
    </div>
  )
}

export default ErrorsPage
