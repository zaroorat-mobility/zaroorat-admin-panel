import { z } from 'zod'
import { emailSchema, requiredFileRefSchema, fileRefSchema } from '@/shared/schemas'
import { isPdfUrl } from '@/shared/utils/file-ref'

const requiredImageRefSchema = requiredFileRefSchema.refine(
  (val) => !isPdfUrl(val),
  'Only JPG, PNG, or WEBP images are allowed (PDF is not accepted)',
)

// ─── Registration Action ────────────────────────────────────────────────────
export const registrationActionSchema = z.enum(['submit_for_review', 'approve_immediately'])

export const BLOOD_GROUP_OPTIONS = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'] as const
export const FUEL_TYPE_OPTIONS = ['Petrol', 'Diesel', 'CNG', 'Electric', 'Hybrid'] as const
export const LANGUAGE_OPTIONS = [
  { label: 'English', value: 'en' },
  { label: 'Hindi', value: 'hi' },
  { label: 'Urdu', value: 'ur' },
  { label: 'Kashmiri', value: 'ks' },
] as const
export const EMERGENCY_RELATIONSHIP_OPTIONS = [
  'Brother',
  'Father',
  'Mother',
  'Spouse',
  'Sister',
  'Friend',
  'Other',
] as const
export const POPULAR_BANK_OPTIONS = [
  'J&K Bank',
  'State Bank of India',
  'HDFC Bank',
  'Punjab National Bank',
  'ICICI Bank',
  'Axis Bank',
] as const

const LEGAL_NAME_REGEX = /^[a-zA-Z\s.'-]+$/
const INDIAN_MOBILE_REGEX = /^[6-9]\d{9}$/
const INDIAN_PINCODE_REGEX = /^[1-9]\d{5}$/
const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/
const UPI_REGEX = /^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}$/
const VEHICLE_REG_REGEX =
  /^([A-Z]{2}(?:0[1-9]|[1-9][0-9]?)(?:[A-Z]{1,3})?[0-9]{4}|[0-9]{2}BH[0-9]{4}[A-Z]{1,2})$/

// ─── Input Sanitizers (prevent invalid characters during typing/paste) ────
export function sanitizeDigits(raw: unknown, maxLength: number): string {
  return String(raw ?? '').replace(/\D/g, '').slice(0, maxLength)
}

export function sanitizeIndianMobile(raw: unknown): string {
  let digits = String(raw ?? '').replace(/\D/g, '')
  if (digits.length > 10 && digits.startsWith('91')) {
    digits = digits.slice(2)
  }
  return digits.slice(0, 10)
}

export function sanitizeAlphanumericUpper(raw: unknown, maxLength: number): string {
  return String(raw ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, maxLength)
}

export function sanitizeRegistrationPlate(raw: unknown): string {
  return String(raw ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9\s-]/g, '')
    .slice(0, 15)
}

// ─── Date & Numeric Helpers ────────────────────────────────────────────────
function parseCalendarDate(val: string): { year: number; month: number; day: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(val.trim())
  if (!m) {
    const parsed = new Date(val)
    if (Number.isNaN(parsed.getTime())) return null
    return {
      year: parsed.getFullYear(),
      month: parsed.getMonth() + 1,
      day: parsed.getDate(),
    }
  }
  const year = Number(m[1])
  const month = Number(m[2])
  const day = Number(m[3])
  const check = new Date(Date.UTC(year, month - 1, day))
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() + 1 !== month ||
    check.getUTCDate() !== day
  ) {
    return null
  }
  return { year, month, day }
}

function compareCalendarDateToToday(val: string): number | null {
  const parts = parseCalendarDate(val)
  if (!parts) return null
  const now = new Date()
  const y = now.getFullYear()
  const m = now.getMonth() + 1
  const d = now.getDate()
  if (parts.year !== y) return parts.year - y
  if (parts.month !== m) return parts.month - m
  return parts.day - d
}

