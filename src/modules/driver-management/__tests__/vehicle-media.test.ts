import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { formatRemainingValidity, resolveVehicleGallery } from '../utils/vehicle-media'
import type { DriverKycDocument, VehicleInfo } from '../types'

describe('vehicle-media utilities', () => {
  it('prefers FRONT over BACK/EXTERIOR and deduplicates identical refs across gallery slots', () => {
    const vehicle: VehicleInfo = {
      id: 'veh-1',
      driverId: 'drv-1',
      vehicleType: 'cab',
      registrationPlate: 'JK01AB1234',
      photoUrl: 'front-uuid',
      images: [
        { id: '1', imageType: 'BACK', imageUrl: 'back-uuid' },
        { id: '2', imageType: 'EXTERIOR', imageUrl: 'front-uuid' },
        { id: '3', imageType: 'FRONT', imageUrl: 'front-uuid' },
      ],
    }

    const gallery = resolveVehicleGallery(vehicle, [])
    assert.equal(gallery.primaryPhoto, 'front-uuid')
    assert.equal(gallery.frontPhoto, 'front-uuid')
    assert.equal(gallery.rearPhoto, 'back-uuid')
    assert.equal(gallery.sidePhoto, undefined)
    assert.equal(gallery.interiorPhoto, undefined)
    assert.equal(gallery.uploadedCount, 2)
  })

  it('falls back to VEHICLE_PHOTOS document front/back when vehicle.images is absent', () => {
    const frontUuid = '11111111-1111-4111-8111-111111111111'
    const backUuid = '22222222-2222-4222-8222-222222222222'
    const docs: DriverKycDocument[] = [
      {
        id: 'doc-vp',
        driverId: 'drv-1',
        docType: 'vehicle_photos',
        fileUrl: '',
        fileId: frontUuid,
        backFileId: backUuid,
        verifyStatus: 'pending',
        createdAt: '2026-10-10T00:00:00Z',
      },
    ]

    const gallery = resolveVehicleGallery(undefined, docs)
    assert.equal(gallery.primaryPhoto, frontUuid)
    assert.equal(gallery.frontPhoto, frontUuid)
    assert.equal(gallery.rearPhoto, backUuid)
  })

  it('returns neutral label when expiry date is missing', () => {
    assert.deepEqual(formatRemainingValidity(undefined), {
      label: 'No expiry recorded',
      tone: 'neutral',
    })
  })
})
