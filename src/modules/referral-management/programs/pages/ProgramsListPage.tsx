import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import {
  Award,
  CheckCircle2,
  Edit2,
  Eye,
  Gift,
  Pencil,
  Plus,
  Tag,
  ToggleLeft,
  ToggleRight,
  Users,
  Wallet,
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
  formatExecutiveTimestamp,
  type ExecutiveTabItem,
} from '@/shared/components/executive'
import { useAuthStore } from '@/store/auth.store'
import { hasPermission } from '@/infrastructure/permissions'
import {
  MilestoneFormModal,
  ProgramDetailsModal,
  ProgramFormModal,
  ReferralActivePill,
  SegmentTypeBadge,
} from '../../components'
import { programsBasePath } from '../../constants'
import {
  useActivateMilestone,
  useActivateReferralProgram,
  useDeactivateMilestone,
  useDeactivateReferralProgram,
  useReferralPrograms,
  useReferralSegment,
} from '../../hooks'
import type { ReferralMilestone, ReferralProgram } from '../../types'
import { formatEligibilityLabel, formatReferralDate } from '../../utils'

type ProgramTab = 'all' | 'active' | 'inactive' | 'milestones'

export const ProgramsListPage: React.FC = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const { id: routeProgramId } = useParams<{ id?: string }>()
  const segment = useReferralSegment()
  const basePath = programsBasePath(segment.segment)
  const canWrite = hasPermission(useAuthStore((s) => s.user), 'referrals:write')

  const [activeTab, setActiveTab] = useState<ProgramTab>('all')
  const [qualifyingFilter, setQualifyingFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [lastUpdated, setLastUpdated] = useState(() => formatExecutiveTimestamp())

  const [detailProgramId, setDetailProgramId] = useState<string | null>(null)
  const [formModalOpen, setFormModalOpen] = useState(false)
  const [editingProgram, setEditingProgram] = useState<ReferralProgram | null>(null)
  const [milestoneModalProgram, setMilestoneModalProgram] = useState<ReferralProgram | null>(null)
  const [milestoneBusyId, setMilestoneBusyId] = useState<string | null>(null)
  const [toggleTarget, setToggleTarget] = useState<ReferralProgram | null>(null)
  const [successNotice, setSuccessNotice] = useState<{ title: string; message: string } | null>(
    null,
  )

  const { data, isLoading, isFetching, isError, refetch } = useReferralPrograms({
    audience: segment.audience,
  })
  const activate = useActivateReferralProgram()
  const deactivate = useDeactivateReferralProgram()
  const activateMilestone = useActivateMilestone(detailProgramId ?? undefined)
  const deactivateMilestone = useDeactivateMilestone(detailProgramId ?? undefined)

  const rows = useMemo(() => data?.data ?? [], [data?.data])
  const detailProgram = useMemo(
    () => (detailProgramId ? rows.find((r) => r.id === detailProgramId) ?? null : null),
    [rows, detailProgramId],
  )

  const openCreateModal = useCallback(() => {
    if (!canWrite) return
    setEditingProgram(null)
    setFormModalOpen(true)
  }, [canWrite])

  const openEditModal = useCallback(
    (program: ReferralProgram) => {
      if (!canWrite) return
      setEditingProgram(program)
      setFormModalOpen(true)
    },
    [canWrite],
  )

  useEffect(() => {
    if (location.pathname.endsWith('/new')) {
      if (canWrite) {
        setEditingProgram(null)
        setFormModalOpen(true)
      }
      navigate(basePath, { replace: true })
      return
    }
    if (routeProgramId && rows.length > 0) {
      const target = rows.find((r) => r.id === routeProgramId)
      if (target && canWrite) {
        setEditingProgram(target)
        setFormModalOpen(true)
      }
      navigate(basePath, { replace: true })
    }
  }, [location.pathname, routeProgramId, rows, canWrite, navigate, basePath])

  const handleRefresh = async () => {
    await refetch()
    setLastUpdated(formatExecutiveTimestamp())
  }

  const activeCount = useMemo(() => rows.filter((r) => r.isActive).length, [rows])
  const inactiveCount = rows.length - activeCount
  const totalCodesCount = useMemo(() => rows.reduce((s, r) => s + r.codesCount, 0), [rows])
  const totalReferralsCount = useMemo(() => rows.reduce((s, r) => s + r.referralsCount, 0), [rows])
  const withMilestonesCount = useMemo(
    () => rows.filter((r) => (r.milestones?.length ?? 0) > 0).length,
    [rows],
  )

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return rows.filter((r) => {
      if (activeTab === 'active' && !r.isActive) return false
      if (activeTab === 'inactive' && r.isActive) return false
      if (activeTab === 'milestones' && (r.milestones?.length ?? 0) === 0) return false
      if (qualifyingFilter !== 'all' && r.qualifyingEvent !== qualifyingFilter) return false
      if (q) {
        const hit =
          r.code.toLowerCase().includes(q) ||
          (r.name ?? '').toLowerCase().includes(q) ||
          r.qualifyingEvent.toLowerCase().includes(q)
        if (!hit) return false
      }
      return true
    })
  }, [rows, activeTab, qualifyingFilter, search])

  const handleConfirmToggle = () => {
    if (!toggleTarget) return
    const target = toggleTarget
    const callbacks = {
      onSuccess: () => {
        setToggleTarget(null)
        setSuccessNotice({
          title: target.isActive ? 'Program Deactivated' : 'Program Activated',
          message: `${target.name || target.code} (${target.code}) is now ${target.isActive ? 'inactive' : 'active'}.`,
        })
        void handleRefresh()
      },
    }
    if (target.isActive) deactivate.mutate(target.id, callbacks)
    else activate.mutate(target.id, callbacks)
  }

  const handleToggleMilestone = (m: ReferralMilestone) => {
    setMilestoneBusyId(m.id)
    const done = {
      onSettled: () => setMilestoneBusyId(null),
      onSuccess: () => {
        void handleRefresh()
      },
    }
    if (m.isActive) deactivateMilestone.mutate(m.id, done)
    else activateMilestone.mutate(m.id, done)
  }

  const columns: DataTableColumn<ReferralProgram>[] = useMemo(() => {
    const cols: DataTableColumn<ReferralProgram>[] = [
      {
        key: 'code',
        label: 'Program Code',
        sortable: true,
        align: 'left',
        render: (val: string) => (
          <div className="flex items-center gap-2.5">
            <span className="w-7 h-7 rounded-lg bg-[#1F2B6D]/[0.07] dark:bg-slate-800 text-[#1F2B6D] dark:text-blue-400 flex items-center justify-center shrink-0">
              <Gift className="w-3.5 h-3.5" />
            </span>
            <span className="font-mono font-bold text-[#1F2B6D] dark:text-blue-400 text-xs">
              {val}
            </span>
          </div>
        ),
      },
      {
        key: 'name',
        label: 'Program Name',
        align: 'left',
        render: (val: string | null, row) => (
          <div className="max-w-xs text-left">
            <p className="font-bold text-xs text-[#1F2B6D] dark:text-white truncate">
              {val || 'Untitled Program'}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {row.maxReferralsPerUser != null
                ? `Cap ${row.maxReferralsPerUser}/user`
                : 'Unlimited invites'}
            </p>
          </div>
        ),
      },
    ]

    if (segment.monetary) {
      cols.push({
        key: 'referrerReward',
        label: 'Rewards (Referrer / New)',
        sortable: true,
        align: 'left',
        render: (_: number, row) => (
          <div className="text-xs font-mono">
            <span className="font-bold text-[#1F2B6D] dark:text-white">
              ₹{row.referrerReward}
            </span>
            <span className="text-slate-400 mx-1">/</span>
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              ₹{row.refereeReward}
            </span>
            {row.milestones?.length ? (
              <p className="text-[10.5px] font-sans text-slate-500 dark:text-slate-400 mt-0.5">
                +{row.milestones.length} milestone{row.milestones.length === 1 ? '' : 's'}
              </p>
            ) : null}
          </div>
        ),
      })
    }

    cols.push(
      {
        key: 'qualifyingEvent',
        label: 'Qualifying Event',
        align: 'left',
        render: (_: string, row) => (
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            {formatEligibilityLabel(row)}
          </span>
        ),
      },
      {
        key: 'referralsCount',
        label: 'Adoption',
        sortable: true,
        align: 'center',
        render: (val: number, row) => (
          <div className="text-xs font-mono">
            <span className="font-bold text-[#1F2B6D] dark:text-white">{val}</span>
            <span className="text-slate-400"> refs</span>
            <div className="text-[10.5px] text-slate-400">{row.codesCount} codes</div>
          </div>
        ),
      },
      {
        key: 'validFrom',
        label: 'Validity Window',
        align: 'left',
        render: (_: string, row) => (
          <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">
            <div>{formatReferralDate(row.validFrom)}</div>
            <div>→ {formatReferralDate(row.validTo)}</div>
          </div>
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
              onClick: () => setDetailProgramId(row.id),
            },
          ]
          if (canWrite) {
            dropActions.push({
              label: 'Edit Configuration',
              icon: <Edit2 className="h-3.5 w-3.5" />,
              onClick: () => openEditModal(row),
            })
            if (segment.monetary) {
              dropActions.push({
                label: 'Add Bonus Milestone',
                icon: <Award className="h-3.5 w-3.5" />,
                onClick: () => setMilestoneModalProgram(row),
              })
            }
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
                onClick={() => setDetailProgramId(row.id)}
              >
                View
              </Button>
              {canWrite && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  icon={<Pencil className="w-3.5 h-3.5" />}
                  onClick={() => openEditModal(row)}
                >
                  Edit
                </Button>
              )}
              <ActionDropdown actions={dropActions} />
            </div>
          )
        },
      },
    )

    return cols
  }, [segment.monetary, canWrite, openEditModal])

  const tabs: ExecutiveTabItem[] = useMemo(() => {
    const baseTabs: ExecutiveTabItem[] = [
      { id: 'all', label: 'All Programs', count: rows.length, icon: Gift },
      { id: 'active', label: 'Active', count: activeCount, icon: CheckCircle2 },
      { id: 'inactive', label: 'Inactive', count: inactiveCount, icon: ToggleLeft },
    ]
    if (segment.monetary) {
      baseTabs.push({
        id: 'milestones',
        label: 'With Milestones',
        count: withMilestonesCount,
        icon: Award,
      })
    }
    return baseTabs
  }, [rows.length, activeCount, inactiveCount, withMilestonesCount, segment.monetary])

  const hasFilters = Boolean(search.trim() || qualifyingFilter !== 'all')

  return (
    <PageWrapper className={EXECUTIVE_PAGE_WRAPPER_CLASS}>
      <ExecutivePageHeader
        title={segment.programsTitle}
        description={segment.description.programs}
        badge={<SegmentTypeBadge monetary={segment.monetary} />}
        lastUpdated={lastUpdated}
        onRefresh={() => void handleRefresh()}
        isRefreshing={isFetching}
        actions={
          canWrite ? (
            <Button
              type="button"
              variant="primary"
              size="md"
              icon={<Plus className="w-4 h-4" />}
              onClick={openCreateModal}
            >
              New Program
            </Button>
          ) : undefined
        }
      />

      <InfoCardGrid cols={4} className="gap-3.5 w-full min-w-0">
        <InfoCard
          label="Total Programs"
          value={rows.length}
          icon={Gift}
          variant="blue"
          loading={isLoading}
          subtitle={`${activeCount} active · ${inactiveCount} inactive`}
        />
        <InfoCard
          label="Active Programs"
          value={activeCount}
          icon={CheckCircle2}
          variant="blue"
          loading={isLoading}
          subtitle={segment.monetary ? 'Crediting Driver Wallet' : 'Tracking Rider Rides'}
        />
        <InfoCard
          label="Invite Codes Issued"
          value={totalCodesCount}
          icon={Tag}
          variant="blue"
          loading={isLoading}
          subtitle="Across all programs"
        />
        <InfoCard
          label={segment.monetary ? 'Tracked Recruits' : 'Tracked Referrals'}
          value={totalReferralsCount}
          icon={segment.monetary ? Wallet : Users}
          variant="blue"
          loading={isLoading}
          subtitle={
            segment.monetary
              ? `${withMilestonesCount} programs with milestones`
              : 'Non-monetary attribution'
          }
        />
      </InfoCardGrid>

      <PillTabs
        tabs={tabs}
        activeTab={activeTab}
        onChange={(id) => setActiveTab(id as ProgramTab)}
      />

      <ExecutiveFilterBar
        hasActiveFilters={hasFilters}
        onReset={() => {
          setSearch('')
          setQualifyingFilter('all')
        }}
      >
        <ExecutiveSearchInput
          label="Search"
          value={search}
          onChange={setSearch}
          placeholder="Search program code, name, or qualifying rule..."
          className="lg:col-span-7"
        />
        <ExecutiveFilterSelect
          label="Qualifies When"
          value={qualifyingFilter}
          onChange={setQualifyingFilter}
          options={[
            { value: 'all', label: 'All triggers' },
            ...segment.qualifyingOptions.map((o) => ({ value: o.value, label: o.label })),
          ]}
          className="lg:col-span-5"
        />
      </ExecutiveFilterBar>

      <SectionCard
        title={`${segment.programsTitle} (${filteredRows.length})`}
        subtitle={
          segment.monetary
            ? 'Click any row to inspect payout caps, bonus milestones, or edit program settings'
            : 'Click any row to inspect ride qualification criteria and referral caps'
        }
        icon={<Gift className="w-4 h-4" />}
      >
        <DataTable
          columns={columns}
          data={filteredRows}
          isLoading={isLoading}
          isError={isError}
          onRetry={() => void handleRefresh()}
          onRowClick={(row) => setDetailProgramId(row.id)}
          hideToolbar
          compact
          resultLabel="programs"
          emptyState={{
            title: 'No referral programs found',
            description: hasFilters
              ? 'No programs match the current search or filter.'
              : `Create your first ${segment.segment} program to start tracking invites.`,
            actionLabel: canWrite ? 'New Program' : undefined,
            onAction: canWrite ? openCreateModal : undefined,
          }}
        />
      </SectionCard>

      <ProgramDetailsModal
        program={detailProgram}
        segment={segment}
        canWrite={canWrite}
        onClose={() => setDetailProgramId(null)}
        onEdit={(p) => openEditModal(p)}
        onToggleActive={(p) => setToggleTarget(p)}
        onAddMilestone={(p) => setMilestoneModalProgram(p)}
        onToggleMilestone={handleToggleMilestone}
        milestoneBusyId={milestoneBusyId}
      />

      <ProgramFormModal
        isOpen={formModalOpen}
        program={editingProgram}
        segment={segment}
        onClose={() => {
          setFormModalOpen(false)
          setEditingProgram(null)
        }}
        onSuccess={(notice) => {
          setFormModalOpen(false)
          setEditingProgram(null)
          setSuccessNotice(notice)
          void handleRefresh()
        }}
      />

      <MilestoneFormModal
        program={milestoneModalProgram}
        onClose={() => setMilestoneModalProgram(null)}
        onSuccess={(milestoneName) => {
          const progLabel = milestoneModalProgram?.name || milestoneModalProgram?.code || 'Program'
          setMilestoneModalProgram(null)
          setSuccessNotice({
            title: 'Bonus Milestone Added',
            message: `Milestone "${milestoneName}" is now active on ${progLabel}.`,
          })
          void handleRefresh()
        }}
      />

      <ConfirmationModal
        isOpen={Boolean(toggleTarget)}
        title={toggleTarget?.isActive ? 'Deactivate Program?' : 'Activate Program?'}
        description={
          toggleTarget?.isActive
            ? 'Deactivating pauses new code generation and prevents pending referrals from qualifying under this program.'
            : 'Activating enables this program for user invite attribution and payouts within its active date window.'
        }
        itemName={toggleTarget ? `${toggleTarget.name || toggleTarget.code} (${toggleTarget.code})` : undefined}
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

export default ProgramsListPage
