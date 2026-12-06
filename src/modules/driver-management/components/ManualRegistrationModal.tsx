import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Modal } from '@/shared/components/ui/Modal'
import { ConfirmationModal } from '@/shared/components/ConfirmationModal'
import { SuccessModal } from '@/shared/components/SuccessModal'
import { Button } from '@/shared/components/ui/Button'
import { PillTabs, SectionCard, type ExecutiveTabItem } from '@/shared/components/executive'
import {
  UserPlus,
  Save,
  FileCheck,
  User,
  IdCard,
  Car,
  FileText,
  Landmark,
  ClipboardCheck,
  ArrowLeft,
  ArrowRight,
  Loader2,
  CheckCircle2,
} from 'lucide-react'
import {
  driverKycFormSchema,
  sanitizeIndianMobile,
  type DriverKycFormData,
  type DriverKycFormInput,
} from '../schemas'
import { useCreateApplication, useUpdateApplication, useApplication } from '../hooks'
import { useCountriesNow, usePostalCodeLookup } from '@/shared/hooks'
import { useToast } from '@/shared/context/toast'
import { resolveFileRef } from '@/shared/utils/file-ref'
import {
  clearRegistrationDraft,
  loadRegistrationDraft,
  notifyDraftRestoredOnce,
  saveRegistrationDraft,
  type RegistrationDraftTab,
} from '../utils/registration-draft'
import {
  computeRegistrationCompleteness,
  createInitialFormValues,
} from '../utils/registrationCompleteness'
import { PersonalDetailsStep } from './form-steps/PersonalDetailsStep'
import { IdentityVerificationStep } from './form-steps/IdentityVerificationStep'
import { VehicleInfoStep } from './form-steps/VehicleInfoStep'
import { VehicleDocsStep } from './form-steps/VehicleDocsStep'
import { BankDetailsStep } from './form-steps/BankDetailsStep'
import { ReviewSubmitStep } from './form-steps/ReviewSubmitStep'
import { CompletenessCard } from './CompletenessCard'
import { AcknowledgementTemplate } from './AcknowledgementTemplate'

type TabType = 'bio' | 'identity' | 'vehicle' | 'documents' | 'bank' | 'review'

const STEP_ORDER: TabType[] = ['bio', 'identity', 'vehicle', 'documents', 'bank', 'review']

export interface ManualRegistrationModalProps {
  isOpen: boolean
  onClose: () => void
  applicationId?: string
  onSuccess?: () => void
}

const POSTAL_COUNTRY_CODES: Record<string, string> = {
  india: 'IN',
  'united states': 'US',
  usa: 'US',
  'united kingdom': 'GB',
  uk: 'GB',
  'united arab emirates': 'AE',
  uae: 'AE',
  canada: 'CA',
  australia: 'AU',
  singapore: 'SG',
  germany: 'DE',
  france: 'FR',
}

