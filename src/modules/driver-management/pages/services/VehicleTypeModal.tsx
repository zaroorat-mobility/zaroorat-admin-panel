import React, { useState, useEffect, useMemo, useRef } from 'react'
import { Modal } from '@/shared/components/ui/Modal'
import { Button } from '@/shared/components/ui/Button'
import { ConfirmationModal } from '@/shared/components/ConfirmationModal'
import { api, API_ENDPOINTS } from '@/infrastructure/api'
import {
  ACCEPTED_VECTOR_OR_RASTER_IMAGE_TYPES,
  uploadImageAssetFile,
} from '@/shared/services/image-upload.service'
import { useToast } from '@/shared/context/toast'
import { APP_CONFIG } from '@/app/config'
import { cn } from '@/shared/utils'
import {
  Car,
  Bike,
  Snowflake,
  Wind,
  Plus,
  Minus,
  Upload,
  Link2,
  Check,
  AlertCircle,
  Loader2,
  Trash2,
  Users,
  Briefcase,
  Navigation,
  Tag,
  Layers,
  Compass,
  ChevronDown,
} from 'lucide-react'
import { formatCategoryLabel, normalizeCategoryKey } from './vehicleTypeHelpers'

export interface VehicleTypeFormData {
  id?: string
  code: string
  name: string
  category: string
  hasAc: boolean
  badge: string
  description?: string
  imageUrl?: string
  imageFileId?: string
  icon: string
  passengerCapacity: number
  luggageCapacity?: number
  displayOrder: number
  isActive: boolean
}

interface VehicleTypeModalProps {
  isOpen: boolean
  onClose: () => void
  vehicleType?: VehicleTypeFormData | null
  servicesCount?: number
  existingCodes?: string[]
  onSuccess: (info?: {
    isEditing: boolean
    name: string
    category?: string
    hasImage?: boolean
  }) => void
}

type ImageSourceMode = 'upload' | 'url'

interface StarterPreset {
  key: string
  label: string
  name: string
  category: string
  hasAc: boolean
  badge: string
  seats: number
  luggage: number
  icon: string
  description?: string
}

const STARTER_PRESETS: StarterPreset[] = [
  { key: 'cab_mini_ac', label: 'Cab Mini (AC)', name: 'Cab Mini', category: 'car', hasAc: true, badge: 'AC', seats: 4, luggage: 2, icon: 'cab-mini' },
  { key: 'cab_economy_ac', label: 'Cab Economy (AC)', name: 'Cab Economy', category: 'car', hasAc: true, badge: 'AC', seats: 4, luggage: 2, icon: 'cab-economy' },
  { key: 'cab_premium_ac', label: 'Cab Premium (AC)', name: 'Cab Premium', category: 'car', hasAc: true, badge: 'AC', seats: 4, luggage: 3, icon: 'cab-premium' },
  { key: 'cab_xl_ac', label: 'Cab XL (AC)', name: 'Cab XL', category: 'car', hasAc: true, badge: 'AC', seats: 6, luggage: 4, icon: 'cab-xl' },
  { key: 'cab_mini_non_ac', label: 'Cab Mini (Non-AC)', name: 'Cab Mini', category: 'car', hasAc: false, badge: 'NON AC', seats: 4, luggage: 2, icon: 'cab-mini' },
  { key: 'cab_economy_non_ac', label: 'Cab Economy (Non-AC)', name: 'Cab Economy', category: 'car', hasAc: false, badge: 'NON AC', seats: 4, luggage: 2, icon: 'cab-economy' },
  {
    key: 'rental_city_cab_ac',
    label: 'Rental City Cab (AC) — Hourly Template',
    name: 'Rental City Cab',
    category: 'car',
    hasAc: true,
    badge: 'AC',
    seats: 4,
    luggage: 2,
    icon: 'cab-economy',
    description: 'Dedicated city cab tier for hourly Rental Packages.',
  },
  {
    key: 'outstation_sedan_ac',
    label: 'Outstation Sedan (AC) — Intercity Template',
    name: 'Outstation Sedan',
    category: 'car',
    hasAc: true,
    badge: 'AC',
    seats: 4,
    luggage: 3,
    icon: 'cab-premium',
    description: 'Comfortable inter-city Outstation sedan with highway luggage boot.',
  },
  {
    key: 'outstation_suv_ac',
    label: 'Outstation SUV (AC) — Highway Template',
    name: 'Outstation SUV',
    category: 'car',
    hasAc: true,
    badge: 'AC',
    seats: 6,
    luggage: 4,
    icon: 'cab-xl',
    description: 'Spacious 6-seater SUV for family Outstation trips.',
  },
  {
    key: 'scheduled_executive_ac',
    label: 'Scheduled Pickup / Airport Sedan (AC)',
    name: 'Scheduled Executive',
    category: 'car',
    hasAc: true,
    badge: 'AC',
    seats: 4,
    luggage: 3,
    icon: 'cab-premium',
    description: 'Pre-booked advance pickup & airport transfer sedan.',
  },
  { key: 'auto', label: 'Auto Rickshaw', name: 'Auto', category: 'auto', hasAc: false, badge: '', seats: 3, luggage: 1, icon: 'auto' },
  { key: 'bike', label: 'Bike / Motorcycle', name: 'Bike', category: 'bike', hasAc: false, badge: '', seats: 1, luggage: 0, icon: 'bike' },
]

const STANDARD_CATEGORIES = ['car', 'auto', 'bike'] as const

const INITIAL_FORM: VehicleTypeFormData = {
  code: '',
  name: '',
  category: 'car',
  hasAc: false,
  badge: '',
  description: '',
  imageUrl: '',
  imageFileId: '',
  icon: '',
  passengerCapacity: 4,
  luggageCapacity: 2,
  displayOrder: 1,
  isActive: true,
}

