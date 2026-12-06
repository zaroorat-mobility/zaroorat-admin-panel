import React, { useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useAuthStore } from '@/store/auth.store'
import { hasPermission } from '@/infrastructure/permissions'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { SuccessModal } from '@/shared/components/SuccessModal'
import { DisputeFormFields, useCreateDisputeForm } from '../components'
import {
  FinancePageHeader,
  FinanceSectionCard,
  FINANCE_OUTLINE_BTN_CLASS,
  FINANCE_PAGE_WRAPPER_CLASS,
  FINANCE_PRIMARY_BTN_CLASS,
} from '../../components'
import { ArrowLeft, Save, ShieldAlert } from 'lucide-react'
import type { PaymentDispute } from '../types'

export const CreateDisputePage: React.FC = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const user = useAuthStore((s) => s.user)
  const canTriageDisputes =
    hasPermission(user, 'finance:execute') ||
    hasPermission(user, 'operations:write') ||
    hasPermission(user, 'support:write') ||
    hasPermission(user, 'disputes:triage')

  const disputesBasePath = location.pathname.startsWith('/operations/disputes')
    ? '/operations/disputes'
    : '/financial-operations/disputes'
  const [createdDispute, setCreatedDispute] = useState<PaymentDispute | null>(null)

  const queryParams = new URLSearchParams(location.search)
  const defaultRideId = queryParams.get('rideId') || ''

  const form = useCreateDisputeForm({
    initialRideId: defaultRideId,
    onSuccess: (created) => setCreatedDispute(created),
  })

  if (!canTriageDisputes) {
    return (
      <PageWrapper className={FINANCE_PAGE_WRAPPER_CLASS}>
        <FinanceSectionCard
          title="Permission Required"
          subtitle="Creating payment disputes requires finance:execute, operations:write, or support:write permission."
          icon={<ShieldAlert className="w-[18px] h-[18px]" />}
          bodyClassName="p-6 text-xs text-slate-600 dark:text-slate-300 space-y-3"
        >
          <p>Contact an administrator if you need access to log new dispute tickets.</p>
          <button
            type="button"
            onClick={() => navigate(disputesBasePath)}
            className={FINANCE_OUTLINE_BTN_CLASS}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Disputes</span>
          </button>
        </FinanceSectionCard>
      </PageWrapper>
    )
  }

  return (
    <PageWrapper className={FINANCE_PAGE_WRAPPER_CLASS}>
      <FinancePageHeader
        title="Log Payment Dispute"
        description="Initiate ride billing investigations, commission adjustments, and dispute resolutions."
        backTo={disputesBasePath}
        backTitle="Back to Disputes"
        actions={
          <button
            type="button"
            onClick={() => navigate(disputesBasePath)}
            className={FINANCE_OUTLINE_BTN_CLASS}
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
            <span>Back to Disputes</span>
          </button>
        }
      />

      <form onSubmit={form.handleSubmit} className="max-w-3xl">
        <FinanceSectionCard
          title="Dispute Specifications"
          subtitle="Specify the linked ride, dispute category, and requested adjustment amounts."
          icon={<ShieldAlert className="w-[18px] h-[18px]" />}
          bodyClassName="p-5 sm:p-6 space-y-5 text-xs"
        >
          <DisputeFormFields {...form} />

          <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => navigate(disputesBasePath)}
              className={FINANCE_OUTLINE_BTN_CLASS}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={form.isPending || form.isLoadingRide}
              className={FINANCE_PRIMARY_BTN_CLASS}
            >
              <Save className="w-4 h-4" />
              <span>{form.isPending ? 'Logging Ticket…' : 'File Financial Ticket'}</span>
            </button>
          </div>
        </FinanceSectionCard>
      </form>

      <SuccessModal
        isOpen={Boolean(createdDispute)}
        onClose={() => {
          setCreatedDispute(null)
          navigate(disputesBasePath)
        }}
        title="Dispute Ticket Logged"
        message={`Dispute${createdDispute?.id ? ` #${createdDispute.id}` : ''} has been logged and queued for financial review.`}
        primaryButtonText="Back to Disputes"
        onPrimaryAction={() => {
          setCreatedDispute(null)
          navigate(disputesBasePath)
        }}
        secondaryButtonText={createdDispute?.id ? 'Inspect Dispute' : undefined}
        onSecondaryAction={
          createdDispute?.id
            ? () => {
                const targetId = createdDispute.id
                setCreatedDispute(null)
                navigate(`${disputesBasePath}/${targetId}`)
              }
            : undefined
        }
      />
    </PageWrapper>
  )
}

export default CreateDisputePage
