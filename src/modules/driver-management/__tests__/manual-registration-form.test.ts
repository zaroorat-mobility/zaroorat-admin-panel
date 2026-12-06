/**
 * Verifies Manual Driver Registration initial 0% completeness, schema validation,
 * completeness calculation across vehicle types, and modal initial UI rendering.
 */
import '../../dashboard/__tests__/dom-env'
import { describe, it, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import type { InternalAxiosRequestConfig } from 'axios'
import { api } from '@/infrastructure/api'
import { ToastProvider } from '@/shared/context/toast'
import {
  driverKycFormSchema,
  sanitizeIndianMobile,
  sanitizeDigits,
  sanitizeAlphanumericUpper,
  type DriverKycFormData,
} from '../schemas'
import {
  computeRegistrationCompleteness,
  createInitialFormValues,
} from '../utils/registrationCompleteness'
import { isImageContentType, isPdfUrl } from '@/shared/utils/file-ref'
import { useForm } from 'react-hook-form'
import { ImagePreviewModal } from '../components/ImagePreviewModal'
import { VehicleDocsStep } from '../components/form-steps/VehicleDocsStep'
import { ManualRegistrationModal } from '../components/ManualRegistrationModal'

let container: HTMLDivElement
let root: Root
const originalAdapter = api.defaults.adapter

const flush = () => act(async () => new Promise((r) => setTimeout(r, 0)))
const settle = async () => {
  for (let i = 0; i < 8; i++) await flush()
}

function renderWithProviders(element: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return act(async () => {
    root.render(
      createElement(
        QueryClientProvider,
        { client },
        createElement(ToastProvider, null, createElement(MemoryRouter, null, element)),
      ),
    )
  })
}

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
  api.defaults.adapter = originalAdapter
})

function buildCompleteFormValues() {
  return {
    fullName: 'Aamir Yousuf',
    mobileNumber: '9876543210',
    email: 'aamir@example.com',
    gender: 'MALE' as const,
    dateOfBirth: '1992-04-15',
    preferredLanguage: 'en',
    bloodGroup: 'O+' as const,
    alternatePhone: '9811122233',
    drivingExperienceYears: 5,
    referralCode: '',
    country: 'India',
    state: 'Jammu and Kashmir',
    city: 'Srinagar',
    postcode: '190001',
    addressLine1: '12 Boulevard Road',
    addressLine2: '',
    landmark: '',
    emergencyContactName: 'Tariq Yousuf',
    emergencyContactRelationship: 'Brother',
    emergencyContactNumber: '9876501234',
    profilePhotoUrl: 'file://profile.jpg',
    aadhaarNumber: '123456789012',
    aadhaarFrontUrl: 'file://aadhaar-front.jpg',
    aadhaarBackUrl: 'file://aadhaar-back.jpg',
    panNumber: 'ABCDE1234F',
    panUrl: 'file://pan.jpg',
    vehicleTypeId: '11111111-1111-4111-8111-111111111111',
    vehicleType: 'cab' as const,
    vehicleCategory: 'Cab Economy (AC)',
    brand: 'Maruti Suzuki',
    model: 'Dzire',
    color: 'White',
    fuelType: 'Petrol' as const,
    registrationNumber: 'JK01AB1234',
    manufacturingYear: 2022,
    seatCapacity: 4,
    licenseNo: 'JK0120220001234',
    licenseIssueDate: '',
    licenseExpiry: '2035-01-10',
    licenseFrontUrl: 'file://dl-front.jpg',
    licenseBackUrl: 'file://dl-back.jpg',
    rcNumber: 'JK01AB1234',
    rcExpiry: '2035-01-10',
    rcUrl: 'file://rc-front.jpg',
    rcBackUrl: 'file://rc-back.jpg',
    vehicleFrontPhotoUrl: 'file://veh-front.jpg',
    vehicleBackPhotoUrl: 'file://veh-back.jpg',
    insuranceNo: 'INS12345',
    insuranceExpiry: '2030-01-10',
    insuranceUrl: 'file://ins.jpg',
    permitNo: 'PRM12345',
    permitExpiry: '2030-01-10',
    permitUrl: 'file://permit.jpg',
    pollutionNo: 'PUC12345',
    pollutionExpiry: '2030-01-10',
    pollutionUrl: 'file://puc.jpg',
    fitnessNo: '',
    fitnessExpiry: '',
    fitnessUrl: '',
    policeVerificationNo: '',
    policeVerificationExpiry: '',
    policeVerificationUrl: '',
    bankAccountName: 'Aamir Yousuf',
    bankAccountNumber: '123456789012',
    confirmBankAccountNumber: '123456789012',
    bankIfsc: 'SBIN0001234',
    bankName: 'State Bank of India',
    upiId: '',
    registrationAction: 'submit_for_review' as const,
  }
}

