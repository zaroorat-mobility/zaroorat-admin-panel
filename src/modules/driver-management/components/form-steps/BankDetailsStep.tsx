import type { UseFormRegister } from 'react-hook-form'
import { SectionCard } from '@/shared/components/executive'
import { Input } from '@/shared/components/ui/Input'
import { CreditCard, Landmark } from 'lucide-react'
import type { DriverKycFormData } from '../../schemas'

interface BankDetailsStepProps {
  register: UseFormRegister<DriverKycFormData>
  errors: any
}

export const BankDetailsStep: React.FC<BankDetailsStepProps> = ({
  register,
  errors,
}) => {
  return (
    <SectionCard
      title="Payout & Banking Details"
      subtitle="Enter bank account particulars, confirmation matching, IFSC, and UPI addresses."
      icon={<Landmark className="w-4 h-4" />}
      bodyClassName="p-5 sm:p-6 space-y-5"
    >
      <div className="flex items-center gap-2.5">
        <span className="w-7 h-7 rounded-lg bg-[#1F2B6D]/[0.07] dark:bg-slate-800 text-[#1F2B6D] dark:text-blue-400 flex items-center justify-center shrink-0">
          <CreditCard className="h-3.5 w-3.5" />
        </span>
        <h3 className="text-sm font-bold text-[#1F2B6D] dark:text-white">
          Settlement Account Details
        </h3>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <Input
            label="Account Holder Name *"
            placeholder="Enter holder name matching passbook"
            error={errors.bankAccountName?.message}
            {...register('bankAccountName')}
          />

          <Input
            label="Bank Name *"
            placeholder="e.g. State Bank of India, HDFC Bank"
            error={errors.bankName?.message}
            {...register('bankName')}
          />

          <Input
            label="Account Number *"
            placeholder="Enter bank account number"
            type="password"
            error={errors.bankAccountNumber?.message}
            {...register('bankAccountNumber')}
          />

          <Input
            label="Confirm Account Number *"
            placeholder="Re-enter bank account number"
            error={errors.confirmBankAccountNumber?.message}
            {...register('confirmBankAccountNumber')}
          />

          <Input
            label="IFSC Code *"
            placeholder="e.g. SBIN0001234"
            error={errors.bankIfsc?.message}
            {...register('bankIfsc')}
          />

          <Input
            label="UPI Address (Optional)"
            placeholder="e.g. driver@okaxis"
            error={errors.upiId?.message}
            {...register('upiId')}
          />
      </div>
    </SectionCard>
  )
}