const indianMobileSchema = z
  .string()
  .regex(INDIAN_MOBILE_REGEX, 'Enter a valid 10-digit Indian mobile number (starts with 6-9)')

export const registrationPlateSchema = z
  .string()
  .min(6, 'Registration number must be at least 6 characters')
  .max(20, 'Registration number cannot exceed 20 characters')
  .refine((val) => {
    const clean = val.replace(/[\s-]/g, '').toUpperCase()
    return VEHICLE_REG_REGEX.test(clean)
  }, 'Enter a valid Indian vehicle number (e.g. JK01AB1234, DL1CA1234, or 22BH1234AA)')

const futureDateSchema = (requiredMsg: string) =>
  z
    .string()
    .min(1, requiredMsg)
    .refine((val) => {
      const cmp = compareCalendarDateToToday(val)
      return cmp !== null && cmp > 0
    }, 'Expiry date must be in the future')

const boundedNumberSchema = (
  requiredMessage: string,
  minValue: number,
  minMessage: string,
  maxValue: number,
  maxMessage: string,
) =>
  z.coerce.number({ message: requiredMessage }).superRefine((val, ctx) => {
    if (Number.isNaN(val) || val === 0) {
      ctx.addIssue({ code: 'custom', message: requiredMessage })
      return
    }
    if (val < minValue) {
      ctx.addIssue({ code: 'custom', message: minMessage })
    } else if (val > maxValue) {
      ctx.addIssue({ code: 'custom', message: maxMessage })
    }
  })

const optionalExperienceSchema = z
  .union([
    z.coerce
      .number({ message: 'Enter experience in years (0–60)' })
      .int('Experience must be a whole number of years')
      .min(0, 'Cannot be negative')
      .max(60, 'Cannot exceed 60 years'),
    z.literal(''),
  ])
  .optional()

function calculateAge(dateStr: string): number | null {
  const parts = parseCalendarDate(dateStr)
  if (!parts) return null
  const today = new Date()
  let age = today.getFullYear() - parts.year
  const m = today.getMonth() + 1 - parts.month
  if (m < 0 || (m === 0 && today.getDate() < parts.day)) {
    age--
  }
  return age
}

function hasText(val: string | undefined): boolean {
  return Boolean(val && val.trim().length > 0)
}

