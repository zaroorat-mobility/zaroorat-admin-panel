import { resolveFileRef } from '@/shared/utils/file-ref'
import type { DriverKycDocument, VehicleInfo } from '../types'

export interface ResolvedVehicleGallery {
  primaryPhoto?: string
  frontPhoto?: string
  rearPhoto?: string
  sidePhoto?: string
  interiorPhoto?: string
  uploadedCount: number
}

function normalizeImageType(type?: string | null): string {
  return (type || '').trim().toUpperCase()
}

/**
 * Resolves real uploaded vehicle photos from structured `vehicle.images`,
 * `vehicle.photoUrl`, and `VEHICLE_PHOTOS` KYC document records without falling
 * back to placeholder assets. Deduplicates identical file references across slots.
 */
export function resolveVehicleGallery(
  vehicle?: VehicleInfo | null,
  documents?: ReadonlyArray<DriverKycDocument> | null,
): ResolvedVehicleGallery {
  const images = vehicle?.images ?? []
  const byType = (targetType: string): string | undefined => {
    const match = images.find((img) => normalizeImageType(img.imageType) === targetType)
    return match?.imageUrl?.trim() || undefined
  }

  const vehiclePhotoDoc = (documents ?? []).find((d) => /vehicle_photo/i.test(d.docType))
  const docFrontRef = vehiclePhotoDoc
    ? resolveFileRef(vehiclePhotoDoc.fileUrl, vehiclePhotoDoc.fileId) || undefined
    : undefined
  const docBackRef = vehiclePhotoDoc?.backFileId
    ? resolveFileRef(undefined, vehiclePhotoDoc.backFileId) || undefined
    : undefined

  const used = new Set<string>()
  const takeUnique = (...candidates: Array<string | undefined>): string | undefined => {
    for (const candidate of candidates) {
      const ref = candidate?.trim()
      if (ref && !used.has(ref)) {
        used.add(ref)
        return ref
      }
    }
    return undefined
  }

  const frontPhoto = takeUnique(
    byType('FRONT'),
    byType('EXTERIOR'),
    vehicle?.photoUrl,
    docFrontRef,
  )
  const rearPhoto = takeUnique(byType('BACK'), byType('REAR'), docBackRef)
  const sidePhoto = takeUnique(byType('SIDE'))
  const interiorPhoto = takeUnique(
    byType('INTERIOR'),
    ...images
      .filter((img) => !['FRONT', 'EXTERIOR', 'BACK', 'REAR', 'SIDE'].includes(normalizeImageType(img.imageType)))
      .map((img) => img.imageUrl),
  )

  const primaryPhoto = frontPhoto ?? rearPhoto ?? sidePhoto ?? interiorPhoto
  const uploadedCount = [frontPhoto, rearPhoto, sidePhoto, interiorPhoto].filter(Boolean).length

  return {
    primaryPhoto,
    frontPhoto,
    rearPhoto,
    sidePhoto,
    interiorPhoto,
    uploadedCount,
  }
}

export function formatRemainingValidity(expiryDate?: string | null): {
  label: string
  tone: 'emerald' | 'amber' | 'rose' | 'neutral'
} {
  if (!expiryDate) {
    return { label: 'No expiry recorded', tone: 'neutral' }
  }
  const parsed = new Date(expiryDate)
  if (Number.isNaN(parsed.getTime())) {
    return { label: '—', tone: 'neutral' }
  }
  const diffDays = Math.ceil((parsed.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
  if (diffDays < 0) {
    return { label: 'Expired', tone: 'rose' }
  }
  if (diffDays <= 30) {
    return { label: `${diffDays} day${diffDays === 1 ? '' : 's'} left`, tone: 'rose' }
  }
  if (diffDays <= 90) {
    return { label: `${diffDays} days left`, tone: 'amber' }
  }
  const months = Math.floor(diffDays / 30)
  if (months < 12) {
    return { label: `${months} month${months === 1 ? '' : 's'} left`, tone: 'emerald' }
  }
  const years = Math.floor(diffDays / 365)
  return { label: `${years} year${years === 1 ? '' : 's'} left`, tone: 'emerald' }
}
