import React, { useMemo, useState } from 'react'
import {
  CheckCircle2,
  Clock,
  Eye,
  History,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { InfoCard, InfoCardGrid } from '@/shared/components/InfoCard'
import { Button } from '@/shared/components/ui/Button'
import {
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
import {
  ReferralHistoryDetailsModal,
  ReferralHistoryStatusPill,
  RewardCreditStatusPill,
  SegmentTypeBadge,
} from '../../components'
import { useReferralHistory, useReferralPrograms, useReferralSegment } from '../../hooks'
import type { ReferralHistoryRow } from '../../types'
import { formatReferralDateTime } from '../../utils'

const STATUSES = [
  'all',
  'PENDING',
  'SIGNED_UP',
  'QUALIFIED',
  'REWARDED',
  'EXPIRED',
  'CANCELLED',
] as const

export const HistoryListPage: React.FC = () => {
  const segment = useReferralSegment()
  const [programId, setProgramId] = useState('')
  const [status, setStatus] = useState<string>('all')
  const [search, setSearch] = useState('')
  const [lastUpdated, setLastUpdated] = useState(() => formatExecutiveTimestamp())
  const [detailRow, setDetailRow] = useState<ReferralHistoryRow | null>(null)

  const { data: programs } = useReferralPrograms({ audience: segment.audience, limit: 100 })
  const { data, isLoading, isFetching, isError, refetch } = useReferralHistory({
    audience: segment.audience,
    limit: 50,
    ...(programId ? { programId } : {}),
    ...(status !== 'all' ? { status } : {}),
  })

  const programOptions = useMemo(() => programs?.data ?? [], [programs?.data])
  const rows = useMemo(() => data?.data ?? [], [data?.data])
  const refereeLabel = segment.segment === 'driver' ? 'New Driver' : 'New Rider'

  const handleRefresh = async () => {
    await refetch()
    setLastUpdated(formatExecutiveTimestamp())
  }

  const pendingOrSignedCount = useMemo(
    () =>
      rows.filter((r) => {
        const s = r.status.toUpperCase()
        return s === 'PENDING' || s === 'SIGNED_UP'
      }).length,
    [rows],
  )

  const qualifiedOrRewardedCount = useMemo(
    () =>
      rows.filter((r) => {
        const s = r.status.toUpperCase()
        return s === 'QUALIFIED' || s === 'REWARDED'
      }).length,
    [rows],
  )

  const totalRewardsAmount = useMemo(
    () =>
      rows.reduce(
        (sum, r) =>
          sum + (r.rewards ?? []).reduce((rs, rw) => rs + (Number(rw.amount) || 0), 0),
        0,
      ),
    [rows],
  )

  const totalQualifyingRides = useMemo(
    () => rows.reduce((sum, r) => sum + (r.qualifyingRides || 0), 0),
    [rows],
  )

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return rows
    return rows.filter(
      (r) =>
        (r.referralCode ?? '').toLowerCase().includes(q) ||
        r.programCode.toLowerCase().includes(q) ||
        (r.referrerPhone ?? '').toLowerCase().includes(q) ||
        (r.referrerEmail ?? '').toLowerCase().includes(q) ||
        (r.refereePhone ?? '').toLowerCase().includes(q) ||
        (r.refereeEmail ?? '').toLowerCase().includes(q),
    )
  }, [rows, search])

  const columns: DataTableColumn<ReferralHistoryRow>[] = useMemo(() => {
    const cols: DataTableColumn<ReferralHistoryRow>[] = [
      {
        key: 'createdAt',
        label: 'Recorded',
        sortable: true,
        align: 'left',
        render: (val: string) => (
          <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">
            {formatReferralDateTime(val)}
          </span>
        ),
      },
      {
        key: 'programCode',
        label: 'Program & Code',
        align: 'left',
        render: (val: string, row) => (
          <div className="flex items-center gap-2.5 text-left">
            <span className="w-7 h-7 rounded-lg bg-[#1F2B6D]/[0.07] dark:bg-slate-800 text-[#1F2B6D] dark:text-blue-400 flex items-center justify-center shrink-0">
              <History className="w-3.5 h-3.5" />
            </span>
            <div>
              <span className="font-mono font-bold text-[#1F2B6D] dark:text-blue-400 text-xs block">
                {row.referralCode || '—'}
              </span>
              <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                {val}
              </span>
            </div>
          </div>
        ),
      },
      {
        key: 'referrerPhone',
        label: 'Referrer',
        align: 'left',
        render: (_: string | null, row) => (
          <div className="text-xs text-left">
            <p className="font-semibold text-[#1F2B6D] dark:text-white">
              {row.referrerPhone || '—'}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[160px]">
              {row.referrerEmail || row.referrerId.slice(0, 8)}
            </p>
          </div>
        ),
      },
      {
        key: 'refereePhone',
        label: refereeLabel,
        align: 'left',
        render: (_: string | null, row) => (
          <div className="text-xs text-left">
            <p className="font-semibold text-slate-800 dark:text-slate-200">
              {row.refereePhone || '—'}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[160px]">
              {row.refereeEmail || (row.refereeId ? row.refereeId.slice(0, 8) : 'Pending signup')}
            </p>
          </div>
        ),
      },
      {
        key: 'qualifyingRides',
        label: 'Qualifying Trips',
        sortable: true,
        align: 'center',
        render: (val: number) => (
          <span className="font-mono font-bold text-xs text-[#1F2B6D] dark:text-white">
            {val}
          </span>
        ),
      },
      {
        key: 'status',
        label: 'Status',
        align: 'center',
        render: (val: string) => <ReferralHistoryStatusPill status={val} />,
      },
    ]

    if (segment.monetary) {
      cols.push({
        key: 'rewards',
        label: 'Wallet Payouts',
        align: 'left',
        render: (_: unknown, row) =>
          row.rewards?.length ? (
            <div className="space-y-1">
              {row.rewards.map((rew) => (
                <div key={rew.id} className="flex items-center gap-1.5 text-xs">
                  <span className="font-mono font-bold text-[#1F2B6D] dark:text-white">
                    ₹{rew.amount}
                  </span>
                  <RewardCreditStatusPill status={rew.status} />
                </div>
              ))}
            </div>
          ) : (
            <span className="text-xs text-slate-400">—</span>
          ),
      })
    }

    cols.push({
      key: 'id',
      label: 'Actions',
      align: 'right',
      render: (_: string, row) => (
        <div
          className="flex items-center justify-end"
          onClick={(e) => e.stopPropagation()}
        >
          <Button
            type="button"
            variant="outline"
            size="sm"
            icon={<Eye className="w-3.5 h-3.5" />}
            onClick={() => setDetailRow(row)}
          >
            View
          </Button>
        </div>
      ),
    })

    return cols
  }, [refereeLabel, segment.monetary])

  const tabs: ExecutiveTabItem[] = useMemo(
    () => [
      { id: 'all', label: 'All Activity', icon: History },
      { id: 'PENDING', label: 'Pending', icon: Clock },
      { id: 'SIGNED_UP', label: 'Signed Up', icon: UserCheck },
      { id: 'QUALIFIED', label: 'Qualified', icon: CheckCircle2 },
      { id: 'REWARDED', label: 'Rewarded', icon: Wallet },
    ],
    [],
  )

  const hasFilters = Boolean(search.trim() || programId || status !== 'all')

  return (
    <PageWrapper className={EXECUTIVE_PAGE_WRAPPER_CLASS}>
      <ExecutivePageHeader
        title={segment.historyTitle}
        description={segment.description.history}
        badge={<SegmentTypeBadge monetary={segment.monetary} />}
        lastUpdated={lastUpdated}
        onRefresh={() => void handleRefresh()}
        isRefreshing={isFetching}
      />

      <InfoCardGrid cols={4} className="gap-3.5 w-full min-w-0">
        <InfoCard
          label="Tracked Referrals"
          value={rows.length}
          icon={History}
          variant="blue"
          loading={isLoading}
          subtitle={status === 'all' ? 'Recent 50 records' : `Filtered: ${status.replace(/_/g, ' ')}`}
        />
        <InfoCard
          label="Pending & Signed Up"
          value={pendingOrSignedCount}
          icon={Clock}
          variant="blue"
          loading={isLoading}
          subtitle="Awaiting qualification"
        />
        <InfoCard
          label="Qualified & Rewarded"
          value={qualifiedOrRewardedCount}
          icon={CheckCircle2}
          variant="blue"
          loading={isLoading}
          subtitle="Criteria completed"
        />
        <InfoCard
          label={segment.monetary ? 'Wallet Rewards Credited' : 'Qualifying Trips'}
          value={segment.monetary ? `₹${totalRewardsAmount.toLocaleString('en-IN')}` : totalQualifyingRides}
          icon={segment.monetary ? Wallet : Users}
          variant="blue"
          loading={isLoading}
          subtitle={
            segment.monetary ? 'Sum of visible reward entries' : 'Total trips by referred riders'
          }
        />
      </InfoCardGrid>

      <PillTabs
        tabs={tabs}
        activeTab={tabs.some((t) => t.id === status) ? status : 'all'}
        onChange={setStatus}
      />

      <ExecutiveFilterBar
        hasActiveFilters={hasFilters}
        onReset={() => {
          setSearch('')
          setProgramId('')
          setStatus('all')
        }}
      >
        <ExecutiveSearchInput
          label="Search"
          value={search}
          onChange={setSearch}
          placeholder="Search code, program, referrer, or invitee phone/email..."
          className={programOptions.length > 0 ? 'lg:col-span-5' : 'lg:col-span-8'}
        />
        {programOptions.length > 0 && (
          <ExecutiveFilterSelect
            label="Program"
            value={programId}
            onChange={setProgramId}
            options={[
              { value: '', label: 'All programs' },
              ...programOptions.map((p) => ({
                value: p.id,
                label: p.name ? `${p.code} — ${p.name}` : p.code,
              })),
            ]}
            className="lg:col-span-4"
          />
        )}
        <ExecutiveFilterSelect
          label="Lifecycle Status"
          value={status}
          onChange={setStatus}
          options={STATUSES.map((s) => ({
            value: s,
            label: s === 'all' ? 'All statuses' : s.replace(/_/g, ' '),
          }))}
          className={programOptions.length > 0 ? 'lg:col-span-3' : 'lg:col-span-4'}
        />
      </ExecutiveFilterBar>

      <SectionCard
        title={`${segment.historyTitle} (${filteredRows.length})`}
        subtitle="Click any row to inspect lifecycle milestones and wallet reward payouts"
        icon={<History className="w-4 h-4" />}
      >
        <DataTable
          columns={columns}
          data={filteredRows}
          isLoading={isLoading}
          isError={isError}
          onRetry={() => void handleRefresh()}
          onRowClick={(row) => setDetailRow(row)}
          hideToolbar
          compact
          resultLabel="referrals"
          emptyState={{
            title: 'No referral activity found',
            description: hasFilters
              ? 'No referral records match the active status or search filters.'
              : `${segment.historyTitle} records will appear here once invites are used.`,
          }}
        />
      </SectionCard>

      <ReferralHistoryDetailsModal
        referral={detailRow}
        segment={segment}
        onClose={() => setDetailRow(null)}
      />
    </PageWrapper>
  )
}

export default HistoryListPage
