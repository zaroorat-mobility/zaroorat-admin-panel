import React, { useMemo, useState } from 'react'
import {
  Check,
  CheckCircle2,
  Copy,
  Edit2,
  Eye,
  Hash,
  Plus,
  Tag,
  ToggleLeft,
  ToggleRight,
} from 'lucide-react'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { Button } from '@/shared/components/ui/Button'
import { ConfirmationModal } from '@/shared/components/ConfirmationModal'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { InfoCard, InfoCardGrid } from '@/shared/components/InfoCard'
import { SuccessModal } from '@/shared/components/SuccessModal'
import {
  ActionDropdown,
  type DropdownAction,
} from '@/modules/driver-management/components/ActionDropdown'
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
import { hasPermission, hasRole } from '@/infrastructure/permissions'
import {
  CodeFormModal,
  ReferralActivePill,
  ReferralCodeDetailsModal,
  SegmentTypeBadge,
} from '../../components'
import {
  useActivateReferralCode,
  useDeactivateReferralCode,
  useReferralCodes,
  useReferralPrograms,
  useReferralSegment,
} from '../../hooks'
import type { ReferralCodeRow } from '../../types'
import { formatReferralDate } from '../../utils'

type CodeTab = 'all' | 'active' | 'inactive'

export const CodesListPage: React.FC = () => {
  const segment = useReferralSegment()
  const user = useAuthStore((s) => s.user)
  const canWrite = hasPermission(user, 'referrals:write')
  const isSuperAdmin = hasRole(user, ['system_admin'])

  const [activeTab, setActiveTab] = useState<CodeTab>('all')
  const [programId, setProgramId] = useState('')
  const [search, setSearch] = useState('')
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [lastUpdated, setLastUpdated] = useState(() => formatExecutiveTimestamp())

  const [detailRow, setDetailRow] = useState<ReferralCodeRow | null>(null)
  const [formModalOpen, setFormModalOpen] = useState(false)
  const [editingCode, setEditingCode] = useState<ReferralCodeRow | null>(null)
  const [toggleTarget, setToggleTarget] = useState<ReferralCodeRow | null>(null)
  const [successNotice, setSuccessNotice] = useState<{ title: string; message: string } | null>(
    null,
  )

  const { data: programs } = useReferralPrograms({ audience: segment.audience, limit: 100 })
  const { data, isLoading, isFetching, isError, refetch } = useReferralCodes({
    audience: segment.audience,
    limit: 50,
    ...(programId ? { programId } : {}),
  })
  const activate = useActivateReferralCode()
  const deactivate = useDeactivateReferralCode()

  const programOptions = useMemo(() => programs?.data ?? [], [programs?.data])
  const rows = useMemo(() => data?.data ?? [], [data?.data])

  const handleRefresh = async () => {
    await refetch()
    setLastUpdated(formatExecutiveTimestamp())
  }

  const handleCopy = (row: ReferralCodeRow) => {
    void navigator.clipboard?.writeText(row.code)
    setCopiedId(row.id)
    setTimeout(() => setCopiedId((curr) => (curr === row.id ? null : curr)), 1600)
  }

  const activeCount = useMemo(() => rows.filter((r) => r.isActive).length, [rows])
  const inactiveCount = rows.length - activeCount
  const totalUses = useMemo(() => rows.reduce((s, r) => s + r.usesCount, 0), [rows])
  const cappedCount = useMemo(() => rows.filter((r) => r.maxUses != null).length, [rows])

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return rows.filter((r) => {
      if (activeTab === 'active' && !r.isActive) return false
      if (activeTab === 'inactive' && r.isActive) return false
      if (q) {
        const hit =
          r.code.toLowerCase().includes(q) ||
          r.programCode.toLowerCase().includes(q) ||
          (r.userPhone ?? '').toLowerCase().includes(q) ||
          (r.userEmail ?? '').toLowerCase().includes(q) ||
          r.userId.toLowerCase().includes(q)
        if (!hit) return false
      }
      return true
    })
  }, [rows, activeTab, search])

  const handleConfirmToggle = () => {
    if (!toggleTarget) return
    const target = toggleTarget
    const callbacks = {
      onSuccess: () => {
        setToggleTarget(null)
        setSuccessNotice({
          title: target.isActive ? 'Referral Code Deactivated' : 'Referral Code Activated',
          message: `Invite code ${target.code} is now ${target.isActive ? 'inactive' : 'active'}.`,
        })
        void handleRefresh()
      },
    }
    if (target.isActive) deactivate.mutate(target.id, callbacks)
    else activate.mutate(target.id, callbacks)
  }

  const columns: DataTableColumn<ReferralCodeRow>[] = useMemo(
    () => [
      {
        key: 'code',
        label: 'Invite Code',
        sortable: true,
        align: 'left',
        render: (val: string, row) => (
          <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
            <span className="w-7 h-7 rounded-lg bg-[#1F2B6D]/[0.07] dark:bg-slate-800 text-[#1F2B6D] dark:text-blue-400 flex items-center justify-center shrink-0">
              <Tag className="w-3.5 h-3.5" />
            </span>
            <span className="font-mono font-bold text-[#1F2B6D] dark:text-blue-400 text-xs">
              {val}
            </span>
            <button
              type="button"
              onClick={() => handleCopy(row)}
              title="Copy referral code"
              className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-[#1F2B6D] transition cursor-pointer"
            >
              {copiedId === row.id ? (
                <Check className="w-3 h-3 text-[#1F2B6D] dark:text-blue-400" />
              ) : (
                <Copy className="w-3 h-3" />
              )}
            </button>
          </div>
        ),
      },
      {
        key: 'programCode',
        label: 'Program',
        sortable: true,
        align: 'left',
        render: (val: string) => (
          <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-200">
            {val}
          </span>
        ),
      },
      {
        key: 'userPhone',
        label: segment.segment === 'driver' ? 'Driver' : 'Rider',
        align: 'left',
        render: (_: string | null, row) => (
          <div className="text-xs text-left">
            <p className="font-semibold text-[#1F2B6D] dark:text-white">{row.userPhone || '—'}</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[180px]">
              {row.userEmail || row.userId.slice(0, 8)}
            </p>
          </div>
        ),
      },
      {
        key: 'usesCount',
        label: 'Redemptions',
        sortable: true,
        align: 'left',
        render: (val: number, row) => {
          const pct =
            row.maxUses != null && row.maxUses > 0
              ? Math.min(100, Math.round((val / row.maxUses) * 100))
              : null
          return (
            <div className="min-w-[100px] space-y-1">
              <div className="text-xs font-mono">
                <span className="font-bold text-[#1F2B6D] dark:text-white">{val}</span>
                <span className="text-slate-400">
                  {row.maxUses != null ? ` / ${row.maxUses}` : ' / ∞'}
                </span>
              </div>
              {pct != null && (
                <div className="h-1.5 w-24 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#1F2B6D]"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              )}
            </div>
          )
        },
      },
      {
        key: 'createdAt',
        label: 'Issued On',
        sortable: true,
        align: 'left',
        render: (val: string) => (
          <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
            {formatReferralDate(val)}
          </span>
        ),
      },
      {
        key: 'isActive',
        label: 'Status',
        align: 'center',
        render: (val: boolean) => <ReferralActivePill isActive={val} />,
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
              onClick: () => setDetailRow(row),
            },
            {
              label: 'Copy Invite Code',
              icon: <Copy className="h-3.5 w-3.5" />,
              onClick: () => handleCopy(row),
            },
          ]
          if (isSuperAdmin) {
            dropActions.push({
              label: 'Edit Code',
              icon: <Edit2 className="h-3.5 w-3.5" />,
              onClick: () => {
                setEditingCode(row)
                setFormModalOpen(true)
              },
            })
          }
          if (canWrite) {
            dropActions.push({
              label: row.isActive ? 'Deactivate' : 'Activate',
              icon: row.isActive ? (
                <ToggleLeft className="h-3.5 w-3.5" />
              ) : (
                <ToggleRight className="h-3.5 w-3.5" />
              ),
              onClick: () => setToggleTarget(row),
            })
          }
          return (
            <div
              className="flex items-center justify-end gap-1.5"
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
              <ActionDropdown actions={dropActions} />
            </div>
          )
        },
      },
    ],
    [canWrite, copiedId, isSuperAdmin, segment.segment],
  )

  const tabs: ExecutiveTabItem[] = [
    { id: 'all', label: 'All Codes', count: rows.length, icon: Tag },
    { id: 'active', label: 'Active', count: activeCount, icon: CheckCircle2 },
    { id: 'inactive', label: 'Inactive', count: inactiveCount, icon: ToggleLeft },
  ]

  const hasFilters = Boolean(search.trim() || programId)

  return (
    <PageWrapper className={EXECUTIVE_PAGE_WRAPPER_CLASS}>
      <ExecutivePageHeader
        title={segment.codesTitle}
        description={segment.description.codes}
        badge={<SegmentTypeBadge monetary={segment.monetary} />}
        lastUpdated={lastUpdated}
        onRefresh={() => void handleRefresh()}
        isRefreshing={isFetching}
        actions={
          canWrite ? (
            <button
              type="button"
              onClick={() => {
                setEditingCode(null)
                setFormModalOpen(true)
              }}
              className={EXECUTIVE_PRIMARY_BTN_CLASS}
            >
              <Plus className="w-4 h-4" />
              <span>Create Manual Code</span>
            </button>
          ) : undefined
        }
      />

      <InfoCardGrid cols={4} className="gap-3.5 w-full min-w-0">
        <InfoCard
          label="Total Codes"
          value={rows.length}
          icon={Tag}
          variant="blue"
          loading={isLoading}
          subtitle={`${cappedCount} capped · ${rows.length - cappedCount} unlimited`}
        />
        <InfoCard
          label="Active Codes"
          value={activeCount}
          icon={CheckCircle2}
          variant="blue"
          loading={isLoading}
          subtitle="Valid for referrals"
        />
        <InfoCard
          label="Inactive Codes"
          value={inactiveCount}
          icon={ToggleLeft}
          variant="blue"
          loading={isLoading}
          subtitle="Disabled or revoked"
        />
        <InfoCard
          label="Total Code Uses"
          value={totalUses}
          icon={Hash}
          variant="blue"
          loading={isLoading}
          subtitle={
            rows.length ? `${(totalUses / rows.length).toFixed(1)} avg uses/code` : 'No usage yet'
          }
        />
      </InfoCardGrid>

      <PillTabs
        tabs={tabs}
        activeTab={activeTab}
        onChange={(id) => setActiveTab(id as CodeTab)}
      />

      <ExecutiveFilterBar
        hasActiveFilters={hasFilters}
        onReset={() => {
          setSearch('')
          setProgramId('')
        }}
      >
        <ExecutiveSearchInput
          label="Search"
          value={search}
          onChange={setSearch}
          placeholder={`Search code, program, ${segment.segment} phone, or email...`}
          className={programOptions.length > 0 ? 'lg:col-span-7' : 'lg:col-span-12'}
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
            className="lg:col-span-5"
          />
        )}
      </ExecutiveFilterBar>

      <SectionCard
        title={`${segment.codesTitle} (${filteredRows.length})`}
        subtitle="Click any row to inspect redemption utilization and owner details"
        icon={<Tag className="w-4 h-4" />}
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
          resultLabel="codes"
          emptyState={{
            title: 'No referral codes found',
            description: hasFilters
              ? 'No invite codes match the selected program or search.'
              : `Issued ${segment.segment} referral codes will appear here.`,
          }}
        />
      </SectionCard>

      <ReferralCodeDetailsModal
        codeRow={detailRow}
        segment={segment}
        canWrite={canWrite}
        canEdit={isSuperAdmin}
        onClose={() => setDetailRow(null)}
        onEdit={(r) => {
          setEditingCode(r)
          setFormModalOpen(true)
        }}
        onToggleActive={(r) => setToggleTarget(r)}
      />

      <CodeFormModal
        isOpen={formModalOpen}
        editingCode={editingCode}
        segment={segment}
        programs={programOptions}
        canWrite={canWrite}
        isSuperAdmin={isSuperAdmin}
        onClose={() => {
          setFormModalOpen(false)
          setEditingCode(null)
        }}
        onSuccess={(notice) => {
          setFormModalOpen(false)
          setEditingCode(null)
          setSuccessNotice(notice)
          void handleRefresh()
        }}
      />

      <ConfirmationModal
        isOpen={Boolean(toggleTarget)}
        title={toggleTarget?.isActive ? 'Deactivate Referral Code?' : 'Activate Referral Code?'}
        description={
          toggleTarget?.isActive
            ? 'Deactivating blocks new invites from using this personal referral code.'
            : 'Activating restores this invite code for new referrals.'
        }
        itemName={toggleTarget?.code}
        confirmText={toggleTarget?.isActive ? 'Deactivate' : 'Activate'}
        variant={toggleTarget?.isActive ? 'warning' : 'info'}
        loading={activate.isPending || deactivate.isPending}
        onConfirm={handleConfirmToggle}
        onCancel={() => setToggleTarget(null)}
      />

      <SuccessModal
        isOpen={Boolean(successNotice)}
        onClose={() => setSuccessNotice(null)}
        title={successNotice?.title}
        message={successNotice?.message}
        primaryButtonText="Done"
      />
    </PageWrapper>
  )
}

export default CodesListPage
