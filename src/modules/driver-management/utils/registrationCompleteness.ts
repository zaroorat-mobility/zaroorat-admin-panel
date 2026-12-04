import { isPdfUrl } from '@/shared/utils/file-ref'
import type { DriverKycFormInput } from '../schemas'

export interface RegistrationCompletenessSection {
  label: string
  progress: number
  complete: boolean
  description: string
}

export interface RegistrationCompletenessResult {
  percentage: number
  sections: RegistrationCompletenessSection[]
}

const BIO_FIELDS: Array<keyof DriverKycFormInput> = [
  'fullName',
  'mobileNumber',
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
]

const IDENTITY_FIELDS: Array<keyof DriverKycFormInput> = [
  'aadhaarNumber',
  'aadhaarFrontUrl',
  'aadhaarBackUrl',
  'panNumber',
  'panUrl',
]

const VEHICLE_FIELDS: Array<keyof DriverKycFormInput> = [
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

const REQUIRED_DOCS_FIELDS: Array<keyof DriverKycFormInput> = [
  'licenseNo',
  'licenseExpiry',
  'licenseFrontUrl',
  'licenseBackUrl',
  'rcNumber',
  'rcExpiry',
  'rcUrl',
  'rcBackUrl',
  'insuranceNo',
  'insuranceExpiry',
  'insuranceUrl',
  'permitNo',
  'permitExpiry',
  'permitUrl',
  'pollutionNo',
  'pollutionExpiry',
  'pollutionUrl',
  'vehicleFrontPhotoUrl',
  'vehicleBackPhotoUrl',
]

const BANK_FIELDS: Array<keyof DriverKycFormInput> = [
  'bankAccountName',
  'bankAccountNumber',
  'confirmBankAccountNumber',
  'bankIfsc',
  'bankName',
]

const SINGLE_PDF_BACK_PAIRS: Partial<
  Record<
    keyof DriverKycFormInput,
    { front: keyof DriverKycFormInput; isPdf: keyof DriverKycFormInput }
  >
> = {
  aadhaarBackUrl: { front: 'aadhaarFrontUrl', isPdf: 'aadhaarIsPdf' },
  licenseBackUrl: { front: 'licenseFrontUrl', isPdf: 'licenseIsPdf' },
  rcBackUrl: { front: 'rcUrl', isPdf: 'rcIsPdf' },
}

function isFieldValidAndFilled(
  field: keyof DriverKycFormInput,
  values: Partial<DriverKycFormInput>,
  errors?: Record<string, unknown>,
): boolean {
  if (errors && errors[field]) return false
  const pair = SINGLE_PDF_BACK_PAIRS[field]
  if (pair) {
    const frontVal = values[pair.front]
    const singlePdf = Boolean(
      values[pair.isPdf] || (typeof frontVal === 'string' && isPdfUrl(frontVal)),
    )
    if (singlePdf && isFieldValidAndFilled(pair.front, values, errors)) {
      return true
    }
  }
  const val = values[field]
  if (val === null || val === undefined) return false
  if (typeof val === 'string') return val.trim().length > 0
  if (typeof val === 'number') return !Number.isNaN(val) && val > 0
  return Boolean(val)
}

function sectionPercent(
  values: Partial<DriverKycFormInput>,
  fields: Array<keyof DriverKycFormInput>,
  errors?: Record<string, unknown>,
): number {
  const filled = fields.filter((f) => isFieldValidAndFilled(f, values, errors)).length
  return Math.round((filled / fields.length) * 100)
}

export const createInitialFormValues = (): DriverKycFormInput => ({
  fullName: '',
  mobileNumber: '',
  email: '',
  gender: '' as never,
  dateOfBirth: '',
  preferredLanguage: '',
  bloodGroup: '',
  alternatePhone: '',
  drivingExperienceYears: '',
  referralCode: '',
  country: '',
  state: '',
  city: '',
  postcode: '',
  addressLine1: '',
  addressLine2: '',
  landmark: '',
  emergencyContactName: '',
  emergencyContactRelationship: '',
  emergencyContactNumber: '',
  profilePhotoUrl: '',
  aadhaarNumber: '',
  aadhaarFrontUrl: '',
  aadhaarBackUrl: '',
  aadhaarIsPdf: false,
  panNumber: '',
  panUrl: '',
  vehicleTypeId: '',
  vehicleType: '' as never,
  vehicleCategory: '',
  brand: '',
  model: '',
  color: '',
  fuelType: '' as never,
  registrationNumber: '',
  manufacturingYear: '' as never,
  seatCapacity: '' as never,
  licenseNo: '',
  licenseIssueDate: '',
  licenseExpiry: '',
  licenseFrontUrl: '',
  licenseBackUrl: '',
  licenseIsPdf: false,
  rcNumber: '',
  rcExpiry: '',
  rcUrl: '',
  rcBackUrl: '',
  rcIsPdf: false,
  insuranceNo: '',
  insuranceExpiry: '',
  insuranceUrl: '',
  permitNo: '',
  permitExpiry: '',
  permitUrl: '',
  pollutionNo: '',
  pollutionExpiry: '',
  pollutionUrl: '',
  vehicleFrontPhotoUrl: '',
  vehicleBackPhotoUrl: '',
  fitnessNo: '',
  fitnessExpiry: '',
  fitnessUrl: '',
  policeVerificationNo: '',
  policeVerificationExpiry: '',
  policeVerificationUrl: '',
  bankAccountName: '',
  bankAccountNumber: '',
  confirmBankAccountNumber: '',
  bankIfsc: '',
  bankName: '',
  upiId: '',
  registrationAction: 'submit_for_review',
})

export function computeRegistrationCompleteness(
  values: Partial<DriverKycFormInput>,
  errors?: Record<string, unknown>,
): RegistrationCompletenessResult {
  const bioPct = sectionPercent(values, BIO_FIELDS, errors)
  const identityPct = sectionPercent(values, IDENTITY_FIELDS, errors)
  const vehiclePct = sectionPercent(values, VEHICLE_FIELDS, errors)
  const docsPct = sectionPercent(values, REQUIRED_DOCS_FIELDS, errors)
  const bankPct = sectionPercent(values, BANK_FIELDS, errors)

  const totalPercentage = Math.round(
    bioPct * 0.2 + identityPct * 0.2 + vehiclePct * 0.15 + docsPct * 0.3 + bankPct * 0.15,
  )

  return {
    percentage: Math.min(100, totalPercentage),
    sections: [
      {
        label: 'Personal Details',
        progress: bioPct,
        complete: bioPct === 100,
        description: 'Address, profile photo & emergency contact.',
      },
      {
        label: 'Identity Verification',
        progress: identityPct,
        complete: identityPct === 100,
        description: 'Aadhaar & PAN KYC uploads.',
      },
      {
        label: 'Vehicle Specs',
        progress: vehiclePct,
        complete: vehiclePct === 100,
        description: 'Catalog type, fuel & seating capacities.',
      },
      {
        label: 'Registry Documents',
        progress: docsPct,
        complete: docsPct === 100,
        description: 'Licenses, RC, permits & vehicle photos.',
      },
      {
        label: 'Settlement Account',
        progress: bankPct,
        complete: bankPct === 100,
        description: 'Routing keys & payout bank cards.',
      },
    ],
  }
}
