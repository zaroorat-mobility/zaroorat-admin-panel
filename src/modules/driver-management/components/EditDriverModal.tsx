import React, { useState, useEffect } from 'react'
import { Check, Pencil } from 'lucide-react'
import { Modal } from '@/shared/components/ui/Modal'
import { ConfirmationModal } from '@/shared/components/ConfirmationModal'
import { Button } from '@/shared/components/ui/Button'
import { Input } from '@/shared/components/ui/Input'
import CustomSelect from '@/shared/components/ui/CustomSelect'
import DatePicker from '@/shared/components/ui/DatePicker'
import { PhoneInput } from '@/shared/components/ui/PhoneInput'
import { PillTabs, type ExecutiveTabItem } from '@/shared/components/executive'
import { FileImage } from '@/shared/components/FileImage'
import type { DriverEntity, DriverDetails } from '../types'

interface EditDriverModalProps {
  isOpen: boolean
  onClose: () => void
  driver: DriverEntity | DriverDetails | null
  initialTab?: 'personal' | 'vehicle' | 'status'
  onSave?: (updatedData: any) => Promise<void> | void
  loading?: boolean
}

type TabType = 'personal' | 'vehicle' | 'status'

const EDIT_TABS: ExecutiveTabItem[] = [
  { id: 'personal', label: 'Personal Details' },
  { id: 'vehicle', label: 'Vehicle Info' },
  { id: 'status', label: 'Status & Bank Details' },
]

const GENDER_OPTIONS = [
  { value: '', label: 'Select gender' },
  { value: 'Male', label: 'Male' },
  { value: 'Female', label: 'Female' },
  { value: 'Other', label: 'Other' },
]

const BLOOD_GROUP_OPTIONS = [
  { value: '', label: 'Select blood group' },
  { value: 'A+', label: 'A+' },
  { value: 'B+', label: 'B+' },
  { value: 'O+', label: 'O+' },
  { value: 'AB+', label: 'AB+' },
  { value: 'A-', label: 'A-' },
  { value: 'B-', label: 'B-' },
  { value: 'O-', label: 'O-' },
  { value: 'AB-', label: 'AB-' },
]

const LANGUAGE_OPTIONS = [
  { value: '', label: 'Select language' },
  { value: 'KS', label: 'Kashmiri (KS)' },
  { value: 'English, Hindi, Urdu', label: 'English, Hindi, Urdu' },
  { value: 'English, Kashmiri', label: 'English, Kashmiri' },
  { value: 'Urdu, Kashmiri', label: 'Urdu, Kashmiri' },
  { value: 'English', label: 'English' },
]

const RELATIONSHIP_OPTIONS = [
  { value: 'Father', label: 'Father' },
  { value: 'Mother', label: 'Mother' },
  { value: 'Brother', label: 'Brother' },
  { value: 'Sister', label: 'Sister' },
  { value: 'Spouse', label: 'Spouse' },
  { value: 'Friend', label: 'Friend' },
  { value: 'Other', label: 'Other' },
]

const VEHICLE_TYPE_OPTIONS = [
  { value: '', label: 'Select vehicle type' },
  { value: 'bike', label: 'Bike / Motorcycle' },
  { value: 'auto', label: 'Auto Rickshaw' },
  { value: 'cab', label: 'Cab / Car' },
]

const FUEL_TYPE_OPTIONS = [
  { value: '', label: 'Select fuel type' },
  { value: 'Petrol', label: 'Petrol' },
  { value: 'Diesel', label: 'Diesel' },
  { value: 'CNG', label: 'CNG' },
  { value: 'Electric', label: 'Electric' },
]

const DRIVER_STATUS_OPTIONS = [
  { value: 'active', label: 'Active' },
  { value: 'on_trip', label: 'On Duty' },
  { value: 'offline', label: 'Inactive / Offline' },
  { value: 'suspended', label: 'Suspended' },
  { value: 'blocked', label: 'Blocked' },
  { value: 'pending', label: 'Under Review' },
]

