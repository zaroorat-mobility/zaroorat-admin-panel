import React, { useEffect, useRef, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Check, Headphones, Mail, Phone } from 'lucide-react'
import { Alert } from '@/shared/components/ui/Alert'
import { Button } from '@/shared/components/ui/Button'
import { Input } from '@/shared/components/ui/Input'
import { Modal } from '@/shared/components/ui/Modal'
import { ConfirmationModal } from '@/shared/components/ConfirmationModal'
import { generalSupportSchema, type GeneralSupportFormValues } from '../schemas'
import {
  extractSettingsErrorMessage,
  type SupportChannelTarget,
} from '../services/general-branding.service'

export interface GeneralSupportModalProps {
  isOpen: boolean
  initialValues: GeneralSupportFormValues
  focusChannel?: SupportChannelTarget | null
  isPending?: boolean
  onClose: () => void
  onSubmit: (values: GeneralSupportFormValues) => Promise<void>
}

export const GeneralSupportModal: React.FC<GeneralSupportModalProps> = ({
  isOpen,
  initialValues,
  focusChannel: _focusChannel = null,
  isPending = false,
  onClose,
  onSubmit,
}) => {
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const wasOpenRef = useRef(false)

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<GeneralSupportFormValues>({
    resolver: zodResolver(generalSupportSchema),
    defaultValues: initialValues,
    mode: 'onChange',
  })

  useEffect(() => {
    const justOpened = isOpen && !wasOpenRef.current
    wasOpenRef.current = isOpen
    if (!justOpened) return
    setSubmitError(null)
    reset(initialValues)
  }, [isOpen, initialValues, reset])

  const draftPhone = useWatch({ control, name: 'supportPhone' }) ?? ''
  const draftEmail = useWatch({ control, name: 'supportEmail' }) ?? ''

  const submitForm = handleSubmit(async (values) => {
    setSubmitError(null)
    try {
      await onSubmit(values)
    } catch (err) {
      setSubmitError(extractSettingsErrorMessage(err, 'Could not save support settings'))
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
      size="lg"
      icon={<Headphones className="w-5 h-5" />}
      title="Configure Support Channels"
      subtitle="Set the phone number and email shown on Help screens and ride receipts in both apps."
      footer={
        <div className="flex items-center justify-between w-full gap-3">
          <div className="hidden sm:flex items-center gap-2">
            {isDirty ? (
              <span className="text-xs font-medium text-amber-600 dark:text-amber-400">
                Unsaved changes
              </span>
            ) : (
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Applies to Customer and Driver apps.
              </span>
            )}
          </div>
          <div className="flex items-center gap-2.5 ml-auto">
            <Button variant="outline" size="md" onClick={handleClose} disabled={isPending}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              size="md"
              loading={isPending}
              disabled={isPending || !isDirty}
              onClick={() => setConfirmOpen(true)}
              icon={<Check className="w-4 h-4" />}
            >
              Save Changes
            </Button>
          </div>
        </div>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void submitForm()
        }}
        className="space-y-5 text-left"
      >
        {submitError && (
          <Alert variant="error" title="Could not save support settings">
            {submitError}
          </Alert>
        )}

        {/* Live Preview Strip */}
        <div className="flex items-stretch gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800">
          <div className="flex-1 flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-emerald-600 flex items-center justify-center shrink-0">
              <Phone className="w-3.5 h-3.5" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-wide text-slate-400 dark:text-slate-500 font-medium">
                Hotline
              </p>
              <p className="text-xs font-semibold font-mono text-slate-800 dark:text-white truncate">
                {draftPhone.trim() || <span className="text-slate-400 font-normal">Not set</span>}
              </p>
            </div>
          </div>

          <div className="w-px bg-slate-200 dark:bg-slate-700" />

          <div className="flex-1 flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 text-[#1F2B6D] dark:text-blue-400 flex items-center justify-center shrink-0">
              <Mail className="w-3.5 h-3.5" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-wide text-slate-400 dark:text-slate-500 font-medium">
                Email
              </p>
              <p className="text-xs font-semibold text-slate-800 dark:text-white truncate">
                {draftEmail.trim() || <span className="text-slate-400 font-normal">Not set</span>}
              </p>
            </div>
          </div>
        </div>

        {/* Input Fields */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 mb-1">
              <Phone className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Support Hotline
              </span>
            </div>
            <Input
              label="Phone Number"
              placeholder="+91 98765 43210"
              disabled={isPending}
              error={errors.supportPhone?.message}
              helperText="Tap-to-call button on Help and Support screens."
              className="font-mono"
              {...register('supportPhone')}
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 mb-1">
              <Mail className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Email Helpdesk
              </span>
            </div>
            <Input
              label="Email Address"
              type="email"
              placeholder="support@zaroorat.com"
              disabled={isPending}
              error={errors.supportEmail?.message}
              helperText="Shown on ride receipts and support tiles."
              {...register('supportEmail')}
            />
          </div>
        </div>
      </form>
    </Modal>

    <ConfirmationModal
      isOpen={confirmOpen}
      title="Save Support Contact Info?"
      description="Phone and email will update on Help screens and ride receipts in both Customer and Driver apps."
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

export default GeneralSupportModal
