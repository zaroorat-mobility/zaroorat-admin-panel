import { useState } from 'react'
import type { UseFormRegister, Control, UseFormSetValue, UseFormWatch, UseFormGetValues } from 'react-hook-form'
import { Controller } from 'react-hook-form'
import { SectionCard } from '@/shared/components/executive'
import { Input } from '@/shared/components/ui/Input'
import { FileUploadField } from '@/shared/components/FileUploadField'
import CustomSelect from '@/shared/components/ui/CustomSelect'
import SearchableDropdown from '@/shared/components/ui/SearchableDropdown'
import DatePicker from '@/shared/components/ui/DatePicker'
import { MapPin, Phone, User } from 'lucide-react'
import { ImagePreviewModal } from '../ImagePreviewModal'
import {
  BLOOD_GROUP_OPTIONS,
  EMERGENCY_RELATIONSHIP_OPTIONS,
  LANGUAGE_OPTIONS,
  sanitizeDigits,
  sanitizeIndianMobile,
  type DriverKycFormData,
} from '../../schemas'

interface PersonalDetailsStepProps {
  register: UseFormRegister<DriverKycFormData>
  control: Control<DriverKycFormData>
  errors: any
  setValue: UseFormSetValue<DriverKycFormData>
  watch: UseFormWatch<DriverKycFormData>
  getValues: UseFormGetValues<DriverKycFormData>
  countryDropdownItems: { id: string; name: string }[]
  stateDropdownItems: { id: string; name: string }[]
  cityDropdownItems: { id: string; name: string }[]
  countriesLoading: boolean
  statesLoading: boolean
  citiesLoading: boolean
  isPostalLoading: boolean
  fetchStates: (country: string) => void
  fetchCities: (country: string, state: string) => void
  handlePostcodeBlur: () => void
}