const BILLING_MODE_OPTIONS = [
  { value: 'commission', label: 'Commission per ride' },
  { value: 'subscription', label: 'Subscription Plan' },
]

export const EditDriverModal: React.FC<EditDriverModalProps> = ({
  isOpen,
  onClose,
  driver,
  initialTab = 'personal',
  onSave,
  loading = false,
}) => {
  const [activeTab, setActiveTab] = useState<TabType>(initialTab)

  const [fullName, setFullName] = useState('')
  const [phoneNumber, setPhoneNumber] = useState('')
  const [email, setEmail] = useState('')
  const [dateOfBirth, setDateOfBirth] = useState('')
  const [gender, setGender] = useState('')
  const [bloodGroup, setBloodGroup] = useState('')
  const [drivingExperience, setDrivingExperience] = useState('')
  const [language, setLanguage] = useState('')
  const [cityLocation, setCityLocation] = useState('')
  const [address, setAddress] = useState('')

  const [emergencyName, setEmergencyName] = useState('')
  const [emergencyContact, setEmergencyContact] = useState('')
  const [emergencyRelationship, setEmergencyRelationship] = useState('')

  const [vehicleMake, setVehicleMake] = useState('')
  const [vehicleModel, setVehicleModel] = useState('')
  const [registrationPlate, setRegistrationPlate] = useState('')
  const [vehicleType, setVehicleType] = useState('')
  const [vehicleColor, setVehicleColor] = useState('')
  const [manufacturingYear, setManufacturingYear] = useState('')
  const [fuelType, setFuelType] = useState('')
  const [permitType, setPermitType] = useState('')

  const [driverStatus, setDriverStatus] = useState('active')
  const [billingMode, setBillingMode] = useState('')
  const [bankName, setBankName] = useState('')
  const [accountHolderName, setAccountHolderName] = useState('')
  const [accountNumber, setAccountNumber] = useState('')
  const [ifscCode, setIfscCode] = useState('')
  const [upiId, setUpiId] = useState('')
  const [confirmOpen, setConfirmOpen] = useState(false)

  useEffect(() => {
    if (isOpen && initialTab) {
      setActiveTab(initialTab)
    }
    if (isOpen) {
      setConfirmOpen(false)
    }
  }, [isOpen, initialTab])

  useEffect(() => {
    if (driver) {
      const d = driver as any
      setFullName(d.driverName || d.name || '')
      setPhoneNumber(d.mobileNumber || d.phone || '')
      setEmail(d.email || '')
      setDateOfBirth(d.dateOfBirth ? d.dateOfBirth.slice(0, 10) : '')
      setGender(d.gender || '')
      setBloodGroup(d.bloodGroup || '')
      setDrivingExperience(
        d.drivingExperience ||
          (d.drivingExperienceYears != null ? `${d.drivingExperienceYears} yrs` : ''),
      )
      setLanguage(d.preferredLanguage || '')
      setCityLocation(d.city ? (d.state ? `${d.city}, ${d.state}` : d.city) : '')
      setAddress(
        [d.addressLine1, d.addressLine2, d.city, d.state, d.postcode]
          .filter(Boolean)
          .join(', ') || '',
      )

      setEmergencyName(
        d.emergencyContactName ||
          d.emergencyContacts?.[0]?.contactName ||
          d.emergencyContacts?.[0]?.name ||
          '',
      )
      setEmergencyContact(
        d.emergencyContactNumber || d.emergencyContacts?.[0]?.phoneNumber || '',
      )
      setEmergencyRelationship(
        d.emergencyContactRelationship ||
          d.emergencyContacts?.[0]?.relationship ||
          '',
      )

      setVehicleMake(d.vehicle?.brand || d.vehicle?.make || d.vehicleMake || '')
      setVehicleModel(d.vehicle?.model || d.vehicleModel || '')
      setRegistrationPlate(
        d.vehicle?.registrationPlate ||
          d.vehicle?.registrationNo ||
          d.registrationPlate ||
          '',
      )
      setVehicleType(d.vehicle?.vehicleType || d.vehicle?.category || d.vehicleType || '')
      setVehicleColor(d.vehicle?.color || '')
      setManufacturingYear(
        d.vehicle?.manufacturingYear
          ? String(d.vehicle.manufacturingYear)
          : d.vehicle?.yearOfManufacture
            ? String(d.vehicle.yearOfManufacture)
            : '',
      )
      setFuelType(d.vehicle?.fuelType || '')
      setPermitType(d.vehicle?.permitNo || '')

      setDriverStatus(d.driverStatus || (d.applicationStatus === 'approved' ? 'active' : 'pending'))
      setBillingMode(d.paymentModel?.toLowerCase() || '')
      const rawBankName =
        d.bankAccounts?.[0]?.bankName || d.bankAccount?.bankName || d.bankName || ''
      setBankName(rawBankName.toLowerCase() === 'bank' ? '' : rawBankName)
      setAccountHolderName(
        d.bankAccounts?.[0]?.bankAccountName ||
          d.bankAccount?.accountHolderName ||
          d.bankAccountName ||
          '',
      )
      const rawAccountNum =
        d.bankAccounts?.[0]?.accountNumber ||
        d.bankAccounts?.[0]?.accountNumberMasked ||
        d.bankAccount?.accountNumber ||
        d.bankAccountNumber ||
        ''
      setAccountNumber(/^\*+0000$/.test(rawAccountNum) ? '' : rawAccountNum)
      const rawIfsc =
        d.bankAccounts?.[0]?.bankIfsc || d.bankAccount?.ifscCode || d.bankIfsc || ''
      setIfscCode(rawIfsc.toUpperCase() === 'IFSC0000000' ? '' : rawIfsc)
      setUpiId(d.bankAccounts?.[0]?.upiId || d.bankAccount?.upiId || d.upiId || '')
    }
  }, [driver])

  if (!driver) return null

  const driverCode =
    driver.driverCode || `DRV_${driver.id.replace(/-/g, '').slice(0, 8).toUpperCase()}`

  const handleClose = () => {
    if (!loading && !confirmOpen) {
      onClose()
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!onSave) return
    setConfirmOpen(true)
  }

  const handleConfirmSave = async () => {
    setConfirmOpen(false)
    if (!onSave) return
    await onSave({
      driverName: fullName,
      mobileNumber: phoneNumber,
      email,
      dateOfBirth,
      gender,
      bloodGroup,
      drivingExperience,
      preferredLanguage: language,
      city: cityLocation,
      addressLine1: address,
      emergencyContacts: [
        {
          name: emergencyName,
          phoneNumber: emergencyContact,
          relationship: emergencyRelationship,
        },
      ],
      emergencyContactNumber: emergencyContact,
      vehicle: {
        brand: vehicleMake,
        model: vehicleModel,
        category: vehicleType,
        registrationNo: registrationPlate,
        color: vehicleColor,
        yearOfManufacture: manufacturingYear,
        fuelType,
        permitNo: permitType,
      },
      vehicleMake,
      vehicleModel,
      registrationPlate,
      vehicleType,
      driverStatus,
      ...(billingMode ? { paymentModel: billingMode.toUpperCase() } : {}),
      ...(bankName.trim() ||
      accountHolderName.trim() ||
      ifscCode.trim() ||
      upiId.trim() ||
      (accountNumber.trim() && !/[*•]/.test(accountNumber))
        ? {
            bankAccount: {
              ...(bankName.trim() ? { bankName: bankName.trim() } : {}),
              ...(accountHolderName.trim()
                ? { accountHolderName: accountHolderName.trim() }
                : {}),
              ...(accountNumber.trim() && !/[*•]/.test(accountNumber)
                ? { accountNumber: accountNumber.trim() }
                : {}),
              ...(ifscCode.trim() ? { ifscCode: ifscCode.trim().toUpperCase() } : {}),
              ...(upiId.trim() ? { upiId: upiId.trim() } : {}),
            },
          }
        : {}),
    })
  }

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={handleClose}
        size="lg"
        icon={<Pencil className="w-4 h-4" />}
        title={`Edit Driver — ${driver.driverName}`}
        subtitle={`Driver ID: ${driverCode}`}
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={handleClose}
              disabled={loading}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="edit-driver-modal-form"
              variant="primary"
              size="md"
              loading={loading}
              disabled={loading}
              icon={<Check className="w-4 h-4" />}
            >
              Save Changes
            </Button>
          </>
        }
      >
        <div className="space-y-4 text-left">
          {/* Driver Profile Strip */}
          <div className="flex items-center gap-3.5 p-3 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40">
            <div className="w-11 h-11 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 flex-shrink-0 shadow-2xs">
              <FileImage
                src={driver.profilePhotoUrl}
                alt={driver.driverName}
                className="w-full h-full object-cover"
                fallback={
                  <span className="w-full h-full flex items-center justify-center font-bold text-sm text-[#1F2B6D] dark:text-slate-200 bg-slate-200 dark:bg-slate-700">
                    {driver.driverName?.charAt(0)?.toUpperCase() || 'D'}
                  </span>
                }
              />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-sm text-[#1F2B6D] dark:text-white leading-tight truncate">
                {driver.driverName}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                {driverCode}
              </p>
            </div>
          </div>

          <PillTabs
            tabs={EDIT_TABS}
            activeTab={activeTab}
            onChange={(id) => setActiveTab(id as TabType)}
          />

          <form id="edit-driver-modal-form" onSubmit={handleSubmit} className="space-y-4">
            {activeTab === 'personal' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Full Name *"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  disabled={loading}
                  required
                />

                <PhoneInput
                  label="Phone Number *"
                  value={phoneNumber}
                  onChange={(val) => setPhoneNumber(val ?? '')}
                  disabled={loading}
                />

                <Input
                  label="Email Address"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={loading}
                />

                <DatePicker
                  label="Date of Birth"
                  value={dateOfBirth}
                  onChange={setDateOfBirth}
                  disabled={loading}
                  clearable
                />

                <CustomSelect
                  label="Gender"
                  options={GENDER_OPTIONS}
                  value={gender}
                  onChange={setGender}
                  disabled={loading}
                  placeholder="Select gender"
                />

                <CustomSelect
                  label="Blood Group"
                  options={BLOOD_GROUP_OPTIONS}
                  value={bloodGroup}
                  onChange={setBloodGroup}
                  disabled={loading}
                  placeholder="Select blood group"
                />

                <Input
                  label="Driving Experience"
                  value={drivingExperience}
                  onChange={(e) => setDrivingExperience(e.target.value)}
                  placeholder="e.g. 3 yrs"
                  disabled={loading}
                />

                <CustomSelect
                  label="Language"
                  options={LANGUAGE_OPTIONS}
                  value={language}
                  onChange={setLanguage}
                  disabled={loading}
                  placeholder="Select language"
                />

                <div className="sm:col-span-2">
                  <Input
                    label="Address"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Street, area, city, state, pincode"
                    disabled={loading}
                  />
                </div>

                <div className="sm:col-span-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <h4 className="text-xs font-bold text-[#1F2B6D] dark:text-slate-200">
                    Emergency Contact Information
                  </h4>
                </div>

                <Input
                  label="Contact Person Name"
                  value={emergencyName}
                  onChange={(e) => setEmergencyName(e.target.value)}
                  placeholder="e.g. Brother"
                  disabled={loading}
                />

                <PhoneInput
                  label="Emergency Phone"
                  value={emergencyContact}
                  onChange={(val) => setEmergencyContact(val ?? '')}
                  disabled={loading}
                />

                <div className="sm:col-span-2">
                  <CustomSelect
                    label="Relationship"
                    options={RELATIONSHIP_OPTIONS}
                    value={emergencyRelationship}
                    onChange={setEmergencyRelationship}
                    disabled={loading}
                    placeholder="Select relationship"
                  />
                </div>
              </div>
            )}

            {activeTab === 'vehicle' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <CustomSelect
                  label="Vehicle Type"
                  options={VEHICLE_TYPE_OPTIONS}
                  value={vehicleType}
                  onChange={setVehicleType}
                  disabled={loading}
                  placeholder="Select vehicle type"
                />

                <Input
                  label="Vehicle Make"
                  value={vehicleMake}
                  onChange={(e) => setVehicleMake(e.target.value)}
                  placeholder="e.g. Bajaj"
                  disabled={loading}
                />

                <Input
                  label="Vehicle Model"
                  value={vehicleModel}
                  onChange={(e) => setVehicleModel(e.target.value)}
                  placeholder="e.g. Pulsar"
                  disabled={loading}
                />

                <Input
                  label="Registration Number"
                  value={registrationPlate}
                  onChange={(e) => setRegistrationPlate(e.target.value.toUpperCase())}
                  placeholder="e.g. JK01AB2020"
                  className="font-mono uppercase"
                  disabled={loading}
                />

                <Input
                  label="Color"
                  value={vehicleColor}
                  onChange={(e) => setVehicleColor(e.target.value)}
                  placeholder="e.g. White"
                  disabled={loading}
                />

                <Input
                  label="Manufacturing Year"
                  value={manufacturingYear}
                  onChange={(e) => setManufacturingYear(e.target.value)}
                  placeholder="e.g. 2022"
                  disabled={loading}
                />

                <CustomSelect
                  label="Fuel Type"
                  options={FUEL_TYPE_OPTIONS}
                  value={fuelType}
                  onChange={setFuelType}
                  disabled={loading}
                  placeholder="Select fuel type"
                />

                <Input
                  label="Permit Type"
                  value={permitType}
                  onChange={(e) => setPermitType(e.target.value)}
                  placeholder="e.g. Commercial"
                  disabled={loading}
                />
              </div>
            )}

            {activeTab === 'status' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <CustomSelect
                  label="Operational Status"
                  options={DRIVER_STATUS_OPTIONS}
                  value={driverStatus}
                  onChange={setDriverStatus}
                  disabled={loading}
                />

                <CustomSelect
                  label="Billing / Plan Mode"
                  options={BILLING_MODE_OPTIONS}
                  value={billingMode}
                  onChange={setBillingMode}
                  disabled={loading}
                  placeholder="Select billing mode"
                />

                <div className="sm:col-span-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <h4 className="text-xs font-bold text-[#1F2B6D] dark:text-slate-200">
                    Bank & Payout Details
                  </h4>
                </div>

                <Input
                  label="Bank Name"
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  placeholder="e.g. J&K Bank"
                  disabled={loading}
                />

                <Input
                  label="Account Holder Name"
                  value={accountHolderName}
                  onChange={(e) => setAccountHolderName(e.target.value)}
                  placeholder="e.g. Mir Saqib"
                  disabled={loading}
                />

                <Input
                  label="Account Number"
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  placeholder="Account Number"
                  className="font-mono"
                  disabled={loading}
                />

                <Input
                  label="IFSC Code"
                  value={ifscCode}
                  onChange={(e) => setIfscCode(e.target.value.toUpperCase())}
                  placeholder="e.g. JAKA0PATTAN"
                  className="font-mono uppercase"
                  disabled={loading}
                />

                <div className="sm:col-span-2">
                  <Input
                    label="UPI ID"
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    placeholder="e.g. name@upi"
                    className="font-mono"
                    disabled={loading}
                  />
                </div>
              </div>
            )}
          </form>
        </div>
      </Modal>

      <ConfirmationModal
        isOpen={confirmOpen}
        title="Save Driver Profile Changes?"
        description="Updated personal, vehicle, status, or payout details will be persisted immediately to the driver partner record."
        itemName={fullName || driver.driverName}
        confirmText="Save Changes"
        cancelText="Go Back"
        variant={driverStatus === 'suspended' || driverStatus === 'blocked' ? 'warning' : 'info'}
        loading={loading}
        onConfirm={() => void handleConfirmSave()}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  )
}

export default EditDriverModal
