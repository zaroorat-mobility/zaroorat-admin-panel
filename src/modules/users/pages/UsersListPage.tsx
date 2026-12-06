import React, { useEffect, useMemo, useState } from 'react'
import {
  Plus,
  Users,
  UserCheck,
  UserX,
  Eye,
  Edit,
  Trash2,
  Mail,
  AlertTriangle,
  Settings,
} from 'lucide-react'
import { useMatch, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useUsers, useDeleteUser, useResendUserInvite } from '../hooks'
import { useAuthStore } from '@/store/auth.store'
import { useToast } from '@/shared/context/toast'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { StatusBadge } from '@/shared/components/StatusBadge'
import { ConfirmationModal } from '@/shared/components/ConfirmationModal'
import { SuccessModal } from '@/shared/components/SuccessModal'
import { Button } from '@/shared/components/ui/Button'
import { InfoCard, InfoCardGrid } from '@/shared/components/InfoCard'
import { PageWrapper } from '@/app/layouts/PageWrapper'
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
import { ActionDropdown } from '@/modules/driver-management/components/ActionDropdown'
import { hasPermission, roleDisplayName } from '@/infrastructure/permissions'
import { CreateAdminUserModal, EditAdminUserModal, ViewAdminUserModal } from '../components'
import type { UserEntity } from '../types'

type UserStatusTab = 'all' | 'active' | 'inactive'

