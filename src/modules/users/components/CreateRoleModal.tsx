import React, { useEffect, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ShieldPlus, AlertCircle } from 'lucide-react'
import { Modal } from '@/shared/components/ui/Modal'
import { ConfirmationModal } from '@/shared/components/ConfirmationModal'
import { Button } from '@/shared/components/ui/Button'
import { Input } from '@/shared/components/ui/Input'
import { useToast } from '@/shared/context/toast'
import { createRbacRole, type RbacRole } from '../api'

export interface CreateRoleModalProps {
  isOpen: boolean
  onClose: () => void
  onCreated?: (role: RbacRole) => void
}

export const CreateRoleModal: React.FC<CreateRoleModalProps> = ({
  isOpen,
  onClose,
  onCreated,
}) => {
  const queryClient = useQueryClient()
  const { error: showError } = useToast()

  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)

  useEffect(() => {
    if (isOpen) {
      setName('')
      setDescription('')
      setErrorMsg(null)
      setConfirmOpen(false)
    }
  }, [isOpen])

  const createMutation = useMutation({
    mutationFn: () =>
      createRbacRole({
        name: name.trim(),
        ...(description.trim() ? { description: description.trim() } : {}),
      }),
    onSuccess: (created) => {
      setConfirmOpen(false)
      void queryClient.invalidateQueries({ queryKey: ['rbac', 'roles'] })
      onClose()
      onCreated?.(created)
    },
    onError: (err) => {
      setConfirmOpen(false)
      showError('Could not create role', err instanceof Error ? err.message : 'Request failed')
    },
  })

  const handleClose = () => {
    if (!createMutation.isPending && !confirmOpen) {
      onClose()
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = name.trim()
    if (trimmed.length < 2) {
      setErrorMsg('Role name must be at least 2 characters.')
      return
    }
    setErrorMsg(null)
    setConfirmOpen(true)
  }

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={handleClose}
        size="md"
        icon={<ShieldPlus className="w-5 h-5" />}
        title="Create Custom Role"
        subtitle="Create a staff role and assign module permissions afterward."
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={createMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="create-rbac-role-form"
              variant="primary"
              loading={createMutation.isPending}
              icon={<ShieldPlus className="w-4 h-4" />}
            >
              Create Role
            </Button>
          </>
        }
      >
        <form id="create-rbac-role-form" onSubmit={handleSubmit} className="space-y-4 text-left">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <Input
            label="Role Name *"
            placeholder="e.g. Driver Manager, Regional Lead"
            value={name}
            onChange={(e) => {
              setName(e.target.value)
              if (errorMsg) setErrorMsg(null)
            }}
            disabled={createMutation.isPending}
            required
          />

          <Input
            label="Description"
            placeholder="Optional scope summary (e.g. Manages onboarding & KYC reviews)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            disabled={createMutation.isPending}
          />
        </form>
      </Modal>

      <ConfirmationModal
        isOpen={confirmOpen}
        title="Create Custom Role"
        description="Creates this custom role. You can select module permissions right after creating it."
        itemName={name.trim() || undefined}
        confirmText="Create Role"
        variant="info"
        loading={createMutation.isPending}
        onConfirm={() => createMutation.mutate()}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  )
}

export default CreateRoleModal
