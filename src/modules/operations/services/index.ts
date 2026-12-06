import type { QueryParams, PaginatedResponse } from '@/shared/types'
import type { Ride, SOSAlert, Complaint, SosResolutionType, ComplaintStatus } from '../types'
import { operationsApi } from '../api'
import {
  mapBackendRideToUiRide,
  mapBackendTicketToUiComplaint,
  mapBackendIncidentToUiSosAlert,
} from '../mappers'

function normalizePaginationMeta<T>(
  meta: Record<string, number | undefined> | undefined,
  items: T[],
) {
  return {
    currentPage: meta?.currentPage ?? meta?.page ?? 1,
    totalPages: meta?.totalPages ?? 1,
    pageSize: meta?.pageSize ?? meta?.limit ?? 50,
    totalCount: meta?.totalCount ?? meta?.total ?? items.length,
  }
}

function extractApiErrorMessage(err: unknown, fallback: string): string {
  const maybe = err as {
    response?: { data?: { error?: { message?: string }; message?: string } }
    message?: string
  }
  return (
    maybe?.response?.data?.error?.message ||
    maybe?.response?.data?.message ||
    (err instanceof Error ? err.message : '') ||
    fallback
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// RIDE MONITOR SERVICES
// ─────────────────────────────────────────────────────────────────────────────

const getRides = async (params?: QueryParams): Promise<PaginatedResponse<Ride>> => {
  try {
    const res = await operationsApi.getRides(params)
    const rides = res.data.map(mapBackendRideToUiRide)
    return {
      data: rides,
      meta: normalizePaginationMeta(res.meta as unknown as Record<string, number | undefined>, rides),
    }
  } catch (err) {
    throw new Error(extractApiErrorMessage(err, 'Failed to load rides from operations service.'))
  }
}

const getRideById = async (id: string): Promise<Ride> => {
  try {
    const res = await operationsApi.getRideById(id)
    return mapBackendRideToUiRide(res)
  } catch (err) {
    throw new Error(extractApiErrorMessage(err, `Failed to load ride #${id}.`))
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// SOS MONITOR SERVICES
// ─────────────────────────────────────────────────────────────────────────────

const getSOSAlerts = async (params?: QueryParams): Promise<PaginatedResponse<SOSAlert>> => {
  try {
    const backendRes = await operationsApi.getIncidents({ ...params, type: 'SOS' })
    const uiAlerts = (backendRes.data || []).map(mapBackendIncidentToUiSosAlert)
    return {
      data: uiAlerts,
      meta: normalizePaginationMeta(
        backendRes.meta as unknown as Record<string, number | undefined>,
        uiAlerts,
      ),
    }
  } catch (err) {
    throw new Error(extractApiErrorMessage(err, 'Failed to load SOS alerts.'))
  }
}

const getSOSAlertById = async (id: string): Promise<SOSAlert> => {
  try {
    const backendDetail = await operationsApi.getIncidentById(id)
    return mapBackendIncidentToUiSosAlert(backendDetail)
  } catch (err) {
    throw new Error(extractApiErrorMessage(err, `Failed to load SOS alert #${id}.`))
  }
}

const acknowledgeSOS = async (id: string, notes: string): Promise<SOSAlert> => {
  try {
    const updated = await operationsApi.acknowledgeIncident(id, notes)
    return mapBackendIncidentToUiSosAlert(updated)
  } catch (err) {
    throw new Error(extractApiErrorMessage(err, `Failed to acknowledge SOS alert #${id}.`))
  }
}

const resolveSOS = async (
  id: string,
  resolutionType: SosResolutionType,
  notes: string,
): Promise<SOSAlert> => {
  const resTypeMap: Record<string, string> = {
    'False Alarm': 'FALSE_ALARM',
    'Customer Safe': 'CUSTOMER_SAFE',
    'Driver Safe': 'DRIVER_SAFE',
    'Emergency Services Contacted': 'POLICE_ESCALATED',
    'Unable To Reach Customer': 'UNREACHABLE',
  }
  try {
    const updated = await operationsApi.resolveIncident(id, {
      resolutionType: resTypeMap[resolutionType] || 'RESOLVED',
      resolutionNotes: notes,
      status: 'RESOLVED',
    })
    return mapBackendIncidentToUiSosAlert(updated)
  } catch (err) {
    throw new Error(extractApiErrorMessage(err, `Failed to resolve SOS alert #${id}.`))
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// COMPLAINTS SERVICES
// ─────────────────────────────────────────────────────────────────────────────

const getComplaints = async (params?: QueryParams): Promise<PaginatedResponse<Complaint>> => {
  try {
    const backendRes = await operationsApi.getTickets(params)
    const uiComplaints = (backendRes.data || []).map(mapBackendTicketToUiComplaint)
    return {
      data: uiComplaints,
      meta: normalizePaginationMeta(
        backendRes.meta as unknown as Record<string, number | undefined>,
        uiComplaints,
      ),
    }
  } catch (err) {
    throw new Error(extractApiErrorMessage(err, 'Failed to load complaints queue.'))
  }
}

const getComplaintById = async (id: string): Promise<Complaint> => {
  try {
    const backendDetail = await operationsApi.getTicketById(id)
    return mapBackendTicketToUiComplaint(backendDetail)
  } catch (err) {
    throw new Error(extractApiErrorMessage(err, `Failed to load complaint #${id}.`))
  }
}

const CATEGORY_CODE_MAP: Record<string, string> = {
  'Driver Behaviour': 'DRIVER_COMPLAINT',
  'Rider Behaviour': 'RIDER_BEHAVIOUR',
  Safety: 'SAFETY',
  'SOS Related': 'SOS_RELATED',
  Payment: 'PAYMENT',
  'Fare Dispute': 'RIDE_ISSUE',
  'Vehicle Condition': 'VEHICLE_CONDITION',
  'Lost Item': 'LOST_ITEM',
  'App Issue': 'APP_ISSUE',
  Other: 'OTHER',
}

const createComplaint = async (
  data: Omit<Complaint, 'id' | 'createdAt' | 'updatedAt' | 'timeline'>,
): Promise<Complaint> => {
  const priorityMap: Record<string, string> = {
    low: 'LOW',
    medium: 'NORMAL',
    high: 'HIGH',
    critical: 'URGENT',
  }
  const cleanDescription = data.description.trim()
  const cleanName = data.raisedByName.trim()
  const subjectSuffix = cleanDescription.slice(0, 60)
  const subject = `[${data.category}] ${subjectSuffix}`

  try {
    const created = await operationsApi.createTicket({
      subject: subject.length >= 3 ? subject : `Support Complaint: ${data.category}`,
      description: cleanDescription,
      categoryCode: CATEGORY_CODE_MAP[data.category] || 'OTHER',
      priority: priorityMap[data.priority] || 'NORMAL',
      channel: 'APP',
      ...(data.rideId?.trim() ? { rideId: data.rideId.trim() } : {}),
      ...(data.userId?.trim() ? { userId: data.userId.trim() } : {}),
      ...(data.driverId?.trim() ? { driverId: data.driverId.trim() } : {}),
      ...(data.userPhoneNumber?.trim() ? { userPhoneNumber: data.userPhoneNumber.trim() } : {}),
      raisedBy: data.raisedBy,
      ...(cleanName ? { raisedByName: cleanName } : {}),
    })
    return mapBackendTicketToUiComplaint(created)
  } catch (err) {
    throw new Error(extractApiErrorMessage(err, 'Failed to create support complaint ticket.'))
  }
}

const assignComplaint = async (id: string, agentName: string): Promise<Complaint> => {
  try {
    const agents = await operationsApi.getTicketAgents()
    const foundAgent = agents.find(
      (a) => a.displayName === agentName || a.id === agentName || a.userId === agentName,
    )
    const targetAgent = foundAgent ?? agents[0]
    if (!targetAgent) {
      throw new Error('No active support agents available for assignment.')
    }
    const updated = await operationsApi.assignTicket(id, {
      agentId: targetAgent.id,
      reason: `Assigned to ${targetAgent.displayName || agentName}`,
    })
    return mapBackendTicketToUiComplaint(updated)
  } catch (err) {
    throw new Error(extractApiErrorMessage(err, `Failed to assign complaint #${id}.`))
  }
}

const updateComplaintStatus = async (
  id: string,
  status: ComplaintStatus,
  notes?: string,
): Promise<Complaint> => {
  const statusMap: Record<ComplaintStatus, string> = {
    open: 'OPEN',
    assigned: 'IN_PROGRESS',
    investigating: 'IN_PROGRESS',
    waiting_customer: 'WAITING_CUSTOMER',
    resolved: 'RESOLVED',
    closed: 'CLOSED',
  }
  try {
    const updated = await operationsApi.updateTicketStatus(id, {
      status: statusMap[status] || 'IN_PROGRESS',
      notes,
    })
    return mapBackendTicketToUiComplaint(updated)
  } catch (err) {
    throw new Error(extractApiErrorMessage(err, `Failed to update complaint #${id} status.`))
  }
}

const resolveComplaint = async (id: string, resolutionNotes: string): Promise<Complaint> => {
  try {
    const updated = await operationsApi.resolveTicket(id, { resolutionNotes, status: 'RESOLVED' })
    return mapBackendTicketToUiComplaint(updated)
  } catch (err) {
    throw new Error(extractApiErrorMessage(err, `Failed to resolve complaint #${id}.`))
  }
}

const closeComplaint = async (id: string, notes?: string): Promise<Complaint> => {
  try {
    const updated = await operationsApi.updateTicketStatus(id, { status: 'CLOSED', notes })
    return mapBackendTicketToUiComplaint(updated)
  } catch (err) {
    throw new Error(extractApiErrorMessage(err, `Failed to close complaint #${id}.`))
  }
}

const addComplaintMessage = async (
  id: string,
  body: string,
  isInternal = false,
): Promise<Complaint> => {
  try {
    const updated = await operationsApi.addTicketMessage(id, {
      body,
      isInternal,
      authorType: 'AGENT',
    })
    return mapBackendTicketToUiComplaint(updated)
  } catch (err) {
    throw new Error(extractApiErrorMessage(err, `Failed to post message on complaint #${id}.`))
  }
}

export const OperationsService = {
  // Rides
  getRides,
  getRideById,
  getRideNotes: (id: string) => operationsApi.getRideNotes(id),
  addRideNote: (id: string, note: string) => operationsApi.addRideNote(id, note),
  cancelRide: (id: string, data: { reasonCode?: string; reasonText?: string }) =>
    operationsApi.cancelRide(id, data),
  getRideAuditLogs: (id: string, params?: QueryParams) => operationsApi.getRideAuditLogs(id, params),
  getRideDriverLocation: (id: string) => operationsApi.getRideDriverLocation(id),
  getRideRoute: (id: string) => operationsApi.getRideRoute(id),
  getRidePayments: (id: string) => operationsApi.getRidePayments(id),

  // Live Operations
  getLiveSummary: (params?: { longWaitThresholdMin?: number }) =>
    operationsApi.getLiveSummary(params),
  getActiveRides: (params?: QueryParams) => operationsApi.getActiveRides(params),
  getLiveMap: (params?: { city?: string; vehicleTypeId?: string }) =>
    operationsApi.getLiveMap(params),
  getLiveDrivers: (params?: QueryParams) => operationsApi.getLiveDrivers(params),
  getLiveAlerts: (params?: { longWaitThresholdMin?: number }) => operationsApi.getLiveAlerts(params),

  // Dispatch & Matching
  getDispatchRequests: (params?: QueryParams) => operationsApi.getDispatchRequests(params),
  getDispatchRequestById: (id: string) => operationsApi.getDispatchRequestById(id),
  getDispatchCandidates: (id: string) => operationsApi.getDispatchCandidates(id),

  // SOS & Safety Center
  getSOSAlerts,
  getSOSAlertById,
  acknowledgeSOS,
  resolveSOS,

  // Incidents
  getIncidents: (params?: QueryParams) => operationsApi.getIncidents(params),
  getIncidentById: (id: string) => operationsApi.getIncidentById(id),
  createIncident: (data: any) => operationsApi.createIncident(data),
  acknowledgeIncident: (id: string, notes?: string) => operationsApi.acknowledgeIncident(id, notes),
  resolveIncident: (
    id: string,
    data: { resolutionType: string; resolutionNotes: string; status?: string },
  ) => operationsApi.resolveIncident(id, data),
  escalateIncident: (id: string, data: { severity: string; notes: string }) =>
    operationsApi.escalateIncident(id, data),
  addIncidentNote: (id: string, notes: string) => operationsApi.addIncidentNote(id, notes),
  attachIncidentEvidence: (id: string, fileId: string) =>
    operationsApi.attachIncidentEvidence(id, fileId),

  // Complaints
  getComplaints,
  getComplaintById,
  createComplaint,
  assignComplaint,
  updateComplaintStatus,
  resolveComplaint,
  closeComplaint,
  addComplaintMessage,
  getTicketAgents: () => operationsApi.getTicketAgents(),
}

export default OperationsService
