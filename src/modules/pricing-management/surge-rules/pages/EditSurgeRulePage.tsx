import React, { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useSurgeRule, useUpdateSurgeRule } from '../../hooks'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { ConfirmationModal } from '@/shared/components/ConfirmationModal'
import { ExecutivePageHeader } from '@/shared/components/executive'
import { Button } from '@/shared/components/ui/Button'
import { SurgeRuleWizardForm } from '../components/SurgeRuleWizardForm'
import { PricingSuccessModal } from '../../components/PricingSuccessModal'
import { useToast } from '@/shared/context/toast'

export const EditSurgeRulePage: React.FC = () => {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { error: showError } = useToast()

  const { data: rule, isLoading, isError, refetch } = useSurgeRule(id || '')
  const { mutate: updateRule, isPending, error: updateError } = useUpdateSurgeRule()
  const [pendingUpdates, setPendingUpdates] = useState<Record<string, unknown> | null>(null)
  const [showSuccessModal, setShowSuccessModal] = useState(false)

  const handleFormSubmit = (formData: Record<string, unknown>) => {
    setPendingUpdates(formData)
  }

  const handleConfirmUpdate = () => {
    if (!id || !pendingUpdates) return
    const payload = pendingUpdates
    setPendingUpdates(null)

    updateRule(
      { id, updates: payload as any },
      {
        onSuccess: () => {
          setShowSuccessModal(true)
          void refetch()
        },
        onError: (err: any) => {
          showError(
            'Failed to Update Surge Rule',
            err?.response?.data?.error?.message ||
              err?.message ||
              'A conflicting rule or validation error occurred.',
          )
        },
      },
    )
  }

  if (isLoading) {
    return (
      <PageWrapper className="pt-1.5 sm:pt-2 pb-2 sm:pb-3 px-4 sm:px-6 max-w-screen-2xl mx-auto w-full">
        <div className="flex items-center justify-center p-12 text-slate-500 font-medium">
          Fetching surge rule details...
        </div>
      </PageWrapper>
    )
  }

  if (isError || !rule) {
    return (
      <PageWrapper className="pt-1.5 sm:pt-2 pb-2 sm:pb-3 px-4 sm:px-6 max-w-screen-2xl mx-auto w-full">
        <div className="flex flex-col items-center justify-center p-12 gap-3 text-rose-500 font-medium">
          <p>Failed to find surge rule.</p>
          <Button variant="outline" size="sm" onClick={() => navigate('/pricing-management/surge-rules')}>
            Back to list
          </Button>
        </div>
      </PageWrapper>
    )
  }

  return (
    <PageWrapper className="pt-1.5 sm:pt-2 pb-2 sm:pb-3 px-4 sm:px-6 max-w-screen-2xl mx-auto w-full space-y-4">
      <ExecutivePageHeader
        title={`Edit Surge Rule: ${rule.ruleName}`}
        description="Set a dynamic fare multiplier for high demand, peak hours, weather or special events."
        backTo="/pricing-management/surge-rules"
      />

      <SurgeRuleWizardForm
        initialValues={rule}
        onSubmit={handleFormSubmit}
        loading={isPending}
        error={updateError}
      />

      <ConfirmationModal
        isOpen={Boolean(pendingUpdates)}
        title="Save Surge Rule Updates"
        description="Surge multiplier and schedule changes apply immediately to new bookings in the configured zone."
        itemName={rule.ruleName}
        confirmText="Save Changes"
        variant="info"
        loading={isPending}
        onConfirm={handleConfirmUpdate}
        onCancel={() => setPendingUpdates(null)}
      />

      <PricingSuccessModal
        isOpen={showSuccessModal}
        onClose={() => {
          setShowSuccessModal(false)
          navigate('/pricing-management/surge-rules')
        }}
        onPrimaryAction={() => {
          setShowSuccessModal(false)
          navigate('/pricing-management/surge-rules')
        }}
        onSecondaryAction={() => setShowSuccessModal(false)}
        title="Surge Rule Updated Successfully"
        message={`"${rule.ruleName}" changes have been applied to the selected surge schedule.`}
        primaryButtonText="Go to Surge Rules"
        secondaryButtonText="Continue Editing"
      />
    </PageWrapper>
  )
}

export default EditSurgeRulePage
