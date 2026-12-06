import React, { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { InfoCard, InfoCardGrid } from '@/shared/components/InfoCard'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { SuccessModal } from '@/shared/components/SuccessModal'
import { Button } from '@/shared/components/ui/Button'
import {
  ExecutiveFilterBar,
  ExecutivePageHeader,
  ExecutiveSearchInput,
  PillTabs,
  SectionCard,
  EXECUTIVE_PAGE_WRAPPER_CLASS,
  formatExecutiveTimestamp,
  type ExecutiveTabItem,
} from '@/shared/components/executive'
import {
  ROLE_CATALOG,
  roleDisplayName,
} from '@/infrastructure/permissions'
import {
  getRbacPermissions,
  getRbacRoles,
  type RbacRole,
} from '../api'
import {
  CreateRoleModal,
  DeleteRoleModal,
  RolePermissionsModal,
} from '../components'
import {
  ShieldCheck,
  Users,
  Layers,
  Lock,
  Plus,
  SlidersHorizontal,
  Eye,
  Shield,
  Trash2,
} from 'lucide-react'
import { cn } from '@/shared/utils'

type RoleTab = 'all' | 'custom' | 'system'

export const RoleAccessPage: React.FC = () => {
  const permissionsQuery = useQuery({ queryKey: ['rbac', 'permissions'], queryFn: getRbacPermissions })
  const rolesQuery = useQuery({ queryKey: ['rbac', 'roles'], queryFn: getRbacRoles })

  const [activeTab, setActiveTab] = useState<RoleTab>('all')
  const [search, setSearch] = useState('')
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [activeRoleSlug, setActiveRoleSlug] = useState<string | null>(null)
  const [deletingRole, setDeletingRole] = useState<RbacRole | null>(null)
  const [createdFallbackRole, setCreatedFallbackRole] = useState<RbacRole | null>(null)
  const [successNotice, setSuccessNotice] = useState<{
    title: string
    message: string
    primaryButtonText: string
    secondaryButtonText?: string
    nextRoleSlug?: string
  } | null>(null)
  const [lastUpdated, setLastUpdated] = useState(() => formatExecutiveTimestamp())

  const roles = useMemo(() => rolesQuery.data ?? [], [rolesQuery.data])
  const assignablePermissions = useMemo(
    () =>
      (permissionsQuery.data ?? []).filter(
        (permission) =>
          !permission.locked &&
          permission.code !== 'school:read' &&
          permission.code !== 'carpooling:read',
      ),
    [permissionsQuery.data],
  )
  const assignableSet = useMemo(
    () => new Set(assignablePermissions.map((p) => p.code)),
    [assignablePermissions],
  )

  const customRolesCount = useMemo(() => roles.filter((r) => !r.isSystem).length, [roles])
  const systemRolesCount = roles.length - customRolesCount

  const activeModalRole = useMemo(() => {
    if (!activeRoleSlug) return null
    return (
      roles.find((r) => r.slug === activeRoleSlug) ??
      (createdFallbackRole?.slug === activeRoleSlug ? createdFallbackRole : null)
    )
  }, [activeRoleSlug, roles, createdFallbackRole])

  const filteredRoles = useMemo(() => {
    const q = search.trim().toLowerCase()
    return roles.filter((role) => {
      if (activeTab === 'custom' && role.isSystem) return false
      if (activeTab === 'system' && !role.isSystem) return false

      if (q) {
        const catalogDesc = ROLE_CATALOG.find((c) => c.slug === role.slug)?.description
        const hay = [
          role.name,
          roleDisplayName(role.slug, role.name),
          role.slug,
          role.description,
          catalogDesc,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [roles, activeTab, search])

  const handleRefresh = async () => {
    await Promise.allSettled([permissionsQuery.refetch(), rolesQuery.refetch()])
    setLastUpdated(formatExecutiveTimestamp())
  }

  const isFetchingAny = permissionsQuery.isFetching || rolesQuery.isFetching
  const isLoadingAny = permissionsQuery.isLoading || rolesQuery.isLoading
  const isErrorAny = permissionsQuery.isError || rolesQuery.isError

  const tabs: ExecutiveTabItem[] = [
    { id: 'all', label: 'All Roles', count: roles.length },
    { id: 'custom', label: 'Custom Roles', count: customRolesCount },
    { id: 'system', label: 'System Roles', count: systemRolesCount },
  ]

  const columns: DataTableColumn<RbacRole>[] = [
    {
      key: 'name',
      label: 'Role',
      sortable: true,
      align: 'left',
      render: (_, row) => (
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#1F2B6D]/[0.07] dark:bg-slate-800 text-[#1F2B6D] dark:text-blue-400 flex items-center justify-center shrink-0">
            {row.editable ? <Shield className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
          </div>
          <div className="min-w-0">
            <span className="font-bold text-xs text-slate-900 dark:text-slate-100 block truncate">
              {roleDisplayName(row.slug, row.name)}
            </span>
            <span className="font-mono text-[11px] text-slate-400 block truncate">
              {row.slug}
            </span>
          </div>
        </div>
      ),
    },
    {
      key: 'description',
      label: 'Description',
      align: 'left',
      render: (_, row) => {
        const desc =
          ROLE_CATALOG.find((item) => item.slug === row.slug)?.description || row.description
        return (
          <span className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 max-w-md">
            {desc || '—'}
          </span>
        )
      },
    },
    {
      key: 'isSystem',
      label: 'Type',
      sortable: true,
      align: 'center',
      render: (_, row) => {
        const isCustom = !row.isSystem
        return (
          <span
            className={cn(
              'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold',
              isCustom
                ? 'bg-[#1F2B6D]/[0.08] text-[#1F2B6D] dark:bg-blue-500/15 dark:text-blue-400'
                : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
            )}
          >
            {!row.editable && <Lock className="w-3 h-3" />}
            {isCustom ? 'Custom Role' : 'System Role'}
          </span>
        )
      },
    },
    {
      key: 'permissionCodes',
      label: 'Module Access',
      align: 'center',
      render: (_, row) => {
        const total = assignablePermissions.length
        const granted = row.permissionCodes.filter((c) => assignableSet.has(c)).length
        const pct = total > 0 ? Math.round((granted / total) * 100) : 0

        if (row.slug === 'system_admin') {
          return (
            <span className="text-xs font-semibold text-[#1F2B6D] dark:text-blue-400">
              Full System Access
            </span>
          )
        }

        return (
          <div className="w-36 mx-auto space-y-1">
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700 dark:text-slate-300">
              <span>
                {granted} / {total} scopes
              </span>
              <span className="text-[#1F2B6D] dark:text-blue-400">{pct}%</span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-[#1F2B6D] dark:bg-blue-400 transition-all duration-300"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        )
      },
    },
    {
      key: 'assignedUsersCount',
      label: 'Assigned Admins',
      align: 'center',
      render: (value) => {
        const count = typeof value === 'number' ? value : 0
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
            {count} {count === 1 ? 'admin' : 'admins'}
          </span>
        )
      },
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (_, row) => {
        const canDelete = row.editable && !row.isSystem
        return (
          <div className="flex items-center justify-end gap-2" onClick={(e) => e.stopPropagation()}>
            <Button
              type="button"
              variant="outline"
              size="sm"
              icon={
                row.editable ? (
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
                ) : (
                  <Eye className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
                )
              }
              onClick={() => setActiveRoleSlug(row.slug)}
            >
              {row.editable ? 'Manage Permissions' : 'View Permissions'}
            </Button>
            {canDelete && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-label={`Delete role ${roleDisplayName(row.slug, row.name)}`}
                title={`Delete role ${roleDisplayName(row.slug, row.name)}`}
                className="text-rose-600 hover:text-rose-700 hover:border-rose-300 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                icon={<Trash2 className="w-3.5 h-3.5" />}
                onClick={() => setDeletingRole(row)}
              >
                Delete
              </Button>
            )}
          </div>
        )
      },
    },
  ]

  return (
    <PageWrapper className={EXECUTIVE_PAGE_WRAPPER_CLASS}>
      <ExecutivePageHeader
        title="Roles & Permissions"
        description="Assign module capabilities to staff roles. Click any role to configure module access."
        lastUpdated={lastUpdated}
        onRefresh={() => void handleRefresh()}
        isRefreshing={isFetchingAny}
        actions={
          <Button
            type="button"
            variant="primary"
            size="md"
            icon={<Plus className="w-4 h-4" />}
            onClick={() => setIsCreateModalOpen(true)}
          >
            Create Role
          </Button>
        }
      />

      <InfoCardGrid cols={4} className="gap-3.5">
        <InfoCard
          label="Total Roles"
          value={roles.length}
          icon={ShieldCheck}
          variant="blue"
          subtitle="Configured RBAC profiles"
          loading={isLoadingAny}
        />
        <InfoCard
          label="Custom Roles"
          value={customRolesCount}
          icon={Users}
          variant="blue"
          subtitle="Editable permission sets"
          loading={isLoadingAny}
        />
        <InfoCard
          label="System Roles"
          value={systemRolesCount}
          icon={Lock}
          variant="blue"
          subtitle="Built-in platform roles"
          loading={isLoadingAny}
        />
        <InfoCard
          label="Assignable Scopes"
          value={assignablePermissions.length}
          icon={Layers}
          variant="blue"
          subtitle="Across module categories"
          loading={isLoadingAny}
        />
      </InfoCardGrid>

      <PillTabs
        tabs={tabs}
        activeTab={activeTab}
        onChange={(id) => setActiveTab(id as RoleTab)}
      />

      <ExecutiveFilterBar
        hasActiveFilters={Boolean(search.trim())}
        onReset={() => setSearch('')}
      >
        <ExecutiveSearchInput
          label="Search Roles"
          value={search}
          onChange={setSearch}
          placeholder="Search by role name, slug, or description..."
          className="lg:col-span-12"
        />
      </ExecutiveFilterBar>

      <SectionCard
        title="RBAC Roles Directory"
        description="Select a role to view or configure granular module capabilities"
        count={filteredRoles.length}
      >
        <DataTable
          columns={columns}
          data={filteredRoles}
          rowIdKey="slug"
          onRowClick={(row) => setActiveRoleSlug(row.slug)}
          hideToolbar
          compact
          isLoading={isLoadingAny}
          isError={isErrorAny}
          onRetry={() => void handleRefresh()}
          emptyState={{
            title: 'No roles match your search',
            description: search.trim()
              ? 'No configured roles match the current search filter.'
              : 'Create a custom role to configure staff module permissions.',
            actionLabel: !search.trim() ? 'Create Role' : undefined,
            onAction: !search.trim() ? () => setIsCreateModalOpen(true) : undefined,
          }}
        />
      </SectionCard>

      <CreateRoleModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onCreated={(created) => {
          setCreatedFallbackRole(created)
          setLastUpdated(formatExecutiveTimestamp())
          setSuccessNotice({
            title: 'Custom Role Created',
            message: `${roleDisplayName(created.slug, created.name)} has been created. Click Configure Permissions to assign module access.`,
            primaryButtonText: 'Configure Permissions',
            secondaryButtonText: 'Back to Roles',
            nextRoleSlug: created.slug,
          })
        }}
      />

      <RolePermissionsModal
        isOpen={Boolean(activeModalRole)}
        onClose={() => {
          setActiveRoleSlug(null)
          setCreatedFallbackRole(null)
        }}
        role={activeModalRole}
        assignablePermissions={assignablePermissions}
        onSaved={(info) => {
          setLastUpdated(formatExecutiveTimestamp())
          setSuccessNotice({
            title: 'Role Permissions Updated',
            message: info
              ? `${info.roleLabel} module capabilities (${info.count} active grants) have been saved successfully.`
              : 'Role permission grants have been saved and will apply immediately.',
            primaryButtonText: 'Done',
          })
        }}
      />

      <DeleteRoleModal
        isOpen={Boolean(deletingRole)}
        onClose={() => setDeletingRole(null)}
        role={deletingRole}
        allRoles={roles}
        onDeleted={(info) => {
          setLastUpdated(formatExecutiveTimestamp())
          setSuccessNotice({
            title: 'Role Deleted',
            message:
              info.reassignedUsersCount > 0 && info.reassignedToSlug
                ? `${info.roleLabel} was deleted and ${info.reassignedUsersCount} admin account${info.reassignedUsersCount === 1 ? ' was' : 's were'} reassigned to ${roleDisplayName(info.reassignedToSlug)}.`
                : `${info.roleLabel} has been deleted from RBAC roles.`,
            primaryButtonText: 'Back to Roles',
          })
        }}
      />

      <SuccessModal
        isOpen={Boolean(successNotice)}
        onClose={() => setSuccessNotice(null)}
        title={successNotice?.title}
        message={successNotice?.message}
        primaryButtonText={successNotice?.primaryButtonText}
        secondaryButtonText={successNotice?.secondaryButtonText}
        onPrimaryAction={() => {
          const nextSlug = successNotice?.nextRoleSlug
          setSuccessNotice(null)
          if (nextSlug) {
            setActiveRoleSlug(nextSlug)
          }
        }}
        onSecondaryAction={
          successNotice?.secondaryButtonText ? () => setSuccessNotice(null) : undefined
        }
      />
    </PageWrapper>
  )
}

export default RoleAccessPage
