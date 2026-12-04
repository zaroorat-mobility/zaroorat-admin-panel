import React from 'react'
import type { Control, UseFormSetValue, UseFormWatch } from 'react-hook-form'
import { Controller } from 'react-hook-form'
import { FileCheck2 } from 'lucide-react'
import { FileUploadField } from '@/shared/components/FileUploadField'
import type { FilePurpose } from '@/shared/services/file-upload.service'
import { isPdfUrl } from '@/shared/utils/file-ref'
import type { DriverKycFormData } from '../../schemas'

type TwoSidedFrontField = 'aadhaarFrontUrl' | 'licenseFrontUrl' | 'rcUrl'
type TwoSidedBackField = 'aadhaarBackUrl' | 'licenseBackUrl' | 'rcBackUrl'
type TwoSidedPdfFlagField = 'aadhaarIsPdf' | 'licenseIsPdf' | 'rcIsPdf'

interface TwoSidedDocumentFieldsProps {
  control: Control<DriverKycFormData>
  setValue: UseFormSetValue<DriverKycFormData>
  watch: UseFormWatch<DriverKycFormData>
  errors: Record<string, { message?: string } | undefined>
  purpose: FilePurpose
  frontName: TwoSidedFrontField
  backName: TwoSidedBackField
  isPdfName: TwoSidedPdfFlagField
  frontLabel: string
  backLabel: string
  onPreview: (url: string, title: string) => void
}

/**
 * Handles Driver App two-sided document parity: accepts either separate Front + Back
 * images (JPG/PNG/WEBP) or a single multi-page PDF covering both sides.
 */
export const TwoSidedDocumentFields: React.FC<TwoSidedDocumentFieldsProps> = ({
  control,
  setValue,
  watch,
  errors,
  purpose,
  frontName,
  backName,
  isPdfName,
  frontLabel,
  backLabel,
  onPreview,
}) => {
  const frontVal = watch(frontName)
  const isPdfFlag = watch(isPdfName)
  const singlePdf = Boolean(isPdfFlag || isPdfUrl(frontVal))

  const handleFrontMetaChange = ({ isPdf }: { contentType: string | null; isPdf: boolean }) => {
    setValue(isPdfName, isPdf, { shouldDirty: true, shouldValidate: true })
    if (isPdf) {
      setValue(backName, '', { shouldDirty: true, shouldValidate: true })
    }
  }

  return (
    <>
      <Controller
        name={frontName}
        control={control}
        render={({ field }) => (
          <FileUploadField
            label={frontLabel}
            value={field.value}
            onChange={field.onChange}
            purpose={purpose}
            required
            helperText={
              singlePdf
                ? 'Single PDF uploaded (covers both front & back sides)'
                : 'Upload Front + Back images (JPG, PNG, WEBP), or 1 combined PDF'
            }
            error={errors[frontName]?.message}
            onPreview={onPreview}
            onFileMetaChange={handleFrontMetaChange}
          />
        )}
      />

      {singlePdf ? (
        <div className="w-full space-y-1.5 text-left">
          <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 uppercase tracking-wider">
            {backLabel}
          </label>
          <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/70 dark:bg-emerald-950/20 p-3.5 flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-emerald-100 dark:bg-emerald-900/40 flex items-center justify-center shrink-0">
              <FileCheck2 className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-emerald-900 dark:text-emerald-200">
                Covered by single PDF
              </p>
              <p className="text-[11px] leading-snug text-emerald-700 dark:text-emerald-400">
                One PDF covers both front and back sides. No separate back upload required.
              </p>
            </div>
          </div>
        </div>
      ) : (
        <Controller
          name={backName}
          control={control}
          render={({ field }) => (
            <FileUploadField
              label={backLabel}
              value={field.value ?? ''}
              onChange={field.onChange}
              purpose={purpose}
              accept="image/jpeg,image/png,image/webp"
              required
              helperText="Upload Back image (JPG, PNG, or WEBP)"
              error={errors[backName]?.message}
              onPreview={onPreview}
            />
          )}
        />
      )}
    </>
  )
}
