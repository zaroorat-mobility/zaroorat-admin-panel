import { useState } from 'react'
import type { Control, UseFormRegister, UseFormSetValue, UseFormWatch } from 'react-hook-form'
import { Controller } from 'react-hook-form'
import { SectionCard } from '@/shared/components/executive'
import { Input } from '@/shared/components/ui/Input'
import { FileUploadField } from '@/shared/components/FileUploadField'
import DatePicker from '@/shared/components/ui/DatePicker'
import { FileCheck } from 'lucide-react'
import { ImagePreviewModal } from '../ImagePreviewModal'
import { sanitizeRegistrationPlate, type DriverKycFormData } from '../../schemas'
import { TwoSidedDocumentFields } from './TwoSidedDocumentFields'

interface VehicleDocsStepProps {
  register: UseFormRegister<DriverKycFormData>
  control: Control<DriverKycFormData>
  setValue: UseFormSetValue<DriverKycFormData>
  errors: any
  watch: UseFormWatch<DriverKycFormData>
}

export const VehicleDocsStep: React.FC<VehicleDocsStepProps> = ({
  register,
  control,
  setValue,
  errors,
  watch,
}) => {
  const [previewImage, setPreviewImage] = useState<string | null>(null)
  const [previewTitle, setPreviewTitle] = useState('')

  const handlePreview = (url: string, title: string) => {
    setPreviewImage(url)
    setPreviewTitle(title)
  }

  const vehicleType = watch('vehicleType')
  const showFitness = vehicleType === 'auto' || vehicleType === 'cab'

  return (
    <SectionCard
      title="Vehicle Compliance Documents"
      subtitle="Enter registry document identifiers, validity scopes, and upload digital scans."
      icon={<FileCheck className="w-4 h-4" />}
      bodyClassName="p-5 sm:p-6 space-y-6"
    >
      <div className="space-y-4">
        <h3 className="text-xs font-bold text-[#1F2B6D] dark:text-blue-400 uppercase tracking-wider">
          Driving License Details
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
          <div className="md:col-span-2">
            <Controller
              name="licenseNo"
              control={control}
              render={({ field }) => (
                <Input
                  label="License Number *"
                  placeholder="e.g. JK01 20200001234"
                  className="uppercase"
                  maxLength={30}
                  value={field.value ?? ''}
                  onChange={(e) =>
                    field.onChange(
                      String(e.target.value ?? '')
                        .toUpperCase()
                        .replace(/[^A-Z0-9/\-\s]/g, '')
                        .slice(0, 30),
                    )
                  }
                  onBlur={field.onBlur}
                  error={errors.licenseNo?.message}
                />
              )}
            />
          </div>

          <Controller
            name="licenseIssueDate"
            control={control}
            render={({ field }) => (
              <DatePicker
                label="License Issue Date (Optional)"
                value={field.value || ''}
                onChange={field.onChange}
                error={errors.licenseIssueDate?.message}
              />
            )}
          />

          <Controller
            name="licenseExpiry"
            control={control}
            render={({ field }) => (
              <DatePicker
                label="License Expiry Date *"
                value={field.value}
                onChange={field.onChange}
                error={errors.licenseExpiry?.message}
              />
            )}
          />

          <TwoSidedDocumentFields
            control={control}
            setValue={setValue}
            watch={watch}
            errors={errors}
            purpose="DRIVER_DOCUMENT"
            frontName="licenseFrontUrl"
            backName="licenseBackUrl"
            isPdfName="licenseIsPdf"
            frontLabel="DL Front / Single PDF"
            backLabel="DL Back Scan"
            onPreview={handlePreview}
          />
        </div>
      </div>

        <div className="border-t border-slate-100 dark:border-slate-800 pt-6 space-y-4">
          <h3 className="text-xs font-bold text-[#1F2B6D] dark:text-blue-400 uppercase tracking-wider">
            Registration Certificate (RC)
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
            <Controller
              name="rcNumber"
              control={control}
              render={({ field }) => (
                <Input
                  label="RC Certificate Number *"
                  placeholder="e.g. JK01AB1234"
                  className="uppercase"
                  maxLength={15}
                  value={field.value ?? ''}
                  onChange={(e) => field.onChange(sanitizeRegistrationPlate(e.target.value))}
                  onBlur={field.onBlur}
                  error={errors.rcNumber?.message}
                />
              )}
            />
            <Controller
              name="rcExpiry"
              control={control}
              render={({ field }) => (
                <DatePicker
                  label="RC Valid Till *"
                  value={field.value || ''}
                  onChange={field.onChange}
                  error={errors.rcExpiry?.message}
                />
              )}
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start pt-2">
            <TwoSidedDocumentFields
              control={control}
              setValue={setValue}
              watch={watch}
              errors={errors}
              purpose="VEHICLE_DOCUMENT"
              frontName="rcUrl"
              backName="rcBackUrl"
              isPdfName="rcIsPdf"
              frontLabel="RC Front / Single PDF"
              backLabel="RC Back Scan"
              onPreview={handlePreview}
            />
          </div>
        </div>

        <div className="border-t border-slate-100 dark:border-slate-800 pt-6 space-y-4">
          <h3 className="text-xs font-bold text-[#1F2B6D] dark:text-blue-400 uppercase tracking-wider">
            Vehicle Insurance Policy
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
            <Input
              label="Policy Number *"
              placeholder="e.g. INS-POL-987654"
              error={errors.insuranceNo?.message}
              {...register('insuranceNo')}
            />

            <Controller
              name="insuranceExpiry"
              control={control}
              render={({ field }) => (
                <DatePicker
                  label="Policy Expiry Date *"
                  value={field.value}
                  onChange={field.onChange}
                  error={errors.insuranceExpiry?.message}
                />
              )}
            />

            <div className="md:col-span-2">
              <Controller
                name="insuranceUrl"
                control={control}
                render={({ field }) => (
                  <FileUploadField
                    label="Insurance Document"
                    value={field.value}
                    onChange={field.onChange}
                    purpose="VEHICLE_DOCUMENT"
                    required
                    error={errors.insuranceUrl?.message}
                    onPreview={handlePreview}
                  />
                )}
              />
            </div>
          </div>
        </div>

        <div className="border-t border-slate-100 dark:border-slate-800 pt-6 space-y-4">
          <h3 className="text-xs font-bold text-[#1F2B6D] dark:text-blue-400 uppercase tracking-wider">
            Commercial Road Permit
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
            <Input
              label="Permit Number *"
              placeholder="e.g. PRM-SRINAGAR-7712"
              error={errors.permitNo?.message}
              {...register('permitNo')}
            />

            <Controller
              name="permitExpiry"
              control={control}
              render={({ field }) => (
                <DatePicker
                  label="Permit Expiry Date *"
                  value={field.value}
                  onChange={field.onChange}
                  error={errors.permitExpiry?.message}
                />
              )}
            />

            <div className="md:col-span-2">
              <Controller
                name="permitUrl"
                control={control}
                render={({ field }) => (
                  <FileUploadField
                    label="Permit Document"
                    value={field.value}
                    onChange={field.onChange}
                    purpose="VEHICLE_DOCUMENT"
                    required
                    error={errors.permitUrl?.message}
                    onPreview={handlePreview}
                  />
                )}
              />
            </div>
          </div>
        </div>

        <div className="border-t border-slate-100 dark:border-slate-800 pt-6 space-y-4">
          <h3 className="text-xs font-bold text-[#1F2B6D] dark:text-blue-400 uppercase tracking-wider">
            Pollution Under Control (PUC) Certificate
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
            <Input
              label="Pollution Certificate Number *"
              placeholder="e.g. POL-332145"
              error={errors.pollutionNo?.message}
              {...register('pollutionNo')}
            />

            <Controller
              name="pollutionExpiry"
              control={control}
              render={({ field }) => (
                <DatePicker
                  label="Certificate Expiry Date *"
                  value={field.value}
                  onChange={field.onChange}
                  error={errors.pollutionExpiry?.message}
                />
              )}
            />

            <div className="md:col-span-2">
              <Controller
                name="pollutionUrl"
                control={control}
                render={({ field }) => (
                  <FileUploadField
                    label="Pollution Certificate"
                    value={field.value}
                    onChange={field.onChange}
                    purpose="VEHICLE_DOCUMENT"
                    required
                    error={errors.pollutionUrl?.message}
                    onPreview={handlePreview}
                  />
                )}
              />
            </div>
          </div>
        </div>

        <div className="border-t border-slate-100 dark:border-slate-800 pt-6 space-y-4">
          <h3 className="text-xs font-bold text-[#1F2B6D] dark:text-blue-400 uppercase tracking-wider">
            Vehicle Exterior Photos (Images Only • Plate Visible)
          </h3>
          <div className="grid grid-cols-1 gap-4">
            <Controller
              name="vehicleFrontPhotoUrl"
              control={control}
              render={({ field }) => (
                <FileUploadField
                  label="Vehicle Front Photo"
                  value={field.value}
                  onChange={field.onChange}
                  purpose="VEHICLE_IMAGE"
                  required
                  helperText="Upload front photo with number plate visible (JPG, PNG, or WEBP only)"
                  error={errors.vehicleFrontPhotoUrl?.message}
                  onPreview={handlePreview}
                />
              )}
            />
            <Controller
              name="vehicleBackPhotoUrl"
              control={control}
              render={({ field }) => (
                <FileUploadField
                  label="Vehicle Back Photo"
                  value={field.value}
                  onChange={field.onChange}
                  purpose="VEHICLE_IMAGE"
                  required
                  helperText="Upload back photo with number plate visible (JPG, PNG, or WEBP only)"
                  error={errors.vehicleBackPhotoUrl?.message}
                  onPreview={handlePreview}
                />
              )}
            />
          </div>
        </div>

        <div className="border-t border-slate-100 dark:border-slate-800 pt-6 space-y-4">
          <div className="flex items-center gap-2">
            <h3 className="text-xs font-bold text-[#1F2B6D] dark:text-blue-400 uppercase tracking-wider">
              Police Verification Certificate
            </h3>
            <span className="text-[10px] bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 px-2 py-0.5 rounded-full font-bold">
              Optional
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
            <Input
              label="Certificate / Reference Number"
              placeholder="e.g. PV12345678"
              error={errors.policeVerificationNo?.message}
              {...register('policeVerificationNo')}
            />

            <Controller
              name="policeVerificationExpiry"
              control={control}
              render={({ field }) => (
                <DatePicker
                  label="Valid Till (If Applicable)"
                  value={field.value || ''}
                  onChange={field.onChange}
                  error={errors.policeVerificationExpiry?.message}
                />
              )}
            />

            <div className="md:col-span-2">
              <Controller
                name="policeVerificationUrl"
                control={control}
                render={({ field }) => (
                  <FileUploadField
                    label="Police Verification Scan"
                    value={field.value || ''}
                    onChange={field.onChange}
                    purpose="DRIVER_DOCUMENT"
                    error={errors.policeVerificationUrl?.message}
                    onPreview={handlePreview}
                  />
                )}
              />
            </div>
          </div>
        </div>

        {showFitness && (
          <div className="border-t border-slate-100 dark:border-slate-800 pt-6 space-y-4">
            <div className="flex items-center gap-2">
              <h3 className="text-xs font-bold text-[#1F2B6D] dark:text-blue-400 uppercase tracking-wider">
                Vehicle Fitness Certificate
              </h3>
              <span className="text-[10px] bg-[#1F2B6D]/[0.07] text-[#1F2B6D] dark:bg-slate-800 dark:text-blue-400 px-2 py-0.5 rounded-full font-bold">
                Auto &amp; Cab Only
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
              <Input
                label="Fitness Certificate Number"
                placeholder="e.g. FIT-554321"
                error={errors.fitnessNo?.message}
                {...register('fitnessNo')}
              />

              <Controller
                name="fitnessExpiry"
                control={control}
                render={({ field }) => (
                  <DatePicker
                    label="Certificate Expiry Date"
                    value={field.value || ''}
                    onChange={field.onChange}
                    error={errors.fitnessExpiry?.message}
                  />
                )}
              />

              <div className="md:col-span-2">
                <Controller
                  name="fitnessUrl"
                  control={control}
                  render={({ field }) => (
                    <FileUploadField
                      label="Fitness Certificate"
                      value={field.value || ''}
                      onChange={field.onChange}
                      purpose="VEHICLE_DOCUMENT"
                      error={errors.fitnessUrl?.message}
                      onPreview={handlePreview}
                    />
                  )}
                />
              </div>
            </div>
          </div>
        )}
      <ImagePreviewModal
        isOpen={!!previewImage}
        onClose={() => setPreviewImage(null)}
        imageUrl={previewImage || ''}
        title={previewTitle}
      />
    </SectionCard>
  )
}
