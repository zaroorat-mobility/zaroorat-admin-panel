import React, { useEffect, useMemo, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, Trash2, AlertCircle } from 'lucide-react'
import { Modal } from '@/shared/components/ui/Modal'
import { Button } from '@/shared/components/ui/Button'
import CustomSelect from '@/shared/components/ui/CustomSelect'
import { useToast } from '@/shared/context/toast'
import { roleDisplayName } from '@/infrastructure/permissions'
import { deleteRbacRole, type DeleteRbacRoleResult, type RbacRole } from '../api'
import { resolveRoleDescription } from './RoleAccessSummary'

export interface DeleteRoleModalProps {
  isOpen: boolean
  onClose: () => void
  role: RbacRole | null
  allRoles: RbacRole[]
  onDeleted?: (result: DeleteRbacRoleResult & { roleLabel: string }) => void
}

export const DeleteRoleModal: React.FC<DeleteRoleModalProps> = ({
  isOpen,
  onClose,
  role,
  allRoles,
  onDeleted,
}) => {
  const queryClient = useQueryClient()
  const { error: showError } = useToast()
  const [reassignToSlug, setReassignToSlug] = useState('')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  useEffect(() => {
    if (isOpen) {
      setReassignToSlug('')
      setErrorMsg(null)
    }
  }, [isOpen, role?.slug])

  const assignedCount = role?.assignedUsersCount ?? 0
  const requiresReassignment = assignedCount > 0

  const replacementOptions = useMemo(() => {
    if (!role) return []
    return allRoles
      .filter((r) => r.slug !== role.slug)
      .map((r) => ({
        value: r.slug,
        label: roleDisplayName(r.slug, r.name),
        description: resolveRoleDescription(r),
      }))
  }, [allRoles, role])

  const deleteMutation = useMutation({
    mutationFn: () => {
      if (!role) throw new Error('No role selected')
      return deleteRbacRole(role.slug, requiresReassignment ? reassignToSlug : undefined)
    },
    onSuccess: (result) => {
      const label = role ? roleDisplayName(role.slug, role.name) : result.deletedSlug
      void queryClient.invalidateQueries({ queryKey: ['rbac', 'roles'] })
      void queryClient.invalidateQueries({ queryKey: ['users', 'assignable-roles'] })
      void queryClient.invalidateQueries({ queryKey: ['users', 'list'] })
      onClose()
      onDeleted?.({ ...result, roleLabel: label })
    },
    onError: (err) => {
      const msg = err instanceof Error ? err.message : 'Failed to delete role'
      setErrorMsg(msg)
      showError('Role Deletion Failed', msg)
    },
  })

  if (!role) return null

  const roleLabel = roleDisplayName(role.slug, role.name)
  const canConfirm = !deleteMutation.isPending && (!requiresReassignment || Boolean(reassignToSlug))

  const handleClose = () => {
    if (!deleteMutation.isPending) {
      onClose()
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      size="md"
      icon={<Trash2 className="w-5 h-5 text-rose-600 dark:text-rose-400" />}
      title={`Delete Role: ${roleLabel}`}
      subtitle={`Slug: ${role.slug} · ${role.permissionCodes.length} granted scopes`}
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            onClick={handleClose}
            disabled={deleteMutation.isPending}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="danger"
            icon={<Trash2 className="w-4 h-4" />}
            loading={deleteMutation.isPending}
            disabled={!canConfirm}
            onClick={() => {
              setErrorMsg(null)
              deleteMutation.mutate()
            }}
          >
            {requiresReassignment ? 'Reassign & Delete Role' : 'Delete Role'}
          </Button>
        </>
      }
    >
      <div className="space-y-4 text-left">
        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {requiresReassignment ? (
          <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 space-y-1.5">
            <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300 text-xs font-bold">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>
                {assignedCount} active admin user{assignedCount === 1 ? '' : 's'} assigned to this role
              </span>
            </div>
            <p className="text-xs text-amber-700 dark:text-amber-200/90 leading-relaxed">
              Before deleting <strong>{roleLabel}</strong>, you must choose a replacement role. All
              assigned admins will be reassigned atomically without breaking their panel access.
            </p>
          </div>
        ) : (
          <div className="p-3.5 rounded-xl bg-rose-50/80 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 space-y-1">
            <p className="text-xs font-semibold text-rose-800 dark:text-rose-200">
              No active admins are currently assigned to {roleLabel}.
            </p>
            <p className="text-xs text-rose-700 dark:text-rose-300">
              Deleting this custom role permanently removes the role and its permission grants.
              This action is recorded in the audit log.
            </p>
          </div>
        )}

        {requiresReassignment && (
          <CustomSelect
            label="Reassign Active Admins To *"
            options={replacementOptions}
            value={reassignToSlug}
            onChange={(val) => {
              setReassignToSlug(val)
              if (errorMsg) setErrorMsg(null)
            }}
            disabled={deleteMutation.isPending}
            placeholder="Select replacement role..."
          />
        )}
      </div>
    </Modal>
  )
}

export default DeleteRoleModal
