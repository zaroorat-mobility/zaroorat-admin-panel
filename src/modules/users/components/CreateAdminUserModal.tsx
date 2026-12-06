import React, { useEffect, useMemo, useState } from 'react'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { UserPlus, AlertCircle, Eye, EyeOff, Mail, ShieldAlert } from 'lucide-react'
import { Modal } from '@/shared/components/ui/Modal'
import { ConfirmationModal } from '@/shared/components/ConfirmationModal'
import { Button } from '@/shared/components/ui/Button'
import { Input } from '@/shared/components/ui/Input'
import CustomSelect from '@/shared/components/ui/CustomSelect'
import { PhoneInput } from '@/shared/components/ui/PhoneInput'
import { useToast } from '@/shared/context/toast'
import { ROLE_CATALOG, roleDisplayName } from '@/infrastructure/permissions'
import { useAssignableRoles, useCreateUser } from '../hooks'
import { userFormSchema, type UserFormData } from '../schemas'
import type { UserEntity } from '../types'
import { RoleAccessSummary, resolveRoleDescription } from './RoleAccessSummary'

export interface CreateAdminUserModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess?: (user: UserEntity) => void
}

export const CreateAdminUserModal: React.FC<CreateAdminUserModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [showPassword, setShowPassword] = useState(false)
  const [pendingPayload, setPendingPayload] = useState<UserFormData | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const { error: showError } = useToast()
  const { mutate: createUser, isPending } = useCreateUser()

  const rolesQuery = useAssignableRoles(isOpen)

  const rolesList = useMemo(() => {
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

  const roleOptions = useMemo(
    () =>
      rolesList.map((role) => ({
        label: roleDisplayName(role.slug, role.name),
        value: role.slug,
        description: resolveRoleDescription(role),
      })),
    [rolesList],
  )

  const {
    register,
    control,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<UserFormData>({
    resolver: zodResolver(userFormSchema),
    defaultValues: {
      name: '',
      email: '',
      phone: '+91',
      role: 'admin',
      sendSetupLink: true,
      password: '',
    },
  })

  const selectedRoleSlug = watch('role')
  const sendSetupLink = watch('sendSetupLink') !== false

  const selectedRoleObj = useMemo(
    () => rolesList.find((r) => r.slug === selectedRoleSlug) ?? null,
    [rolesList, selectedRoleSlug],
  )

  useEffect(() => {
    if (isOpen) {
      reset({
        name: '',
        email: '',
        phone: '+91',
        role: 'admin',
        sendSetupLink: true,
        password: '',
      })
      setShowPassword(false)
      setPendingPayload(null)
      setSubmitError(null)
    }
  }, [isOpen, reset])

  useEffect(() => {
    if (isOpen && rolesList.length > 0 && !rolesList.some((r) => r.slug === selectedRoleSlug)) {
      setValue('role', rolesList[0].slug, { shouldValidate: true })
    }
  }, [isOpen, rolesList, selectedRoleSlug, setValue])

  const handleClose = () => {
    if (!isPending && !pendingPayload) {
      setSubmitError(null)
      reset()
      onClose()
    }
  }

  const onSubmit = (formData: UserFormData) => {
    setSubmitError(null)
    setPendingPayload(formData)
  }

  const handleConfirmCreate = () => {
    if (!pendingPayload) return
    const formData: UserFormData = {
      ...pendingPayload,
      name: pendingPayload.name.trim(),
      email: pendingPayload.email.trim(),
      phone: pendingPayload.phone.trim(),
      password: pendingPayload.sendSetupLink ? '' : pendingPayload.password,
    }
    setPendingPayload(null)

    createUser(formData, {
      onSuccess: (createdUser) => {
        setSubmitError(null)
        reset()
        onClose()
        onSuccess?.(createdUser)
      },
      onError: (err) => {
        const message = err instanceof Error ? err.message : 'Could not provision staff account'
        setSubmitError(message)
        showError('User Creation Failed', message)
      },
    })
  }

  const hasFieldErrors = Boolean(
    errors.name || errors.email || errors.phone || errors.password || errors.role,
  )

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={handleClose}
        size="lg"
        icon={<UserPlus className="w-5 h-5" />}
        title="Add Admin User"
        subtitle="Create a staff account and assign their role."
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
              form="create-admin-user-form"
              loading={isPending}
              icon={<UserPlus className="h-4 w-4" />}
            >
              Create User
            </Button>
          </>
        }
      >
        <form
          id="create-admin-user-form"
          onSubmit={handleSubmit(onSubmit)}
          className="space-y-4 text-left"
          autoComplete="off"
          noValidate
        >
          {(hasFieldErrors || submitError) && (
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

          {rolesQuery.isError && (
            <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 text-amber-800 dark:text-amber-200 text-xs flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span>Could not load live RBAC role catalog; showing default built-in staff roles.</span>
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
                  placeholder={rolesQuery.isLoading ? 'Loading roles...' : 'Select role...'}
                  error={errors.role?.message}
                />
              )}
            />
          </div>

          <RoleAccessSummary key={selectedRoleObj?.slug ?? 'none'} role={selectedRoleObj} />

          <div className="space-y-2.5 pt-0.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
              <div className="flex items-center gap-2">
                <Mail className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400 shrink-0" />
                <span>
                  {sendSetupLink
                    ? 'A one-time password setup link will be emailed to the user.'
                    : 'Set an initial password below (passwords are never emailed).'}
                </span>
              </div>
              <button
                type="button"
                disabled={isPending}
                onClick={() => {
                  if (sendSetupLink) {
                    setValue('sendSetupLink', false, { shouldValidate: true })
                  } else {
                    setValue('sendSetupLink', true, { shouldValidate: true })
                    setValue('password', '', { shouldValidate: false })
                  }
                }}
                className="text-xs font-semibold text-[#1F2B6D] dark:text-blue-400 hover:underline shrink-0 cursor-pointer"
              >
                {sendSetupLink ? 'Set password manually' : 'Use setup link only'}
              </button>
            </div>

            {!sendSetupLink && (
              <Input
                label="Initial password"
                type={showPassword ? 'text' : 'password'}
                placeholder="Min 8 chars, upper, lower, number & symbol"
                error={errors.password?.message}
                disabled={isPending}
                required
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
            )}
          </div>
        </form>
      </Modal>

      <ConfirmationModal
        isOpen={Boolean(pendingPayload)}
        title="Provision Admin User"
        description={
          pendingPayload?.sendSetupLink !== false
            ? 'Creates the staff account and dispatches an onboarding email with a secure one-time password setup link.'
            : 'Creates the staff account with your initial password and sends a secure onboarding notification (without the password).'
        }
        itemName={
          pendingPayload
            ? `${pendingPayload.name.trim()} (${roleDisplayName(pendingPayload.role)}) · ${pendingPayload.email.trim()}`
            : undefined
        }
        confirmText="Create User"
        variant="info"
        loading={isPending}
        onConfirm={handleConfirmCreate}
        onCancel={() => setPendingPayload(null)}
      />
    </>
  )
}

export default CreateAdminUserModal