export const ManualRegistrationModal: React.FC<ManualRegistrationModalProps> = ({
  isOpen,
  onClose,
  applicationId,
  onSuccess,
}) => {
  const navigate = useNavigate()
  const isEdit = Boolean(applicationId)

  const { data: application, isLoading: isFetching } = useApplication(
    isOpen && applicationId ? applicationId : '',
  )
  const { mutate: createKyc, isPending: isCreating } = useCreateApplication()
  const { mutate: updateKyc, isPending: isUpdating } = useUpdateApplication()
  const { success: showSuccess, error: showError } = useToast()

  const [activeFormTab, setActiveFormTab] = useState<TabType>('bio')
  const [pendingSubmitData, setPendingSubmitData] = useState<DriverKycFormData | null>(null)
  const [completionModal, setCompletionModal] = useState<{
    title: string
    message: string
    primaryButtonText: string
    primaryRoute?: string
    secondaryButtonText?: string
  } | null>(null)
  const draftRestoreStarted = useRef(false)
  const hydratedEditId = useRef<string | null>(null)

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
    formState: { errors, isValid },
  } = useForm<DriverKycFormInput, unknown, DriverKycFormData>({
    resolver: zodResolver(driverKycFormSchema),
    mode: 'all',
    defaultValues: createInitialFormValues(),
  })

  const formValues = watch()
  const vehicleType = watch('vehicleType')
  const registrationAction = watch('registrationAction')

  // Reset modal internal state and initialize create/draft values whenever opened
  useEffect(() => {
    if (!isOpen) {
      draftRestoreStarted.current = false
      hydratedEditId.current = null
      return
    }

    setPendingSubmitData(null)
    setCompletionModal(null)
    setActiveFormTab('bio')

    void (async () => {
      await fetchCountries()
      const country = getValues('country')
      if (country) {
        await fetchStates(country)
      }
    })()

    if (!isEdit && !draftRestoreStarted.current) {
      draftRestoreStarted.current = true
      const baseValues = createInitialFormValues()
      const draft = loadRegistrationDraft()
      if (draft?.form && Object.keys(draft.form).length > 0) {
        reset({ ...baseValues, ...draft.form })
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
      } else {
        reset(baseValues)
      }
    }
  }, [isOpen, isEdit, fetchCountries, fetchStates, fetchCities, getValues, reset, showSuccess])

  // Pre-fill form when editing an existing application inside the modal
  useEffect(() => {
    if (!isOpen || !isEdit || !application || hydratedEditId.current === application.id) return
    hydratedEditId.current = application.id

    const v = application.vehicle
    const docsMap = new Map(application.documents.map((d) => [d.docType, d]))

    const defaultData: Partial<DriverKycFormData> = {
      fullName: application.driverName,
      mobileNumber: sanitizeIndianMobile(application.mobileNumber),
      email: application.email || '',
      gender: application.gender || 'MALE',
      dateOfBirth: application.dateOfBirth || '',
      preferredLanguage: application.preferredLanguage || '',
      bloodGroup: (application.bloodGroup as DriverKycFormData['bloodGroup']) || '',
      alternatePhone: sanitizeIndianMobile(application.alternatePhone),
      drivingExperienceYears:
        typeof application.drivingExperienceYears === 'number'
          ? application.drivingExperienceYears
          : '',
      referralCode: application.referralCode || '',
      country: application.country || 'India',
      state: application.state || '',
      city: application.city || '',
      postcode: application.postcode || '',
      addressLine1: application.addressLine1 || '',
      addressLine2: application.addressLine2 || '',
      landmark: application.landmark || '',
      emergencyContactName: application.emergencyContactName || '',
      emergencyContactRelationship: application.emergencyContactRelationship || '',
      emergencyContactNumber: sanitizeIndianMobile(application.emergencyContactNumber),
      profilePhotoUrl: resolveFileRef(application.profilePhotoUrl),
      aadhaarNumber: application.aadhaarNumber || '',
      aadhaarFrontUrl: resolveFileRef(
        docsMap.get('aadhaar_front')?.fileUrl,
        docsMap.get('aadhaar_front')?.fileId,
      ),
      aadhaarBackUrl: resolveFileRef(
        docsMap.get('aadhaar_back')?.fileUrl,
        docsMap.get('aadhaar_back')?.fileId,
      ),
      panNumber: application.panNumber || '',
      panUrl: resolveFileRef(docsMap.get('pan')?.fileUrl, docsMap.get('pan')?.fileId),
      vehicleTypeId: v?.vehicleTypeId || '',
      vehicleType: application.vehicleType || 'cab',
      vehicleCategory: v?.vehicleCategory || '',
      brand: v?.brand || '',
      model: v?.model || '',
      color: v?.color || '',
      fuelType: (v?.fuelType as DriverKycFormData['fuelType']) || ('' as never),
      registrationNumber: v?.registrationNumber || '',
      manufacturingYear: v?.manufacturingYear || ('' as never),
      seatCapacity: v?.seatsCapacity || ('' as never),
      licenseNo: application.licenseNo || '',
      licenseFrontUrl: resolveFileRef(
        docsMap.get('license_front')?.fileUrl,
        docsMap.get('license_front')?.fileId,
      ),
      licenseBackUrl: resolveFileRef(
        docsMap.get('license_back')?.fileUrl,
        docsMap.get('license_back')?.fileId,
      ),
      licenseExpiry: docsMap.get('license_front')?.expiryDate || '',
      licenseIssueDate: docsMap.get('license_front')?.issuedDate || '',
      rcNumber: v?.rcNumber || '',
      rcExpiry: docsMap.get('rc')?.expiryDate || v?.rcExpiry || '',
      rcUrl: resolveFileRef(docsMap.get('rc')?.fileUrl, docsMap.get('rc')?.fileId),
      rcBackUrl: resolveFileRef(undefined, docsMap.get('rc')?.backFileId),
      vehicleFrontPhotoUrl: resolveFileRef(
        docsMap.get('vehicle_photos')?.fileUrl,
        docsMap.get('vehicle_photos')?.fileId,
      ),
      vehicleBackPhotoUrl: resolveFileRef(undefined, docsMap.get('vehicle_photos')?.backFileId),
      insuranceNo: v?.insuranceNo || '',
      insuranceExpiry: v?.insuranceExpiry || '',
      insuranceUrl: resolveFileRef(
        docsMap.get('insurance')?.fileUrl,
        docsMap.get('insurance')?.fileId,
      ),
      permitNo: v?.permitNo || '',
      permitExpiry: v?.permitExpiry || '',
      permitUrl: resolveFileRef(docsMap.get('permit')?.fileUrl, docsMap.get('permit')?.fileId),
      pollutionNo: v?.pollutionNo || '',
      pollutionExpiry: v?.pollutionExpiry || '',
      pollutionUrl: resolveFileRef(
        docsMap.get('pollution')?.fileUrl,
        docsMap.get('pollution')?.fileId,
      ),
      fitnessNo: v?.fitnessNo || '',
      fitnessExpiry: v?.fitnessExpiry || '',
      fitnessUrl: resolveFileRef(docsMap.get('fitness')?.fileUrl, docsMap.get('fitness')?.fileId),
      policeVerificationNo: docsMap.get('police_verification')?.docNumber || '',
      policeVerificationExpiry: docsMap.get('police_verification')?.expiryDate || '',
      policeVerificationUrl: resolveFileRef(
        docsMap.get('police_verification')?.fileUrl,
        docsMap.get('police_verification')?.fileId,
      ),
      bankAccountName: application.bankAccountName || '',
      bankAccountNumber: application.bankAccountNumber || '',
      confirmBankAccountNumber: application.bankAccountNumber || '',
      bankIfsc: application.bankIfsc || '',
      bankName: application.bankName || '',
      upiId: application.upiId || '',
      registrationAction: 'submit_for_review',
    }

    reset(defaultData as DriverKycFormData)

    const draft = loadRegistrationDraft(applicationId)
    if (draft?.form) {
      reset({ ...defaultData, ...draft.form } as DriverKycFormData)
      if (draft.activeFormTab) {
        setActiveFormTab(draft.activeFormTab as TabType)
      }
      notifyDraftRestoredOnce(draft.savedAt, showSuccess)
    }

    const country = draft?.form?.country || application.country
    const state = draft?.form?.state || application.state
    if (country) {
      void fetchStates(country)
      if (state) {
        void fetchCities(country, state)
      }
    }
  }, [isOpen, isEdit, application, applicationId, reset, fetchStates, fetchCities, showSuccess])

  const handlePostcodeBlur = async () => {
    const postcode = getValues('postcode')
    if (postcode && postcode.length >= 6) {
      try {
        const country = getValues('country') || 'India'
        const countryCode = POSTAL_COUNTRY_CODES[country.trim().toLowerCase()] || 'IN'
        const details = await lookupPostalCode(postcode, countryCode)
        if (details) {
          if (details.state) {
            const matchedState =
              states.find((s) => s.toLowerCase() === details.state.toLowerCase()) ||
              states.find(
                (s) =>
                  s.toLowerCase().includes(details.state.toLowerCase()) ||
                  details.state.toLowerCase().includes(s.toLowerCase()),
              ) ||
              details.state
            setValue('state', matchedState, { shouldValidate: true })
            const cityList = await fetchCities(country, matchedState)
            if (details.city) {
              const matchedCity =
                cityList.find((c) => c.toLowerCase() === details.city.toLowerCase()) ||
                cityList.find(
                  (c) =>
                    c.toLowerCase().includes(details.city.toLowerCase()) ||
                    details.city.toLowerCase().includes(c.toLowerCase()),
                ) ||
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

  const stateDropdownItems = useMemo(() => states.map((s) => ({ id: s, name: s })), [states])
  const cityDropdownItems = useMemo(() => cities.map((c) => ({ id: c, name: c })), [cities])
  const countryDropdownItems = useMemo(
    () => countries.map((c) => ({ id: c.name, name: c.name })),
    [countries],
  )

  const registrationCompleteness = useMemo(
    () => computeRegistrationCompleteness(formValues, errors),
    [formValues, errors],
  )

  const handleTabChange = async (tab: TabType) => {
    const targetIdx = STEP_ORDER.indexOf(tab)
    const currentIdx = STEP_ORDER.indexOf(activeFormTab)
    if (targetIdx <= currentIdx) {
      setActiveFormTab(tab)
      return
    }

    let fieldsToValidate: (keyof DriverKycFormData)[] = []

    if (tab === 'identity') {
      fieldsToValidate = [
        'fullName',
        'mobileNumber',
        'email',
        'gender',
        'dateOfBirth',
        'profilePhotoUrl',
        'country',
        'state',
        'city',
        'postcode',
        'addressLine1',
        'emergencyContactName',
        'emergencyContactRelationship',
        'emergencyContactNumber',
        'alternatePhone',
        'drivingExperienceYears',
      ]
    } else if (tab === 'vehicle') {
      fieldsToValidate = [
        'aadhaarNumber',
        'aadhaarFrontUrl',
        'aadhaarBackUrl',
        'panNumber',
        'panUrl',
      ]
    } else if (tab === 'documents') {
      fieldsToValidate = [
        'vehicleTypeId',
        'vehicleType',
        'vehicleCategory',
        'brand',
        'model',
        'color',
        'fuelType',
        'registrationNumber',
        'manufacturingYear',
        'seatCapacity',
      ]
    } else if (tab === 'bank') {
      fieldsToValidate = [
        'licenseNo',
        'licenseIssueDate',
        'licenseFrontUrl',
        'licenseBackUrl',
        'licenseExpiry',
        'rcNumber',
        'rcExpiry',
        'rcUrl',
        'rcBackUrl',
        'vehicleFrontPhotoUrl',
        'vehicleBackPhotoUrl',
        'insuranceNo',
        'insuranceUrl',
        'insuranceExpiry',
        'permitNo',
        'permitUrl',
        'permitExpiry',
        'pollutionNo',
        'pollutionUrl',
        'pollutionExpiry',
        'policeVerificationNo',
        'policeVerificationExpiry',
        'policeVerificationUrl',
      ]
      if (vehicleType === 'auto' || vehicleType === 'cab') {
        fieldsToValidate.push('fitnessNo', 'fitnessUrl', 'fitnessExpiry')
      }
    } else if (tab === 'review') {
      fieldsToValidate = [
        'bankAccountName',
        'bankAccountNumber',
        'confirmBankAccountNumber',
        'bankIfsc',
        'bankName',
        'upiId',
      ]
    }

    const isStepValid = await trigger(fieldsToValidate)
    if (isStepValid) {
      setActiveFormTab(tab)
    }
  }

  const onCompleteRegistration = (data: DriverKycFormData) => {
    setPendingSubmitData(data)
  }

  const handleConfirmRegistration = () => {
    if (!pendingSubmitData) return
    const data = pendingSubmitData
    setPendingSubmitData(null)

    if (isEdit && applicationId) {
      updateKyc(
        { id: applicationId, data },
        {
          onSuccess: () => {
            clearRegistrationDraft(applicationId)
            onSuccess?.()
            setCompletionModal({
              title: 'Application Updated',
              message: `Updates for ${data.fullName} have been saved successfully.`,
              primaryButtonText: 'Done',
            })
          },
          onError: (err: unknown) => {
            showError('Update failed', err instanceof Error ? err.message : 'Request failed')
          },
        },
      )
    } else {
      createKyc(data, {
        onSuccess: (created) => {
          clearRegistrationDraft()
          onSuccess?.()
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
    saveRegistrationDraft(isEdit ? applicationId : undefined, {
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
    onClose()
  }

  const isPending = isCreating || isUpdating
  const currentStepIdx = STEP_ORDER.indexOf(activeFormTab)

  const stepTabs: ExecutiveTabItem[] = [
    { id: 'bio', label: '1. Personal', icon: User },
    { id: 'identity', label: '2. Identity', icon: IdCard },
    { id: 'vehicle', label: '3. Vehicle', icon: Car },
    { id: 'documents', label: '4. Documents', icon: FileText },
    { id: 'bank', label: '5. Bank Details', icon: Landmark },
    { id: 'review', label: '6. Review & Submit', icon: ClipboardCheck },
  ]

  const safeCloseModal = () => {
    if (isPending || pendingSubmitData || completionModal) return
    onClose()
  }

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={safeCloseModal}
        size="2xl"
        className="max-w-6xl"
        icon={<UserPlus className="w-5 h-5" />}
        title={isEdit ? 'Edit Driver Application' : 'Manual Driver Registration'}
        subtitle={
          isEdit
            ? 'Modify verification attributes, documents, and submit updates.'
            : 'Directly onboard a trusted driver partner and register profile credentials.'
        }
        footer={
          <div className="w-full flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={safeCloseModal}
                disabled={isPending}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                icon={<Save className="w-3.5 h-3.5" />}
                onClick={onSaveDraft}
                disabled={isPending || (isEdit && isFetching)}
              >
                Save Draft
              </Button>
              <span className="text-xs font-medium text-slate-400 hidden sm:inline ml-1">
                Step {currentStepIdx + 1} of {STEP_ORDER.length}
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              {currentStepIdx > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  icon={<ArrowLeft className="w-3.5 h-3.5" />}
                  onClick={() => setActiveFormTab(STEP_ORDER[currentStepIdx - 1])}
                  disabled={isPending || (isEdit && isFetching)}
                >
                  Previous
                </Button>
              )}
              {currentStepIdx < STEP_ORDER.length - 1 ? (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => void handleTabChange(STEP_ORDER[currentStepIdx + 1])}
                  disabled={isPending || (isEdit && isFetching)}
                >
                  <span>Next Step</span>
                  <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  icon={<FileCheck className="w-3.5 h-3.5" />}
                  onClick={handleSubmit(onCompleteRegistration)}
                  loading={isPending}
                  disabled={isPending || !isValid || (isEdit && isFetching)}
                >
                  {isEdit
                    ? 'Save Changes'
                    : registrationAction === 'approve_immediately'
                      ? 'Activate Immediately'
                      : 'Submit Registration'}
                </Button>
              )}
            </div>
          </div>
        }
      >
        {isEdit && isFetching ? (
          <div className="flex flex-col items-center justify-center py-16 text-slate-500">
            <Loader2 className="w-7 h-7 animate-spin text-[#1F2B6D] mb-2" />
            <p className="text-xs font-medium">Fetching application record...</p>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="border-b border-slate-100 dark:border-slate-800 pb-4 print:hidden">
              <PillTabs
                tabs={stepTabs}
                activeTab={activeFormTab}
                onChange={(tabId) => void handleTabChange(tabId as TabType)}
              />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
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
                      control={control}
                      setValue={setValue}
                      watch={watch}
                      errors={errors}
                    />
                  )}

                  {activeFormTab === 'vehicle' && (
                    <VehicleInfoStep
                      register={register}
                      control={control}
                      setValue={setValue}
                      watch={watch}
                      errors={errors}
                    />
                  )}

                  {activeFormTab === 'documents' && (
                    <VehicleDocsStep
                      register={register}
                      control={control}
                      setValue={setValue}
                      errors={errors}
                      watch={watch}
                    />
                  )}

                  {activeFormTab === 'bank' && (
                    <BankDetailsStep
                      register={register}
                      control={control}
                      setValue={setValue}
                      watch={watch}
                      errors={errors}
                    />
                  )}

                  {activeFormTab === 'review' && (
                    <ReviewSubmitStep
                      formValues={formValues}
                      onEditSection={(tabName) => void handleTabChange(tabName)}
                      onPrint={() => window.print()}
                    />
                  )}
                </form>
              </div>

              <div className="space-y-5 lg:sticky lg:top-0 print:hidden">
                {activeFormTab === 'review' && (
                  <SectionCard
                    title="Registration Action"
                    subtitle="Choose workflow status upon submission"
                    icon={<CheckCircle2 className="w-4 h-4" />}
                    bodyClassName="p-5 space-y-3"
                  >
                    <label className="flex items-start gap-3 p-3 border border-slate-200 dark:border-slate-800 rounded-xl cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                      <input
                        type="radio"
                        value="submit_for_review"
                        checked={registrationAction === 'submit_for_review'}
                        onChange={() => setValue('registrationAction', 'submit_for_review')}
                        className="mt-0.5 accent-[#1F2B6D]"
                      />
                      <div>
                        <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                          Submit For Review
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                          Places application in verification queues with 'Pending Review' status.
                        </p>
                      </div>
                    </label>

                    <label className="flex items-start gap-3 p-3 border border-slate-200 dark:border-slate-800 rounded-xl cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                      <input
                        type="radio"
                        value="approve_immediately"
                        checked={registrationAction === 'approve_immediately'}
                        onChange={() => setValue('registrationAction', 'approve_immediately')}
                        className="mt-0.5 accent-[#1F2B6D]"
                      />
                      <div>
                        <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                          Approve Immediately
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                          Bypasses review. Driver account activated immediately with 'Approved'
                          status.
                        </p>
                      </div>
                    </label>
                  </SectionCard>
                )}

                <CompletenessCard
                  percentage={registrationCompleteness.percentage}
                  sections={registrationCompleteness.sections}
                />
              </div>
            </div>

            <AcknowledgementTemplate id={applicationId} formValues={formValues} />
          </div>
        )}
      </Modal>

      <ConfirmationModal
        isOpen={Boolean(pendingSubmitData)}
        title={
          isEdit
            ? 'Save Application Changes?'
            : pendingSubmitData?.registrationAction === 'approve_immediately'
              ? 'Register & Activate Driver Immediately?'
              : 'Submit Driver Registration?'
        }
        description={
          isEdit
            ? 'Updated partner details, vehicle specifications, and uploaded KYC documents will be saved to this application.'
            : pendingSubmitData?.registrationAction === 'approve_immediately'
              ? 'This bypasses the verification review queue and activates the driver partner and vehicle immediately.'
              : 'This submits the driver application and uploaded KYC documents to the verification review queue.'
        }
        itemName={pendingSubmitData?.fullName || undefined}
        confirmText={
          isEdit
            ? 'Save Changes'
            : pendingSubmitData?.registrationAction === 'approve_immediately'
              ? 'Activate Immediately'
              : 'Submit Registration'
        }
        cancelText="Go Back"
        variant={
          !isEdit && pendingSubmitData?.registrationAction === 'approve_immediately'
            ? 'warning'
            : 'info'
        }
        loading={isPending}
        onConfirm={handleConfirmRegistration}
        onCancel={() => setPendingSubmitData(null)}
      />

      <SuccessModal
        isOpen={Boolean(completionModal)}
        onClose={() => {
          const targetRoute = completionModal?.primaryRoute
          setCompletionModal(null)
          onClose()
          if (targetRoute) navigate(targetRoute)
        }}
        onPrimaryAction={() => {
          const targetRoute = completionModal?.primaryRoute
          setCompletionModal(null)
          onClose()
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
    </>
  )
}

export default ManualRegistrationModal
