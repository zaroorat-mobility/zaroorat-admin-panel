import type { UseFormRegister, Control, UseFormSetValue, UseFormWatch, UseFormGetValues } from 'react-hook-form'
import { Controller } from 'react-hook-form'
import { SectionCard } from '@/shared/components/executive'
import { Input } from '@/shared/components/ui/Input'
import { FileUploadField } from '@/shared/components/FileUploadField'
import CustomSelect from '@/shared/components/ui/CustomSelect'
import SearchableDropdown from '@/shared/components/ui/SearchableDropdown'
import DatePicker from '@/shared/components/ui/DatePicker'
import { MapPin, Phone, User } from 'lucide-react'
import type { DriverKycFormData } from '../../schemas'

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
            />
          )}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Input
            label="Full Name *"
            placeholder="Enter driver legal full name"
            error={errors.fullName?.message}
            {...register('fullName')}
          />

          <Input
            label="Mobile Number *"
            placeholder="Enter 10-digit mobile number"
            error={errors.mobileNumber?.message}
            {...register('mobileNumber')}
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

          <Input
            label="Preferred Language *"
            placeholder="e.g. English, Hindi, Punjabi"
            error={errors.preferredLanguage?.message}
            {...register('preferredLanguage')}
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
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <Input
              label="Emergency Contact Name *"
              placeholder="Enter emergency contact full name"
              error={errors.emergencyContactName?.message}
              {...register('emergencyContactName')}
            />

            <Input
              label="Emergency Contact Number *"
              placeholder="Enter 10-digit mobile number"
              error={errors.emergencyContactNumber?.message}
              {...register('emergencyContactNumber')}
            />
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

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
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

            <Input
              label="Postcode / PIN Code *"
              placeholder="Enter postcode (e.g. 560001)"
              error={errors.postcode?.message}
              {...register('postcode')}
              onBlur={handlePostcodeBlur}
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

            <Input
              label="Address Line 1 *"
              placeholder="House no, Building, Street name"
              error={errors.addressLine1?.message}
              {...register('addressLine1')}
            />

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
    </SectionCard>
  )
}