const formatDate = (value?: string | null): string => {
  if (!value) return '—'
  return new Date(value).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

export const UsersListPage: React.FC = () => {
  const navigate = useNavigate()
  const { id: routeEditId } = useParams<{ id: string }>()
  const isNewRoute = Boolean(useMatch('/access-control/users/new'))
  const isEditRoute = Boolean(useMatch('/access-control/users/:id/edit'))
  const [searchParams, setSearchParams] = useSearchParams()
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [editingUser, setEditingUser] = useState<UserEntity | null>(null)
  const [viewingUser, setViewingUser] = useState<UserEntity | null>(null)
  const [successNotice, setSuccessNotice] = useState<{
    title: string
    message: string
    primaryButtonText: string
    secondaryButtonText?: string
    viewUser?: UserEntity
  } | null>(null)
  const [emailWarning, setEmailWarning] = useState<{
    userId: string
    email: string
    reason: string
  } | null>(null)
  const [activeTab, setActiveTab] = useState<UserStatusTab>('all')
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('all')
  const [lastUpdated, setLastUpdated] = useState(() => formatExecutiveTimestamp())

  const authUser = useAuthStore((s) => s.user)
  const canViewSettings = hasPermission(authUser, 'settings:read')
  const { data, isLoading, isFetching, isError, refetch } = useUsers()
  const { mutate: deleteUser, isPending: isDeleting } = useDeleteUser()
  const { mutate: resendInvite, isPending: isResending } = useResendUserInvite()
  const { error: showError, success: showSuccess } = useToast()

  const activeData = useMemo(() => data?.data ?? [], [data?.data])
  const totalUsers = activeData.length
  const activeUsers = useMemo(
    () => activeData.filter((u) => u.status === 'active').length,
    [activeData],
  )
  const inactiveUsers = totalUsers - activeUsers

  const handleRefresh = async () => {
    await refetch()
    setLastUpdated(formatExecutiveTimestamp())
  }

  useEffect(() => {
    if (isNewRoute) {
      setIsCreateModalOpen(true)
    }
  }, [isNewRoute])

  useEffect(() => {
    if (isEditRoute && routeEditId && activeData.length > 0) {
      const match = activeData.find((u) => u.id === routeEditId)
      if (match) {
        setEditingUser(match)
      }
    }
  }, [isEditRoute, routeEditId, activeData])

  useEffect(() => {
    const viewId = searchParams.get('view')
    const editMode = searchParams.get('edit') === 'true'
    if (viewId && activeData.length > 0) {
      const match = activeData.find((u) => u.id === viewId)
      if (editMode && match) {
        setEditingUser(match)
      } else {
        setViewingUser(match || ({ id: viewId } as UserEntity))
      }
    }
  }, [searchParams, activeData])

  const handleCloseCreateModal = () => {
    setIsCreateModalOpen(false)
    if (isNewRoute) {
      navigate('/access-control/users', { replace: true })
    }
  }

  const handleCloseEditModal = () => {
    setEditingUser(null)
    if (isEditRoute) {
      navigate('/access-control/users', { replace: true })
    } else if (searchParams.get('view') && searchParams.get('edit')) {
      const next = new URLSearchParams(searchParams)
      next.delete('view')
      next.delete('edit')
      setSearchParams(next, { replace: true })
    }
  }

  const handleCloseViewModal = () => {
    setViewingUser(null)
    if (searchParams.get('view')) {
      const next = new URLSearchParams(searchParams)
      next.delete('view')
      setSearchParams(next, { replace: true })
    }
  }

  const roleOptions = useMemo(() => {
    const uniqueRoles = Array.from(new Set(activeData.map((u) => u.role).filter(Boolean))).sort()
    return [
      { value: 'all', label: 'All roles' },
      ...uniqueRoles.map((role) => ({
        value: role,
        label: roleDisplayName(role),
      })),
    ]
  }, [activeData])

  const filteredData = useMemo(() => {
    const q = search.trim().toLowerCase()
    return activeData.filter((user) => {
      if (activeTab === 'active' && user.status !== 'active') return false
      if (activeTab === 'inactive' && user.status === 'active') return false
      if (roleFilter !== 'all' && user.role !== roleFilter) return false

      if (q) {
        const hay = [user.name, user.email, user.phone, user.role, roleDisplayName(user.role)]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [activeData, activeTab, search, roleFilter])

  const hasFilters = Boolean(search.trim() || roleFilter !== 'all')

  const tabs: ExecutiveTabItem[] = [
    { id: 'all', label: 'All Users', count: totalUsers },
    { id: 'active', label: 'Active', count: activeUsers },
    { id: 'inactive', label: 'Inactive', count: inactiveUsers },
  ]

  const columns: DataTableColumn<UserEntity>[] = [
    {
      key: 'name',
      label: 'Name',
      sortable: true,
      align: 'left',
      render: (value, row) => (
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-[#1F2B6D]/[0.07] dark:bg-slate-800 text-[#1F2B6D] dark:text-blue-400 flex items-center justify-center font-bold text-xs shrink-0">
            {String(value || 'A').charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <span className="font-semibold text-xs text-slate-900 dark:text-slate-100 block truncate">
              {value}
            </span>
            {row.phone && (
              <span className="text-[11px] text-slate-400 block truncate">{row.phone}</span>
            )}
          </div>
        </div>
      ),
    },
    {
      key: 'email',
      label: 'Email',
      sortable: true,
      align: 'left',
      render: (value) => (
        <span className="text-xs text-slate-700 dark:text-slate-300">{value}</span>
      ),
    },
    {
      key: 'role',
      label: 'Role',
      sortable: true,
      render: (value) => (
        <span className="font-semibold text-xs text-[#1F2B6D] dark:text-blue-400">
          {roleDisplayName(String(value))}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      sortable: true,
      align: 'center',
      render: (value) => <StatusBadge status={value} />,
    },
    {
      key: 'lastLogin',
      label: 'Last login',
      sortable: true,
      render: (value) => (
        <span className="text-xs text-slate-500 dark:text-slate-400">
          {formatDate(value as string | null)}
        </span>
      ),
    },
    {
      key: 'createdAt',
      label: 'Created',
      sortable: true,
      render: (value) => (
        <span className="text-xs text-slate-500 dark:text-slate-400">
          {formatDate(value as string)}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'center',
      render: (_, row) => (
        <div
          className="flex items-center justify-center gap-1.5"
          onClick={(e) => e.stopPropagation()}
        >
          <Button
            type="button"
            variant="outline"
            size="sm"
            icon={<Eye className="w-3.5 h-3.5" />}
            onClick={() => setViewingUser(row)}
          >
            View
          </Button>
          <ActionDropdown
            actions={[
              {
                label: 'View Details',
                icon: <Eye className="h-3.5 w-3.5 text-[#1F2B6D] dark:text-blue-400" />,
                onClick: () => setViewingUser(row),
              },
              {
                label: 'Edit User',
                icon: <Edit className="h-3.5 w-3.5 text-[#1F2B6D] dark:text-blue-400" />,
                onClick: () => setEditingUser(row),
              },
              {
                label: 'Resend Setup Link',
                icon: <Mail className="h-3.5 w-3.5 text-[#1F2B6D] dark:text-blue-400" />,
                onClick: () => {
                  resendInvite(row.id, {
                    onSuccess: (summary) => {
                      if (summary.emailSent) {
                        setEmailWarning(null)
                        setSuccessNotice({
                          title: 'Setup Link Dispatched',
                          message: `A secure password setup email was sent to ${row.email}${summary.smsSent ? ' and an SMS alert was delivered' : ''}.`,
                          primaryButtonText: 'Back to Directory',
                        })
                      } else {
                        const reason =
                          summary.emailMessage ||
                          'SMTP email transport is not configured or reachable.'
                        setEmailWarning({ userId: row.id, email: row.email, reason })
                        showError('Setup Email Not Sent', reason)
                      }
                    },
                    onError: (err) => {
                      showError(
                        'Could Not Resend Setup Link',
                        err instanceof Error ? err.message : 'Request failed',
                      )
                    },
                  })
                },
              },
              {
                label: 'Delete User',
                icon: <Trash2 className="h-3.5 w-3.5" />,
                onClick: () => setDeleteId(row.id),
                variant: 'danger',
              },
            ]}
          />
        </div>
      ),
    },
  ]

  const handleDeleteConfirm = () => {
    if (deleteId) {
      const targetUser = activeData.find((u) => u.id === deleteId)
      deleteUser(deleteId, {
        onSuccess: () => {
          setDeleteId(null)
          void handleRefresh()
          setSuccessNotice({
            title: 'Admin User Removed',
            message: `${targetUser?.name || 'The staff account'} has been removed from admin dashboard access.`,
            primaryButtonText: 'Back to Directory',
          })
        },
      })
    }
  }

  return (
    <PageWrapper className={EXECUTIVE_PAGE_WRAPPER_CLASS}>
      <ExecutivePageHeader
        title="Admin Users"
        description="Staff accounts that can sign in to this admin panel."
        lastUpdated={lastUpdated}
        onRefresh={() => void handleRefresh()}
        isRefreshing={isFetching}
        actions={
          <Button
            type="button"
            variant="primary"
            size="md"
            onClick={() => setIsCreateModalOpen(true)}
            icon={<Plus className="h-4 w-4" />}
          >
            Add Admin User
          </Button>
        }
      />

      {emailWarning && (
        <div
          role="alert"
          className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left"
        >
          <div className="flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">
                Password setup email was not delivered to {emailWarning.email}
              </p>
              <p className="text-amber-800/90 dark:text-amber-300/90 mt-0.5">
                {emailWarning.reason}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {canViewSettings && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                icon={<Settings className="w-3.5 h-3.5" />}
                onClick={() => navigate('/platform/settings/integrations/email')}
              >
                Email Settings
              </Button>
            )}
            <Button
              type="button"
              variant="primary"
              size="sm"
              loading={isResending}
              icon={<Mail className="w-3.5 h-3.5" />}
              onClick={() => {
                resendInvite(emailWarning.userId, {
                  onSuccess: (summary) => {
                    if (summary.emailSent) {
                      setEmailWarning(null)
                      showSuccess('Setup Link Sent', `Password setup email sent to ${emailWarning.email}.`)
                    } else {
                      const reason =
                        summary.emailMessage || 'SMTP email transport is not configured or reachable.'
                      setEmailWarning({ ...emailWarning, reason })
                      showError('Setup Email Not Sent', reason)
                    }
                  },
                  onError: (err) => {
                    showError('Retry Failed', err instanceof Error ? err.message : 'Request failed')
                  },
                })
              }}
            >
              Retry Send
            </Button>
          </div>
        </div>
      )}

      <InfoCardGrid cols={3} className="gap-3.5">
        <InfoCard
          label="Total Admins"
          value={totalUsers}
          icon={Users}
          variant="blue"
          subtitle={`${activeUsers} active • ${inactiveUsers} inactive`}
          loading={isLoading}
        />
        <InfoCard
          label="Active"
          value={activeUsers}
          icon={UserCheck}
          variant="blue"
          subtitle="Full access granted"
          loading={isLoading}
        />
        <InfoCard
          label="Inactive"
          value={inactiveUsers}
          icon={UserX}
          variant="blue"
          subtitle={inactiveUsers > 0 ? 'Needs attention' : 'All accounts active'}
          loading={isLoading}
        />
      </InfoCardGrid>

      <PillTabs
        tabs={tabs}
        activeTab={activeTab}
        onChange={(id) => setActiveTab(id as UserStatusTab)}
      />

      <ExecutiveFilterBar
        hasActiveFilters={hasFilters}
        onReset={() => {
          setSearch('')
          setRoleFilter('all')
        }}
      >
        <ExecutiveSearchInput
          label="Search"
          value={search}
          onChange={setSearch}
          placeholder="Search admin users by name, email, phone, or role..."
          className="lg:col-span-7"
        />
        <ExecutiveFilterSelect
          label="Role"
          value={roleFilter}
          onChange={setRoleFilter}
          options={roleOptions}
          className="lg:col-span-5"
        />
      </ExecutiveFilterBar>

      <SectionCard
        title="Admin Accounts"
        description="Staff directory, role assignments, and last sign-in telemetry"
        count={filteredData.length}
      >
        <DataTable
          columns={columns}
          data={filteredData}
          selectedIds={selectedIds}
          onSelectionChange={setSelectedIds}
          onRowClick={(row) => setViewingUser(row)}
          hideToolbar
          compact
          isLoading={isLoading}
          isError={isError}
          onRetry={refetch}
          emptyState={{
            title: 'No admin users found',
            description: hasFilters
              ? 'No admin users match the selected search or role filter.'
              : 'Create the first admin user to grant dashboard access.',
            actionLabel: !hasFilters ? 'Add Admin User' : undefined,
            onAction: !hasFilters ? () => setIsCreateModalOpen(true) : undefined,
          }}
        />
      </SectionCard>

      <ConfirmationModal
        isOpen={!!deleteId}
        onCancel={() => setDeleteId(null)}
        onConfirm={handleDeleteConfirm}
        title="Delete admin user"
        description="This revokes dashboard access for this account. This action cannot be undone."
        itemName={activeData.find((u) => u.id === deleteId)?.name}
        loading={isDeleting}
        variant="danger"
      />

      <CreateAdminUserModal
        isOpen={isCreateModalOpen}
        onClose={handleCloseCreateModal}
        onSuccess={(createdUser) => {
          void handleRefresh()
          const notif = createdUser?.notification
          if (notif && !notif.emailSent) {
            const reason =
              notif.emailMessage || 'SMTP email transport is not configured or reachable.'
            setEmailWarning({
              userId: createdUser.id,
              email: createdUser.email,
              reason,
            })
            showError('User Created, Setup Email Not Sent', reason)
            return
          }
          setEmailWarning(null)
          const deliveryText = notif?.emailSent
            ? ` A secure password setup link was emailed to ${createdUser.email}${notif.smsSent ? ' and an SMS notice was sent' : ''}.`
            : ''
          setSuccessNotice({
            title: 'Admin User Created',
            message: `${createdUser?.name || 'Admin user'} has been provisioned with ${roleDisplayName(createdUser?.role || 'admin')} access.${deliveryText}`,
            primaryButtonText: createdUser?.id ? 'View Account' : 'Back to Directory',
            secondaryButtonText: createdUser?.id ? 'Back to Directory' : undefined,
            viewUser: createdUser?.id ? createdUser : undefined,
          })
        }}
      />

      <EditAdminUserModal
        isOpen={!!editingUser}
        onClose={handleCloseEditModal}
        user={editingUser}
        onSuccess={(updatedUser) => {
          void handleRefresh()
          setSuccessNotice({
            title: 'Admin User Updated',
            message: `${updatedUser?.name || 'Admin user'} profile details and role permissions have been updated.`,
            primaryButtonText: 'Back to Directory',
          })
        }}
      />

      <ViewAdminUserModal
        isOpen={!!viewingUser}
        onClose={handleCloseViewModal}
        user={viewingUser}
        onEdit={(user) => {
          handleCloseViewModal()
          setEditingUser(user)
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
          const target = successNotice?.viewUser
          setSuccessNotice(null)
          if (target) {
            setViewingUser(target)
          }
        }}
        onSecondaryAction={
          successNotice?.secondaryButtonText ? () => setSuccessNotice(null) : undefined
        }
      />
    </PageWrapper>
  )
}

export default UsersListPage
