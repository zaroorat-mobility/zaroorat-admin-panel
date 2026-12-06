import React, { useEffect, useRef, useState } from 'react'
import { useController, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Car, Check, Sparkles, User } from 'lucide-react'
import { Alert } from '@/shared/components/ui/Alert'
import { Button } from '@/shared/components/ui/Button'
import { Input } from '@/shared/components/ui/Input'
import { Modal } from '@/shared/components/ui/Modal'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/components/ui/Tabs'
import { ConfirmationModal } from '@/shared/components/ConfirmationModal'
import { generalBrandingSchema, type GeneralBrandingFormValues } from '../schemas'
import {
  extractSettingsErrorMessage,
  type BrandingAppTarget,
} from '../services/general-branding.service'
import { LogoUploadField } from './LogoUploadField'

export interface GeneralBrandingModalProps {
  isOpen: boolean
  initialValues: GeneralBrandingFormValues
  focusApp?: BrandingAppTarget | null
  isPending?: boolean
  onClose: () => void
  onSubmit: (values: GeneralBrandingFormValues, activeApp?: BrandingAppTarget) => Promise<void>
}

export interface AppLauncherBadgeProps {
  title: string
  logoUrl: string
  bgColor: string
  fallbackInitial: string
}

export const AppLauncherBadge: React.FC<AppLauncherBadgeProps> = ({
  title,
  logoUrl,
  bgColor,
  fallbackInitial,
}) => {
  const [imgError, setImgError] = useState(false)

  useEffect(() => {
    setImgError(false)
  }, [logoUrl])

  return (
    <div
      className="w-10 h-10 rounded-[22%] flex items-center justify-center shrink-0 overflow-hidden shadow-xs border border-black/10 p-1"
      style={{ backgroundColor: bgColor }}
    >
      {logoUrl && !imgError ? (
        <img
          src={logoUrl}
          alt={title}
          className="w-full h-full object-contain"
          onError={() => setImgError(true)}
        />
      ) : (
        <span className="text-white font-extrabold text-sm">{fallbackInitial}</span>
      )}
    </div>
  )
}

export const GeneralBrandingModal: React.FC<GeneralBrandingModalProps> = ({
  isOpen,
  initialValues,
  focusApp = null,
  isPending = false,
  onClose,
  onSubmit,
}) => {
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [activeApp, setActiveApp] = useState<BrandingAppTarget>(focusApp ?? 'customer')
  const [confirmOpen, setConfirmOpen] = useState(false)
  const wasOpenRef = useRef(false)

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<GeneralBrandingFormValues>({
    resolver: zodResolver(generalBrandingSchema),
    defaultValues: initialValues,
    mode: 'onChange',
  })

  const { field: customerNameField } = useController({ control, name: 'customerAppName' })
  const { field: customerLogoField } = useController({ control, name: 'customerLogoUrl' })
  const { field: driverNameField } = useController({ control, name: 'driverAppName' })
  const { field: driverLogoField } = useController({ control, name: 'driverLogoUrl' })

  useEffect(() => {
    const justOpened = isOpen && !wasOpenRef.current
    wasOpenRef.current = isOpen
    if (!justOpened) return
    setSubmitError(null)
    setActiveApp(focusApp ?? 'customer')
    reset(initialValues)
  }, [isOpen, focusApp, initialValues, reset])

  const effectiveCustomerName = (customerNameField.value ?? '').trim() || 'Zaroorat Mobility'
  const effectiveDriverName = (driverNameField.value ?? '').trim() || 'Zaroorat Partner'
  const canSave =
    Boolean((customerNameField.value ?? '').trim()) &&
    Boolean((driverNameField.value ?? '').trim()) &&
    !isPending

  const submitForm = handleSubmit(
    async (values) => {
      setSubmitError(null)
      try {
        await onSubmit(values, activeApp)
      } catch (err) {
        setSubmitError(extractSettingsErrorMessage(err, 'Could not save branding settings'))
      }
    },
    (fieldErrors) => {
      if (fieldErrors.customerAppName || fieldErrors.customerLogoUrl) {
        setActiveApp('customer')
      } else if (fieldErrors.driverAppName || fieldErrors.driverLogoUrl) {
        setActiveApp('driver')
      }
    },
  )

  const handleClose = () => {
    if (!isPending) onClose()
  }

  return (
  <>
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      size="lg"
      icon={<Sparkles className="w-5 h-5" />}
      title="Edit Branding"
      subtitle="Select an app below, set its display name, and upload its launcher logo."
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
            disabled={!canSave}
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
          <Alert variant="error" title="Could not save branding">
            {submitError}
          </Alert>
        )}

        <Tabs
          value={activeApp}
          onValueChange={(next) => setActiveApp(next as BrandingAppTarget)}
          className="gap-4"
        >
          <TabsList className="w-full grid grid-cols-2 h-10 p-1">
            <TabsTrigger value="customer">
              <User className="w-3.5 h-3.5" />
              <span>Customer App</span>
            </TabsTrigger>
            <TabsTrigger value="driver">
              <Car className="w-3.5 h-3.5" />
              <span>Driver App</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="customer" className="space-y-4">
            <Input
              label="Customer App Name"
              name={customerNameField.name}
              ref={customerNameField.ref}
              value={customerNameField.value}
              onChange={customerNameField.onChange}
              onBlur={customerNameField.onBlur}
              placeholder="e.g. Zaroorat Mobility"
              required
              disabled={isPending}
              error={errors.customerAppName?.message}
            />

            <div className="space-y-1.5">
              <LogoUploadField
                appName="Customer App"
                previewLabel={effectiveCustomerName}
                brandBgColor="#1F2B6D"
                brandLabel="Customer App (#1F2B6D)"
                platformName={effectiveCustomerName}
                disabled={isPending}
                value={customerLogoField.value ?? ''}
                onChange={(url) => customerLogoField.onChange(url)}
              />
              {errors.customerLogoUrl?.message && (
                <p className="text-xs font-medium text-destructive">
                  {errors.customerLogoUrl.message}
                </p>
              )}
            </div>
          </TabsContent>

          <TabsContent value="driver" className="space-y-4">
            <Input
              label="Driver App Name"
              name={driverNameField.name}
              ref={driverNameField.ref}
              value={driverNameField.value}
              onChange={driverNameField.onChange}
              onBlur={driverNameField.onBlur}
              placeholder="e.g. Zaroorat Partner"
              required
              disabled={isPending}
              error={errors.driverAppName?.message}
            />

            <div className="space-y-1.5">
              <LogoUploadField
                appName="Driver App"
                previewLabel={effectiveDriverName}
                brandBgColor="#0F172A"
                brandLabel="Driver App (#0F172A)"
                platformName={effectiveDriverName}
                disabled={isPending}
                value={driverLogoField.value ?? ''}
                onChange={(url) => driverLogoField.onChange(url)}
              />
              {errors.driverLogoUrl?.message && (
                <p className="text-xs font-medium text-destructive">
                  {errors.driverLogoUrl.message}
                </p>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </form>
    </Modal>

    <ConfirmationModal
      isOpen={confirmOpen}
      title="Save Branding Changes?"
      description="App display names and launcher logos will update across Customer and Driver apps."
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

export default GeneralBrandingModal
