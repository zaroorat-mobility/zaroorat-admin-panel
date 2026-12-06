import React from 'react'
import { User, Edit3 } from 'lucide-react'
import { Modal } from '@/shared/components/ui/Modal'
import { Button } from '@/shared/components/ui/Button'
import { Badge } from '@/shared/components/ui/Badge'
import { StatusBadge } from '@/shared/components/StatusBadge'
import { roleDisplayName } from '@/infrastructure/permissions'
import { useUser } from '../hooks'
import type { UserEntity } from '../types'

export interface ViewAdminUserModalProps {
  isOpen: boolean
  onClose: () => void
  user: UserEntity | null
  onEdit?: (user: UserEntity) => void
}

export const ViewAdminUserModal: React.FC<ViewAdminUserModalProps> = ({
  isOpen,
  onClose,
  user,
  onEdit,
}) => {
  const { data: userDetails, isLoading } = useUser(isOpen && user ? user.id : '')
  const fullUser = userDetails || user

  if (!isOpen || !user) return null

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      icon={<User className="w-5 h-5" />}
      title={fullUser?.name || 'Admin User Details'}
      subtitle={
        fullUser ? `Role: ${roleDisplayName(fullUser.role)}` : 'Administrative staff profile'
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={onClose}>
            Close
          </Button>
          {onEdit && (
            <Button
              type="button"
              variant="primary"
              icon={<Edit3 className="h-4 w-4" />}
              onClick={() => {
                onClose()
                onEdit(fullUser)
              }}
            >
              Edit User
            </Button>
          )}
        </>
      }
    >
      <div className="space-y-5 text-left">
        {/* Status Summary Strip */}
        <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50/70 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Account Status</p>
            <p className="text-sm font-bold text-[#1F2B6D] dark:text-white truncate mt-0.5">
              {fullUser ? roleDisplayName(fullUser.role) : '—'}
            </p>
          </div>
          {fullUser?.status && <StatusBadge status={fullUser.status} />}
        </div>

        {/* Profile Details Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/50">
          <div className="space-y-1">
            <span className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 uppercase tracking-wider">
              Full Name
            </span>
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              {fullUser?.name || '—'}
            </p>
          </div>

          <div className="space-y-1">
            <span className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 uppercase tracking-wider">
              Email Address
            </span>
            <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
              {fullUser?.email || '—'}
            </p>
          </div>

          <div className="space-y-1">
            <span className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 uppercase tracking-wider">
              Contact Phone
            </span>
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              {fullUser?.phone || '—'}
            </p>
          </div>

          <div className="space-y-1">
            <span className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 uppercase tracking-wider">
              System Role
            </span>
            <p className="text-sm font-semibold text-[#1F2B6D] dark:text-blue-400">
              {fullUser ? roleDisplayName(fullUser.role) : '—'}
            </p>
          </div>

          <div className="space-y-1">
            <span className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 uppercase tracking-wider">
              Account Created
            </span>
            <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
              {fullUser?.createdAt
                ? new Date(fullUser.createdAt).toLocaleString('en-IN', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })
                : '—'}
            </p>
          </div>

          <div className="space-y-1">
            <span className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 uppercase tracking-wider">
              Last Login
            </span>
            <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
              {fullUser?.lastLogin
                ? new Date(fullUser.lastLogin).toLocaleString('en-IN', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })
                : 'Never'}
            </p>
          </div>
        </div>

        {/* Assigned Privilege Permissions */}
        <div className="p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 uppercase tracking-wider">
              Assigned Permissions
            </span>
            {isLoading && (
              <span className="text-[11px] text-slate-400 animate-pulse">Loading permissions...</span>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5 min-h-[32px] items-center">
            {userDetails?.permissions && userDetails.permissions.length > 0 ? (
              userDetails.permissions.map((perm) => (
                <Badge
                  key={perm}
                  variant="secondary"
                  className="font-mono text-[11px] px-2.5 py-0.5 bg-[#1F2B6D]/[0.07] dark:bg-slate-800 text-[#1F2B6D] dark:text-blue-400 border border-[#1F2B6D]/15 dark:border-slate-700"
                >
                  {perm}
                </Badge>
              ))
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isLoading
                  ? 'Fetching permissions...'
                  : 'Standard role-based permissions granted by system policy.'}
              </p>
            )}
          </div>
        </div>
      </div>
    </Modal>
  )
}

export default ViewAdminUserModal
