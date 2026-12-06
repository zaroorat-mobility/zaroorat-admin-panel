import React, { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useFareRule, useUpdateFareRule } from '../../hooks'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { ConfirmationModal } from '@/shared/components/ConfirmationModal'
import { ExecutivePageHeader } from '@/shared/components/executive'
import { Button } from '@/shared/components/ui/Button'
import { FareRuleWizardForm } from '../components/FareRuleWizardForm'
import { PricingSuccessModal } from '../../components/PricingSuccessModal'
import { useToast } from '@/shared/context/toast'

export const EditFareRulePage: React.FC = () => {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { error: showError } = useToast()

  const { data: rule, isLoading, isError, refetch } = useFareRule(id || '')
  const { mutate: updateRule, isPending, error: updateError } = useUpdateFareRule()
  const [pendingUpdates, setPendingUpdates] = useState<Record<string, unknown> | null>(null)
  const [successVersion, setSuccessVersion] = useState<number | null>(null)

  const handleFormSubmit = (formData: Record<string, unknown>) => {
    setPendingUpdates(formData)
  }

  const handleConfirmUpdate = () => {
    if (!id || !rule || !pendingUpdates) return
    const payload = pendingUpdates
    setPendingUpdates(null)

    updateRule(
      { id, updates: { ...payload, expectedVersion: rule.version } as any },
      {
        onSuccess: (updated: any) => {
          setSuccessVersion(updated?.version ?? rule.version + 1)
          void refetch()
        },
        onError: (err: any) => {
          const code = err?.response?.data?.error?.code
          if (code === 'FARE_RULE_STALE') {
            showError(
              'Rule Updated by Another Admin',
              'This fare rule was modified while you were editing. Reloading the latest version.',
            )
            void refetch()
            return
          }
          showError(
            'Failed to Update Fare Rule',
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
      <PageWrapper className="space-y-4 pt-1 pb-6 px-3 sm:px-5 w-full max-w-full overflow-x-hidden">
        <div className="flex items-center justify-center p-12 text-slate-500 font-medium">
          Fetching fare rule details...
        </div>
      </PageWrapper>
    )
  }

  if (isError || !rule) {
    return (
      <PageWrapper className="space-y-4 pt-1 pb-6 px-3 sm:px-5 w-full max-w-full overflow-x-hidden">
        <div className="flex flex-col items-center justify-center p-12 gap-3 text-rose-500 font-medium">
          <p>Failed to load fare rule.</p>
          <Button variant="outline" size="sm" onClick={() => navigate('/pricing-management/fare-rules')}>
            Back to list
          </Button>
        </div>
      </PageWrapper>
    )
  }

  return (
    <PageWrapper className="pt-1.5 sm:pt-2 pb-2 sm:pb-3 px-4 sm:px-6 max-w-screen-2xl mx-auto w-full space-y-4">
      <ExecutivePageHeader
        title={`Edit Fare Rule: ${rule.ruleName}`}
        description="Update ride fares, optional charges, and validity window for this vehicle, city, and zone."
        backTo="/pricing-management/fare-rules"
      />

      <FareRuleWizardForm
        mode="edit"
        initialValues={rule}
        onSubmit={handleFormSubmit}
        loading={isPending}
        error={updateError}
      />

      <ConfirmationModal
        isOpen={Boolean(pendingUpdates)}
        title="Publish Fare Rule Update"
        description={`Updating creates new version v${rule.version + 1} and applies updated tariff rates to new bookings.`}
        itemName={rule.ruleName}
        confirmText="Save & Publish"
        variant="info"
        loading={isPending}
        onConfirm={handleConfirmUpdate}
        onCancel={() => setPendingUpdates(null)}
      />

      <PricingSuccessModal
        isOpen={successVersion !== null}
        onClose={() => {
          setSuccessVersion(null)
          navigate('/pricing-management/fare-rules')
        }}
        onPrimaryAction={() => {
          setSuccessVersion(null)
          navigate('/pricing-management/fare-rules')
        }}
        onSecondaryAction={() => setSuccessVersion(null)}
        title="Fare Rule Updated Successfully"
        message={`Version v${successVersion ?? rule.version + 1} for "${rule.ruleName}" has been published.`}
        primaryButtonText="Go to Fare Rules"
        secondaryButtonText="Continue Editing"
      />
    </PageWrapper>
  )
}

export default EditFareRulePage
