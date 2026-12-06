import React, { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Clock,
  Globe,
  Info,
  KeyRound,
  Lock,
  Pencil,
  RefreshCw,
  ShieldCheck,
  Users,
} from 'lucide-react'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { SuccessModal } from '@/shared/components/SuccessModal'
import { Button } from '@/shared/components/ui/Button'
import { InfoCard, InfoCardGrid } from '@/shared/components/InfoCard'
import {
  EXECUTIVE_OUTLINE_BTN_CLASS,
  SectionCard,
  SpecList,
  SpecRow,
  StatusPill,
} from '@/shared/components/executive'
import {
  SETTINGS_STUDIO_GRID_CLASS,
  SettingsError,
  SettingsLoading,
  SettingsSectionRail,
  type SettingsSectionRailItem,
} from '@/modules/platform/system-settings/components'
import { hasPermission } from '@/infrastructure/permissions'
import { useToast } from '@/shared/context/toast'
import { useAuthStore } from '@/store/auth.store'
import { cn } from '@/shared/utils'
import { usePlatformPageActions } from '../../layout/platform-page-context'
import {
  SecurityPolicyEditModal,
  type PolicySectionKey,
} from '../components/SecurityPolicyEditModal'
import { useSecurityPolicy, useUpdateSecurityPolicy } from '../hooks'
import type { SecurityPolicy } from '../types'

type PolicySectionFilter = PolicySectionKey | 'ALL'

interface SecurityPolicyRow {
  id: string
  section: PolicySectionKey
  label: string
  description: string
  value: string
  pillTone?: 'emerald' | 'amber' | 'blue' | 'slate'
}

const SECTION_ICONS: Record<PolicySectionKey, React.ReactNode> = {
  sessions: <Clock className="w-3.5 h-3.5" />,
  credentials: <KeyRound className="w-3.5 h-3.5" />,
  enforcement: <Lock className="w-3.5 h-3.5" />,
}

const SECTION_LABEL: Record<PolicySectionKey, string> = {
  sessions: 'Sessions',
  credentials: 'Passwords',
  enforcement: 'Enforcement',
}

const SECTION_TITLE: Record<PolicySectionFilter, string> = {
  ALL: 'All Security Policy Controls',
  sessions: 'Session Concurrency & Lifetime',
  credentials: 'Password Complexity Baseline',
  enforcement: 'MFA & Network Allowlist Gate',
}

const SECTION_SUBTITLE: Record<PolicySectionFilter, string> = {
  ALL: 'All session ceilings, password baselines, MFA mandates, and network allowlist gates.',
  sessions: 'Control active device ceilings and JWT session expiration windows for staff accounts.',
  credentials: 'Enforce minimum credential length for new admin passwords and credential resets.',
  enforcement:
    'Enforce second-factor verification and restrict dashboard access to trusted office or VPN IPs.',
}

