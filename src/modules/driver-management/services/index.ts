import type { QueryParams, PaginatedResponse } from '@/shared/types'
import type {
  DriverApplicationDetails,
  DriverApplicationEntity,
  DriverEntity,
  DriverDetails,
  DriverListResponse,
  VehicleEntity,
  VehicleInfo,
} from '../types'
import * as driversApi from '../api'

const normalizePhone = (raw: string): string => {
  const trimmed = raw.trim()
  if (trimmed.startsWith('+')) return trimmed
  if (/^\d{10}$/.test(trimmed)) return `+91${trimmed}`
  return `+${trimmed}`
}

const toCreatePayload = (data: Record<string, unknown>) => {
  const payload = { ...data }
  if (typeof payload.mobileNumber === 'string') {
    payload.mobileNumber = normalizePhone(payload.mobileNumber)
  }
  if (typeof payload.emergencyContactNumber === 'string' && payload.emergencyContactNumber) {
    payload.emergencyContactNumber = normalizePhone(payload.emergencyContactNumber)
  }
  if (typeof payload.alternatePhone === 'string' && payload.alternatePhone.trim()) {
    payload.alternatePhone = normalizePhone(payload.alternatePhone)
  } else {
    delete payload.alternatePhone
  }
  if (payload.drivingExperienceYears === '' || payload.drivingExperienceYears === undefined) {
    delete payload.drivingExperienceYears
  }
  // Backend does not need UI helper flags / confirm fields.
  delete payload.confirmBankAccountNumber
  delete payload.aadhaarIsPdf
  delete payload.licenseIsPdf
  delete payload.rcIsPdf
  return payload
}

// ─── Applications ──────────────────────────────────────────────────────────

const getApplications = async (
  params?: QueryParams,
): Promise<PaginatedResponse<DriverApplicationEntity>> => {
  return driversApi.getApplications(params)
}

const getApplicationById = async (id: string): Promise<DriverApplicationDetails> => {
  return driversApi.getApplicationById(id)
}

const createApplication = async (data: unknown): Promise<DriverApplicationDetails> => {
  return driversApi.createApplication(toCreatePayload(data as Record<string, unknown>))
}

const updateApplication = async (
  _id: string,
  _data: unknown,
): Promise<DriverApplicationDetails> => {
  throw new Error('Editing applications is not available from the API yet')
}

const deleteApplication = async (_id: string): Promise<void> => {
  throw new Error('Deleting applications is not available from the API yet')
}

const approveApplication = async (
  id: string,
  notes?: string,
): Promise<DriverApplicationDetails> => {
  return driversApi.approveApplication(id, notes)
}

const rejectApplication = async (id: string, notes?: string): Promise<DriverApplicationDetails> => {
  return driversApi.rejectApplication(id, notes)
}

const requestResubmission = async (
  id: string,
  notes?: string,
): Promise<DriverApplicationDetails> => {
  return driversApi.requestApplicationResubmission(id, notes)
}

const verifyApplicationDocument = async (
  applicationId: string,
  documentId: string,
  status: 'approved' | 'rejected' | 'pending' | 'reupload_requested',
  comment?: string,
): Promise<DriverApplicationDetails> => {
  return driversApi.verifyApplicationDocument(applicationId, documentId, status, comment)
}

// ─── Drivers ───────────────────────────────────────────────────────────────

const getDrivers = async (params?: QueryParams): Promise<DriverListResponse> => {
  return driversApi.getDrivers(params)
}

const getDriverById = async (id: string): Promise<DriverDetails> => {
  const driver = await driversApi.getDriverById(id)
  return {
    ...driver,
    documents: driver.documents ?? [],
    auditLogs: driver.auditLogs ?? [],
    timeline: driver.timeline ?? [],
    ledger: driver.ledger ?? [],
    bgCheckStatus: driver.bgCheckStatus ?? 'not_started',
  }
}

const updateDriverStatus = async (
  id: string,
  status: 'suspended' | 'blocked' | 'active',
  notes?: string,
): Promise<DriverDetails> => {
  if (status === 'active') return driversApi.activateDriver(id, notes)
  if (status === 'blocked') return driversApi.blockDriver(id, notes)
  return driversApi.suspendDriver(id, notes)
}

const addDriverTimelineNote = async (_id: string, _notes: string): Promise<DriverDetails> => {
  throw new Error('Timeline notes are not available from the API yet')
}

// ─── Vehicles ──────────────────────────────────────────────────────────────

const getVehicles = async (params?: QueryParams): Promise<PaginatedResponse<VehicleEntity>> => {
  return driversApi.getVehicles(params)
}

const getVehicleById = async (
  id: string,
): Promise<VehicleEntity & { vehicle: VehicleInfo; driver: DriverEntity }> => {
  const detail = await driversApi.getVehicleById(id)
  return {
    ...detail,
    vehicle: detail.vehicle as VehicleInfo,
  }
}

const flagVehicleForRenewal = async (id: string, notes?: string) => {
  return driversApi.flagVehicleForRenewal(id, notes)
}

const updateDriver = async (
  id: string,
  data: Record<string, unknown>,
): Promise<DriverDetails> => {
  return driversApi.updateDriver(id, data)
}

const topUpDriverWallet = async (
  id: string,
  amount: number,
  notes?: string,
): Promise<DriverDetails> => {
  return driversApi.topUpDriverWallet(id, amount, notes)
}

export const DriverManagementService = {
  getApplications,
  getApplicationById,
  createApplication,
  getApplicationStats: driversApi.getApplicationStats,
  updateApplication,
  deleteApplication,
  approveApplication,
  rejectApplication,
  requestResubmission,
  verifyApplicationDocument,
  getDrivers,
  getDriverById,
  updateDriver,
  topUpDriverWallet,
  suspendDriver: (id: string, notes?: string) => updateDriverStatus(id, 'suspended', notes),
  blockDriver: (id: string, notes?: string) => updateDriverStatus(id, 'blocked', notes),
  activateDriver: (id: string, notes?: string) => updateDriverStatus(id, 'active', notes),
  addDriverTimelineNote,
  getVehicles,
  getVehicleById,
  flagVehicleForRenewal,
  getExpiryAlerts: () => driversApi.getExpiryAlerts(),
  verifyDriverBankAccount: driversApi.verifyDriverBankAccount,
  rejectDriverBankAccount: driversApi.rejectDriverBankAccount,
  enableDriverBankPayouts: driversApi.enableDriverBankPayouts,
  disableDriverBankPayouts: driversApi.disableDriverBankPayouts,
}

export default DriverManagementService