describe('Manual Driver Registration completeness and defaults', () => {
  it('starts strictly at 0% overall and 0% across all five required sections', () => {
    const initial = createInitialFormValues()
    const completeness = computeRegistrationCompleteness(initial)

    assert.equal(completeness.percentage, 0)
    assert.equal(completeness.sections.length, 5)
    for (const section of completeness.sections) {
      assert.equal(section.progress, 0, `${section.label} should start at 0%`)
      assert.equal(section.complete, false, `${section.label} should not start complete`)
    }
  })

  it('reaches 100% completeness for cab/auto with Driver App parity fields and without optional fitness or licenseIssueDate', () => {
    const completeCab = buildCompleteFormValues()
    const cabResult = computeRegistrationCompleteness(completeCab)
    assert.equal(cabResult.percentage, 100)
    for (const section of cabResult.sections) {
      assert.equal(section.progress, 100, `${section.label} should reach 100%`)
      assert.equal(section.complete, true)
    }

    const completeAuto = { ...completeCab, vehicleType: 'auto' as const, seatCapacity: 3 }
    const autoResult = computeRegistrationCompleteness(completeAuto)
    assert.equal(autoResult.percentage, 100)
  })

  it('tracks Driver App required fields: vehicleFrontPhotoUrl, vehicleBackPhotoUrl, rcExpiry, rcBackUrl, fuelType, and emergencyContactRelationship', () => {
    const base = buildCompleteFormValues()
    for (const [field, label] of [
      ['vehicleFrontPhotoUrl', 'Registry Documents'],
      ['vehicleBackPhotoUrl', 'Registry Documents'],
      ['rcExpiry', 'Registry Documents'],
      ['rcBackUrl', 'Registry Documents'],
      ['fuelType', 'Vehicle Specs'],
      ['emergencyContactRelationship', 'Personal Details'],
    ] as const) {
      const partial = { ...base, [field]: '' }
      const result = computeRegistrationCompleteness(partial)
      const sec = result.sections.find((s) => s.label === label)
      assert.ok(sec)
      assert.equal(sec.complete, false, `${label} should be incomplete without ${field}`)
      assert.ok(result.percentage < 100)
    }
  })

  it('validates complete cab form cleanly and reports Driver App parity errors for invalid values and blank defaults', () => {
    const valid = driverKycFormSchema.safeParse(buildCompleteFormValues())
    assert.equal(valid.success, true)

    const duplicatePhone = driverKycFormSchema.safeParse({
      ...buildCompleteFormValues(),
      alternatePhone: '9876501234',
    })
    assert.equal(duplicatePhone.success, false)

    const invalidIfsc = driverKycFormSchema.safeParse({
      ...buildCompleteFormValues(),
      bankIfsc: 'BAD',
    })
    assert.equal(invalidIfsc.success, false)

    const invalid = driverKycFormSchema.safeParse(createInitialFormValues())
    assert.equal(invalid.success, false)
    if (!invalid.success) {
      const byField = new Map(invalid.error.issues.map((issue) => [issue.path.join('.'), issue.message]))
      assert.equal(byField.get('gender'), 'Gender is required')
      assert.equal(byField.get('vehicleType'), 'Vehicle type is required')
      assert.equal(byField.get('fuelType'), 'Fuel type is required')
      assert.equal(byField.get('manufacturingYear'), 'Manufacturing year is required')
      assert.equal(byField.get('seatCapacity'), 'Seats capacity is required')
    }

    // Sanitizes letters/overflow on phone, PIN, Aadhaar, PAN and rejects bad Indian numbers/plates
    assert.equal(sanitizeIndianMobile('6005774589kkkkkkkk'), '6005774589')
    assert.equal(sanitizeIndianMobile('+919876543210'), '9876543210')
    assert.equal(sanitizeDigits('1234abcd56789999', 12), '123456789999')
    assert.equal(sanitizeAlphanumericUpper('abc-de 1234f', 10), 'ABCDE1234F')

    const badFields = driverKycFormSchema.safeParse({
      ...buildCompleteFormValues(),
      mobileNumber: '1234567890',
      postcode: '123',
      rcNumber: 'BADRC1',
      licenseIssueDate: '2036-01-01',
    })
    assert.equal(badFields.success, false)
    if (!badFields.success) {
      const map = new Map(badFields.error.issues.map((issue) => [issue.path.join('.'), issue.message]))
      assert.ok(map.has('mobileNumber'))
      assert.ok(map.has('postcode'))
      assert.ok(map.has('rcNumber'))
      assert.ok(map.has('licenseIssueDate'))
    }

    // Progress excludes fields with active validation errors
    const progressWithError = computeRegistrationCompleteness(
      { ...createInitialFormValues(), mobileNumber: '123' },
      { mobileNumber: { message: 'Enter a valid 10-digit Indian mobile number' } },
    )
    assert.equal(progressWithError.percentage, 0)
  })

  it('renders ManualRegistrationModal at 0% overall with Driver App personal fields and single Save Draft button', async () => {
    api.defaults.adapter = async (config: InternalAxiosRequestConfig) => ({
      data: { data: [] },
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
    })

    await renderWithProviders(
      createElement(ManualRegistrationModal, {
        isOpen: true,
        onClose: () => {},
      }),
    )
    await settle()

    const modalText = document.body.textContent ?? ''
    assert.ok(modalText.includes('Manual Driver Registration'))
    assert.ok(modalText.includes('KYC Profile Progress'))
    assert.ok(modalText.includes('0%'))
    assert.ok(modalText.includes('Select gender'))
    assert.ok(modalText.includes('Relationship *'))
    assert.ok(modalText.includes('Blood Group'))
    assert.ok(modalText.includes('Alternate Mobile Number'))
    assert.ok(modalText.includes('Driving Experience (Years)'))
    assert.ok(!modalText.includes('12%'))
    assert.ok(!modalText.includes('23%'))
    assert.ok(!modalText.includes('50%'))

    const buttons = Array.from(document.body.querySelectorAll('button')).map((b) =>
      (b.textContent ?? '').trim(),
    )
    assert.equal(
      buttons.filter((t) => t === 'Save Draft').length,
      1,
      'Save Draft should only appear once in the modal footer',
    )
    assert.equal(
      buttons.filter((t) => t === 'Submit For Review').length,
      0,
      'Duplicate Submit For Review button should be removed from CompletenessCard',
    )
    assert.equal(
      buttons.filter((t) => t === 'Submit Registration').length,
      0,
      'Submit Registration should stay hidden until final Review & Submit step',
    )
    assert.ok(buttons.some((t) => t.includes('Next Step')))
  })
})

