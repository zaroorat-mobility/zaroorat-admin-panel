import React, { useMemo, useState } from 'react'
import {
  CheckCircle2,
  Clock,
  Eye,
  Globe,
  KeyRound,
  LogOut,
  Monitor,
  RefreshCw,
  ShieldCheck,
  ShieldOff,
  Users,
} from 'lucide-react'
import { ConfirmationModal } from '@/shared/components/ConfirmationModal'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { InfoCard, InfoCardGrid } from '@/shared/components/InfoCard'
import { SuccessModal } from '@/shared/components/SuccessModal'
import { useToast } from '@/shared/context/toast'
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
import { hasPermission } from '@/infrastructure/permissions'
import { useAuthStore } from '@/store/auth.store'
import { cn } from '@/shared/utils'
import {
  formatPlatformTimestamp,
  InlineSegmentFilter,
  PlatformPaginationFooter,
  type InlineSegmentOption,
} from '../../components'
import { usePlatformPageActions } from '../../layout/platform-page-context'
import { useForceLogoutAll, useRevokeSession, useSecuritySessions } from '../hooks'
import type { AdminSession } from '../types'

type SessionScope = 'active' | 'all'
type MfaFilter = 'all' | 'verified' | 'unverified'

export const SessionsPage: React.FC = () => {
  const { error } = useToast()
  const { user } = useAuthStore()
  const canWrite = hasPermission(user, 'security:write')
  const [page, setPage] = useState(1)
  const [activeOnly, setActiveOnly] = useState(true)
  const [mfaFilter, setMfaFilter] = useState<MfaFilter>('all')
  const [search, setSearch] = useState('')
  const [detailSession, setDetailSession] = useState<AdminSession | null>(null)
  const [revokeTarget, setRevokeTarget] = useState<AdminSession | null>(null)
  const [forceLogoutOpen, setForceLogoutOpen] = useState(false)
  const [successNotice, setSuccessNotice] = useState<{ title: string; message: string } | null>(
    null,
  )
  const limit = 20

  const { data, isLoading, isError, refetch, isFetching } = useSecuritySessions({
    page,
    limit,
    activeOnly: activeOnly ? 'true' : 'false',
  })
  const revokeMutation = useRevokeSession()
  const forceLogoutMutation = useForceLogoutAll()

  const sessions = useMemo(() => data?.data ?? [], [data?.data])
  const meta = data?.meta

  usePlatformPageActions(
    useMemo(
      () => (
        <div className="flex items-center gap-2">
          {canWrite && (
            <button
              type="button"
              disabled={forceLogoutMutation.isPending}
              onClick={() => setForceLogoutOpen(true)}
              className="px-3.5 py-2 rounded-[10px] border border-rose-200 dark:border-rose-900/60 bg-white dark:bg-slate-900 shadow-2xs text-xs font-semibold text-rose-600 dark:text-rose-400 inline-flex items-center gap-1.5 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition cursor-pointer disabled:opacity-50"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Force Logout All</span>
            </button>
          )}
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
        </div>
      ),
      [canWrite, forceLogoutMutation.isPending, isFetching, refetch],
    ),
  )

  const activeCount = useMemo(() => sessions.filter((s) => s.active).length, [sessions])
  const mfaCount = useMemo(() => sessions.filter((s) => s.mfaVerified).length, [sessions])

  const filteredSessions = useMemo(() => {
    const q = search.trim().toLowerCase()
    return sessions.filter((s) => {
      if (mfaFilter === 'verified' && !s.mfaVerified) return false
      if (mfaFilter === 'unverified' && s.mfaVerified) return false
      if (!q) return true
      return (
        (s.userEmail ?? '').toLowerCase().includes(q) ||
        (s.userPhone ?? '').toLowerCase().includes(q) ||
        s.userId.toLowerCase().includes(q) ||
        (s.ipAddress ?? '').toLowerCase().includes(q)
      )
    })
  }, [sessions, mfaFilter, search])

  const handleConfirmRevoke = () => {
    if (!revokeTarget) return
    const target = revokeTarget
    revokeMutation.mutate(target.id, {
      onSuccess: () => {
        setRevokeTarget(null)
        setSuccessNotice({
          title: 'Session Revoked',
          message: `Session for ${target.userEmail || target.userPhone || target.userId} has been terminated.`,
        })
      },
      onError: (err) => {
        setRevokeTarget(null)
        error(
          'Revoke Failed',
          err instanceof Error ? err.message : 'Unable to revoke session. Please try again.',
        )
      },
    })
  }

  const handleConfirmForceLogout = () => {
    forceLogoutMutation.mutate(undefined, {
      onSuccess: () => {
        setForceLogoutOpen(false)
        setSuccessNotice({
          title: 'All Sessions Terminated',
          message: 'All active admin panel sessions have been logged out.',
        })
      },
      onError: (err) => {
        setForceLogoutOpen(false)
        error(
          'Force Logout Failed',
          err instanceof Error
            ? err.message
            : 'Unable to terminate all sessions. Please try again.',
        )
      },
    })
  }

  const columns: DataTableColumn<AdminSession>[] = useMemo(
    () => [
      {
        key: 'userEmail',
        label: 'Administrator',
        align: 'left',
        render: (_val: string | null, row) => (
          <div className="text-left">
            <p className="font-bold text-xs text-[#1F2B6D] dark:text-white">
              {row.userEmail || row.userPhone || row.userId}
            </p>
            <p className="text-[10.5px] font-mono text-slate-400">{row.userId.slice(0, 8)}…</p>
          </div>
        ),
      },
      {
        key: 'ipAddress',
        label: 'IP & Device',
        align: 'left',
        render: (_val: string | null, row) => (
          <div className="text-left">
            <p className="text-xs font-mono font-semibold text-slate-700 dark:text-slate-200">
              {row.ipAddress || '—'}
            </p>
            <p className="text-[11px] text-slate-400 truncate max-w-[220px]">
              {row.userAgent || '—'}
            </p>
          </div>
        ),
      },
      {
        key: 'startedAt',
        label: 'Started At',
        align: 'left',
        render: (val: string) => (
          <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
            {formatPlatformTimestamp(val)}
          </span>
        ),
      },
      {
        key: 'active',
        label: 'Status',
        align: 'center',
        render: (val: boolean, row) => (
          <div className="flex items-center justify-center gap-1.5 flex-wrap">
            <StatusPill
              label={val ? 'Active' : 'Expired'}
              tone={val ? 'emerald' : 'slate'}
              pulse={val}
            />
            {row.mfaVerified && <StatusPill label="MFA" tone="blue" showDot={false} />}
          </div>
        ),
      },
      {
        key: 'id',
        label: 'Actions',
        align: 'right',
        render: (_val: string, row) => (
          <div
            className="flex items-center justify-end gap-1.5"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setDetailSession(row)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[#1F2B6D] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition shadow-2xs cursor-pointer"
            >
              <Eye className="w-3 h-3" />
              <span>View</span>
            </button>
            {canWrite && row.active && (
              <button
                type="button"
                disabled={revokeMutation.isPending}
                onClick={() => setRevokeTarget(row)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-rose-600 dark:text-rose-400 hover:bg-rose-100 transition shadow-2xs cursor-pointer"
              >
                <ShieldOff className="w-3 h-3" />
                <span>Revoke</span>
              </button>
            )}
          </div>
        ),
      },
    ],
    [canWrite, revokeMutation.isPending],
  )

  const totalPages = meta ? Math.max(1, Math.ceil(meta.total / limit)) : 1
  const scopeOptions: InlineSegmentOption<SessionScope>[] = [
    { id: 'active', label: 'Active Only', dotTone: 'emerald' },
    { id: 'all', label: 'All Sessions' },
  ]
  const hasFilters = Boolean(search.trim() || mfaFilter !== 'all')

  return (
    <div className="space-y-4">
      <InfoCardGrid cols={4} className="gap-3.5 w-full min-w-0">
        <InfoCard
          label="Total Matching"
          value={meta?.total ?? sessions.length}
          icon={Users}
          variant="blue"
          loading={isLoading}
          subtitle={activeOnly ? 'Active sessions filter' : 'Includes expired/revoked'}
        />
        <InfoCard
          label="Active on Page"
          value={activeCount}
          icon={CheckCircle2}
          variant={activeCount > 0 ? 'green' : 'blue'}
          loading={isLoading}
          subtitle={`Out of ${sessions.length} loaded`}
        />
        <InfoCard
          label="MFA Verified"
          value={mfaCount}
          icon={KeyRound}
          variant={mfaCount === sessions.length && sessions.length > 0 ? 'green' : 'indigo'}
          loading={isLoading}
          subtitle="Authenticated with MFA"
        />
        <InfoCard
          label="Server Page"
          value={`${page} / ${totalPages}`}
          icon={Clock}
          variant="blue"
          loading={isLoading}
          subtitle={`${limit} rows per page`}
        />
      </InfoCardGrid>

      <ExecutiveFilterBar
        hasActiveFilters={hasFilters}
        onReset={() => {
          setSearch('')
          setMfaFilter('all')
        }}
      >
        <ExecutiveSearchInput
          label="Search Sessions"
          value={search}
          onChange={setSearch}
          placeholder="Search admin email, phone, user ID, or IP address..."
          className="lg:col-span-8"
        />
        <ExecutiveFilterSelect
          label="MFA Filter"
          value={mfaFilter}
          onChange={(v) => setMfaFilter(v as MfaFilter)}
          options={[
            { value: 'all', label: 'All MFA states' },
            { value: 'verified', label: 'MFA Verified only' },
            { value: 'unverified', label: 'Unverified MFA' },
          ]}
          className="lg:col-span-4"
        />
      </ExecutiveFilterBar>

      <SectionCard
        title={`Admin Sessions (${meta?.total ?? filteredSessions.length})`}
        subtitle="Click any session to inspect IP address, user agent, MFA status, and token expiry"
        icon={<ShieldCheck className="w-4 h-4" />}
        hideDividers
        className="rounded-2xl"
        headerRight={
          <InlineSegmentFilter
            options={scopeOptions}
            value={activeOnly ? 'active' : 'all'}
            onChange={(id) => {
              setActiveOnly(id === 'active')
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
              itemLabel="sessions"
              isFetching={isFetching}
              onPrevious={() => setPage((p) => Math.max(1, p - 1))}
              onNext={() => setPage((p) => Math.min(totalPages, p + 1))}
            />
          ) : undefined
        }
      >
        <DataTable
          columns={columns}
          data={filteredSessions}
          isLoading={isLoading}
          isError={isError}
          onRetry={() => void refetch()}
          onRowClick={(row) => setDetailSession(row)}
          hideToolbar
          hidePagination
          compact
          resultLabel="sessions"
          emptyState={{
            title: 'No sessions found',
            description: hasFilters
              ? 'No sessions match your search or MFA filter on this page.'
              : 'No admin sessions match the selected state.',
          }}
        />
      </SectionCard>

      <DetailsModal
        isOpen={Boolean(detailSession) && !revokeTarget}
        onClose={() => setDetailSession(null)}
        badge={<ShieldCheck className="w-4 h-4" />}
        title={
          detailSession?.userEmail || detailSession?.userPhone || detailSession?.userId || 'Session'
        }
        subtitle={
          detailSession ? `Started ${formatPlatformTimestamp(detailSession.startedAt)}` : undefined
        }
        statusBadges={
          detailSession
            ? [
                {
                  label: detailSession.active ? 'Active' : 'Expired',
                  tone: detailSession.active ? 'emerald' : 'slate',
                },
                {
                  label: detailSession.mfaVerified ? 'MFA Verified' : 'No MFA',
                  tone: detailSession.mfaVerified ? 'blue' : 'amber',
                },
              ]
            : []
        }
        footerActions={
          canWrite && detailSession?.active ? (
            <button
              type="button"
              onClick={() => {
                const target = detailSession
                setDetailSession(null)
                setRevokeTarget(target)
              }}
              className="px-4 py-2 rounded-[10px] bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm transition cursor-pointer"
            >
              <ShieldOff className="w-3.5 h-3.5" />
              <span>Revoke Session</span>
            </button>
          ) : undefined
        }
      >
        {detailSession && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <ExecutiveDetailsKpiCard
                highlighted
                mono={false}
                icon={<Globe className="w-3.5 h-3.5" />}
                label="IP Address"
                value={detailSession.ipAddress || 'Unknown'}
              />
              <ExecutiveDetailsKpiCard
                mono={false}
                icon={<KeyRound className="w-3.5 h-3.5" />}
                label="MFA Status"
                value={detailSession.mfaVerified ? 'Verified' : 'Unverified'}
              />
              <ExecutiveDetailsKpiCard
                mono={false}
                icon={<Clock className="w-3.5 h-3.5" />}
                label="Expires At"
                value={formatPlatformTimestamp(detailSession.expiresAt)}
              />
            </div>

            <SpecList>
              <SpecRow label="Session ID" value={detailSession.id} valueClassName="font-mono text-[11px]" />
              <SpecRow label="User ID" value={detailSession.userId} valueClassName="font-mono text-[11px]" />
              <SpecRow label="Started" value={formatPlatformTimestamp(detailSession.startedAt)} />
              <SpecRow
                label="Revoked At"
                value={detailSession.revokedAt ? formatPlatformTimestamp(detailSession.revokedAt) : '—'}
              />
              <SpecRow
                icon={<Monitor className="w-3.5 h-3.5" />}
                label="User Agent"
                value={detailSession.userAgent || '—'}
                valueClassName="text-[11px] font-normal"
              />
            </SpecList>
          </>
        )}
      </DetailsModal>

      <ConfirmationModal
        isOpen={Boolean(revokeTarget)}
        title="Revoke Admin Session?"
        description="The administrator will be signed out from this device immediately."
        itemName={
          revokeTarget
            ? `${revokeTarget.userEmail || revokeTarget.userPhone || revokeTarget.userId} (${revokeTarget.ipAddress || 'unknown IP'})`
            : undefined
        }
        confirmText="Revoke Session"
        variant="danger"
        loading={revokeMutation.isPending}
        onConfirm={handleConfirmRevoke}
        onCancel={() => setRevokeTarget(null)}
      />

      <ConfirmationModal
        isOpen={forceLogoutOpen}
        title="Force Logout All Admin Sessions?"
        description="This immediately invalidates all active staff sessions across the entire admin panel, including your own session."
        confirmText="Force Logout All"
        variant="danger"
        loading={forceLogoutMutation.isPending}
        onConfirm={handleConfirmForceLogout}
        onCancel={() => setForceLogoutOpen(false)}
      />

      <SuccessModal
        isOpen={Boolean(successNotice)}
        onClose={() => setSuccessNotice(null)}
        title={successNotice?.title}
        message={successNotice?.message}
        primaryButtonText="Done"
      />
    </div>
  )
}

export default SessionsPage