// ─── Core Driver KYC Form Schema (6 steps) ────────────────────────────────
export const driverKycFormSchema = z
  .object({
    // Step 1: Personal Details
    fullName: z
      .string()
      .trim()
      .min(3, 'Name must be at least 3 characters as per official ID')
      .regex(LEGAL_NAME_REGEX, 'Name can only contain letters, spaces, dots, and hyphens'),
    mobileNumber: indianMobileSchema,
    email: emailSchema.optional().or(z.string().length(0)),
    gender: z.enum(['MALE', 'FEMALE', 'OTHER'], { message: 'Gender is required' }),
    dateOfBirth: z
      .string()
      .min(1, 'Date of birth is required')
      .superRefine((val, ctx) => {
        const age = calculateAge(val)
        if (age === null) {
          ctx.addIssue({ code: 'custom', message: 'Enter a valid Date of Birth' })
          return
        }
        if (age < 18) {
          ctx.addIssue({
            code: 'custom',
            message: 'Driver must be at least 18 years old to register',
          })
        } else if (age > 75) {
          ctx.addIssue({ code: 'custom', message: 'Driver age cannot exceed 75 years' })
        }
      }),
    preferredLanguage: z.string().optional().or(z.string().length(0)),
    bloodGroup: z.enum(BLOOD_GROUP_OPTIONS).optional().or(z.literal('')),
    alternatePhone: indianMobileSchema.optional().or(z.string().length(0)),
    drivingExperienceYears: optionalExperienceSchema,
    referralCode: z.string().optional().or(z.string().length(0)),

    // Address
    country: z.string().min(1, 'Country is required'),
    state: z.string().min(1, 'State is required'),
    city: z.string().min(1, 'City is required'),
    postcode: z.string().trim().min(3, 'Postal code is required').max(12, 'Invalid postal code'),
    addressLine1: z.string().trim().min(5, 'Address Line 1 must be at least 5 characters'),
    addressLine2: z.string().optional().or(z.string().length(0)),
    landmark: z.string().optional().or(z.string().length(0)),

    // Emergency Contact & Single Profile Photo (matches Driver App PROFILE_PHOTO)
    emergencyContactName: z
      .string()
      .trim()
      .min(2, 'Emergency contact name is required')
      .regex(LEGAL_NAME_REGEX, 'Name can only contain letters, spaces, dots, and hyphens'),
    emergencyContactRelationship: z
      .string()
      .trim()
      .min(2, 'Relationship is required')
      .max(32, 'Relationship cannot exceed 32 characters'),
    emergencyContactNumber: indianMobileSchema,
    profilePhotoUrl: requiredImageRefSchema,

    // Step 2: Identity Verification
    aadhaarNumber: z.string().regex(/^\d{12}$/, 'Aadhaar must be exactly 12 digits'),
    aadhaarFrontUrl: requiredFileRefSchema,
    aadhaarBackUrl: fileRefSchema.optional(),
    aadhaarIsPdf: z.boolean().optional(),
    panNumber: z
      .string()
      .regex(/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/, 'Invalid PAN Card format (e.g. ABCDE1234F)'),
    panUrl: requiredFileRefSchema,

    // Step 3: Vehicle Information
    vehicleTypeId: z.string().uuid('Please select a vehicle type from catalog'),
    vehicleType: z.enum(['cab', 'auto', 'bike', 'carpool'], { message: 'Vehicle type is required' }),
    vehicleCategory: z.string().min(1, 'Vehicle category is required'),
    brand: z.string().trim().min(2, 'Vehicle brand is required'),
    model: z.string().trim().min(2, 'Vehicle model is required'),
    color: z.string().trim().min(2, 'Vehicle color is required'),
    fuelType: z.enum(FUEL_TYPE_OPTIONS, { message: 'Fuel type is required' }),
    registrationNumber: registrationPlateSchema,
    manufacturingYear: boundedNumberSchema(
      'Manufacturing year is required',
      1995,
      'Manufacturing year must be 1995 or later',
      new Date().getFullYear() + 1,
      'Invalid manufacturing year',
    ),
    seatCapacity: boundedNumberSchema(
      'Seats capacity is required',
      1,
      'Seats capacity must be at least 1',
      20,
      'Seats capacity cannot exceed 20',
    ),

    // Step 4: Vehicle & Compliance Documents
    licenseNo: z
      .string()
      .trim()
      .regex(/^[A-Z0-9/\-\s]{8,30}$/i, 'Enter a valid driving licence number (8–30 characters)'),
    licenseIssueDate: z.string().optional().or(z.string().length(0)),
    licenseExpiry: futureDateSchema('License expiry date is required'),
    licenseFrontUrl: requiredFileRefSchema,
    licenseBackUrl: fileRefSchema.optional(),
    licenseIsPdf: z.boolean().optional(),

    rcNumber: registrationPlateSchema,
    rcExpiry: futureDateSchema('RC expiry date is required'),
    rcUrl: requiredFileRefSchema,
    rcBackUrl: fileRefSchema.optional(),
    rcIsPdf: z.boolean().optional(),

    insuranceNo: z.string().trim().min(4, 'Insurance policy number is required (min 4 chars)'),
    insuranceExpiry: futureDateSchema('Insurance expiry date is required'),
    insuranceUrl: requiredFileRefSchema,

    permitNo: z.string().trim().min(4, 'Permit number is required (min 4 chars)'),
    permitExpiry: futureDateSchema('Permit expiry date is required'),
    permitUrl: requiredFileRefSchema,

    pollutionNo: z.string().trim().min(4, 'PUC certificate number is required (min 4 chars)'),
    pollutionExpiry: futureDateSchema('PUC expiry date is required'),
    pollutionUrl: requiredFileRefSchema,

    vehicleFrontPhotoUrl: requiredImageRefSchema,
    vehicleBackPhotoUrl: requiredImageRefSchema,

    fitnessNo: z.string().optional().or(z.string().length(0)),
    fitnessExpiry: z.string().optional().or(z.string().length(0)),
    fitnessUrl: fileRefSchema.optional(),

    policeVerificationNo: z.string().optional().or(z.string().length(0)),
    policeVerificationExpiry: z.string().optional().or(z.string().length(0)),
    policeVerificationUrl: fileRefSchema.optional(),

    // Step 5: Bank Details
    bankAccountName: z
      .string()
      .trim()
      .min(3, 'Account holder name must be at least 3 characters')
      .regex(LEGAL_NAME_REGEX, 'Name can only contain letters, spaces, dots, and hyphens'),
    bankAccountNumber: z.string().regex(/^\d{8,20}$/, 'Account number must be 8 to 20 digits'),
    confirmBankAccountNumber: z.string().regex(/^\d{8,20}$/, 'Please confirm account number'),
    bankIfsc: z
      .string()
      .regex(IFSC_REGEX, 'Invalid IFSC format (e.g. SBIN0001234 — 11 characters)'),
    bankName: z.string().trim().min(2, 'Bank name is required'),
    upiId: z
      .string()
      .trim()
      .regex(UPI_REGEX, 'Invalid UPI ID format (e.g. driver@oksbi)')
      .optional()
      .or(z.string().length(0)),

    // Step 6: Registration Action
    registrationAction: registrationActionSchema,
  })
  .superRefine((data, ctx) => {
    // 1. Country-specific postal code format
    const country = (data.country || '').trim().toLowerCase()
    if (!country || country === 'india') {
      if (!INDIAN_PINCODE_REGEX.test(data.postcode.trim())) {
        ctx.addIssue({
          code: 'custom',
          message: 'Enter a valid 6-digit Indian Postal Code',
          path: ['postcode'],
        })
      }
    }

    // 2. Alternate phone cannot equal emergency contact
    const alt = sanitizeIndianMobile(data.alternatePhone)
    const emerg = sanitizeIndianMobile(data.emergencyContactNumber)
    if (alt && emerg && alt === emerg) {
      ctx.addIssue({
        code: 'custom',
        message: 'Alternate mobile cannot be identical to emergency contact',
        path: ['alternatePhone'],
      })
    }

    // 3. Driving Licence issue date (optional) must not be in the future and must precede expiry
    if (hasText(data.licenseIssueDate)) {
      const cmp = compareCalendarDateToToday(data.licenseIssueDate!)
      if (cmp === null) {
        ctx.addIssue({
          code: 'custom',
          message: 'Enter a valid license issue date',
          path: ['licenseIssueDate'],
        })
      } else if (cmp > 0) {
        ctx.addIssue({
          code: 'custom',
          message: 'Issue date cannot be in the future',
          path: ['licenseIssueDate'],
        })
      } else if (hasText(data.licenseExpiry) && data.licenseIssueDate! >= data.licenseExpiry) {
        ctx.addIssue({
          code: 'custom',
          message: 'Issue date must be before expiry date',
          path: ['licenseIssueDate'],
        })
      }
    }

    // 4. Optional Fitness Certificate consistency & future expiry
    const anyFitness =
      hasText(data.fitnessNo) || hasText(data.fitnessExpiry) || hasText(data.fitnessUrl)
    if (anyFitness) {
      if (!hasText(data.fitnessNo) || data.fitnessNo!.trim().length < 4) {
        ctx.addIssue({
          code: 'custom',
          message: 'Enter fitness certificate number (min 4 chars)',
          path: ['fitnessNo'],
        })
      }
      if (!hasText(data.fitnessExpiry)) {
        ctx.addIssue({
          code: 'custom',
          message: 'Fitness expiry date is required when fitness is provided',
          path: ['fitnessExpiry'],
        })
      } else {
        const cmp = compareCalendarDateToToday(data.fitnessExpiry!)
        if (cmp === null || cmp <= 0) {
          ctx.addIssue({
            code: 'custom',
            message: 'Expiry date must be in the future',
            path: ['fitnessExpiry'],
          })
        }
      }
      if (!hasText(data.fitnessUrl)) {
        ctx.addIssue({
          code: 'custom',
          message: 'Please upload the fitness certificate',
          path: ['fitnessUrl'],
        })
      }
    }

    // 5. Optional Police Verification consistency & future expiry
    const anyPv =
      hasText(data.policeVerificationNo) ||
      hasText(data.policeVerificationExpiry) ||
      hasText(data.policeVerificationUrl)
    if (anyPv) {
      if (!hasText(data.policeVerificationNo) || data.policeVerificationNo!.trim().length < 4) {
        ctx.addIssue({
          code: 'custom',
          message: 'Enter valid certificate number (4–20 characters)',
          path: ['policeVerificationNo'],
        })
      }
      if (hasText(data.policeVerificationExpiry)) {
        const cmp = compareCalendarDateToToday(data.policeVerificationExpiry!)
        if (cmp === null || cmp <= 0) {
          ctx.addIssue({
            code: 'custom',
            message: 'Expiry date must be in the future',
            path: ['policeVerificationExpiry'],
          })
        }
      }
      if (!hasText(data.policeVerificationUrl)) {
        ctx.addIssue({
          code: 'custom',
          message: 'Please upload the police verification certificate',
          path: ['policeVerificationUrl'],
        })
      }
    }

    // 6. Two-sided documents: front+back images OR 1 multi-page PDF covering both sides
    const twoSidedDocs: Array<{
      label: string
      front: string | undefined
      back: string | undefined
      isPdf?: boolean
      backField: 'aadhaarBackUrl' | 'licenseBackUrl' | 'rcBackUrl'
    }> = [
      {
        label: 'Aadhaar',
        front: data.aadhaarFrontUrl,
        back: data.aadhaarBackUrl,
        isPdf: data.aadhaarIsPdf,
        backField: 'aadhaarBackUrl',
      },
      {
        label: 'Driving license',
        front: data.licenseFrontUrl,
        back: data.licenseBackUrl,
        isPdf: data.licenseIsPdf,
        backField: 'licenseBackUrl',
      },
      {
        label: 'RC',
        front: data.rcUrl,
        back: data.rcBackUrl,
        isPdf: data.rcIsPdf,
        backField: 'rcBackUrl',
      },
    ]

    for (const item of twoSidedDocs) {
      const singlePdf = Boolean(item.isPdf || isPdfUrl(item.front))
      if (!singlePdf && !hasText(item.back)) {
        ctx.addIssue({
          code: 'custom',
          message: `Upload ${item.label} back side scan (or upload a single PDF containing both sides)`,
          path: [item.backField],
        })
      } else if (!singlePdf && hasText(item.back) && isPdfUrl(item.back)) {
        ctx.addIssue({
          code: 'custom',
          message: 'Back side must be an image; upload a single PDF in the front field instead',
          path: [item.backField],
        })
      }
    }

    // 7. Bank account number confirmation match
    if (data.bankAccountNumber !== data.confirmBankAccountNumber) {
      ctx.addIssue({
        code: 'custom',
        message: 'Bank account numbers do not match',
        path: ['confirmBankAccountNumber'],
      })
    }
  })

export type DriverKycFormData = z.infer<typeof driverKycFormSchema>
export type DriverKycFormInput = z.input<typeof driverKycFormSchema>
export type RegistrationAction = z.infer<typeof registrationActionSchema>
