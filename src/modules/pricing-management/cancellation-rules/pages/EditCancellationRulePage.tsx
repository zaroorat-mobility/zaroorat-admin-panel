import React, { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useCancellationRule, useUpdateCancellationRule } from '../../hooks'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { ConfirmationModal } from '@/shared/components/ConfirmationModal'
import { ExecutivePageHeader } from '@/shared/components/executive'
import { Button } from '@/shared/components/ui/Button'
import { CancellationRuleForm } from '../components/CancellationRuleForm'
import { PricingSuccessModal } from '../../components/PricingSuccessModal'
import { useToast } from '@/shared/context/toast'

export const EditCancellationRulePage: React.FC = () => {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { error: showError } = useToast()

  const { data: rule, isLoading, isError, refetch } = useCancellationRule(id || '')
  const { mutate: updateRule, isPending, error: updateError } = useUpdateCancellationRule()
  const [pendingUpdates, setPendingUpdates] = useState<
    Parameters<typeof updateRule>[0]['updates'] | null
  >(null)
  const [publishedVersion, setPublishedVersion] = useState<number | null>(null)

  const handleFormSubmit = (formData: Parameters<typeof updateRule>[0]['updates']) => {
    setPendingUpdates(formData)
  }

  const handleConfirmUpdate = () => {
    if (!id || !pendingUpdates) return
    const formData = pendingUpdates
    setPendingUpdates(null)

    updateRule(
      {
        id,
        updates: {
          ...formData,
          ...(rule?.version ? { expectedVersion: rule.version } : {}),
        },
      },
      {
        onSuccess: (updated) => {
          setPublishedVersion(updated?.version ?? (rule?.version ?? 1) + 1)
          void refetch()
        },
        onError: (err: unknown) => {
          const apiErr = err as {
            response?: { data?: { error?: { message?: string } } }
            message?: string
          }
          showError(
            'Failed to Update Policy',
            apiErr?.response?.data?.error?.message ||
              apiErr?.message ||
              'A conflicting policy or validation error occurred.',
          )
        },
      },
    )
  }

  if (isLoading) {
    return (
      <PageWrapper className="pt-1.5 sm:pt-2 pb-2 sm:pb-3 px-4 sm:px-6 max-w-screen-2xl mx-auto w-full">
        <div className="flex items-center justify-center p-12 text-slate-500 font-medium">
          Fetching cancellation rule details...
        </div>
      </PageWrapper>
    )
  }

  if (isError || !rule) {
    return (
      <PageWrapper className="pt-1.5 sm:pt-2 pb-2 sm:pb-3 px-4 sm:px-6 max-w-screen-2xl mx-auto w-full">
        <div className="flex flex-col items-center justify-center p-12 gap-3 text-rose-500 font-medium">
          <p>Failed to find cancellation rule.</p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/pricing-management/cancellation-rules')}
          >
            Back to list
          </Button>
        </div>
      </PageWrapper>
    )
  }

  return (
    <PageWrapper className="pt-1.5 sm:pt-2 pb-2 sm:pb-3 px-4 sm:px-6 max-w-screen-2xl mx-auto w-full space-y-4">
      <ExecutivePageHeader
        title={`Edit Policy: ${rule.ruleName}`}
        description={`Modify properties. Submitting creates Version V${rule.version + 1} and deactivates V${rule.version}.`}
        backTo="/pricing-management/cancellation-rules"
      />

      <CancellationRuleForm
        mode="edit"
        initialValues={rule}
        onSubmit={handleFormSubmit}
        loading={isPending}
        error={updateError}
      />

      <ConfirmationModal
        isOpen={Boolean(pendingUpdates)}
        title="Publish Cancellation Policy Update"
        description={`Submitting publishes Version V${rule.version + 1} and replaces active Version V${rule.version}.`}
        itemName={rule.ruleName}
        confirmText="Save & Publish"
        variant="info"
        loading={isPending}
        onConfirm={handleConfirmUpdate}
        onCancel={() => setPendingUpdates(null)}
      />

      <PricingSuccessModal
        isOpen={publishedVersion !== null}
        onClose={() => {
          setPublishedVersion(null)
          navigate('/pricing-management/cancellation-rules')
        }}
        onPrimaryAction={() => {
          setPublishedVersion(null)
          navigate('/pricing-management/cancellation-rules')
        }}
        onSecondaryAction={() => setPublishedVersion(null)}
        title="Cancellation Policy Updated"
        message={`Version V${publishedVersion ?? rule.version + 1} for "${rule.ruleName}" is now active.`}
        primaryButtonText="Go to Cancellation Rules"
        secondaryButtonText="Continue Editing"
      />
    </PageWrapper>
  )
}

export default EditCancellationRulePage
