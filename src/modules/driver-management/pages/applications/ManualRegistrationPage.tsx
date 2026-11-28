import React, { useEffect, useState, useMemo } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { PageHeader } from '@/shared/components/PageHeader'
import { SuccessModal } from '@/shared/components/SuccessModal'
import { Button } from '@/shared/components/ui/Button'
import { FormTabs } from '@/shared/components/ui/FormTabs'
import { Save, FileCheck } from 'lucide-react'
import { driverKycFormSchema, type DriverKycFormData, type DriverKycFormInput } from '../../schemas'
import { useCreateApplication, useUpdateApplication, useApplication } from '../../hooks'
import { useCountriesNow, usePostalCodeLookup } from '@/shared/hooks'
import { useToast } from '@/shared/context/toast'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/shared/components/ui/Card'
import { resolveFileRef } from '@/shared/utils/file-ref'
import {
  clearRegistrationDraft,
  loadRegistrationDraft,
  notifyDraftRestoredOnce,
  saveRegistrationDraft,
  type RegistrationDraftTab,
} from '../../utils/registration-draft'
import {
  PersonalDetailsStep,
  IdentityVerificationStep,
  VehicleInfoStep,
  VehicleDocsStep,
  BankDetailsStep,
  ReviewSubmitStep,
  CompletenessCard,
  AcknowledgementTemplate
} from '../../components'

type TabType = 'bio' | 'identity' | 'vehicle' | 'documents' | 'bank' | 'review'

const createInitialFormValues = (): DriverKycFormInput => ({
  fullName: '',
  mobileNumber: '',
  email: '',
  gender: 'MALE',
  dateOfBirth: '',
  preferredLanguage: 'English',
  referralCode: '',
  country: 'India',
  state: '',
  city: '',
  postcode: '',
  addressLine1: '',
  addressLine2: '',
  landmark: '',
  emergencyContactName: '',
  emergencyContactNumber: '',
  profilePhotoUrl: '',
  aadhaarNumber: '',
  aadhaarFrontUrl: '',
  aadhaarBackUrl: '',
  panNumber: '',
  panUrl: '',
  driverSelfieUrl: '',
  vehicleType: 'cab',
  vehicleCategory: 'Sedan',
  brand: '',
  model: '',
  color: '',
  registrationNumber: '',
  manufacturingYear: new Date().getFullYear(),
  seatCapacity: 4,
  licenseNo: '',
  licenseIssueDate: '',
  licenseExpiry: '',
  licenseFrontUrl: '',
  licenseBackUrl: '',
  rcNumber: '',
  rcUrl: '',
  insuranceNo: '',
  insuranceExpiry: '',
  insuranceUrl: '',
  permitNo: '',
  permitExpiry: '',
  permitUrl: '',
  pollutionNo: '',
  pollutionExpiry: '',
  pollutionUrl: '',
  fitnessNo: '',
  fitnessExpiry: '',
  fitnessUrl: '',
  bankAccountName: '',
  bankAccountNumber: '',
  confirmBankAccountNumber: '',
  bankIfsc: '',
  bankName: '',
  upiId: '',
  registrationAction: 'submit_for_review',
})

