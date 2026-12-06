import { useState } from 'react'
import type { Control, UseFormSetValue, UseFormWatch } from 'react-hook-form'
import { Controller } from 'react-hook-form'
import { SectionCard } from '@/shared/components/executive'
import { Input } from '@/shared/components/ui/Input'
import { FileUploadField } from '@/shared/components/FileUploadField'
import { ImagePreviewModal } from '../ImagePreviewModal'
import { IdCard } from 'lucide-react'
import {
  sanitizeAlphanumericUpper,
  sanitizeDigits,
  type DriverKycFormData,
} from '../../schemas'
import { TwoSidedDocumentFields } from './TwoSidedDocumentFields'

interface IdentityVerificationStepProps {
  control: Control<DriverKycFormData>
  setValue: UseFormSetValue<DriverKycFormData>
  watch: UseFormWatch<DriverKycFormData>
  errors: any
}

export const IdentityVerificationStep: React.FC<IdentityVerificationStepProps> = ({
  control,
  setValue,
  watch,
  errors,
}) => {
  const [previewImage, setPreviewImage] = useState<string | null>(null)
  const [previewTitle, setPreviewTitle] = useState('')

  const handlePreview = (url: string, title: string) => {
    setPreviewImage(url)
    setPreviewTitle(title)
  }

  return (
    <SectionCard
      title="Identity Verification"
      subtitle="Enter Aadhaar & PAN details and upload clear digital scan copies for identity checks."
      icon={<IdCard className="w-4 h-4" />}
      bodyClassName="p-5 sm:p-6 space-y-6"
    >
      <div className="space-y-4">
        <h3 className="text-xs font-bold text-[#1F2B6D] dark:text-blue-400 uppercase tracking-wider">
          Aadhaar Card Details
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
          <div className="md:col-span-2">
            <Controller
              name="aadhaarNumber"
              control={control}
              render={({ field }) => (
                <Input
                  label="Aadhaar Number *"
                  placeholder="Enter 12-digit Aadhaar number"
                  inputMode="numeric"
                  maxLength={12}
                  value={field.value ?? ''}
                  onChange={(e) => field.onChange(sanitizeDigits(e.target.value, 12))}
                  onBlur={field.onBlur}
                  error={errors.aadhaarNumber?.message}
                />
              )}
            />
          </div>

          <TwoSidedDocumentFields
            control={control}
            setValue={setValue}
            watch={watch}
            errors={errors}
            purpose="DRIVER_DOCUMENT"
            frontName="aadhaarFrontUrl"
            backName="aadhaarBackUrl"
            isPdfName="aadhaarIsPdf"
            frontLabel="Aadhaar Front / Single PDF"
            backLabel="Aadhaar Back Scan"
            onPreview={handlePreview}
          />
        </div>
      </div>

      <div className="border-t border-slate-100 dark:border-slate-800 pt-6 space-y-4">
        <h3 className="text-xs font-bold text-[#1F2B6D] dark:text-blue-400 uppercase tracking-wider">
          PAN Card Details
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
            <Controller
              name="panNumber"
              control={control}
              render={({ field }) => (
                <Input
                  label="PAN Card Number *"
                  placeholder="e.g. ABCDE1234F"
                  className="uppercase"
                  maxLength={10}
                  value={field.value ?? ''}
                  onChange={(e) => field.onChange(sanitizeAlphanumericUpper(e.target.value, 10))}
                  onBlur={field.onBlur}
                  error={errors.panNumber?.message}
                />
              )}
            />

            <Controller
              name="panUrl"
              control={control}
              render={({ field }) => (
                <FileUploadField
                  label="PAN Card Scan"
                  value={field.value}
                  onChange={field.onChange}
                  purpose="DRIVER_DOCUMENT"
                  required
                  error={errors.panUrl?.message}
                  onPreview={handlePreview}
                />
              )}
            />
          </div>
        </div>

      <ImagePreviewModal
        isOpen={!!previewImage}
        onClose={() => setPreviewImage(null)}
        imageUrl={previewImage || ''}
        title={previewTitle}
      />
    </SectionCard>
  )
}
