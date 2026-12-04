import React, { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { LifeBuoy, Send } from 'lucide-react'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { SuccessModal } from '@/shared/components/SuccessModal'
import {
  ExecutivePageHeader,
  SectionCard,
  EXECUTIVE_OUTLINE_BTN_CLASS,
  EXECUTIVE_PAGE_WRAPPER_CLASS,
  EXECUTIVE_PRIMARY_BTN_CLASS,
} from '@/shared/components/executive'
import { ComplaintFormFields, useCreateComplaintForm } from '../components'

export const CreateComplaintPage: React.FC = () => {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const initialRideId = searchParams.get('rideId') || ''
  const [createdTicketId, setCreatedTicketId] = useState<string | null>(null)

  const form = useCreateComplaintForm({
    initialRideId,
    onSuccess: (created) => {
      setCreatedTicketId(created.id)
    },
  })

  return (
    <PageWrapper className={EXECUTIVE_PAGE_WRAPPER_CLASS}>
      <ExecutivePageHeader
        title="Log Support Complaint"
        description="File a formal rider or driver escalation ticket with SLA response tracking."
        backTo="/operations/complaints"
        backTitle="Back to Support & Complaints"
      />

      <div className="max-w-2xl">
        <SectionCard
          title="NEW COMPLAINT SPECIFICATION"
          subtitle="Provide incident category, SLA urgency, and trip correlation if applicable."
          icon={<LifeBuoy className="w-[18px] h-[18px]" strokeWidth={2} />}
        >
          <form onSubmit={form.handleSubmit} className="space-y-5 text-xs">
            <ComplaintFormFields {...form} />

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => navigate('/operations/complaints')}
                className={EXECUTIVE_OUTLINE_BTN_CLASS}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={form.isPending || (form.shouldLookupRide && form.isLoadingRide)}
                className={EXECUTIVE_PRIMARY_BTN_CLASS}
              >
                <Send className="w-3.5 h-3.5" />
                <span>{form.isPending ? 'Logging Ticket…' : 'File Support Ticket'}</span>
              </button>
            </div>
          </form>
        </SectionCard>
      </div>

      <SuccessModal
        isOpen={Boolean(createdTicketId)}
        onClose={() => {
          setCreatedTicketId(null)
          navigate('/operations/complaints')
        }}
        title="Support Ticket Created"
        message={`Ticket #${createdTicketId} was created and assigned an SLA timer.`}
        primaryButtonText="Inspect Ticket"
        onPrimaryAction={() => {
          const id = createdTicketId
          setCreatedTicketId(null)
          if (id) navigate(`/operations/complaints/${id}`)
        }}
        secondaryButtonText="Back to Complaints"
        onSecondaryAction={() => {
          setCreatedTicketId(null)
          navigate('/operations/complaints')
        }}
      />
    </PageWrapper>
  )
}

export default CreateComplaintPage