export const ManualRegistrationPage: React.FC = () => {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const isEdit = !!id

  const { data: application, isLoading: isFetching } = useApplication(id || '')
  const { mutate: createKyc, isPending: isCreating } = useCreateApplication()
  const { mutate: updateKyc, isPending: isUpdating } = useUpdateApplication()
  const { success: showSuccess, error: showError } = useToast()

  const [activeFormTab, setActiveFormTab] = useState<TabType>('bio')
  const [completionModal, setCompletionModal] = useState<{
    title: string
    message: string
    primaryButtonText: string
    primaryRoute: string
    secondaryButtonText?: string
  } | null>(null)
  const draftRestoreStarted = React.useRef(false)

  // Shared address and postal hooks
  const {
    fetchCountries,
    fetchStates,
    fetchCities,
    states,
    cities,
    countries,
    countriesLoading,
    statesLoading,
    citiesLoading,
  } = useCountriesNow()

  const { lookupPostalCode, loading: isPostalLoading } = usePostalCodeLookup()

  const {
    register,
    handleSubmit,
    control,
    setValue,
    getValues,
    watch,
    reset,
    trigger,
    formState: { errors, isValid }
  } = useForm<DriverKycFormInput, unknown, DriverKycFormData>({
    resolver: zodResolver(driverKycFormSchema),
    mode: 'all',
    defaultValues: createInitialFormValues(),
  })

  // Watch values for conditional calculations & review panels
  const formValues = watch()
  const vehicleType = watch('vehicleType')
  const registrationAction = watch('registrationAction')

  // Fetch initial countries on mount, then hydrate states for the default/selected country
  useEffect(() => {
    void (async () => {
      await fetchCountries()
      const country = getValues('country')
      if (country) {
        await fetchStates(country)
      }
    })()
  }, [])

  // Restore locally saved draft for new registrations
  useEffect(() => {
    if (isEdit || draftRestoreStarted.current) return
    draftRestoreStarted.current = true

    const draft = loadRegistrationDraft()
    if (!draft?.form || Object.keys(draft.form).length === 0) return

    reset((current) => ({ ...current, ...draft.form }))
    if (draft.activeFormTab) {
      setActiveFormTab(draft.activeFormTab as TabType)
    }

    const country = draft.form.country
    const state = draft.form.state
    if (country) {
      void fetchStates(country).then(() => {
        if (state) void fetchCities(country, state)
      })
    }

    notifyDraftRestoredOnce(draft.savedAt, showSuccess)
  }, [isEdit, reset, fetchStates, fetchCities, showSuccess])

  // Auto lookup postal codes
  const handlePostcodeBlur = async () => {
    const postcode = getValues('postcode')
    if (postcode && postcode.length >= 6) {
      try {
        const country = getValues('country') || 'India'
        const countryCode = country.toLowerCase() === 'india' ? 'IN' : 'IN'
        const details = await lookupPostalCode(postcode, countryCode)
        if (details) {
          if (details.state) {
            const matchedState =
              states.find((s) => s.toLowerCase() === details.state.toLowerCase()) ||
              states.find((s) => s.toLowerCase().includes(details.state.toLowerCase()) || details.state.toLowerCase().includes(s.toLowerCase())) ||
              details.state
            setValue('state', matchedState, { shouldValidate: true })
            const cityList = await fetchCities(country, matchedState)
            if (details.city) {
              const matchedCity =
                cityList.find((c) => c.toLowerCase() === details.city.toLowerCase()) ||
                cityList.find((c) => c.toLowerCase().includes(details.city.toLowerCase()) || details.city.toLowerCase().includes(c.toLowerCase())) ||
                details.city
              setValue('city', matchedCity, { shouldValidate: true })
            }
          } else if (details.city) {
            setValue('city', details.city, { shouldValidate: true })
          }
        }
      } catch (err) {
        console.warn('Postcode lookup failed, fallback to manual entry:', err)
      }
    }
  }

  // Pre-fill form when in Edit mode
  useEffect(() => {
    if (isEdit && application) {
      const v = application.vehicle
      const docsMap = new Map(application.documents.map(d => [d.docType, d]))

      const defaultData: Partial<DriverKycFormData> = {
        fullName: application.driverName,
        mobileNumber: application.mobileNumber,
        email: application.email || '',
        gender: application.gender || 'MALE',
        dateOfBirth: application.dateOfBirth || '',
        preferredLanguage: application.preferredLanguage || 'English',
        referralCode: application.referralCode || '',
        country: application.country || 'India',
        state: application.state || '',
        city: application.city || '',
        postcode: application.postcode || '',
        addressLine1: application.addressLine1 || '',
        addressLine2: application.addressLine2 || '',
        landmark: application.landmark || '',
        emergencyContactName: application.emergencyContactName || '',
        emergencyContactNumber: application.emergencyContactNumber || '',
        profilePhotoUrl: resolveFileRef(application.profilePhotoUrl),
        aadhaarNumber: application.aadhaarNumber || '',
        aadhaarFrontUrl: resolveFileRef(docsMap.get('aadhaar_front')?.fileUrl, docsMap.get('aadhaar_front')?.fileId),
        aadhaarBackUrl: resolveFileRef(docsMap.get('aadhaar_back')?.fileUrl, docsMap.get('aadhaar_back')?.fileId),
        panNumber: application.panNumber || '',
        panUrl: resolveFileRef(docsMap.get('pan')?.fileUrl, docsMap.get('pan')?.fileId),
        driverSelfieUrl: resolveFileRef(docsMap.get('selfie')?.fileUrl, docsMap.get('selfie')?.fileId),
        vehicleType: application.vehicleType || 'cab',
        vehicleCategory: v?.vehicleCategory || 'Sedan',
        brand: v?.brand || '',
        model: v?.model || '',
        color: v?.color || '',
        registrationNumber: v?.registrationNumber || '',
        manufacturingYear: v?.manufacturingYear || new Date().getFullYear(),
        seatCapacity: v?.seatsCapacity || 4,
        licenseNo: application.licenseNo || '',
        licenseFrontUrl: resolveFileRef(docsMap.get('license_front')?.fileUrl, docsMap.get('license_front')?.fileId),
        licenseBackUrl: resolveFileRef(docsMap.get('license_back')?.fileUrl, docsMap.get('license_back')?.fileId),
        licenseExpiry: docsMap.get('license_front')?.expiryDate || '',
        licenseIssueDate: docsMap.get('license_front')?.issuedDate || '',
        rcNumber: v?.rcNumber || '',
        rcUrl: resolveFileRef(docsMap.get('rc')?.fileUrl, docsMap.get('rc')?.fileId),
        insuranceNo: v?.insuranceNo || '',
        insuranceExpiry: v?.insuranceExpiry || '',
        insuranceUrl: resolveFileRef(docsMap.get('insurance')?.fileUrl, docsMap.get('insurance')?.fileId),
        permitNo: v?.permitNo || '',
        permitExpiry: v?.permitExpiry || '',
        permitUrl: resolveFileRef(docsMap.get('permit')?.fileUrl, docsMap.get('permit')?.fileId),
        pollutionNo: v?.pollutionNo || '',
        pollutionExpiry: v?.pollutionExpiry || '',
        pollutionUrl: resolveFileRef(docsMap.get('pollution')?.fileUrl, docsMap.get('pollution')?.fileId),
        fitnessNo: v?.fitnessNo || '',
        fitnessExpiry: v?.fitnessExpiry || '',
        fitnessUrl: resolveFileRef(docsMap.get('fitness')?.fileUrl, docsMap.get('fitness')?.fileId),
        bankAccountName: application.bankAccountName || '',
        bankAccountNumber: application.bankAccountNumber || '',
        confirmBankAccountNumber: application.bankAccountNumber || '',
        bankIfsc: application.bankIfsc || '',
        bankName: application.bankName || '',
        upiId: application.upiId || '',
        registrationAction: 'submit_for_review'
      }

      reset(defaultData as DriverKycFormData)

      const draft = loadRegistrationDraft(id)
      if (draft?.form) {
        reset({ ...defaultData, ...draft.form } as DriverKycFormData)
        if (draft.activeFormTab) {
          setActiveFormTab(draft.activeFormTab as TabType)
        }
        notifyDraftRestoredOnce(draft.savedAt, showSuccess)
      }

      // Fetch states/cities for prefilled values
      const country = draft?.form?.country || application.country
      const state = draft?.form?.state || application.state
      if (country) {
        fetchStates(country)
        if (state) {
          fetchCities(country, state)
        }
      }
    }
  }, [isEdit, application, id, reset, fetchStates, fetchCities, showSuccess])

  // Sync state dropdown items
  const stateDropdownItems = useMemo(() =>
    states.map(s => ({ id: s, name: s })), [states]
  )

  // Sync city dropdown items
  const cityDropdownItems = useMemo(() =>
    cities.map(c => ({ id: c, name: c })), [cities]
  )

  // Map API countries to standard dropdown format (hook already normalizes `country` → `name`)
  const countryDropdownItems = useMemo(
    () => countries.map((c) => ({ id: c.name, name: c.name })),
    [countries],
  )

  // Calculate proportional progress weights based on wizard steps
  const registrationCompleteness = useMemo(() => {
    // Bio Details (Step 1): Name, phone, email, gender, dob, full address details
    const bioFields: (keyof DriverKycFormData)[] = [
      'fullName', 'mobileNumber', 'gender', 'dateOfBirth', 'profilePhotoUrl',
      'country', 'state', 'city', 'postcode', 'addressLine1',
      'emergencyContactName', 'emergencyContactNumber', 'preferredLanguage'
    ]
    const filledBio = bioFields.filter(f => !!formValues[f]).length
    const bioPct = Math.round((filledBio / bioFields.length) * 100)

    // Identity Verification (Step 2): Aadhaar, PAN & driver selfie uploads
    const identityFields: (keyof DriverKycFormData)[] = [
      'aadhaarNumber', 'aadhaarFrontUrl', 'aadhaarBackUrl',
      'panNumber', 'panUrl', 'driverSelfieUrl'
    ]
    const filledIdentity = identityFields.filter(f => !!formValues[f]).length
    const identityPct = Math.round((filledIdentity / identityFields.length) * 100)

    // Vehicle Specifications (Step 3): Class, Brand, plate, seats, manufacturing
    const vehicleFields: (keyof DriverKycFormData)[] = [
      'vehicleType', 'vehicleCategory', 'brand', 'model',
      'color', 'registrationNumber', 'manufacturingYear', 'seatCapacity'
    ]
    const filledVehicle = vehicleFields.filter(f => !!formValues[f]).length
    const vehiclePct = Math.round((filledVehicle / vehicleFields.length) * 100)

    // Compliance documents (Step 4): DL, RC, Insurance, permit, pollution & optional fitness
    const docsFields: (keyof DriverKycFormData)[] = [
      'licenseNo', 'licenseFrontUrl', 'licenseBackUrl', 'licenseExpiry',
      'rcNumber', 'rcUrl', 'insuranceNo', 'insuranceUrl', 'insuranceExpiry',
      'permitNo', 'permitUrl', 'permitExpiry', 'pollutionNo', 'pollutionUrl', 'pollutionExpiry'
    ]
    if (vehicleType === 'auto' || vehicleType === 'cab') {
      docsFields.push('fitnessNo', 'fitnessUrl', 'fitnessExpiry')
    }
    const filledDocs = docsFields.filter(f => !!formValues[f]).length
    const docsPct = Math.round((filledDocs / docsFields.length) * 100)

    // Payout details (Step 5): Bank Name, Account details & matching codes
    const bankFields: (keyof DriverKycFormData)[] = [
      'bankAccountName', 'bankAccountNumber', 'confirmBankAccountNumber', 'bankIfsc', 'bankName'
    ]
    const filledBank = bankFields.filter(f => !!formValues[f]).length
    const bankPct = Math.round((filledBank / bankFields.length) * 100)

    // Total proportional KYC weights
    const totalPercentage = Math.round(
      (bioPct * 0.20) +
      (identityPct * 0.20) +
      (vehiclePct * 0.15) +
      (docsPct * 0.30) +
      (bankPct * 0.15)
    )

    return {
      percentage: Math.min(100, totalPercentage),
      sections: [
        { label: 'Personal Details', progress: bioPct, complete: bioPct === 100, description: 'Address, language & profile photo.' },
        { label: 'Identity Verification', progress: identityPct, complete: identityPct === 100, description: 'Aadhaar, PAN & driver selfie uploads.' },
        { label: 'Vehicle Specs', progress: vehiclePct, complete: vehiclePct === 100, description: 'Model class & seating capacities.' },
        { label: 'Registry Documents', progress: docsPct, complete: docsPct === 100, description: 'Licenses, policy renewals & permit passes.' },
        { label: 'Settlement Account', progress: bankPct, complete: bankPct === 100, description: 'Routing keys & payout bank cards.' }
      ]
    }
  }, [formValues, vehicleType])

  // Multi-step tab validation checker
  const handleTabChange = async (tab: TabType) => {
    let fieldsToValidate: (keyof DriverKycFormData)[] = []

    if (tab === 'identity') {
      fieldsToValidate = ['fullName', 'mobileNumber', 'gender', 'dateOfBirth', 'profilePhotoUrl', 'preferredLanguage', 'country', 'state', 'city', 'postcode', 'addressLine1', 'emergencyContactName', 'emergencyContactNumber']
    } else if (tab === 'vehicle') {
      fieldsToValidate = ['aadhaarNumber', 'aadhaarFrontUrl', 'aadhaarBackUrl', 'panNumber', 'panUrl', 'driverSelfieUrl']
    } else if (tab === 'documents') {
      fieldsToValidate = ['vehicleType', 'vehicleCategory', 'brand', 'model', 'color', 'registrationNumber', 'manufacturingYear', 'seatCapacity']
    } else if (tab === 'bank') {
      fieldsToValidate = ['licenseNo', 'licenseFrontUrl', 'licenseBackUrl', 'licenseExpiry', 'rcNumber', 'rcUrl', 'insuranceNo', 'insuranceUrl', 'insuranceExpiry', 'permitNo', 'permitUrl', 'permitExpiry', 'pollutionNo', 'pollutionUrl', 'pollutionExpiry']
      if (vehicleType === 'auto' || vehicleType === 'cab') {
        fieldsToValidate.push('fitnessNo', 'fitnessUrl', 'fitnessExpiry')
      }
    } else if (tab === 'review') {
      fieldsToValidate = ['bankAccountName', 'bankAccountNumber', 'confirmBankAccountNumber', 'bankIfsc', 'bankName']
    }

    const isStepValid = await trigger(fieldsToValidate)
    if (isStepValid) {
      setActiveFormTab(tab)
    }
  }

  // Submission handler
  const onCompleteRegistration = (data: DriverKycFormData) => {
    if (isEdit) {
      updateKyc({ id: id || '', data }, {
        onSuccess: () => {
          clearRegistrationDraft(id)
          setCompletionModal({
            title: 'Application Updated',
            message: `Updates for ${data.fullName} have been saved successfully.`,
            primaryButtonText: 'Go to Applications Queue',
            primaryRoute: '/driver-management/applications',
          })
        },
        onError: (err: unknown) => {
          showError('Update failed', err instanceof Error ? err.message : 'Request failed')
        },
      })
    } else {
      createKyc(data, {
        onSuccess: (created) => {
          clearRegistrationDraft()
          if (data.registrationAction === 'approve_immediately') {
            setCompletionModal({
              title: 'Driver Registered & Activated',
              message: `${data.fullName} and their vehicle have been registered and activated.`,
              primaryButtonText: 'Go to Drivers Directory',
              primaryRoute: '/driver-management/drivers',
              secondaryButtonText: 'Register Another Driver',
            })
          } else {
            setCompletionModal({
              title: 'Application Submitted',
              message: `Driver application for ${data.fullName} has been submitted for verification review.`,
              primaryButtonText: 'View Application',
              primaryRoute: `/driver-management/applications/${created.id}`,
              secondaryButtonText: 'Register Another Driver',
            })
          }
        },
        onError: (err: unknown) => {
          showError(
            'Registration failed',
            err instanceof Error ? err.message : 'Could not create application',
          )
        },
      })
    }
  }

  const onSaveDraft = () => {
    const values = getValues()
    saveRegistrationDraft(isEdit ? id : undefined, {
      form: values,
      activeFormTab: activeFormTab as RegistrationDraftTab,
      savedAt: new Date().toISOString(),
    })

    showSuccess(
      'Draft saved',
      isEdit
        ? 'Your progress is saved locally. Resume from Edit on the applications list.'
        : 'Your progress is saved. Open Manual Driver Registration again to continue.',
    )
    navigate('/driver-management/applications')
  }

  const isPending = isCreating || isUpdating

  if (isEdit && isFetching) {
    return (
      <PageWrapper>
        <div className="flex items-center justify-center p-12 text-slate-500 font-medium">
          Fetching application record...
        </div>
      </PageWrapper>
    )
  }

  return (
    <PageWrapper>
      <PageHeader
        title={isEdit ? 'Edit Driver Application' : 'Manual Driver Registration'}
        description={isEdit ? 'Modify verification attributes, documents, and submit updates.' : 'Directly onboard a trusted driver partner and register profile credentials.'}
        onBack={() => navigate('/driver-management/applications')}
        actions={
          <div className="flex gap-2 print:hidden">
            <Button
              variant="outline"
              className="gap-2 text-xs font-semibold h-9 rounded-lg"
              onClick={onSaveDraft}
              disabled={isPending}
            >
              <Save className="h-4 w-4" />
              <span>Save Draft</span>
            </Button>
            <Button
              className="gap-2 text-xs font-semibold h-9 rounded-lg bg-[#1F2B6D] hover:bg-[#182258] text-white shadow-sm"
              onClick={handleSubmit(onCompleteRegistration)}
              loading={isPending}
              disabled={isPending || !isValid}
            >
              <FileCheck className="h-4 w-4" />
              <span>Submit Registration</span>
            </Button>
          </div>
        }
      />

      <div className="space-y-6">
        {/* Step Tabs header */}
        <FormTabs
          activeTab={activeFormTab}
          onChange={handleTabChange}
          tabs={[
            { id: 'bio', label: '1. Personal Details' },
            { id: 'identity', label: '2. Identity Verification' },
            { id: 'vehicle', label: '3. Vehicle Specs' },
            { id: 'documents', label: '4. Documents' },
            { id: 'bank', label: '5. Bank Details' },
            { id: 'review', label: '6. Review & Submit' }
          ]}
        />

        {/* Wizard forms layout */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          
          {/* LEFT WIZARD FIELDS COLUMN */}
          <div className="lg:col-span-2 space-y-6 print:w-full">
            <form onSubmit={handleSubmit(onCompleteRegistration)} className="space-y-6">
              
              {activeFormTab === 'bio' && (
                <PersonalDetailsStep
                  register={register}
                  control={control}
                  errors={errors}
                  setValue={setValue}
                  watch={watch}
                  getValues={getValues}
                  countryDropdownItems={countryDropdownItems}
                  stateDropdownItems={stateDropdownItems}
                  cityDropdownItems={cityDropdownItems}
                  countriesLoading={countriesLoading}
                  statesLoading={statesLoading}
                  citiesLoading={citiesLoading}
                  isPostalLoading={isPostalLoading}
                  fetchStates={(country) => {
                    void fetchStates(country)
                  }}
                  fetchCities={(country, state) => {
                    void fetchCities(country, state)
                  }}
                  handlePostcodeBlur={handlePostcodeBlur}
                />
              )}

              {activeFormTab === 'identity' && (
                <IdentityVerificationStep
                  register={register}
                  control={control}
                  errors={errors}
                />
              )}

              {activeFormTab === 'vehicle' && (
                <VehicleInfoStep
                  register={register}
                  control={control}
                  errors={errors}
                />
              )}

              {activeFormTab === 'documents' && (
                <VehicleDocsStep
                  register={register}
                  control={control}
                  errors={errors}
                  watch={watch}
                />
              )}

              {activeFormTab === 'bank' && (
                <BankDetailsStep
                  register={register}
                  errors={errors}
                />
              )}

              {activeFormTab === 'review' && (
                <ReviewSubmitStep
                  formValues={formValues}
                  onEditSection={(tabName) => handleTabChange(tabName)}
                  onPrint={() => window.print()}
                />
              )}

            </form>
          </div>

          {/* RIGHT SIDEBAR COLUMN: COMPLETENESS & ACTIONS */}
          <div className="space-y-6 print:hidden">
            {/* Registration Action Selection Panel (Added for Manual Registration Flow) */}
            {activeFormTab === 'review' && (
              <Card className="premium-card text-left">
                <CardHeader className="p-5 pb-3">
                  <CardTitle className="text-sm font-black uppercase tracking-wider text-slate-800 dark:text-slate-200">
                    Registration Action
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Choose operational workflow status upon form submission.
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-5 space-y-4">
                  <div className="space-y-3">
                    <label className="flex items-start gap-3 p-3 border border-border rounded-xl cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
                      <input
                        type="radio"
                        value="submit_for_review"
                        checked={registrationAction === 'submit_for_review'}
                        onChange={() => setValue('registrationAction', 'submit_for_review')}
                        className="mt-0.5 accent-primary"
                      />
                      <div>
                        <p className="text-xs font-bold text-slate-800 dark:text-slate-200">Submit For Review</p>
                        <p className="text-[10px] text-muted-foreground mt-0.5">Places application in verification queues with 'Pending Review' status.</p>
                      </div>
                    </label>

                    <label className="flex items-start gap-3 p-3 border border-border rounded-xl cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
                      <input
                        type="radio"
                        value="approve_immediately"
                        checked={registrationAction === 'approve_immediately'}
                        onChange={() => setValue('registrationAction', 'approve_immediately')}
                        className="mt-0.5 accent-primary"
                      />
                      <div>
                        <p className="text-xs font-bold text-slate-800 dark:text-slate-200">Approve Immediately</p>
                        <p className="text-[10px] text-muted-foreground mt-0.5">Bypasses review. Driver account activated immediately with 'Approved' status.</p>
                      </div>
                    </label>
                  </div>
                </CardContent>
              </Card>
            )}

            <CompletenessCard
              percentage={registrationCompleteness.percentage}
              sections={registrationCompleteness.sections}
              onSubmit={handleSubmit(onCompleteRegistration)}
              onSaveDraft={onSaveDraft}
              isPending={isPending}
              submitLabel={isEdit ? 'Submit Application' : (registrationAction === 'approve_immediately' ? 'Activate Immediately' : 'Submit For Review')}
              isValid={isValid}
            />
          </div>

        </div>
      </div>

      {/* PRINT-ONLY ACKNOWLEDGEMENT PDF TEMPLATE */}
      <AcknowledgementTemplate
        id={id}
        formValues={formValues}
      />

      <SuccessModal
        isOpen={Boolean(completionModal)}
        onClose={() => {
          const targetRoute = completionModal?.primaryRoute
          setCompletionModal(null)
          if (targetRoute) navigate(targetRoute)
        }}
        onPrimaryAction={() => {
          const targetRoute = completionModal?.primaryRoute
          setCompletionModal(null)
          if (targetRoute) navigate(targetRoute)
        }}
        onSecondaryAction={
          completionModal?.secondaryButtonText
            ? () => {
                setCompletionModal(null)
                reset(createInitialFormValues())
                setActiveFormTab('bio')
              }
            : undefined
        }
        title={completionModal?.title}
        message={completionModal?.message}
        primaryButtonText={completionModal?.primaryButtonText}
        secondaryButtonText={completionModal?.secondaryButtonText}
      />
    </PageWrapper>
  )
}

export default ManualRegistrationPage