export const PersonalDetailsStep: React.FC<PersonalDetailsStepProps> = ({
  register,
  control,
  errors,
  setValue,
  watch,
  getValues,
  countryDropdownItems,
  stateDropdownItems,
  cityDropdownItems,
  countriesLoading,
  statesLoading,
  citiesLoading,
  isPostalLoading,
  fetchStates,
  fetchCities,
  handlePostcodeBlur,
}) => {
  const [previewImage, setPreviewImage] = useState<string | null>(null)
  const [previewTitle, setPreviewTitle] = useState('')

  return (
    <SectionCard
      title="Driver Profile & Personal Details"
      subtitle="Enter personal identifiers, contact numbers, preferred language, and residence details."
      icon={<User className="w-4 h-4" />}
      bodyClassName="p-5 sm:p-6 space-y-6"
    >
        <Controller
          name="profilePhotoUrl"
          control={control}
          render={({ field }) => (
            <FileUploadField
              label="Profile Photo"
              value={field.value ?? ''}
              onChange={(val) => {
                field.onChange(val)
                setValue('profilePhotoUrl', val, { shouldValidate: true, shouldDirty: true })
              }}
              purpose="PROFILE_IMAGE"
              variant="avatar"
              required
              error={errors.profilePhotoUrl?.message}
              helperText="Upload a clear passport-style photo of the driver."
              onPreview={(url, title) => {
                setPreviewImage(url)
                setPreviewTitle(title)
              }}
            />
          )}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
          <Input
            label="Full Name *"
            placeholder="Enter driver legal full name"
            error={errors.fullName?.message}
            {...register('fullName')}
          />

          <Controller
            name="mobileNumber"
            control={control}
            render={({ field }) => (
              <Input
                label="Mobile Number *"
                placeholder="Enter 10-digit mobile number"
                inputMode="numeric"
                maxLength={10}
                value={field.value ?? ''}
                onChange={(e) => field.onChange(sanitizeIndianMobile(e.target.value))}
                onBlur={field.onBlur}
                error={errors.mobileNumber?.message}
              />
            )}
          />

          <Input
            label="Email Address"
            placeholder="Enter email address (optional)"
            error={errors.email?.message}
            {...register('email')}
          />

          <Controller
            name="gender"
            control={control}
            render={({ field }) => (
              <CustomSelect
                label="Gender *"
                placeholder="Select gender"
                options={[
                  { label: 'Male', value: 'MALE' },
                  { label: 'Female', value: 'FEMALE' },
                  { label: 'Other', value: 'OTHER' },
                ]}
                value={field.value}
                onChange={field.onChange}
                error={errors.gender?.message}
              />
            )}
          />

          <Controller
            name="dateOfBirth"
            control={control}
            render={({ field }) => (
              <DatePicker
                label="Date of Birth *"
                value={field.value}
                onChange={field.onChange}
                error={errors.dateOfBirth?.message}
              />
            )}
          />

          <Controller
            name="preferredLanguage"
            control={control}
            render={({ field }) => (
              <CustomSelect
                label="Preferred Language"
                placeholder="Select preferred language (optional)"
                options={LANGUAGE_OPTIONS.map((l) => ({ label: l.label, value: l.value }))}
                value={field.value || ''}
                onChange={field.onChange}
                error={errors.preferredLanguage?.message}
              />
            )}
          />

          <Controller
            name="bloodGroup"
            control={control}
            render={({ field }) => (
              <CustomSelect
                label="Blood Group"
                placeholder="Select blood group (optional)"
                options={BLOOD_GROUP_OPTIONS.map((bg) => ({ label: bg, value: bg }))}
                value={field.value || ''}
                onChange={field.onChange}
                error={errors.bloodGroup?.message}
              />
            )}
          />

          <Controller
            name="alternatePhone"
            control={control}
            render={({ field }) => (
              <Input
                label="Alternate Mobile Number"
                placeholder="Optional 10-digit mobile number"
                inputMode="numeric"
                maxLength={10}
                value={field.value ?? ''}
                onChange={(e) => field.onChange(sanitizeIndianMobile(e.target.value))}
                onBlur={field.onBlur}
                error={errors.alternatePhone?.message}
              />
            )}
          />

          <Controller
            name="drivingExperienceYears"
            control={control}
            render={({ field }) => (
              <Input
                label="Driving Experience (Years)"
                placeholder="e.g. 5"
                inputMode="numeric"
                maxLength={2}
                value={field.value ?? ''}
                onChange={(e) => field.onChange(sanitizeDigits(e.target.value, 2))}
                onBlur={field.onBlur}
                error={errors.drivingExperienceYears?.message}
              />
            )}
          />

          <Input
            label="Referral Code (Optional)"
            placeholder="Enter partner referral code"
            error={errors.referralCode?.message}
            {...register('referralCode')}
          />
        </div>

        <div className="border-t border-slate-100 dark:border-slate-800 pt-6 space-y-5">
          <div className="flex items-center gap-2.5">
            <span className="w-7 h-7 rounded-lg bg-[#1F2B6D]/[0.07] dark:bg-slate-800 text-[#1F2B6D] dark:text-blue-400 flex items-center justify-center shrink-0">
              <Phone className="h-3.5 w-3.5" />
            </span>
            <h3 className="text-sm font-bold text-[#1F2B6D] dark:text-white">
              Emergency Contact Details
            </h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
            <Input
              label="Emergency Contact Name *"
              placeholder="Enter emergency contact full name"
              error={errors.emergencyContactName?.message}
              {...register('emergencyContactName')}
            />

            <Controller
              name="emergencyContactNumber"
              control={control}
              render={({ field }) => (
                <Input
                  label="Emergency Contact Number *"
                  placeholder="Enter 10-digit mobile number"
                  inputMode="numeric"
                  maxLength={10}
                  value={field.value ?? ''}
                  onChange={(e) => field.onChange(sanitizeIndianMobile(e.target.value))}
                  onBlur={field.onBlur}
                  error={errors.emergencyContactNumber?.message}
                />
              )}
            />

            <div className="md:col-span-2 space-y-2.5">
              <Input
                label="Relationship *"
                placeholder="e.g. Brother, Father, Mother, Spouse"
                error={errors.emergencyContactRelationship?.message}
                {...register('emergencyContactRelationship')}
              />
              <div className="flex flex-wrap gap-2 pt-0.5">
                {EMERGENCY_RELATIONSHIP_OPTIONS.map((rel) => {
                  const active = (watch('emergencyContactRelationship') || '').toLowerCase() === rel.toLowerCase()
                  return (
                    <button
                      key={rel}
                      type="button"
                      onClick={() =>
                        setValue('emergencyContactRelationship', rel, {
                          shouldValidate: true,
                          shouldDirty: true,
                        })
                      }
                      className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                        active
                          ? 'border-[#1F2B6D] bg-[#1F2B6D] text-white dark:border-blue-400 dark:bg-blue-500'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {rel}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        </div>

        <div className="border-t border-slate-100 dark:border-slate-800 pt-6 space-y-5">
          <div className="flex items-center gap-2.5">
            <span className="w-7 h-7 rounded-lg bg-[#1F2B6D]/[0.07] dark:bg-slate-800 text-[#1F2B6D] dark:text-blue-400 flex items-center justify-center shrink-0">
              <MapPin className="h-3.5 w-3.5" />
            </span>
            <h3 className="text-sm font-bold text-[#1F2B6D] dark:text-white">
              Current Address
            </h3>
          </div>

          {isPostalLoading && (
            <div className="flex items-center gap-2 text-[#1F2B6D] dark:text-blue-400 font-semibold text-xs animate-pulse bg-[#1F2B6D]/[0.06] dark:bg-blue-500/10 py-1.5 px-3 rounded-lg w-max">
              <div className="w-1.5 h-1.5 bg-[#1F2B6D] dark:bg-blue-400 rounded-full animate-bounce" />
              <span>Fetching Address Details from PIN Code...</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
            <Controller
              name="country"
              control={control}
              render={({ field }) => (
                <SearchableDropdown
                  label="Country *"
                  items={countryDropdownItems}
                  selectedId={field.value}
                  onSelect={(val) => {
                    const country = String(val)
                    field.onChange(country)
                    setValue('state', '')
                    setValue('city', '')
                    fetchStates(country)
                  }}
                  placeholder={countriesLoading ? "Loading countries..." : "Search and select country"}
                  error={errors.country?.message}
                />
              )}
            />

            <Controller
              name="postcode"
              control={control}
              render={({ field }) => {
                const selectedCountry = (watch('country') || '').trim().toLowerCase()
                const isIndia = !selectedCountry || selectedCountry === 'india'
                return (
                  <Input
                    label="Postcode / PIN Code *"
                    placeholder={isIndia ? 'Enter 6-digit PIN (e.g. 190001)' : 'Enter postal code'}
                    inputMode={isIndia ? 'numeric' : 'text'}
                    maxLength={isIndia ? 6 : 12}
                    value={field.value ?? ''}
                    onChange={(e) => {
                      const next = isIndia
                        ? sanitizeDigits(e.target.value, 6)
                        : e.target.value.replace(/[^a-zA-Z0-9\s-]/g, '').slice(0, 12)
                      field.onChange(next)
                    }}
                    onBlur={() => {
                      field.onBlur()
                      handlePostcodeBlur()
                    }}
                    error={errors.postcode?.message}
                  />
                )
              }}
            />

            <Controller
              name="state"
              control={control}
              render={({ field }) => (
                <SearchableDropdown
                  label="State *"
                  items={stateDropdownItems}
                  selectedId={field.value}
                  onSelect={(val) => {
                    const state = String(val)
                    field.onChange(state)
                    setValue('city', '')
                    const country = getValues('country')
                    if (country) fetchCities(country, state)
                  }}
                  placeholder={statesLoading ? "Loading states..." : "Search and select state"}
                  disabled={!watch('country') || (statesLoading && stateDropdownItems.length === 0)}
                  error={errors.state?.message}
                />
              )}
            />

            <Controller
              name="city"
              control={control}
              render={({ field }) => (
                <SearchableDropdown
                  label="City *"
                  items={cityDropdownItems}
                  selectedId={field.value}
                  onSelect={(val) => field.onChange(String(val))}
                  placeholder={citiesLoading ? "Loading cities..." : "Search and select city"}
                  disabled={!watch('state') || (citiesLoading && cityDropdownItems.length === 0)}
                  error={errors.city?.message}
                />
              )}
            />

            <div className="md:col-span-2">
              <Input
                label="Address Line 1 *"
                placeholder="House no, Building, Street name"
                error={errors.addressLine1?.message}
                {...register('addressLine1')}
              />
            </div>

            <Input
              label="Address Line 2"
              placeholder="Apartment, Suite, Unit, etc."
              error={errors.addressLine2?.message}
              {...register('addressLine2')}
            />

            <Input
              label="Landmark"
              placeholder="Enter landmark (e.g. Near Metro station)"
              error={errors.landmark?.message}
              {...register('landmark')}
            />
          </div>
        </div>
      <ImagePreviewModal
        isOpen={Boolean(previewImage)}
        onClose={() => setPreviewImage(null)}
        imageUrl={previewImage || ''}
        title={previewTitle}
      />
    </SectionCard>
  )
}
