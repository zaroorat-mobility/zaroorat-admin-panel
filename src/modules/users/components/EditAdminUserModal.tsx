import React, { useState, useEffect, useMemo } from 'react'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { UserCheck, AlertCircle, Eye, EyeOff, Save } from 'lucide-react'
import { Modal } from '@/shared/components/ui/Modal'
import { ConfirmationModal } from '@/shared/components/ConfirmationModal'
import { Button } from '@/shared/components/ui/Button'
import { Input } from '@/shared/components/ui/Input'
import CustomSelect from '@/shared/components/ui/CustomSelect'
import { PhoneInput } from '@/shared/components/ui/PhoneInput'
import { useToast } from '@/shared/context/toast'
import { ROLE_CATALOG, roleDisplayName } from '@/infrastructure/permissions'
import { useAssignableRoles, useUpdateUser } from '../hooks'
import { userEditFormSchema, type UserEditFormData } from '../schemas'
import type { UserEntity } from '../types'
import { RoleAccessSummary, resolveRoleDescription } from './RoleAccessSummary'

export interface EditAdminUserModalProps {
  isOpen: boolean
  onClose: () => void
  user: UserEntity | null
  onSuccess?: (user: UserEntity) => void
}

export const EditAdminUserModal: React.FC<EditAdminUserModalProps> = ({
  isOpen,
  onClose,
  user,
  onSuccess,
}) => {
  const [showPassword, setShowPassword] = useState(false)
  const [pendingPayload, setPendingPayload] = useState<UserEditFormData | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const { error: showError } = useToast()
  const { mutate: updateUser, isPending } = useUpdateUser(user?.id || '')

  const rolesQuery = useAssignableRoles(isOpen)

  const rolesList = React.useMemo(() => {
    const apiRoles = rolesQuery.data ?? []
    if (apiRoles.length > 0) return apiRoles
    return ROLE_CATALOG.filter((item) => item.slug !== 'system_admin').map((item) => ({
      slug: item.slug,
      name: item.label,
      description: item.description,
      isSystem: true,
      editable: true,
      permissionCodes: [],
    }))
  }, [rolesQuery.data])

  const roleOptions = rolesList.map((role) => ({
    label: roleDisplayName(role.slug, role.name),
    value: role.slug,
    description: resolveRoleDescription(role),
  }))

  const {
    register,
    control,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<UserEditFormData>({
    resolver: zodResolver(userEditFormSchema),
    defaultValues: {
      name: '',
      email: '',
      phone: '+91',
      role: 'admin',
      password: '',
    },
  })

  const selectedRoleSlug = watch('role')
  const selectedRoleObj = useMemo(
    () => rolesList.find((r) => r.slug === selectedRoleSlug) ?? null,
    [rolesList, selectedRoleSlug],
  )

  useEffect(() => {
    if (isOpen && user) {
      reset({
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        password: '',
      })
      setShowPassword(false)
      setPendingPayload(null)
      setSubmitError(null)
    }
  }, [isOpen, user, reset])

  const handleClose = () => {
    if (!isPending && !pendingPayload) {
      setSubmitError(null)
      reset()
      onClose()
    }
  }

  const onSubmit = (formData: UserEditFormData) => {
    setSubmitError(null)
    setPendingPayload(formData)
  }

  const handleConfirmUpdate = () => {
    if (!user?.id || !pendingPayload) return
    const formData = pendingPayload
    setPendingPayload(null)

    updateUser(formData, {
      onSuccess: (updatedUser) => {
        setSubmitError(null)
        reset()
        onClose()
        onSuccess?.(updatedUser)
      },
      onError: (err) => {
        const message = err instanceof Error ? err.message : 'Could not update staff account'
        setSubmitError(message)
        showError('User Update Failed', message)
      },
    })
  }

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={handleClose}
        size="lg"
        icon={<UserCheck className="w-5 h-5" />}
        title={user ? `Edit User: ${user.name}` : 'Edit Admin User'}
        subtitle="Update staff profile details, role permissions, or reset password (leave blank to keep existing)."
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="edit-admin-user-form"
              loading={isPending}
              icon={<Save className="h-4 w-4" />}
            >
              Save Changes
            </Button>
          </>
        }
      >
        <form
          id="edit-admin-user-form"
          onSubmit={handleSubmit(onSubmit)}
          className="space-y-5 text-left"
          autoComplete="off"
        >
          {(errors.name || errors.email || errors.phone || errors.password || errors.role || submitError) && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center gap-2"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>
                {submitError || 'Please complete all required fields correctly before saving.'}
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Full name"
              placeholder="e.g. Saqib Ali Mir"
              error={errors.name?.message}
              disabled={isPending}
              required
              autoComplete="off"
              {...register('name')}
            />
            <Input
              label="Email address"
              type="email"
              placeholder="e.g. saqib@zaroorat.com"
              error={errors.email?.message}
              disabled={isPending}
              required
              autoComplete="new-email"
              data-lpignore="true"
              data-form-type="other"
              {...register('email')}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Controller
              name="phone"
              control={control}
              render={({ field }) => (
                <PhoneInput
                  name="phone"
                  label="Phone number"
                  value={field.value}
                  onChange={(value) => field.onChange(value ?? '')}
                  error={errors.phone?.message}
                  disabled={isPending}
                  required
                />
              )}
            />
            <Controller
              name="role"
              control={control}
              render={({ field }) => (
                <CustomSelect
                  label="Role *"
                  options={roleOptions}
                  value={field.value}
                  onChange={field.onChange}
                  disabled={isPending || rolesQuery.isLoading}
                  placeholder="Select role..."
                  error={errors.role?.message}
                />
              )}
            />
          </div>

          <RoleAccessSummary key={selectedRoleObj?.slug ?? 'none'} role={selectedRoleObj} />

          <Input
            label="New password"
            type={showPassword ? 'text' : 'password'}
            placeholder="Leave blank to keep current password"
            helperText="Optional. Set only when you want to reset this user's password (min. 8 characters)."
            error={errors.password?.message}
            disabled={isPending}
            autoComplete="new-password"
            data-lpignore="true"
            data-form-type="other"
            rightElement={
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="text-slate-400 hover:text-[#1F2B6D] dark:hover:text-slate-200 transition-colors p-1 cursor-pointer"
                tabIndex={-1}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            }
            {...register('password')}
          />
        </form>
      </Modal>

      <ConfirmationModal
        isOpen={Boolean(pendingPayload)}
        title="Save Admin User Changes"
        description="Updated profile credentials and role permissions will take effect immediately."
        itemName={pendingPayload ? `${pendingPayload.name} (${pendingPayload.email})` : undefined}
        confirmText="Save Changes"
        variant="info"
        loading={isPending}
        onConfirm={handleConfirmUpdate}
        onCancel={() => setPendingPayload(null)}
      />
    </>
  )
}

export default EditAdminUserModal