export const VehicleTypeModal: React.FC<VehicleTypeModalProps> = ({
  isOpen,
  onClose,
  vehicleType,
  servicesCount = 8,
  existingCodes = [],
  onSuccess,
}) => {
  const toast = useToast()
  const [formData, setFormData] = useState<VehicleTypeFormData>(INITIAL_FORM)
  const [submitting, setSubmitting] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selectedPreset, setSelectedPreset] = useState<string>('custom')
  const [customCategoryMode, setCustomCategoryMode] = useState(false)
  const [imageMode, setImageMode] = useState<ImageSourceMode>('upload')
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [uploadedPreviewUrl, setUploadedPreviewUrl] = useState<string | null>(null)
  const [imageLoadError, setImageLoadError] = useState(false)
  const [mapIconMode, setMapIconMode] = useState<ImageSourceMode>('upload')
  const [uploadingMapIcon, setUploadingMapIcon] = useState(false)
  const mapFileInputRef = useRef<HTMLInputElement>(null)
  const [uploadedMapIconPreviewUrl, setUploadedMapIconPreviewUrl] = useState<string | null>(null)
  const [mapIconLoadError, setMapIconLoadError] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)

  const isEditing = Boolean(vehicleType?.id)

  useEffect(() => {
    setUploadedPreviewUrl(null)
    setUploadedMapIconPreviewUrl(null)
    setImageLoadError(false)
    setMapIconLoadError(false)

    if (vehicleType) {
      const normalizedCat = normalizeCategoryKey(vehicleType.category)
      setCustomCategoryMode(!STANDARD_CATEGORIES.includes(normalizedCat as 'car' | 'auto' | 'bike'))
      setSelectedPreset('custom')

      const rawImageUrl = (vehicleType.imageUrl || '').trim()
      const isUploadedServiceImage =
        Boolean(vehicleType.imageFileId) ||
        !rawImageUrl ||
        rawImageUrl.includes('/files/') ||
        rawImageUrl.includes('/vehicle-types/images/') ||
        !/^https?:\/\//i.test(rawImageUrl)
      setImageMode(isUploadedServiceImage ? 'upload' : 'url')

      const rawIcon = (vehicleType.icon || '').trim()
      const isExternalMapIconUrl =
        /^https?:\/\//i.test(rawIcon) &&
        !rawIcon.includes('/files/') &&
        !rawIcon.includes('/vehicle-types/images/') &&
        !rawIcon.includes('X-Amz-')
      setMapIconMode(isExternalMapIconUrl ? 'url' : 'upload')

      setFormData({
        ...INITIAL_FORM,
        ...vehicleType,
        code: vehicleType.code || '',
        name: vehicleType.name || '',
        category: normalizedCat,
        hasAc: Boolean(vehicleType.hasAc),
        badge: vehicleType.badge ?? '',
        description: vehicleType.description ?? '',
        imageUrl: vehicleType.imageUrl || '',
        imageFileId: vehicleType.imageFileId || '',
        icon: vehicleType.icon || '',
        passengerCapacity: vehicleType.passengerCapacity ?? 4,
        luggageCapacity: vehicleType.luggageCapacity ?? 2,
        displayOrder: vehicleType.displayOrder ?? servicesCount + 1,
        isActive: vehicleType.isActive ?? true,
      })
    } else {
      setSelectedPreset('custom')
      setCustomCategoryMode(false)
      setImageMode('upload')
      setMapIconMode('upload')
      setFormData({
        ...INITIAL_FORM,
        displayOrder: servicesCount + 1,
      })
    }
    setError(null)
  }, [vehicleType, isOpen, servicesCount])

  const handleChange = <K extends keyof VehicleTypeFormData>(
    field: K,
    value: VehicleTypeFormData[K],
  ) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  const handleApplyStarterPreset = (presetKey: string) => {
    setSelectedPreset(presetKey)
    const preset = STARTER_PRESETS.find((p) => p.key === presetKey)
    if (!preset) return
    setCustomCategoryMode(false)
    setFormData((prev) => ({
      ...prev,
      name: preset.name,
      category: preset.category,
      hasAc: preset.hasAc,
      badge: preset.badge,
      icon:
        prev.icon && (prev.icon.startsWith('/') || prev.icon.startsWith('http'))
          ? prev.icon
          : preset.icon,
      passengerCapacity: preset.seats,
      luggageCapacity: preset.luggage,
      ...(preset.description ? { description: preset.description } : {}),
    }))
  }

  // ───── 3. FILE UPLOAD HANDLERS (PNG / JPG / WebP / SVG->PNG) ─────
  const uploadVehicleAsset = async ({
    e,
    setBusy,
    onSuccessUploaded,
    successTitle,
    successMessage,
    fallbackError,
  }: {
    e: React.ChangeEvent<HTMLInputElement>
    setBusy: (busy: boolean) => void
    onSuccessUploaded: (result: { fileId: string; readUrl: string }) => void
    successTitle: string
    successMessage: string
    fallbackError: string
  }) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    setBusy(true)
    setError(null)
    try {
      const result = await uploadImageAssetFile(file, 'VEHICLE_IMAGE')
      onSuccessUploaded(result)
      toast.success(successTitle, successMessage)
    } catch (err: any) {
      const msg = err?.message || fallbackError
      setError(msg)
      toast.error('Upload Failed', msg)
    } finally {
      setBusy(false)
    }
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) =>
    uploadVehicleAsset({
      e,
      setBusy: setUploading,
      onSuccessUploaded: (result) => {
        handleChange('imageFileId', result.fileId)
        // Always persist permanent backend proxy path (avoids saving short-lived presigned URLs in DB)
        handleChange('imageUrl', `/api/v1/vehicle-types/images/${result.fileId}`)
        setUploadedPreviewUrl(result.readUrl || null)
        setImageLoadError(false)
      },
      successTitle: 'Image Uploaded',
      successMessage: 'Vehicle image uploaded and ready.',
      fallbackError: 'Failed to upload image.',
    })

  const handleClearImage = () => {
    handleChange('imageFileId', '')
    handleChange('imageUrl', '')
    setUploadedPreviewUrl(null)
    setImageLoadError(false)
  }

  const handleMapIconFileChange = (e: React.ChangeEvent<HTMLInputElement>) =>
    uploadVehicleAsset({
      e,
      setBusy: setUploadingMapIcon,
      onSuccessUploaded: (result) => {
        if (result.fileId) {
          // Always store permanent backend proxy path (avoids S3 presigned URL expiration)
          handleChange('icon', `/api/v1/vehicle-types/images/${result.fileId}`)
          setUploadedMapIconPreviewUrl(result.readUrl || null)
          setMapIconLoadError(false)
        }
      },
      successTitle: 'Map Icon Uploaded',
      successMessage: 'Top-view marker icon ready for live maps.',
      fallbackError: 'Failed to upload map icon.',
    })

  const handleClearMapIcon = () => {
    handleChange('icon', '')
    setUploadedMapIconPreviewUrl(null)
    setMapIconLoadError(false)
  }

  // ───── 4. SUBMIT HANDLER ─────
  const validateAndOpenConfirm = (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    setError(null)

    if (!formData.name.trim() || formData.name.trim().length < 2) {
      setError('Please provide a service display name of at least 2 characters.')
      return
    }

    const normalizedCategory = formData.category.trim().toLowerCase()
    if (!normalizedCategory) {
      setError('Please enter or select a valid service category.')
      return
    }

    const seats = Number(formData.passengerCapacity)
    if (Number.isNaN(seats) || seats < 1 || seats > 50) {
      setError('Seat capacity must be between 1 and 50 passengers.')
      return
    }

    const luggage = Number(formData.luggageCapacity ?? 0)
    if (Number.isNaN(luggage) || luggage < 0 || luggage > 50) {
      setError('Luggage capacity must be between 0 and 50 bags.')
      return
    }

    setConfirmOpen(true)
  }

  const handleConfirmSave = async () => {
    setConfirmOpen(false)
    setError(null)
    const seats = Number(formData.passengerCapacity) || 1
    const luggage = Math.max(0, Math.min(50, Number(formData.luggageCapacity ?? 0)))
    const cleanCategory = normalizeCategoryKey(formData.category)

    setSubmitting(true)
    try {
      let resolvedCode = formData.code.trim().toUpperCase()
      if (!resolvedCode) {
        let base = formData.name.trim().toUpperCase().replace(/[^A-Z0-9]+/g, '_')
        if (!base) {
          base = cleanCategory.toUpperCase().replace(/[^A-Z0-9]+/g, '_') || 'SERVICE'
        }

        if (formData.hasAc && !base.endsWith('_AC')) {
          resolvedCode = `${base}_AC`
        } else if (!formData.hasAc && cleanCategory === 'car' && !base.endsWith('_NON_AC')) {
          resolvedCode = `${base}_NON_AC`
        } else {
          resolvedCode = base
        }

        if (existingCodes.includes(resolvedCode)) {
          let counter = 2
          while (existingCodes.includes(`${resolvedCode}_${counter}`)) {
            counter++
          }
          resolvedCode = `${resolvedCode}_${counter}`
        }
      }

      const cleanBadge = formData.badge?.trim() ? formData.badge.trim() : null

      const basePayload = {
        name: formData.name.trim(),
        category: cleanCategory,
        hasAc: Boolean(formData.hasAc),
        badge: cleanBadge,
        description: formData.description?.trim() ? formData.description.trim() : null,
        imageUrl: formData.imageUrl?.trim() || null,
        imageFileId: formData.imageFileId?.trim() || null,
        icon: formData.icon?.trim() || cleanCategory,
        passengerCapacity: seats,
        luggageCapacity: luggage,
        displayOrder: Number(formData.displayOrder) || servicesCount + 1,
        isActive: formData.isActive,
      }

      const editingExisting = Boolean(isEditing && vehicleType?.id)
      if (editingExisting && vehicleType?.id) {
        await api.put(API_ENDPOINTS.vehicleTypes.update(vehicleType.id), basePayload)
      } else {
        await api.post(API_ENDPOINTS.vehicleTypes.create, {
          ...basePayload,
          code: resolvedCode,
        })
      }

      onSuccess({
        isEditing: editingExisting,
        name: formData.name.trim(),
        category: cleanCategory,
        hasImage: Boolean(basePayload.imageUrl),
      })
      onClose()
    } catch (err: any) {
      const errorMsg =
        err?.response?.data?.message ||
        err?.response?.data?.details?.[0]?.message ||
        err?.message ||
        'Failed to save service.'
      setError(errorMsg)
      toast.error('Save Error', errorMsg)
    } finally {
      setSubmitting(false)
    }
  }

  // ───── 5. RESOLVE PREVIEW IMAGE ─────
  const previewIconSrc = useMemo(() => {
    if (uploadedPreviewUrl) {
      return uploadedPreviewUrl
    }
    if (formData.imageUrl) {
      if (formData.imageUrl.startsWith('http') || formData.imageUrl.startsWith('data:')) {
        return formData.imageUrl
      }
      const apiHost = APP_CONFIG.api.baseUrl.replace(/\/api\/v1\/?$/, '')
      return `${apiHost}${formData.imageUrl.startsWith('/') ? '' : '/'}${formData.imageUrl}`
    }
    return null
  }, [uploadedPreviewUrl, formData.imageUrl])

  useEffect(() => {
    setImageLoadError(false)
  }, [previewIconSrc])

  // Check if formData.icon is a custom uploaded image or URL (not just a preset keyword like 'auto')
  const isCustomMapIcon = useMemo(() => {
    if (!formData.icon) return false
    const val = formData.icon.trim()
    return (
      val.startsWith('http://') ||
      val.startsWith('https://') ||
      val.startsWith('/') ||
      val.startsWith('data:') ||
      /^[0-9a-fA-F-]{36}$/.test(val)
    )
  }, [formData.icon])

  // Resolve preview for Map Top-View Icon
  const previewMapIconSrc = useMemo(() => {
    if (uploadedMapIconPreviewUrl) {
      return uploadedMapIconPreviewUrl
    }
    if (!isCustomMapIcon) return null
    const val = formData.icon.trim()
    if (val.startsWith('http') || val.startsWith('data:')) {
      return val
    }
    const clean = /^[0-9a-fA-F-]{36}$/.test(val)
      ? `/api/v1/vehicle-types/images/${val}`
      : val.startsWith('/') ? val : `/${val}`
    const apiHost = APP_CONFIG.api.baseUrl.replace(/\/api\/v1\/?$/, '')
    return `${apiHost}${clean}`
  }, [uploadedMapIconPreviewUrl, formData.icon, isCustomMapIcon])

  useEffect(() => {
    setMapIconLoadError(false)
  }, [previewMapIconSrc])

  const currentCategoryLabel = formatCategoryLabel(formData.category)

  return (
    <>
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? `Edit Fleet Service: ${formData.name || formData.code}` : 'Add New Fleet Service'}
      size="xl"
      footer={
        <div className="flex items-center justify-end w-full gap-2.5">
          <Button variant="outline" size="md" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="primary"
            size="md"
            onClick={() => validateAndOpenConfirm()}
            loading={submitting}
            icon={isEditing ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          >
            {isEditing ? 'Save Changes' : 'Create Service'}
          </Button>
        </div>
      }
    >
      <form onSubmit={validateAndOpenConfirm} className="space-y-4 py-1">
        {error && (
          <div className="p-3 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2 dark:bg-rose-950/30 dark:text-rose-400 dark:border-rose-900">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span className="font-medium">{error}</span>
          </div>
        )}

        {/* ───── SERVICE PREVIEW STRIP ───── */}
        <div className="flex items-center justify-between gap-4 px-4 py-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-bold text-[#1F2B6D] dark:text-white truncate">
                {formData.name || 'New Service Preview'}
              </span>
              <span
                className={cn(
                  'inline-flex items-center gap-1 text-[10.5px] font-semibold px-2 py-0.5 rounded-full',
                  formData.isActive
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
                )}
              >
                {formData.isActive ? 'Active' : 'Inactive'}
              </span>
              {formData.badge?.trim() ? (
                <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-full bg-[#1F2B6D]/10 text-[#1F2B6D] dark:bg-blue-950/60 dark:text-blue-300">
                  {formData.badge.trim()}
                </span>
              ) : null}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {currentCategoryLabel} • {formData.hasAc ? 'AC' : 'Non-AC'} •{' '}
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                {formData.passengerCapacity} {formData.passengerCapacity === 1 ? 'seat' : 'seats'}
              </span>{' '}
              •{' '}
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                {formData.luggageCapacity ?? 0}{' '}
                {(formData.luggageCapacity ?? 0) === 1 ? 'bag' : 'bags'}
              </span>
            </p>
          </div>

          <div className="flex flex-col items-center w-[78px] shrink-0">
            <div className="relative w-[74px] h-[61px] rounded-xl border border-[#D4DAE9] dark:border-slate-700 bg-[#F4F6FB] dark:bg-slate-800 overflow-hidden flex items-center justify-center">
              {formData.badge?.trim() ? (
                <span className="absolute top-1.5 right-2 font-semibold text-[8.5px] text-[#233464] dark:text-[#93C5FD] tracking-tight select-none z-10 leading-none">
                  {formData.badge.trim()}
                </span>
              ) : null}

              {previewIconSrc ? (
                <img
                  src={previewIconSrc}
                  alt={formData.name || 'Vehicle'}
                  className="w-full h-full object-contain p-1"
                />
              ) : (
                <div className="flex flex-col items-center justify-center text-slate-400">
                  {formData.category === 'bike' ? (
                    <Bike className="w-6 h-6 stroke-[1.5]" />
                  ) : (
                    <Car className="w-6 h-6 stroke-[1.5]" />
                  )}
                  <span className="text-[8.5px] mt-0.5">No Image</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ───── CLASSIFICATION & CLIMATE ───── */}
        <div className="p-4 bg-slate-50/70 dark:bg-slate-900/40 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3.5">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <span className="text-xs font-bold text-[#1F2B6D] dark:text-blue-400 uppercase tracking-wider flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5" />
              Classification
            </span>

            {!isEditing && (
              <div className="flex items-center gap-2">
                <label
                  htmlFor="starter-preset-select"
                  className="text-[11px] font-semibold text-slate-500 dark:text-slate-400"
                >
                  Quick Template
                </label>
                <div className="relative">
                  <select
                    id="starter-preset-select"
                    value={selectedPreset}
                    onChange={(e) => handleApplyStarterPreset(e.target.value)}
                    className="h-8 pl-2.5 pr-7 text-xs font-semibold text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg appearance-none cursor-pointer focus:ring-2 focus:ring-[#1F2B6D]/20 focus:border-[#1F2B6D]"
                  >
                    <option value="custom">Blank / Custom</option>
                    {STARTER_PRESETS.map((preset) => (
                      <option key={preset.key} value={preset.key}>
                        {preset.label} ({preset.seats}s, {preset.luggage}b)
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 pointer-events-none absolute right-2 top-1/2 -translate-y-1/2" />
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="service-category-select"
                className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Service Category *
              </label>
              <div className="relative">
                <select
                  id="service-category-select"
                  value={
                    !customCategoryMode &&
                    STANDARD_CATEGORIES.includes(
                      normalizeCategoryKey(formData.category) as 'car' | 'auto' | 'bike',
                    )
                      ? normalizeCategoryKey(formData.category)
                      : '__custom__'
                  }
                  onChange={(e) => {
                    const val = e.target.value
                    if (val === '__custom__') {
                      setCustomCategoryMode(true)
                      if (
                        STANDARD_CATEGORIES.includes(
                          normalizeCategoryKey(formData.category) as 'car' | 'auto' | 'bike',
                        )
                      ) {
                        handleChange('category', '')
                      }
                    } else {
                      setCustomCategoryMode(false)
                      handleChange('category', val)
                    }
                  }}
                  className="w-full h-10 pl-3 pr-9 text-sm font-semibold text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl appearance-none cursor-pointer focus:ring-2 focus:ring-[#1F2B6D]/20 focus:border-[#1F2B6D] transition"
                >
                  <option value="car">Cab / Car (car)</option>
                  <option value="auto">Auto (auto)</option>
                  <option value="bike">Bike (bike)</option>
                  <option value="__custom__">Custom Category...</option>
                </select>
                <ChevronDown className="w-4 h-4 text-slate-400 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
              </div>

              {(customCategoryMode ||
                !STANDARD_CATEGORIES.includes(
                  normalizeCategoryKey(formData.category) as 'car' | 'auto' | 'bike',
                )) && (
                <input
                  type="text"
                  aria-label="Custom category key"
                  value={formData.category}
                  onChange={(e) =>
                    handleChange('category', e.target.value.toLowerCase().replace(/\s+/g, '_'))
                  }
                  placeholder="e.g. carpool, ev, suv"
                  className="mt-2 w-full h-9 px-3 text-xs font-mono lowercase bg-white dark:bg-slate-900 border border-[#1F2B6D]/40 dark:border-blue-500 rounded-lg focus:ring-2 focus:ring-[#1F2B6D]/20 focus:border-[#1F2B6D]"
                />
              )}
            </div>

            <div>
              <span className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                Air Conditioning
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleChange('hasAc', true)}
                  className={cn(
                    'h-10 px-3 rounded-xl border text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer',
                    formData.hasAc
                      ? 'border-[#1F2B6D] bg-[#1F2B6D]/10 text-[#1F2B6D] dark:border-blue-400 dark:bg-blue-950/40 dark:text-blue-300'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400',
                  )}
                >
                  <Snowflake className="w-3.5 h-3.5 text-blue-500" />
                  AC Ride
                </button>
                <button
                  type="button"
                  onClick={() => handleChange('hasAc', false)}
                  className={cn(
                    'h-10 px-3 rounded-xl border text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer',
                    !formData.hasAc
                      ? 'border-[#1F2B6D] bg-[#1F2B6D]/10 text-[#1F2B6D] dark:border-blue-400 dark:bg-blue-950/40 dark:text-blue-300'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400',
                  )}
                >
                  <Wind className="w-3.5 h-3.5 text-slate-500" />
                  Non-AC
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* ───── SERVICE DETAILS & CAPACITIES ───── */}
        <div className="p-4 bg-slate-50/70 dark:bg-slate-900/40 rounded-xl border border-slate-200 dark:border-slate-800 space-y-4">
          <span className="text-xs font-bold text-[#1F2B6D] dark:text-blue-400 uppercase tracking-wider flex items-center gap-1.5">
            <Tag className="w-3.5 h-3.5" />
            Service Details &amp; Capacities
          </span>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Display Name */}
            <div>
              <label
                htmlFor="service-display-name"
                className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Display Name *
              </label>
              <input
                id="service-display-name"
                type="text"
                required
                value={formData.name}
                onChange={(e) => handleChange('name', e.target.value)}
                placeholder="e.g. Auto, Cab Mini, Bike"
                className="w-full h-10 px-3 text-sm font-semibold text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-[#1F2B6D]/20 focus:border-[#1F2B6D] transition"
              />
            </div>

            {/* Service Code */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="service-code-input"
                  className="block text-xs font-bold text-slate-700 dark:text-slate-300"
                >
                  Service Code
                </label>
                <span className="text-[10px] text-slate-400 font-medium">
                  {isEditing ? 'Immutable' : 'Auto-generated if blank'}
                </span>
              </div>
              <input
                id="service-code-input"
                type="text"
                value={formData.code}
                disabled={isEditing}
                onChange={(e) =>
                  handleChange('code', e.target.value.toUpperCase().replace(/\s+/g, '_'))
                }
                placeholder="e.g. CAB_MINI_AC"
                className="w-full h-10 px-3 text-xs font-mono uppercase tracking-wider text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-[#1F2B6D]/20 focus:border-[#1F2B6D] transition disabled:opacity-60"
              />
            </div>

            {/* Service Description */}
            <div className="md:col-span-2">
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="service-description-input"
                  className="block text-xs font-bold text-slate-700 dark:text-slate-300"
                >
                  Service Description
                </label>
                <span className="text-[10px] text-slate-400 font-medium">
                  {(formData.description || '').length}/500
                </span>
              </div>
              <textarea
                id="service-description-input"
                rows={2}
                maxLength={500}
                value={formData.description || ''}
                onChange={(e) => handleChange('description', e.target.value)}
                placeholder="Short description of this fleet tier..."
                className="w-full px-3 py-2 text-xs text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-[#1F2B6D]/20 focus:border-[#1F2B6D] transition resize-none"
              />
            </div>

            {/* Seat Capacity */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                Seat Capacity *
              </label>

              <div className="relative">
                <select
                  value={
                    [1, 2, 3, 4, 5, 6, 7].includes(formData.passengerCapacity)
                      ? formData.passengerCapacity
                      : 'custom'
                  }
                  onChange={(e) => {
                    const val = e.target.value
                    if (val === 'custom') {
                      if ([1, 2, 3, 4, 5, 6, 7].includes(formData.passengerCapacity)) {
                        handleChange('passengerCapacity', 8)
                      }
                    } else {
                      handleChange('passengerCapacity', Number(val))
                    }
                  }}
                  className="w-full h-10 pl-3 pr-9 text-sm font-semibold text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl appearance-none cursor-pointer focus:ring-2 focus:ring-[#1F2B6D]/20 focus:border-[#1F2B6D] transition"
                >
                  <option value={1}>1 Seat (Bike / Two-Wheeler)</option>
                  <option value={2}>2 Seats (Mini Coupe)</option>
                  <option value={3}>3 Seats (Auto Rickshaw)</option>
                  <option value={4}>4 Seats (Standard Cab)</option>
                  <option value={5}>5 Seats (Compact SUV)</option>
                  <option value={6}>6 Seats (Cab XL / SUV)</option>
                  <option value={7}>7 Seats (Large MUV)</option>
                  <option value="custom">Custom Count...</option>
                </select>
                <ChevronDown className="w-4 h-4 text-slate-400 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
              </div>

              {(![1, 2, 3, 4, 5, 6, 7].includes(formData.passengerCapacity) ||
                formData.passengerCapacity > 7) && (
                <div className="flex items-center gap-2 mt-2">
                  <button
                    type="button"
                    onClick={() =>
                      handleChange(
                        'passengerCapacity',
                        Math.max(1, (formData.passengerCapacity || 1) - 1),
                      )
                    }
                    disabled={formData.passengerCapacity <= 1}
                    className="w-9 h-9 rounded-lg border border-slate-300 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition disabled:opacity-30 disabled:pointer-events-none shrink-0"
                    title="Decrease seats"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>

                  <div className="relative flex-1">
                    <Users className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="number"
                      min={1}
                      max={50}
                      required
                      value={formData.passengerCapacity}
                      onChange={(e) =>
                        handleChange(
                          'passengerCapacity',
                          Math.max(1, Math.min(50, parseInt(e.target.value) || 1)),
                        )
                      }
                      className="w-full h-9 pl-8 pr-2 text-sm font-bold text-center bg-white dark:bg-slate-900 border border-[#1F2B6D]/40 dark:border-blue-500 rounded-lg focus:ring-2 focus:ring-[#1F2B6D]/20 focus:border-[#1F2B6D]"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      handleChange(
                        'passengerCapacity',
                        Math.min(50, (formData.passengerCapacity || 1) + 1),
                      )
                    }
                    disabled={formData.passengerCapacity >= 50}
                    className="w-9 h-9 rounded-lg border border-slate-300 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition disabled:opacity-30 disabled:pointer-events-none shrink-0"
                    title="Increase seats"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            {/* Luggage Capacity */}
            <div>
              <label
                htmlFor="luggage-capacity-input"
                className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Luggage Capacity (Bags) *
              </label>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    handleChange(
                      'luggageCapacity',
                      Math.max(0, (formData.luggageCapacity ?? 0) - 1),
                    )
                  }
                  disabled={(formData.luggageCapacity ?? 0) <= 0}
                  aria-label="Decrease luggage capacity"
                  className="w-10 h-10 rounded-xl border border-slate-300 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition disabled:opacity-30 disabled:pointer-events-none shrink-0"
                >
                  <Minus className="w-4 h-4" />
                </button>

                <div className="relative flex-1">
                  <Briefcase className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="luggage-capacity-input"
                    type="number"
                    min={0}
                    max={50}
                    required
                    value={formData.luggageCapacity ?? 0}
                    onChange={(e) => {
                      const raw = parseInt(e.target.value, 10)
                      handleChange(
                        'luggageCapacity',
                        Number.isNaN(raw) ? 0 : Math.max(0, Math.min(50, raw)),
                      )
                    }}
                    className="w-full h-10 pl-9 pr-3 text-sm font-bold text-center bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-[#1F2B6D]/20 focus:border-[#1F2B6D]"
                  />
                </div>

                <button
                  type="button"
                  onClick={() =>
                    handleChange(
                      'luggageCapacity',
                      Math.min(50, (formData.luggageCapacity ?? 0) + 1),
                    )
                  }
                  disabled={(formData.luggageCapacity ?? 0) >= 50}
                  aria-label="Increase luggage capacity"
                  className="w-10 h-10 rounded-xl border border-slate-300 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition disabled:opacity-30 disabled:pointer-events-none shrink-0"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Card Badge */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                Card Badge (Optional)
              </label>

              <div className="relative">
                <select
                  value={
                    ['', 'NON AC', 'AC', 'POPULAR', 'FASTEST', 'EV', 'ECO'].includes(
                      (formData.badge || '').trim().toUpperCase(),
                    )
                      ? (formData.badge || '').trim().toUpperCase()
                      : 'CUSTOM'
                  }
                  onChange={(e) => {
                    const val = e.target.value
                    if (val === 'CUSTOM') {
                      if (
                        !formData.badge ||
                        ['', 'NON AC', 'AC', 'POPULAR', 'FASTEST', 'EV', 'ECO'].includes(
                          formData.badge.trim().toUpperCase(),
                        )
                      ) {
                        handleChange('badge', 'SPECIAL')
                      }
                    } else {
                      handleChange('badge', val)
                    }
                  }}
                  className="w-full h-10 pl-3 pr-9 text-sm font-semibold text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl appearance-none cursor-pointer focus:ring-2 focus:ring-[#1F2B6D]/20 focus:border-[#1F2B6D] transition"
                >
                  <option value="">None</option>
                  <option value="NON AC">NON AC</option>
                  <option value="AC">AC</option>
                  <option value="POPULAR">POPULAR</option>
                  <option value="FASTEST">FASTEST</option>
                  <option value="EV">EV</option>
                  <option value="ECO">ECO</option>
                  <option value="CUSTOM">Custom Badge...</option>
                </select>
                <ChevronDown className="w-4 h-4 text-slate-400 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
              </div>

              {(!['', 'NON AC', 'AC', 'POPULAR', 'FASTEST', 'EV', 'ECO'].includes(
                (formData.badge || '').trim().toUpperCase(),
              ) || formData.badge === 'CUSTOM') && (
                <div className="relative mt-2">
                  <Tag className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={formData.badge === 'CUSTOM' ? '' : formData.badge}
                    onChange={(e) => handleChange('badge', e.target.value.toUpperCase())}
                    placeholder="e.g. PREMIUM, VIP"
                    maxLength={20}
                    className="w-full h-9 pl-9 pr-14 text-xs font-bold tracking-wide uppercase bg-white dark:bg-slate-900 border border-[#1F2B6D]/40 dark:border-blue-500 rounded-lg focus:ring-2 focus:ring-[#1F2B6D]/20 focus:border-[#1F2B6D]"
                  />
                  {formData.badge && (
                    <button
                      type="button"
                      onClick={() => handleChange('badge', '')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800"
                    >
                      Clear
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Active Status */}
            <div className="flex items-center justify-between px-3.5 py-2 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 self-end h-10">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                Active Status
              </span>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.isActive}
                  onChange={(e) => handleChange('isActive', e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-10 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-600" />
              </label>
            </div>
          </div>
        </div>

        {/* ───── MEDIA ASSETS (SIDE-BY-SIDE) ───── */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Service Image */}
          <div className="p-4 bg-slate-50/70 dark:bg-slate-900/40 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#1F2B6D] dark:text-blue-400 uppercase tracking-wider flex items-center gap-1.5">
                <Car className="w-3.5 h-3.5" />
                Service Image
              </span>
              <div className="flex bg-slate-200/80 dark:bg-slate-800 p-0.5 rounded-lg text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setImageMode('upload')}
                  className={cn(
                    'px-2.5 py-1 rounded-md transition flex items-center gap-1',
                    imageMode === 'upload'
                      ? 'bg-white dark:bg-slate-900 text-[#1F2B6D] dark:text-blue-400 shadow-2xs font-bold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900',
                  )}
                >
                  <Upload className="w-3 h-3" />
                  Upload
                </button>
                <button
                  type="button"
                  onClick={() => setImageMode('url')}
                  className={cn(
                    'px-2.5 py-1 rounded-md transition flex items-center gap-1',
                    imageMode === 'url'
                      ? 'bg-white dark:bg-slate-900 text-[#1F2B6D] dark:text-blue-400 shadow-2xs font-bold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900',
                  )}
                >
                  <Link2 className="w-3 h-3" />
                  URL
                </button>
              </div>
            </div>

            {imageMode === 'upload' ? (
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={ACCEPTED_VECTOR_OR_RASTER_IMAGE_TYPES}
                  className="hidden"
                  onChange={handleFileChange}
                />

                {formData.imageFileId || formData.imageUrl ? (
                  previewIconSrc && !imageLoadError ? (
                    <div className="flex items-center justify-between p-2.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className="w-11 h-9 rounded-lg border border-[#D4DAE9] dark:border-slate-700 bg-slate-200 dark:bg-slate-800 overflow-hidden flex items-center justify-center shrink-0"
                          style={{
                            backgroundImage:
                              'repeating-conic-gradient(rgba(15,23,42,0.14) 0% 25%, rgba(255,255,255,0.22) 0% 50%)',
                            backgroundSize: '10px 10px',
                          }}
                        >
                          <img
                            src={previewIconSrc}
                            alt="Uploaded preview"
                            onError={() => setImageLoadError(true)}
                            className="w-full h-full object-contain p-0.5"
                          />
                        </div>
                        <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 truncate">
                          Image attached
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          disabled={uploading}
                          className="px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-lg transition"
                        >
                          {uploading ? 'Uploading...' : 'Replace'}
                        </button>
                        <button
                          type="button"
                          onClick={handleClearImage}
                          className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition"
                          title="Remove image"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between p-2.5 bg-amber-50/70 dark:bg-amber-950/20 rounded-xl border border-amber-200 dark:border-amber-800/60">
                      <div className="flex items-center gap-2 min-w-0">
                        <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                        <span className="text-xs font-semibold text-amber-800 dark:text-amber-300 truncate">
                          Image missing in bucket — re-upload
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          disabled={uploading}
                          className="px-2.5 py-1 text-xs font-semibold text-[#1F2B6D] bg-white hover:bg-slate-100 border border-slate-200 dark:text-slate-200 dark:bg-slate-800 dark:border-slate-700 rounded-lg transition"
                        >
                          {uploading ? 'Uploading...' : 'Upload'}
                        </button>
                        <button
                          type="button"
                          onClick={handleClearImage}
                          className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition"
                          title="Clear broken image reference"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )
                ) : (
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="flex flex-col items-center justify-center p-4 bg-white dark:bg-slate-900 border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-[#1F2B6D] dark:hover:border-blue-400 rounded-xl cursor-pointer transition text-center"
                  >
                    {uploading ? (
                      <div className="flex items-center gap-2 text-xs font-semibold text-[#1F2B6D]">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Uploading...</span>
                      </div>
                    ) : (
                      <>
                        <Upload className="w-4 h-4 text-slate-400 mb-1" />
                        <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                          Upload vehicle image
                        </span>
                        <span className="text-[10.5px] text-slate-400 mt-0.5">
                          PNG, JPG, WebP, or SVG
                        </span>
                      </>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <input
                type="text"
                value={formData.imageUrl}
                onChange={(e) => {
                  const url = e.target.value
                  handleChange('imageUrl', url)
                  setUploadedPreviewUrl(null)
                  setImageLoadError(false)
                  if (url && !url.includes('/files/') && !url.includes('/vehicle-types/images/')) {
                    handleChange('imageFileId', '')
                  }
                }}
                placeholder="https://images.your-cdn.com/vehicles/cab-mini.png"
                className="w-full h-10 px-3 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-[#1F2B6D]/20 focus:border-[#1F2B6D]"
              />
            )}
          </div>

          {/* Map Marker Icon */}
          <div className="p-4 bg-slate-50/70 dark:bg-slate-900/40 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#1F2B6D] dark:text-blue-400 uppercase tracking-wider flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5" />
                Map Icon
              </span>
              <div className="flex bg-slate-200/80 dark:bg-slate-800 p-0.5 rounded-lg text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setMapIconMode('upload')}
                  className={cn(
                    'px-2.5 py-1 rounded-md transition flex items-center gap-1',
                    mapIconMode === 'upload'
                      ? 'bg-white dark:bg-slate-900 text-[#1F2B6D] dark:text-blue-400 shadow-2xs font-bold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900',
                  )}
                >
                  <Upload className="w-3 h-3" />
                  Upload
                </button>
                <button
                  type="button"
                  onClick={() => setMapIconMode('url')}
                  className={cn(
                    'px-2.5 py-1 rounded-md transition flex items-center gap-1',
                    mapIconMode === 'url'
                      ? 'bg-white dark:bg-slate-900 text-[#1F2B6D] dark:text-blue-400 shadow-2xs font-bold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900',
                  )}
                >
                  <Link2 className="w-3 h-3" />
                  URL
                </button>
              </div>
            </div>

            {mapIconMode === 'upload' ? (
              <div>
                <input
                  ref={mapFileInputRef}
                  type="file"
                  accept={ACCEPTED_VECTOR_OR_RASTER_IMAGE_TYPES}
                  className="hidden"
                  onChange={handleMapIconFileChange}
                />

                {isCustomMapIcon ? (
                  previewMapIconSrc && !mapIconLoadError ? (
                    <div className="flex items-center justify-between p-2.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-10 h-9 rounded-lg border border-blue-200 dark:border-blue-900 bg-blue-50/60 dark:bg-blue-950/40 flex items-center justify-center p-1 shrink-0">
                          <img
                            src={previewMapIconSrc}
                            alt="Map icon"
                            onError={() => setMapIconLoadError(true)}
                            className="w-full h-full object-contain"
                          />
                        </div>
                        <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 truncate">
                          Custom marker active
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => mapFileInputRef.current?.click()}
                          disabled={uploadingMapIcon}
                          className="px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-lg transition"
                        >
                          {uploadingMapIcon ? 'Uploading...' : 'Replace'}
                        </button>
                        <button
                          type="button"
                          onClick={handleClearMapIcon}
                          className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition"
                          title="Remove custom map icon"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between p-2.5 bg-amber-50/70 dark:bg-amber-950/20 rounded-xl border border-amber-200 dark:border-amber-800/60">
                      <div className="flex items-center gap-2 min-w-0">
                        <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                        <span className="text-xs font-semibold text-amber-800 dark:text-amber-300 truncate">
                          Map icon missing in bucket — re-upload
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => mapFileInputRef.current?.click()}
                          disabled={uploadingMapIcon}
                          className="px-2.5 py-1 text-xs font-semibold text-[#1F2B6D] bg-white hover:bg-slate-100 border border-slate-200 dark:text-slate-200 dark:bg-slate-800 dark:border-slate-700 rounded-lg transition"
                        >
                          {uploadingMapIcon ? 'Uploading...' : 'Upload'}
                        </button>
                        <button
                          type="button"
                          onClick={handleClearMapIcon}
                          className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition"
                          title="Remove custom map icon"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )
                ) : (
                  <div
                    onClick={() => mapFileInputRef.current?.click()}
                    className="flex flex-col items-center justify-center p-4 bg-white dark:bg-slate-900 border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-[#1F2B6D] dark:hover:border-blue-400 rounded-xl cursor-pointer transition text-center"
                  >
                    {uploadingMapIcon ? (
                      <div className="flex items-center gap-2 text-xs font-semibold text-[#1F2B6D] dark:text-blue-400">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Uploading...</span>
                      </div>
                    ) : (
                      <>
                        <Navigation className="w-4 h-4 text-slate-400 mb-1" />
                        <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                          Upload top-down icon (optional)
                        </span>
                        <span className="text-[10.5px] text-slate-400 mt-0.5">
                          PNG, JPG, WebP, or SVG
                        </span>
                      </>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <input
                type="url"
                value={formData.icon || ''}
                onChange={(e) => handleChange('icon', e.target.value)}
                placeholder="https://your-domain.com/icons/auto-top-view.png"
                className="w-full h-10 px-3 text-xs font-medium bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-[#1F2B6D]/20 focus:border-[#1F2B6D]"
              />
            )}
          </div>
        </div>
      </form>
    </Modal>

    <ConfirmationModal
      isOpen={confirmOpen}
      title={isEditing ? 'Save Fleet Service Changes?' : 'Create Fleet Service?'}
      description={
        isEditing
          ? 'Updated service label, badge, seat capacity, and visibility settings will reflect immediately in the customer app catalog.'
          : 'This will publish the new fleet service type to the catalog and rate card mapping.'
      }
      itemName={formData.name.trim() || formData.code || undefined}
      confirmText={isEditing ? 'Save Changes' : 'Create Service'}
      cancelText="Go Back"
      variant={!formData.isActive ? 'warning' : 'info'}
      loading={submitting}
      onConfirm={() => void handleConfirmSave()}
      onCancel={() => setConfirmOpen(false)}
    />
    </>
  )
}

export default VehicleTypeModal