export const SecurityPolicyPage: React.FC = () => {
  const { user } = useAuthStore()
  const canWrite = hasPermission(user, 'security:write')
  const { data, isLoading, isError, refetch, isFetching } = useSecurityPolicy()
  const updateMutation = useUpdateSecurityPolicy()
  const { error } = useToast()

  const [activeSection, setActiveSection] = useState<PolicySectionFilter>('ALL')
  const [editModalOpen, setEditModalOpen] = useState(false)
  const [editSection, setEditSection] = useState<PolicySectionKey | null>(null)
  const [livePolicy, setLivePolicy] = useState<SecurityPolicy | null>(null)
  const [successNotice, setSuccessNotice] = useState<{ title: string; message: string } | null>(null)

  useEffect(() => {
    setLivePolicy(null)
  }, [data])

  const currentPolicy = livePolicy ?? data ?? null

  const openEdit = useCallback(
    (section: PolicySectionKey) => {
      if (!canWrite) return
      setEditSection(section)
      setEditModalOpen(true)
    },
    [canWrite],
  )

  const handleSave = useCallback(
    async (next: SecurityPolicy) => {
      if (!data || !canWrite) return
      try {
        await updateMutation.mutateAsync({
          ...(next.sessionMaxConcurrent !== data.sessionMaxConcurrent
            ? { sessionMaxConcurrent: next.sessionMaxConcurrent }
            : {}),
          ...(next.sessionTtlHours !== data.sessionTtlHours
            ? { sessionTtlHours: next.sessionTtlHours }
            : {}),
          ...(next.passwordMinLength !== data.passwordMinLength
            ? { passwordMinLength: next.passwordMinLength }
            : {}),
          ...(next.requireMfa !== data.requireMfa ? { requireMfa: next.requireMfa } : {}),
          ...(next.ipAllowlistEnabled !== data.ipAllowlistEnabled
            ? { ipAllowlistEnabled: next.ipAllowlistEnabled }
            : {}),
        })
        setLivePolicy(next)
        setEditModalOpen(false)
        setEditSection(null)
        setSuccessNotice({
          title: 'Security Policy Updated',
          message: 'Access control thresholds and authentication rules have been saved.',
        })
      } catch (err) {
        error(
          'Save failed',
          err instanceof Error ? err.message : 'Could not update security policy',
        )
        throw err
      }
    },
    [canWrite, data, updateMutation, error],
  )

  const targetSection: PolicySectionKey =
    activeSection === 'ALL' ? 'sessions' : activeSection

  usePlatformPageActions(
    useMemo(
      () => (
        <div className="flex items-center gap-2">
          <StatusPill
            label={currentPolicy?.requireMfa ? 'MFA Required' : 'MFA Optional'}
            tone={currentPolicy?.requireMfa ? 'emerald' : 'amber'}
          />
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
          {canWrite && currentPolicy && (
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => openEdit(targetSection)}
              icon={<Pencil className="w-3.5 h-3.5" />}
            >
              Edit {SECTION_LABEL[targetSection]}
            </Button>
          )}
        </div>
      ),
      [
        canWrite,
        currentPolicy,
        isFetching,
        openEdit,
        refetch,
        targetSection,
      ],
    ),
  )

  const rows: SecurityPolicyRow[] = useMemo(() => {
    if (!currentPolicy) return []
    const pwdTone =
      currentPolicy.passwordMinLength >= 12
        ? 'emerald'
        : currentPolicy.passwordMinLength >= 10
          ? 'blue'
          : 'amber'
    return [
      {
        id: 'sessionMaxConcurrent',
        section: 'sessions',
        label: 'Max Concurrent Sessions',
        description: 'Active admin tokens allowed per administrator (1–20 devices)',
        value: `${currentPolicy.sessionMaxConcurrent} devices`,
      },
      {
        id: 'sessionTtlHours',
        section: 'sessions',
        label: 'Session TTL',
        description: 'Hours before an active session expires automatically (1–720h)',
        value: `${currentPolicy.sessionTtlHours} hours`,
      },
      {
        id: 'passwordMinLength',
        section: 'credentials',
        label: 'Minimum Password Length',
        description: 'Minimum characters for new passwords and resets (8–128 chars)',
        value: `${currentPolicy.passwordMinLength} chars`,
        pillTone: pwdTone,
      },
      {
        id: 'requireMfa',
        section: 'enforcement',
        label: 'Require MFA for Admin Login',
        description: 'Enforce second-factor verification on dashboard logins',
        value: currentPolicy.requireMfa ? 'Required' : 'Optional',
        pillTone: currentPolicy.requireMfa ? 'emerald' : 'amber',
      },
      {
        id: 'ipAllowlistEnabled',
        section: 'enforcement',
        label: 'IP Allowlist Restriction',
        description: 'Restrict admin sign-ins to allowlisted office or VPN IPs',
        value: currentPolicy.ipAllowlistEnabled ? 'Enforced' : 'Open',
        pillTone: currentPolicy.ipAllowlistEnabled ? 'emerald' : 'slate',
      },
    ]
  }, [currentPolicy])

  const visibleRows = useMemo(
    () =>
      activeSection === 'ALL' ? rows : rows.filter((r) => r.section === activeSection),
    [rows, activeSection],
  )

  if (isLoading) return <SettingsLoading />
  if (isError || !currentPolicy) return <SettingsError />

  const hardeningChecks = [
    currentPolicy.requireMfa,
    currentPolicy.ipAllowlistEnabled,
    currentPolicy.passwordMinLength >= 10,
    currentPolicy.sessionTtlHours <= 72,
    currentPolicy.sessionMaxConcurrent <= 5,
  ]
  const enabledControls = hardeningChecks.filter(Boolean).length
  const postureRating =
    currentPolicy.requireMfa && enabledControls >= 4
      ? { label: 'Hardened Posture', tone: 'emerald' as const }
      : enabledControls >= 2
        ? { label: 'Balanced Posture', tone: 'blue' as const }
        : { label: 'Review Recommended', tone: 'amber' as const }

  const railItems: SettingsSectionRailItem<PolicySectionFilter>[] = [
    { id: 'ALL', label: 'All Controls', icon: ShieldCheck, count: rows.length },
    { id: 'sessions', label: 'Session & Lifetime', icon: Clock },
    { id: 'credentials', label: 'Password Policy', icon: KeyRound },
    { id: 'enforcement', label: 'MFA & Network Gate', icon: Lock },
  ]

  const columns: DataTableColumn<SecurityPolicyRow>[] = [
    {
      key: 'label',
      label: 'Control',
      align: 'left',
      render: (_val: string, row) => (
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-[#1F2B6D]/[0.07] dark:bg-slate-800 text-[#1F2B6D] dark:text-blue-400 flex items-center justify-center shrink-0">
            {SECTION_ICONS[row.section]}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#1F2B6D] dark:text-white truncate">
              {row.label}
            </p>
            <p className="text-[10.5px] text-slate-500 dark:text-slate-400 truncate">
              {row.description}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'value',
      label: 'Current Policy',
      align: 'left',
      render: (val: string, row) =>
        row.pillTone ? (
          <StatusPill label={val} tone={row.pillTone} showDot={false} />
        ) : (
          <span className="text-xs font-bold font-mono text-slate-900 dark:text-white">
            {val}
          </span>
        ),
    },
    ...(activeSection === 'ALL'
      ? [
          {
            key: 'section' as keyof SecurityPolicyRow,
            label: 'Section',
            align: 'center' as const,
            render: (val: string) => (
              <StatusPill
                label={SECTION_LABEL[val as PolicySectionKey]}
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
            onClick={() => openEdit(row.section)}
            icon={<Pencil className="w-3.5 h-3.5" />}
          >
            Edit
          </Button>
        </div>
      ),
    },
  ]

  const currentIcon =
    activeSection === 'ALL' ? (
      <ShieldCheck className="w-4 h-4" />
    ) : (
      SECTION_ICONS[activeSection]
    )

  return (
    <>
      <div className="space-y-4">
        <InfoCardGrid cols={4} className="gap-3.5 w-full min-w-0">
          <InfoCard
            label="Max Concurrent Devices"
            value={currentPolicy.sessionMaxConcurrent}
            icon={Users}
            variant="blue"
            subtitle="Allowed active sessions per admin"
          />
          <InfoCard
            label="Session TTL"
            value={`${currentPolicy.sessionTtlHours}h`}
            icon={Clock}
            variant={currentPolicy.sessionTtlHours <= 72 ? 'green' : 'amber'}
            subtitle="Token expiration horizon"
          />
          <InfoCard
            label="Admin MFA"
            value={currentPolicy.requireMfa ? 'Required' : 'Optional'}
            icon={ShieldCheck}
            variant={currentPolicy.requireMfa ? 'green' : 'amber'}
            subtitle={currentPolicy.requireMfa ? '2FA gate enforced' : 'Second factor not mandated'}
          />
          <InfoCard
            label="IP Allowlist"
            value={currentPolicy.ipAllowlistEnabled ? 'Active' : 'Open'}
            icon={Globe}
            variant={currentPolicy.ipAllowlistEnabled ? 'green' : 'blue'}
            subtitle={
              currentPolicy.ipAllowlistEnabled
                ? 'Restricted to office/VPN IPs'
                : 'Any origin permitted'
            }
          />
        </InfoCardGrid>

        <div className={SETTINGS_STUDIO_GRID_CLASS}>
          {/* Column 1: Studio Section Rail */}
          <SettingsSectionRail
            items={railItems}
            activeId={activeSection}
            onSelect={(sec) => setActiveSection(sec)}
          />

          {/* Column 2: Security Controls Table */}
          <div className="min-w-0 space-y-4">
            <SectionCard
              title={SECTION_TITLE[activeSection]}
              subtitle={SECTION_SUBTITLE[activeSection]}
              icon={currentIcon}
              hideDividers
              className="rounded-2xl"
              bodyClassName="p-0"
              headerRight={
                <StatusPill label={postureRating.label} tone={postureRating.tone} />
              }
            >
              <div className="pt-2">
                <DataTable
                  columns={columns}
                  data={visibleRows}
                  rowIdKey="id"
                  pageSizeOptions={[20]}
                  hideToolbar
                  hidePagination
                  compact
                  onRowClick={(row) => openEdit(row.section)}
                  className="border-0 rounded-none shadow-none"
                />
              </div>
            </SectionCard>
          </div>

          {/* Column 3: Sticky Security Posture Snapshot */}
          <div className="lg:sticky lg:top-4 space-y-3">
            <SectionCard
              title="Security Posture Snapshot"
              subtitle="Live policy summary"
              icon={<ShieldCheck className="w-4 h-4" />}
              iconTone="solid"
              hideDividers
              className="rounded-2xl"
              bodyClassName="p-4 pt-3 space-y-3"
            >
              <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 px-3.5 py-2.5 flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#1F2B6D] dark:text-white">
                  Hardening Check ({enabledControls}/5)
                </span>
                <StatusPill label={postureRating.label} tone={postureRating.tone} showDot={false} />
              </div>

              <SpecList>
                <SpecRow
                  label="Concurrent Sessions"
                  value={`${currentPolicy.sessionMaxConcurrent} max`}
                />
                <SpecRow
                  label="Session Lifetime"
                  value={`${currentPolicy.sessionTtlHours} hours`}
                />
                <SpecRow
                  label="Min Password Length"
                  value={`${currentPolicy.passwordMinLength} chars`}
                />
                <SpecRow
                  label="Admin MFA"
                  value={
                    <StatusPill
                      label={currentPolicy.requireMfa ? 'Required' : 'Optional'}
                      tone={currentPolicy.requireMfa ? 'emerald' : 'amber'}
                    />
                  }
                />
                <SpecRow
                  label="IP Allowlist"
                  value={
                    <StatusPill
                      label={currentPolicy.ipAllowlistEnabled ? 'Enforced' : 'Disabled'}
                      tone={currentPolicy.ipAllowlistEnabled ? 'emerald' : 'slate'}
                    />
                  }
                />
              </SpecList>
            </SectionCard>

            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-3.5 shadow-sm flex items-start gap-2.5 text-xs text-slate-500">
              <Info className="w-4 h-4 text-[#1F2B6D] shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                Policy changes apply immediately to new admin sign-ins and password updates across all staff roles.
              </p>
            </div>
          </div>
        </div>
      </div>

      <SecurityPolicyEditModal
        isOpen={editModalOpen}
        section={editSection}
        values={currentPolicy}
        isPending={updateMutation.isPending}
        onClose={() => {
          setEditModalOpen(false)
          setEditSection(null)
        }}
        onSubmit={handleSave}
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

export default SecurityPolicyPage
