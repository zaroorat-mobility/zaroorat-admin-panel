import React, { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  Coins,
  Flag,
  Info,
  Pencil,
  Search,
  ShieldCheck,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { SuccessModal } from '@/shared/components/SuccessModal'
import { Button } from '@/shared/components/ui/Button'
import {
  EXECUTIVE_OUTLINE_BTN_CLASS,
  SectionCard,
  StatusPill,
} from '@/shared/components/executive'
import { hasPermission } from '@/infrastructure/permissions'
import { useToast } from '@/shared/context/toast'
import { useAuthStore } from '@/store/auth.store'
import { usePlatformPageActions } from '@/modules/platform/layout/platform-page-context'
import {
  FeatureFlagEditModal,
  FeatureFlagsPreview,
  SETTINGS_STUDIO_GRID_CLASS,
  SETTINGS_STUDIO_INPUT_CLASS,
  SettingsError,
  SettingsLoading,
  SettingsSectionRail,
  SettingsStudioFooter,
  type FeatureFlagDraftItem,
  type FeatureFlagsPreviewMode,
  type SettingsSectionRailItem,
} from '@/modules/platform/system-settings/components'
import {
  useFeatureFlags,
  useUpdateFeatureFlags,
} from '@/modules/platform/system-settings/hooks'
import type { FeatureFlagStatus } from '@/modules/platform/system-settings/types'

// ─── Module classification ───────────────────────────────────────────────────

type FlagModule = 'PRICING' | 'PAYMENTS' | 'DRIVERS' | 'CORE' | 'ALL'
type StatusFilter = 'ALL' | 'ON' | 'PARTIAL' | 'OFF'

function getFlagModule(key: string): Exclude<FlagModule, 'ALL'> {
  if (key.startsWith('pricing.') || key === 'surge') return 'PRICING'
  if (key.startsWith('payments.') || key === 'wallet') return 'PAYMENTS'
  if (
    key.startsWith('drivers.') ||
    key.startsWith('documents.') ||
    key === 'cancellation.policy_enforcement' ||
    key === 'driver_incentives'
  ) {
    return 'DRIVERS'
  }
  return 'CORE'
}

// ─── Dependency graph ────────────────────────────────────────────────────────

const FLAG_PREREQUISITES: Record<string, readonly string[]> = {
  'pricing.passenger_gst_enabled': ['pricing.snapshot_read'],
  'pricing.gst_recovery_enabled': [
    'pricing.passenger_gst_enabled',
    'pricing.wallet_reservation_enabled',
    'pricing.snapshot_read',
  ],
  'pricing.commission_wallet_deduction': [
    'pricing.snapshot_read',
    'pricing.commission_config_source',
    'pricing.wallet_reservation_enabled',
  ],
}

function getAllPrerequisites(key: string): string[] {
  const visited = new Set<string>()
  const stack = [...(FLAG_PREREQUISITES[key] ?? [])]
  while (stack.length > 0) {
    const cur = stack.pop()!
    if (visited.has(cur)) continue
    visited.add(cur)
    for (const parent of FLAG_PREREQUISITES[cur] ?? []) {
      if (!visited.has(parent)) stack.push(parent)
    }
  }
  return Array.from(visited)
}

function getAllDependents(key: string): string[] {
  const visited = new Set<string>()
  const queue = [key]
  while (queue.length > 0) {
    const cur = queue.shift()!
    for (const [flagKey, prereqs] of Object.entries(FLAG_PREREQUISITES)) {
      if (prereqs.includes(cur) && !visited.has(flagKey)) {
        visited.add(flagKey)
        queue.push(flagKey)
      }
    }
  }
  return Array.from(visited)
}

// ─── Status filter options ───────────────────────────────────────────────────

const STATUS_OPTIONS: ReadonlyArray<{ id: StatusFilter; label: string }> = [
  { id: 'ALL', label: 'All' },
  { id: 'ON', label: 'ON' },
  { id: 'PARTIAL', label: 'Partial' },
  { id: 'OFF', label: 'OFF' },
]

// ─── Table row type ──────────────────────────────────────────────────────────

interface FlagTableRow {
  id: string
  key: string
  name: string
  description: string
  module: Exclude<FlagModule, 'ALL'>
  status: FeatureFlagStatus
  rollout: number
  changed: boolean
}

// ─── Module config ───────────────────────────────────────────────────────────

const MODULE_ICONS: Record<Exclude<FlagModule, 'ALL'>, React.ReactNode> = {
  PRICING: <Coins className="w-3.5 h-3.5" />,
  PAYMENTS: <Wallet className="w-3.5 h-3.5" />,
  DRIVERS: <ShieldCheck className="w-3.5 h-3.5" />,
  CORE: <Sparkles className="w-3.5 h-3.5" />,
}

const MODULE_LABEL: Record<Exclude<FlagModule, 'ALL'>, string> = {
  PRICING: 'Pricing',
  PAYMENTS: 'Payments',
  DRIVERS: 'Drivers',
  CORE: 'Core',
}

const MODULE_TITLE: Record<FlagModule, string> = {
  PRICING: 'Pricing & GST Flags',
  PAYMENTS: 'Payments & Wallet Flags',
  DRIVERS: 'Drivers & Compliance Flags',
  CORE: 'Core & Growth Flags',
  ALL: 'All Runtime Feature Flags',
}

const MODULE_SUBTITLE: Record<FlagModule, string> = {
  PRICING: 'Quote locks, fare snapshots, commission deductions, surge, and GST tax toggles.',
  PAYMENTS: 'In-app customer wallet, driver gateway checkouts, and pilot payment gates.',
  DRIVERS: 'Driver subscriptions, incentives, cancellation policies, and PDF fiscal document issuance.',
  CORE: 'Scheduled rides, referral rewards, promo campaigns, and core platform switches.',
  ALL: 'Unified view of all platform runtime flags; dependency prerequisites auto-resolve.',
}

// ─── Component ───────────────────────────────────────────────────────────────

export const FeatureFlagsPage: React.FC = () => {
  const { data, isLoading, isError } = useFeatureFlags()
  const { mutate: save, isPending } = useUpdateFeatureFlags()
  const { error } = useToast()
  const { user } = useAuthStore()

  const canWrite = hasPermission(user, 'platform:settings:write')

  const [drafts, setDrafts] = useState<FeatureFlagDraftItem[]>([])
  const [successNotice, setSuccessNotice] = useState<{ title: string; message: string } | null>(null)
  const [activeModule, setActiveModule] = useState<FlagModule>('PRICING')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL')
  const [search, setSearch] = useState('')
  const [selectedKey, setSelectedKey] = useState<string>('')
  const [previewMode, setPreviewMode] = useState<FeatureFlagsPreviewMode>('inspector')
  const [dependencyNotice, setDependencyNotice] = useState<string | null>(null)
  const [saveErrorMessage, setSaveErrorMessage] = useState<string | null>(null)

  // Edit modal state
  const [editModalOpen, setEditModalOpen] = useState(false)
  const [editFlagKey, setEditFlagKey] = useState<string | null>(null)

  const initialDrafts = useMemo(
    () =>
      (data ?? []).map((flag) => ({
        key: flag.key,
        status: flag.status,
        rolloutPercentage: flag.rolloutPercentage,
        isActive: flag.isActive,
      })),
    [data],
  )

  useEffect(() => {
    if (!data) return
    setDrafts(initialDrafts)
    setSelectedKey(
      (prev) =>
        prev ||
        initialDrafts.find((f) => getFlagModule(f.key) === 'PRICING')?.key ||
        initialDrafts[0]?.key ||
        '',
    )
    setDependencyNotice(null)
    setSaveErrorMessage(null)
  }, [data, initialDrafts])

  const applyFlagChange = useCallback(
    (key: string, nextStatus: FeatureFlagStatus, nextRollout: number) => {
      setSaveErrorMessage(null)
      setSelectedKey(key)

      const target = drafts.find((f) => f.key === key)
      if (!target) return

      const wasActive = target.status === 'ON' || target.status === 'PARTIAL'
      const willBeActive = nextStatus === 'ON' || nextStatus === 'PARTIAL'

      const autoToggled: string[] = []
      const prereqsToEnable =
        !wasActive && willBeActive ? new Set(getAllPrerequisites(key)) : new Set<string>()
      const dependentsToDisable =
        wasActive && !willBeActive ? new Set(getAllDependents(key)) : new Set<string>()

      const updated = drafts.map((flag) => {
        if (flag.key === key) {
          return { ...flag, status: nextStatus, rolloutPercentage: nextRollout }
        }
        if (prereqsToEnable.has(flag.key) && flag.status === 'OFF') {
          autoToggled.push(flag.key)
          return {
            ...flag,
            status: 'ON' as FeatureFlagStatus,
            rolloutPercentage: flag.rolloutPercentage > 0 ? flag.rolloutPercentage : 100,
          }
        }
        if (
          dependentsToDisable.has(flag.key) &&
          (flag.status === 'ON' || flag.status === 'PARTIAL')
        ) {
          autoToggled.push(flag.key)
          return { ...flag, status: 'OFF' as FeatureFlagStatus, rolloutPercentage: 0 }
        }
        return flag
      })

      setDrafts(updated)
      if (autoToggled.length > 0) {
        setDependencyNotice(
          willBeActive
            ? `Enabling ${key} also auto-enabled required flag(s): ${autoToggled.join(', ')}. Click Deploy to apply.`
            : `Disabling ${key} also turned OFF dependent flag(s): ${autoToggled.join(', ')}. Click Deploy to apply.`,
        )
      } else if (prereqsToEnable.size > 0 || dependentsToDisable.size > 0) {
        setDependencyNotice(null)
      }
    },
    [drafts],
  )

  const handleReset = () => {
    setDrafts(initialDrafts)
    setDependencyNotice(null)
    setSaveErrorMessage(null)
  }

  const flagMeta = useMemo(() => new Map((data ?? []).map((flag) => [flag.key, flag])), [data])

  const changedKeys = useMemo(() => {
    const changed = new Set<string>()
    for (const draft of drafts) {
      const original = flagMeta.get(draft.key)
      if (
        original &&
        (original.status !== draft.status ||
          Number(original.rolloutPercentage) !== Number(draft.rolloutPercentage))
      ) {
        changed.add(draft.key)
      }
    }
    return changed
  }, [drafts, flagMeta])

  const isDirty = changedKeys.size > 0

  const moduleStats = useMemo(() => {
    const counts: Record<FlagModule, number> = {
      PRICING: 0,
      PAYMENTS: 0,
      DRIVERS: 0,
      CORE: 0,
      ALL: drafts.length,
    }
    const dirty: Record<FlagModule, boolean> = {
      PRICING: false,
      PAYMENTS: false,
      DRIVERS: false,
      CORE: false,
      ALL: changedKeys.size > 0,
    }
    for (const draft of drafts) {
      const mod = getFlagModule(draft.key)
      counts[mod] += 1
      if (changedKeys.has(draft.key)) {
        dirty[mod] = true
      }
    }
    return { counts, dirty }
  }, [drafts, changedKeys])

  const moduleDrafts = useMemo(() => {
    if (activeModule === 'ALL') return drafts
    return drafts.filter((draft) => getFlagModule(draft.key) === activeModule)
  }, [drafts, activeModule])

  const filteredDrafts = useMemo(() => {
    const q = search.trim().toLowerCase()
    return moduleDrafts.filter((draft) => {
      const meta = flagMeta.get(draft.key)
      const matchesSearch =
        !q ||
        draft.key.toLowerCase().includes(q) ||
        (meta?.name && meta.name.toLowerCase().includes(q)) ||
        (meta?.description && meta.description.toLowerCase().includes(q))
      const matchesStatus = statusFilter === 'ALL' || draft.status === statusFilter
      return matchesSearch && matchesStatus
    })
  }, [moduleDrafts, flagMeta, search, statusFilter])

  // Build table rows from filtered drafts
  const tableRows: FlagTableRow[] = useMemo(
    () =>
      filteredDrafts.map((draft) => {
        const meta = flagMeta.get(draft.key)
        return {
          id: draft.key,
          key: draft.key,
          name: meta?.name ?? draft.key,
          description: meta?.description ?? '',
          module: getFlagModule(draft.key),
          status: draft.status,
          rollout: draft.rolloutPercentage,
          changed: changedKeys.has(draft.key),
        }
      }),
    [filteredDrafts, flagMeta, changedKeys],
  )

  const selectedDraft = useMemo(() => {
    const visibleMatch = filteredDrafts.find((d) => d.key === selectedKey)
    if (visibleMatch) return visibleMatch
    const moduleMatch = moduleDrafts.find((d) => d.key === selectedKey)
    if (moduleMatch) return moduleMatch
    return filteredDrafts[0] ?? moduleDrafts[0] ?? drafts[0] ?? null
  }, [drafts, moduleDrafts, filteredDrafts, selectedKey])

  const openEditFlag = useCallback(
    (key: string) => {
      if (!canWrite) return
      setEditFlagKey(key)
      setSelectedKey(key)
      setEditModalOpen(true)
    },
    [canWrite],
  )

  const handleEditSubmit = useCallback(
    (key: string, status: FeatureFlagStatus, rollout: number) => {
      applyFlagChange(key, status, rollout)
      setEditModalOpen(false)
      setEditFlagKey(null)
    },
    [applyFlagChange],
  )

  const handleSelectModule = (mod: FlagModule) => {
    setActiveModule(mod)
    const firstInMod =
      mod === 'ALL' ? drafts[0] : drafts.find((d) => getFlagModule(d.key) === mod)
    if (firstInMod) {
      setSelectedKey(firstInMod.key)
    }
  }

  const handleSave = () => {
    setSaveErrorMessage(null)
    save(
      { flags: drafts },
      {
        onSuccess: () => {
          setDependencyNotice(null)
          setSaveErrorMessage(null)
          setSuccessNotice({
            title: 'Feature Flags Saved',
            message: 'Runtime platform feature flags were updated successfully.',
          })
        },
        onError: (err) => {
          const msg = err instanceof Error ? err.message : 'Could not save settings'
          setSaveErrorMessage(msg)
          error('Save failed', msg)
        },
      },
    )
  }

  // Header button
  const headerActions = useMemo(() => {
    if (isLoading || isError || !data) return null
    return (
      <Button
        type="button"
        variant="primary"
        size="sm"
        disabled={!isDirty || !canWrite}
        onClick={handleSave}
        icon={<Flag className="w-3.5 h-3.5" />}
      >
        Deploy {changedKeys.size > 0 ? `(${changedKeys.size})` : ''}
      </Button>
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoading, isError, data, isDirty, canWrite, changedKeys.size, drafts])
  usePlatformPageActions(headerActions)

  if (isLoading) return <SettingsLoading />
  if (isError || !data) return <SettingsError />

  const leftNavItems: SettingsSectionRailItem<FlagModule>[] = [
    {
      id: 'PRICING',
      label: 'Pricing & GST',
      icon: Coins,
      count: moduleStats.counts.PRICING,
      dirty: moduleStats.dirty.PRICING,
    },
    {
      id: 'PAYMENTS',
      label: 'Payments & Wallet',
      icon: Wallet,
      count: moduleStats.counts.PAYMENTS,
      dirty: moduleStats.dirty.PAYMENTS,
    },
    {
      id: 'DRIVERS',
      label: 'Drivers & Compliance',
      icon: ShieldCheck,
      count: moduleStats.counts.DRIVERS,
      dirty: moduleStats.dirty.DRIVERS,
    },
    {
      id: 'CORE',
      label: 'Core & Growth',
      icon: Sparkles,
      count: moduleStats.counts.CORE,
      dirty: moduleStats.dirty.CORE,
    },
    {
      id: 'ALL',
      label: 'All Flags',
      icon: Flag,
      count: moduleStats.counts.ALL,
      dirty: moduleStats.dirty.ALL,
    },
  ]

  const currentTitle = `${MODULE_TITLE[activeModule]} (${filteredDrafts.length})`
  const currentSubtitle = MODULE_SUBTITLE[activeModule]
  const currentIcon =
    activeModule === 'ALL' ? (
      <Flag className="w-4 h-4" />
    ) : (
      MODULE_ICONS[activeModule]
    )

  // Edit modal data
  const editDraft = editFlagKey ? drafts.find((d) => d.key === editFlagKey) ?? null : null
  const editMeta = editFlagKey ? flagMeta.get(editFlagKey) ?? null : null
  const editPrereqs = editFlagKey ? getAllPrerequisites(editFlagKey) : []
  const editDependents = editFlagKey ? getAllDependents(editFlagKey) : []

  const columns: DataTableColumn<FlagTableRow>[] = [
    {
      key: 'name',
      label: 'Flag',
      align: 'left',
      render: (_val: string, row) => (
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-[#1F2B6D]/[0.07] dark:bg-slate-800 text-[#1F2B6D] dark:text-blue-400 flex items-center justify-center shrink-0">
            {MODULE_ICONS[row.module]}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <p className="text-xs font-bold text-[#1F2B6D] dark:text-white truncate">
                {row.name}
              </p>
              {row.changed && (
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
              )}
            </div>
            <p className="text-[10.5px] font-mono text-slate-400 dark:text-slate-500 truncate">
              {row.key}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      align: 'center',
      render: (val: FeatureFlagStatus) => (
        <StatusPill
          label={val}
          tone={val === 'ON' ? 'emerald' : val === 'PARTIAL' ? 'amber' : 'slate'}
          showDot={false}
        />
      ),
    },
    {
      key: 'rollout',
      label: 'Rollout',
      align: 'center',
      render: (val: number) => (
        <span className="text-xs font-bold font-mono text-slate-900 dark:text-white">
          {val}%
        </span>
      ),
    },
    ...(activeModule === 'ALL'
      ? [
          {
            key: 'module' as keyof FlagTableRow,
            label: 'Module',
            align: 'center' as const,
            render: (val: string) => (
              <StatusPill
                label={MODULE_LABEL[val as Exclude<FlagModule, 'ALL'>]}
                tone="blue"
                showDot={false}
              />
            ),
          },
        ]
      : []),
    {
      key: 'id',
      label: 'Actions',
      align: 'right',
      render: (_val: string, row) => (
        <div
          className="inline-flex items-center justify-end"
          onClick={(e) => e.stopPropagation()}
        >
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!canWrite}
            onClick={() => openEditFlag(row.key)}
            icon={<Pencil className="w-3.5 h-3.5" />}
          >
            Edit
          </Button>
        </div>
      ),
    },
  ]

  return (
    <>
      <div className={SETTINGS_STUDIO_GRID_CLASS}>
        {/* Column 1: Module rail */}
        <SettingsSectionRail
          items={leftNavItems}
          activeId={activeModule}
          onSelect={handleSelectModule}
        />

        {/* Column 2: Flags table */}
        <div className="min-w-0 space-y-4">
          <SectionCard
            title={currentTitle}
            subtitle={currentSubtitle}
            icon={currentIcon}
            hideDividers
            className="rounded-2xl"
            bodyClassName="p-0"
            headerRight={
              <StatusPill
                label={`${changedKeys.size} changed`}
                tone={changedKeys.size > 0 ? 'amber' : 'blue'}
                showDot={false}
              />
            }
            footer={
              <SettingsStudioFooter
                isDirty={isDirty}
                isSaving={isPending}
                onDiscard={handleReset}
                onSave={handleSave}
                confirmTitle="Deploy Feature Flags?"
                confirmDescription="Flag changes take effect immediately across all Customer and Driver apps. Dependency prerequisites have been auto-resolved."
              />
            }
          >
            {/* Search + Status Filter */}
            <div className="px-4 pt-4 pb-2 flex flex-col sm:flex-row sm:items-center gap-2.5">
              <div className="relative flex-1 flex items-center">
                <Search className="w-4 h-4 text-slate-400 pointer-events-none absolute left-3" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search flags by name or key..."
                  className={`${SETTINGS_STUDIO_INPUT_CLASS} h-9 pl-9 pr-8`}
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    className="absolute right-2.5 p-0.5 rounded text-slate-400 hover:text-slate-600"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {STATUS_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setStatusFilter(opt.id)}
                    className={`${EXECUTIVE_OUTLINE_BTN_CLASS} ${
                      statusFilter === opt.id
                        ? 'bg-[#1F2B6D] text-white dark:bg-blue-600 border-transparent'
                        : ''
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Dependency notice */}
            {dependencyNotice && (
              <div className="mx-4 mb-2 rounded-xl border border-blue-200 dark:border-blue-900/60 bg-blue-50 dark:bg-blue-950/30 px-4 py-3 flex items-start gap-2.5">
                <Info className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                <p className="text-xs text-blue-800 dark:text-blue-200">{dependencyNotice}</p>
              </div>
            )}

            {/* Save error */}
            {saveErrorMessage && (
              <div className="mx-4 mb-2 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 px-4 py-3 flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                <p className="text-xs text-rose-800 dark:text-rose-200">{saveErrorMessage}</p>
              </div>
            )}

            <DataTable
              columns={columns}
              data={tableRows}
              rowIdKey="id"
              hideToolbar
              hidePagination
              compact
              onRowClick={(row) => {
                setSelectedKey(row.key)
                setPreviewMode('inspector')
              }}
              className="border-0 rounded-none shadow-none"
            />
          </SectionCard>
        </div>

        {/* Column 3: Sticky preview */}
        <div className="lg:sticky lg:top-4">
          <FeatureFlagsPreview
            drafts={drafts}
            selectedDraft={selectedDraft}
            selectedMeta={selectedDraft ? flagMeta.get(selectedDraft.key) : null}
            prerequisites={selectedDraft ? getAllPrerequisites(selectedDraft.key) : []}
            dependents={selectedDraft ? getAllDependents(selectedDraft.key) : []}
            changedCount={changedKeys.size}
            mode={previewMode}
            onModeChange={setPreviewMode}
            onSelectKey={(key) => {
              setSelectedKey(key)
              setPreviewMode('inspector')
              if (activeModule !== 'ALL') {
                setActiveModule(getFlagModule(key))
              }
            }}
          />
        </div>
      </div>

      <FeatureFlagEditModal
        isOpen={editModalOpen}
        draft={editDraft}
        meta={editMeta}
        prerequisites={editPrereqs}
        dependents={editDependents}
        isPending={false}
        onClose={() => {
          setEditModalOpen(false)
          setEditFlagKey(null)
        }}
        onSubmit={handleEditSubmit}
      />

      <SuccessModal
        isOpen={Boolean(successNotice)}
        onClose={() => setSuccessNotice(null)}
        title={successNotice?.title}
        message={successNotice?.message}
        primaryButtonText="Done"
      />
    </>
  )
}

export default FeatureFlagsPage
