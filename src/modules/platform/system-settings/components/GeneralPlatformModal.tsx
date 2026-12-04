import React, { useEffect, useRef, useState } from 'react'
import { useController, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Check, Globe } from 'lucide-react'
import { Alert } from '@/shared/components/ui/Alert'
import { Button } from '@/shared/components/ui/Button'
import { Input } from '@/shared/components/ui/Input'
import { Modal } from '@/shared/components/ui/Modal'
import { ConfirmationModal } from '@/shared/components/ConfirmationModal'
import { generalPlatformSchema, type GeneralPlatformFormValues } from '../schemas'
import { extractSettingsErrorMessage } from '../services/general-branding.service'

export interface GeneralPlatformModalProps {
  isOpen: boolean
  initialValues: GeneralPlatformFormValues
  isPending?: boolean
  onClose: () => void
  onSubmit: (values: GeneralPlatformFormValues) => Promise<void>
}

export const GeneralPlatformModal: React.FC<GeneralPlatformModalProps> = ({
  isOpen,
  initialValues,
  isPending = false,
  onClose,
  onSubmit,
}) => {
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const wasOpenRef = useRef(false)

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<GeneralPlatformFormValues>({
    resolver: zodResolver(generalPlatformSchema),
    defaultValues: initialValues,
    mode: 'onChange',
  })

  const { field: platformNameField } = useController({ control, name: 'platformName' })
  const { field: defaultLanguageField } = useController({ control, name: 'defaultLanguage' })
  const { field: timezoneField } = useController({ control, name: 'timezone' })
  const { field: currencyField } = useController({ control, name: 'currency' })

  useEffect(() => {
    const justOpened = isOpen && !wasOpenRef.current
    wasOpenRef.current = isOpen
    if (!justOpened) return
    setSubmitError(null)
    reset(initialValues)
  }, [isOpen, initialValues, reset])

  const submitForm = handleSubmit(async (values) => {
    setSubmitError(null)
    try {
      await onSubmit(values)
    } catch (err) {
      setSubmitError(extractSettingsErrorMessage(err, 'Could not save platform settings'))
    }
  })

  const handleClose = () => {
    if (!isPending) onClose()
  }

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={handleClose}
        size="md"
        icon={<Globe className="w-5 h-5" />}
        title="Edit Platform & Regional Defaults"
        subtitle="Configure core platform name, default locale, IANA timezone, and billing currency."
        footer={
          <div className="flex items-center justify-end w-full gap-2.5">
            <Button variant="outline" size="md" onClick={handleClose} disabled={isPending}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              size="md"
              loading={isPending}
              disabled={isPending}
              onClick={() => setConfirmOpen(true)}
              icon={<Check className="w-4 h-4" />}
            >
              Save Changes
            </Button>
          </div>
        }
      >
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void submitForm()
          }}
          className="space-y-4 text-left"
        >
          {submitError && (
            <Alert variant="error" title="Could not save platform settings">
              {submitError}
            </Alert>
          )}

          <Input
            label="Platform Name"
            name={platformNameField.name}
            ref={platformNameField.ref}
            value={platformNameField.value}
            onChange={platformNameField.onChange}
            onBlur={platformNameField.onBlur}
            placeholder="e.g. Zaroorat"
            required
            disabled={isPending}
            error={errors.platformName?.message}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Input
              label="Default Language"
              name={defaultLanguageField.name}
              ref={defaultLanguageField.ref}
              value={defaultLanguageField.value}
              onChange={defaultLanguageField.onChange}
              onBlur={defaultLanguageField.onBlur}
              placeholder="e.g. en"
              required
              disabled={isPending}
              error={errors.defaultLanguage?.message}
            />

            <Input
              label="Currency (ISO-4217)"
              name={currencyField.name}
              ref={currencyField.ref}
              value={currencyField.value}
              onChange={(e) => currencyField.onChange(e.target.value.toUpperCase())}
              onBlur={currencyField.onBlur}
              placeholder="e.g. INR"
              maxLength={3}
              required
              disabled={isPending}
              error={errors.currency?.message}
            />
          </div>

          <Input
            label="Timezone (IANA)"
            name={timezoneField.name}
            ref={timezoneField.ref}
            value={timezoneField.value}
            onChange={timezoneField.onChange}
            onBlur={timezoneField.onBlur}
            placeholder="e.g. Asia/Kolkata"
            required
            disabled={isPending}
            error={errors.timezone?.message}
          />
        </form>
      </Modal>

      <ConfirmationModal
        isOpen={confirmOpen}
        title="Save Platform Defaults?"
        description="Updated platform name, locale, timezone, and currency will take effect immediately."
        confirmText="Save Changes"
        cancelText="Go Back"
        variant="info"
        loading={isPending}
        onConfirm={() => {
          setConfirmOpen(false)
          void submitForm()
        }}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  )
}

export default GeneralPlatformModal
