import { useState } from 'react'
import type { Control, UseFormRegister, UseFormSetValue, UseFormWatch } from 'react-hook-form'
import { Controller } from 'react-hook-form'
import { SectionCard } from '@/shared/components/executive'
import { Input } from '@/shared/components/ui/Input'
import { CreditCard, Eye, EyeOff, Landmark } from 'lucide-react'
import {
  POPULAR_BANK_OPTIONS,
  sanitizeAlphanumericUpper,
  sanitizeDigits,
  type DriverKycFormData,
} from '../../schemas'

interface BankDetailsStepProps {
  register: UseFormRegister<DriverKycFormData>
  control: Control<DriverKycFormData>
  setValue: UseFormSetValue<DriverKycFormData>
  watch: UseFormWatch<DriverKycFormData>
  errors: any
}

export const BankDetailsStep: React.FC<BankDetailsStepProps> = ({
  register,
  control,
  setValue,
  watch,
  errors,
}) => {
  const [showAccountNumber, setShowAccountNumber] = useState(false)
  const selectedBank = (watch('bankName') || '').trim().toLowerCase()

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

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
        <div className="md:col-span-2">
          <Input
            label="Account Holder Name *"
            placeholder="Enter holder name matching passbook"
            error={errors.bankAccountName?.message}
            {...register('bankAccountName')}
          />
        </div>

        <div className="md:col-span-2 space-y-2.5">
          <Input
            label="Bank Name *"
            placeholder="e.g. J&K Bank, State Bank of India, HDFC Bank"
            error={errors.bankName?.message}
            {...register('bankName')}
          />
          <div className="flex flex-wrap gap-2 pt-0.5">
            {POPULAR_BANK_OPTIONS.map((bank) => {
              const active = selectedBank === bank.toLowerCase()
              return (
                <button
                  key={bank}
                  type="button"
                  onClick={() =>
                    setValue('bankName', bank, { shouldValidate: true, shouldDirty: true })
                  }
                  className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                    active
                      ? 'border-[#1F2B6D] bg-[#1F2B6D] text-white dark:border-blue-400 dark:bg-blue-500'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {bank}
                </button>
              )
            })}
          </div>
        </div>

        <Controller
          name="bankAccountNumber"
          control={control}
          render={({ field }) => (
            <Input
              label="Account Number *"
              placeholder="Enter 8–20 digit account number"
              type={showAccountNumber ? 'text' : 'password'}
              inputMode="numeric"
              maxLength={20}
              value={field.value ?? ''}
              onChange={(e) => field.onChange(sanitizeDigits(e.target.value, 20))}
              onBlur={field.onBlur}
              error={errors.bankAccountNumber?.message}
              rightElement={
                <button
                  type="button"
                  onClick={() => setShowAccountNumber((prev) => !prev)}
                  className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  aria-label={showAccountNumber ? 'Hide account number' : 'Show account number'}
                >
                  {showAccountNumber ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              }
            />
          )}
        />

        <Controller
          name="confirmBankAccountNumber"
          control={control}
          render={({ field }) => (
            <Input
              label="Confirm Account Number *"
              placeholder="Re-enter bank account number"
              inputMode="numeric"
              maxLength={20}
              value={field.value ?? ''}
              onChange={(e) => field.onChange(sanitizeDigits(e.target.value, 20))}
              onBlur={field.onBlur}
              error={errors.confirmBankAccountNumber?.message}
            />
          )}
        />

        <Controller
          name="bankIfsc"
          control={control}
          render={({ field }) => (
            <Input
              label="IFSC Code *"
              placeholder="e.g. JAKA0SGRMAIN or SBIN0001234"
              className="uppercase"
              maxLength={11}
              value={field.value ?? ''}
              onChange={(e) => field.onChange(sanitizeAlphanumericUpper(e.target.value, 11))}
              onBlur={field.onBlur}
              error={errors.bankIfsc?.message}
            />
          )}
        />

        <Controller
          name="upiId"
          control={control}
          render={({ field }) => (
            <Input
              label="UPI Address (Optional)"
              placeholder="e.g. driver@oksbi"
              value={field.value ?? ''}
              onChange={(e) => field.onChange(String(e.target.value ?? '').trim().toLowerCase())}
              onBlur={field.onBlur}
              error={errors.upiId?.message}
            />
          )}
        />
      </div>
    </SectionCard>
  )
}
