import React, { useState } from 'react'
import { SectionCard } from '@/shared/components/executive'
import { Button, IconButton } from '@/shared/components/ui/Button'
import {
  User,
  MapPin,
  Car,
  FileText,
  CreditCard,
  Printer,
  Eye,
  Edit2,
  ClipboardCheck,
} from 'lucide-react'
import { FileImage } from '@/shared/components/FileImage'
import { useFileReadUrl } from '@/shared/hooks/useFileReadUrl'
import { isPdfUrl } from '@/shared/utils/file-ref'
import { ImagePreviewModal } from '../ImagePreviewModal'
import type { DriverKycFormData } from '../../schemas'

interface ReviewSubmitStepProps {
  formValues: Partial<DriverKycFormData>
  onEditSection: (tabName: 'bio' | 'identity' | 'vehicle' | 'documents' | 'bank') => void
  onPrint: () => void
}

export const ReviewSubmitStep: React.FC<ReviewSubmitStepProps> = ({
  formValues,
  onEditSection,
  onPrint,
}) => {
  const [previewImage, setPreviewImage] = useState<string | null>(null)
  const [previewTitle, setPreviewTitle] = useState('')

  const handlePreview = (url: string, title: string) => {
    if (url) {
      setPreviewImage(url)
      setPreviewTitle(title)
    }
  }

  const ProfilePhotoPreview: React.FC<{ src?: string }> = ({ src }) => (
    <div className="h-20 w-20 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden flex items-center justify-center shrink-0">
      <FileImage
        src={src}
        alt="Driver profile"
        className="h-full w-full object-cover"
        fallback={<User className="h-6 w-6 text-[#1F2B6D]/40 dark:text-blue-400" />}
      />
    </div>
  )

  const DocPreviewButton: React.FC<{
    refValue?: string
    label: string
    coveredBySinglePdf?: boolean
  }> = ({ refValue, label, coveredBySinglePdf }) => {
    const { url } = useFileReadUrl(refValue)
    if (!refValue && coveredBySinglePdf) {
      return (
        <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 px-2 py-0.5 rounded-full shrink-0">
          In Single PDF
        </span>
      )
    }
    if (!refValue) {
      return <span className="text-[11px] text-rose-500 font-bold">Missing</span>
    }
    return (
      <IconButton
        type="button"
        variant="outline"
        size="sm"
        onClick={() => url && handlePreview(url, label)}
        disabled={!url}
        aria-label={`Preview ${label}`}
        title={`Preview ${label}`}
        className="h-7 w-7 shrink-0"
        icon={<Eye className="h-3.5 w-3.5 text-[#1F2B6D] dark:text-blue-400" />}
      />
    )
  }

  const renderSectionHeader = (
    icon: React.ReactNode,
    title: string,
    tab: 'bio' | 'identity' | 'vehicle' | 'documents' | 'bank',
  ) => (
    <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
      <h4 className="text-xs font-bold text-[#1F2B6D] dark:text-blue-400 uppercase tracking-wider flex items-center gap-2">
        {icon}
        <span>{title}</span>
      </h4>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => onEditSection(tab)}
        icon={<Edit2 className="h-3 w-3" />}
        className="h-7 px-2 text-xs text-[#1F2B6D] dark:text-blue-400"
      >
        Edit
      </Button>
    </div>
  )

  return (
    <SectionCard
      title="Review & Verify Registration"
      subtitle="Verify all driver compliance parameters prior to final registration submission."
      icon={<ClipboardCheck className="w-4 h-4" />}
      headerRight={
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onPrint}
          icon={<Printer className="h-3.5 w-3.5 text-[#1F2B6D] dark:text-blue-400" />}
          className="print:hidden"
        >
          Print Acknowledgement
        </Button>
      }
      bodyClassName="p-5 sm:p-6 space-y-6"
    >
      {/* Section 1: Personal Details */}
      <div className="space-y-3">
        {renderSectionHeader(<User className="h-4 w-4" />, '1. Driver Personal Profile', 'bio')}
        <div className="flex flex-col sm:flex-row gap-5 items-start sm:items-center">
          <ProfilePhotoPreview src={formValues.profilePhotoUrl} />
          <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-xs">
            <p><span className="text-slate-500 dark:text-slate-400 font-medium">Full Name:</span> <strong className="text-slate-900 dark:text-white">{formValues.fullName || '—'}</strong></p>
            <p><span className="text-slate-500 dark:text-slate-400 font-medium">Mobile Phone:</span> <strong className="text-slate-900 dark:text-white">{formValues.mobileNumber || '—'}</strong></p>
            <p><span className="text-slate-500 dark:text-slate-400 font-medium">Email:</span> <strong className="text-slate-900 dark:text-white">{formValues.email || '—'}</strong></p>
            <p><span className="text-slate-500 dark:text-slate-400 font-medium">Gender / DOB:</span> <strong className="text-slate-900 dark:text-white">{formValues.gender || '—'} / {formValues.dateOfBirth || '—'}</strong></p>
            <p><span className="text-slate-500 dark:text-slate-400 font-medium">Preferred Language:</span> <strong className="text-slate-900 dark:text-white">{formValues.preferredLanguage || '—'}</strong></p>
            <p><span className="text-slate-500 dark:text-slate-400 font-medium">Blood Group:</span> <strong className="text-slate-900 dark:text-white">{formValues.bloodGroup || '—'}</strong></p>
            <p><span className="text-slate-500 dark:text-slate-400 font-medium">Alternate Phone:</span> <strong className="text-slate-900 dark:text-white">{formValues.alternatePhone || '—'}</strong></p>
            <p><span className="text-slate-500 dark:text-slate-400 font-medium">Driving Experience:</span> <strong className="text-slate-900 dark:text-white">{formValues.drivingExperienceYears !== undefined && formValues.drivingExperienceYears !== '' ? `${formValues.drivingExperienceYears} yrs` : '—'}</strong></p>
            <p><span className="text-slate-500 dark:text-slate-400 font-medium">Emergency Contact:</span> <strong className="text-slate-900 dark:text-white">{formValues.emergencyContactName || '—'} ({formValues.emergencyContactRelationship || '—'}) • {formValues.emergencyContactNumber || '—'}</strong></p>
          </div>
        </div>

        <div className="pt-1 text-xs">
          <p className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-[#1F2B6D] dark:text-blue-400 shrink-0" />
            <span>Address:</span>
            <span className="font-normal text-slate-600 dark:text-slate-400">
              {formValues.addressLine1}, {formValues.addressLine2 ? `${formValues.addressLine2}, ` : ''}
              {formValues.city}, {formValues.state} - {formValues.postcode} ({formValues.country})
            </span>
          </p>
        </div>
      </div>

      {/* Section 2: Identity Documents */}
      <div className="space-y-3 pt-2">
        {renderSectionHeader(<FileText className="h-4 w-4" />, '2. Identity Verification Files', 'identity')}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <p><span className="text-slate-500 dark:text-slate-400 font-medium">Aadhaar Card Number:</span> <strong className="font-mono text-slate-900 dark:text-white">{formValues.aadhaarNumber || '—'}</strong></p>
          <p><span className="text-slate-500 dark:text-slate-400 font-medium">PAN Card Number:</span> <strong className="font-mono uppercase text-slate-900 dark:text-white">{formValues.panNumber || '—'}</strong></p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          {[
            { label: 'Aadhaar Front / Single PDF', url: formValues.aadhaarFrontUrl },
            {
              label: 'Aadhaar Back',
              url: formValues.aadhaarBackUrl,
              coveredBySinglePdf: Boolean(
                formValues.aadhaarIsPdf || isPdfUrl(formValues.aadhaarFrontUrl),
              ),
            },
            { label: 'PAN Card Scan', url: formValues.panUrl },
          ].map((doc, idx) => (
            <div key={idx} className="border border-slate-200 dark:border-slate-800 p-2.5 rounded-xl flex items-center justify-between bg-slate-50/70 dark:bg-slate-900/50">
              <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 truncate pr-2">{doc.label}</span>
              <DocPreviewButton
                refValue={doc.url}
                label={doc.label}
                coveredBySinglePdf={doc.coveredBySinglePdf}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Section 3: Vehicle details */}
      <div className="space-y-3 pt-2">
        {renderSectionHeader(<Car className="h-4 w-4" />, '3. Vehicle Specifications', 'vehicle')}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-y-2 gap-x-4 text-xs">
          <p><span className="text-slate-500 dark:text-slate-400 font-medium">Vehicle Class:</span> <strong className="uppercase text-slate-900 dark:text-white">{formValues.vehicleType || '—'}</strong></p>
          <p><span className="text-slate-500 dark:text-slate-400 font-medium">Category Class:</span> <strong className="text-slate-900 dark:text-white">{formValues.vehicleCategory || '—'}</strong></p>
          <p><span className="text-slate-500 dark:text-slate-400 font-medium">Fuel Type:</span> <strong className="text-slate-900 dark:text-white">{formValues.fuelType || '—'}</strong></p>
          <p><span className="text-slate-500 dark:text-slate-400 font-medium">Brand &amp; Make:</span> <strong className="text-slate-900 dark:text-white">{formValues.brand || '—'}</strong></p>
          <p><span className="text-slate-500 dark:text-slate-400 font-medium">Model Variant:</span> <strong className="text-slate-900 dark:text-white">{formValues.model || '—'}</strong></p>
          <p><span className="text-slate-500 dark:text-slate-400 font-medium">Color:</span> <strong className="text-slate-900 dark:text-white">{formValues.color || '—'}</strong></p>
          <p><span className="text-slate-500 dark:text-slate-400 font-medium">Plate Number:</span> <strong className="uppercase font-mono text-[#1F2B6D] dark:text-blue-400">{formValues.registrationNumber || '—'}</strong></p>
          <p><span className="text-slate-500 dark:text-slate-400 font-medium">Manufacturing Year:</span> <strong className="text-slate-900 dark:text-white">{formValues.manufacturingYear || '—'}</strong></p>
          <p><span className="text-slate-500 dark:text-slate-400 font-medium">Seat Capacity:</span> <strong className="text-slate-900 dark:text-white">{formValues.seatCapacity || '—'} Seats</strong></p>
        </div>
      </div>

      {/* Section 4: Vehicle documents */}
      <div className="space-y-3 pt-2">
        {renderSectionHeader(<FileText className="h-4 w-4" />, '4. Registry & Compliance Documents', 'documents')}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
          {[
            { label: 'DL Front / Single PDF', url: formValues.licenseFrontUrl, details: `No: ${formValues.licenseNo || '—'}` },
            {
              label: 'Driving License Back',
              url: formValues.licenseBackUrl,
              details: `Exp: ${formValues.licenseExpiry || '—'}`,
              coveredBySinglePdf: Boolean(
                formValues.licenseIsPdf || isPdfUrl(formValues.licenseFrontUrl),
              ),
            },
            { label: 'RC Front / Single PDF', url: formValues.rcUrl, details: `No: ${formValues.rcNumber || '—'}` },
            {
              label: 'RC Back Scan',
              url: formValues.rcBackUrl,
              details: `Exp: ${formValues.rcExpiry || '—'}`,
              coveredBySinglePdf: Boolean(formValues.rcIsPdf || isPdfUrl(formValues.rcUrl)),
            },
            { label: 'Vehicle Front Photo (Image)', url: formValues.vehicleFrontPhotoUrl, details: 'Exterior front plate' },
            { label: 'Vehicle Back Photo (Image)', url: formValues.vehicleBackPhotoUrl, details: 'Exterior back plate' },
            { label: 'Insurance Policy', url: formValues.insuranceUrl, details: `Exp: ${formValues.insuranceExpiry || '—'}` },
            { label: 'Commercial Permit', url: formValues.permitUrl, details: `Exp: ${formValues.permitExpiry || '—'}` },
            { label: 'Pollution Certificate', url: formValues.pollutionUrl, details: `Exp: ${formValues.pollutionExpiry || '—'}` },
            {
              label: 'Police Verification',
              url: formValues.policeVerificationUrl,
              details: formValues.policeVerificationNo ? `No: ${formValues.policeVerificationNo}` : 'Optional',
            },
            ...(formValues.vehicleType === 'auto' || formValues.vehicleType === 'cab'
              ? [
                  {
                    label: 'Fitness Certificate',
                    url: formValues.fitnessUrl,
                    details: formValues.fitnessExpiry ? `Exp: ${formValues.fitnessExpiry}` : 'Optional',
                  },
                ]
              : []),
          ].map((doc, idx) => (
            <div key={idx} className="border border-slate-200 dark:border-slate-800 p-2.5 rounded-xl flex items-center justify-between bg-slate-50/70 dark:bg-slate-900/50">
              <div className="min-w-0 pr-2">
                <p className="text-[11px] font-semibold text-slate-800 dark:text-slate-200 truncate">{doc.label}</p>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">{doc.details}</p>
              </div>
              <DocPreviewButton
                refValue={doc.url}
                label={doc.label}
                coveredBySinglePdf={'coveredBySinglePdf' in doc ? doc.coveredBySinglePdf : false}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Section 5: Bank Details */}
      <div className="space-y-3 pt-2">
        {renderSectionHeader(<CreditCard className="h-4 w-4" />, '5. Payout Bank Account Details', 'bank')}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-xs">
          <p><span className="text-slate-500 dark:text-slate-400 font-medium">Account Name:</span> <strong className="text-slate-900 dark:text-white">{formValues.bankAccountName || '—'}</strong></p>
          <p><span className="text-slate-500 dark:text-slate-400 font-medium">Bank Name:</span> <strong className="text-slate-900 dark:text-white">{formValues.bankName || '—'}</strong></p>
          <p><span className="text-slate-500 dark:text-slate-400 font-medium">Account Number:</span> <strong className="font-mono text-slate-900 dark:text-white">XXXXXX{formValues.bankAccountNumber ? formValues.bankAccountNumber.slice(-4) : '—'}</strong></p>
          <p><span className="text-slate-500 dark:text-slate-400 font-medium">IFSC Code:</span> <strong className="uppercase font-mono text-[#1F2B6D] dark:text-blue-400">{formValues.bankIfsc || '—'}</strong></p>
          {formValues.upiId && <p><span className="text-slate-500 dark:text-slate-400 font-medium">UPI Address:</span> <strong className="text-slate-900 dark:text-white">{formValues.upiId}</strong></p>}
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