describe('Document Preview Multi-Format Support (ImagePreviewModal)', () => {
  it('detects PDF and image formats from URLs, signed query params, and content types', () => {
    assert.equal(isPdfUrl('https://cdn.example.com/object?ct=application%2Fpdf'), true)
    assert.equal(isPdfUrl('https://cdn.example.com/pan.pdf'), true)
    assert.equal(isImageContentType('image/webp', 'https://cdn.example.com/object'), true)
    assert.equal(isImageContentType(null, 'https://cdn.example.com/dl.jpg'), true)
    assert.equal(isImageContentType('application/pdf', 'https://cdn.example.com/object'), false)
  })

  it('renders PDF viewer via same-origin blob URL when backend serves signed PDF URL', async () => {
    const origFetch = globalThis.fetch
    const origCreateObjectURL = URL.createObjectURL
    const origRevokeObjectURL = URL.revokeObjectURL
    let createdBlobUrl = 'blob:http://localhost:5173/mock-pdf-blob'

    URL.createObjectURL = () => createdBlobUrl
    URL.revokeObjectURL = () => {}
    globalThis.fetch = (async () =>
      ({
        ok: true,
        headers: new Headers({ 'content-type': 'application/pdf' }),
        blob: async () => new Blob(['%PDF-1.4'], { type: 'application/pdf' }),
      }) as Response) as typeof fetch

    try {
      await renderWithProviders(
        createElement(ImagePreviewModal, {
          isOpen: true,
          onClose: () => {},
          imageUrl: 'http://127.0.0.1:3000/api/v1/files/_local/object?ct=application%2Fpdf&fn=pan.pdf',
          title: 'PAN Card Scan',
        }),
      )
      await settle()

      const iframe = document.body.querySelector('iframe')
      assert.ok(iframe, 'Expected PDF iframe to render')
      assert.equal(iframe.getAttribute('src'), createdBlobUrl)
      assert.ok((document.body.textContent ?? '').includes('PDF document viewer'))
    } finally {
      globalThis.fetch = origFetch
      URL.createObjectURL = origCreateObjectURL
      URL.revokeObjectURL = origRevokeObjectURL
    }
  })

  it('renders zoomable image preview for image uploads and safe fallback for unsupported formats', async () => {
    const origFetch = globalThis.fetch
    const origCreateObjectURL = URL.createObjectURL
    const origRevokeObjectURL = URL.revokeObjectURL

    URL.createObjectURL = () => 'blob:http://localhost:5173/mock-img-blob'
    URL.revokeObjectURL = () => {}
    globalThis.fetch = (async () =>
      ({
        ok: true,
        headers: new Headers({ 'content-type': 'image/webp' }),
        blob: async () => new Blob(['RIFF'], { type: 'image/webp' }),
      }) as Response) as typeof fetch

    try {
      await renderWithProviders(
        createElement(ImagePreviewModal, {
          isOpen: true,
          onClose: () => {},
          imageUrl: 'https://cdn.example.com/photo.webp',
          title: 'Aadhaar Front Scan',
        }),
      )
      await settle()

      const img = document.body.querySelector('img')
      assert.ok(img, 'Expected <img> element for WebP photo')
      assert.ok((document.body.textContent ?? '').includes('Zoom Out'))
      assert.ok((document.body.textContent ?? '').includes('Zoom In'))

      globalThis.fetch = (async () =>
        ({
          ok: true,
          headers: new Headers({ 'content-type': 'application/msword' }),
          blob: async () => new Blob(['doc'], { type: 'application/msword' }),
        }) as Response) as typeof fetch

      await renderWithProviders(
        createElement(ImagePreviewModal, {
          isOpen: true,
          onClose: () => {},
          imageUrl: 'https://cdn.example.com/document.doc',
          title: 'Legacy File',
        }),
      )
      await settle()

      assert.ok(
        (document.body.textContent ?? '').includes('Inline preview unavailable for this format'),
      )
    } finally {
      globalThis.fetch = origFetch
      URL.createObjectURL = origCreateObjectURL
      URL.revokeObjectURL = origRevokeObjectURL
    }
  })

  it('rejects PDF on vehicle/profile image fields and supports single-PDF vs front+back image pairs', async () => {
    const base = buildCompleteFormValues()

    for (const imgField of [
      'vehicleFrontPhotoUrl',
      'vehicleBackPhotoUrl',
      'profilePhotoUrl',
    ] as const) {
      const pdfAttempt = driverKycFormSchema.safeParse({
        ...base,
        [imgField]: 'https://cdn.example.com/vehicle-scan.pdf',
      })
      assert.equal(pdfAttempt.success, false, `${imgField} must reject PDF files`)
    }

    const missingBack = driverKycFormSchema.safeParse({
      ...base,
      aadhaarFrontUrl: '11111111-1111-4111-8111-111111111111',
      aadhaarBackUrl: '',
      aadhaarIsPdf: false,
    })
    assert.equal(missingBack.success, false, 'Image front without back scan must fail validation')

    const singlePdfValues = {
      ...base,
      aadhaarFrontUrl: '11111111-1111-4111-8111-111111111111',
      aadhaarBackUrl: '',
      aadhaarIsPdf: true,
      licenseFrontUrl: '22222222-2222-4222-8222-222222222222',
      licenseBackUrl: '',
      licenseIsPdf: true,
      rcUrl: '33333333-3333-4333-8333-333333333333',
      rcBackUrl: '',
      rcIsPdf: true,
    }
    const singlePdfParsed = driverKycFormSchema.safeParse(singlePdfValues)
    assert.equal(singlePdfParsed.success, true, 'Single PDF should pass without separate back URL')
    assert.equal(computeRegistrationCompleteness(singlePdfValues).percentage, 100)

    function DocsHarness({ rcIsPdf }: { rcIsPdf: boolean }) {
      const { register, control, setValue, watch } = useForm<DriverKycFormData>({
        defaultValues: {
          ...(base as unknown as DriverKycFormData),
          rcUrl: rcIsPdf ? 'https://cdn.example.com/rc-combined.pdf' : '',
          rcBackUrl: '',
          rcIsPdf,
        },
      })
      return createElement(VehicleDocsStep, {
        register,
        control,
        setValue,
        errors: {},
        watch,
      })
    }

    await renderWithProviders(createElement(DocsHarness, { key: 'img', rcIsPdf: false }))
    await settle()
    const fileInputs = Array.from(container.querySelectorAll('input[type="file"]'))
    // Order: DL Front, DL Back, RC Front, RC Back, Insurance, Permit, PUC, Veh Front, Veh Back, Police, Fitness
    const accepts = fileInputs.map((el) => el.getAttribute('accept'))
    assert.ok(accepts.some((a) => a === 'image/jpeg,image/png,image/webp,application/pdf'))
    // Vehicle Front & Back must be strict images only (no PDF)
    const imageOnlyCount = accepts.filter((a) => a === 'image/jpeg,image/png,image/webp').length
    assert.ok(imageOnlyCount >= 2, 'Expected image-only file inputs for Vehicle Photos and Back scans')
    assert.ok(!(container.textContent ?? '').includes('Covered by single PDF'))

    await renderWithProviders(createElement(DocsHarness, { key: 'pdf', rcIsPdf: true }))
    await settle()
    assert.ok((container.textContent ?? '').includes('Covered by single PDF'))
  })
})
