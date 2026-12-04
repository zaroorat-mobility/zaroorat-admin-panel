import type { BackendSafetyIncidentListItem, BackendSafetyIncidentDetail } from '../api'
import type { SOSAlert, SosPriority, SosStatus, SosResolutionType } from '../types'

export function mapBackendSeverityToSosPriority(severity: string): SosPriority {
  switch (severity) {
    case 'CRITICAL':
      return 'critical'
    case 'HIGH':
      return 'high'
    case 'MEDIUM':
      return 'medium'
    case 'LOW':
      return 'low'
    default:
      return 'high'
  }
}

export function mapBackendStatusToSosStatus(status: string): SosStatus {
  switch (status) {
    case 'OPEN':
      return 'open'
    case 'ACKNOWLEDGED':
      return 'acknowledged'
    case 'INVESTIGATING':
      return 'escalated'
    case 'RESOLVED':
    case 'CLOSED':
      return 'resolved'
    default:
      return 'open'
  }
}

export function mapBackendResolutionTypeToUi(type?: string | null): SosResolutionType {
  switch (type) {
    case 'FALSE_ALARM':
      return 'False Alarm'
    case 'CUSTOMER_SAFE':
      return 'Customer Safe'
    case 'DRIVER_SAFE':
      return 'Driver Safe'
    case 'EMERGENCY_SERVICES':
    case 'POLICE_ESCALATED':
      return 'Emergency Services Contacted'
    case 'UNREACHABLE':
      return 'Unable To Reach Customer'
    default:
      return 'Other'
  }
}

export function mapBackendIncidentToUiSosAlert(
  inc: BackendSafetyIncidentListItem | BackendSafetyIncidentDetail
): SOSAlert {
  const detail = inc as Partial<BackendSafetyIncidentDetail>
  return {
    id: inc.id,
    rideId: inc.ride?.id || '',
    driverId: '',
    driverName: inc.ride?.driverName || inc.subject?.fullName || 'Unassigned Driver',
    riderId: inc.reporter.id,
    riderName: inc.reporter.fullName,
    vehiclePlate: '',
    timeRaised: inc.createdAt,
    priority: mapBackendSeverityToSosPriority(inc.severity),
    status: mapBackendStatusToSosStatus(inc.status),
    location:
      inc.locationAddress ||
      (inc.latitude !== null && inc.longitude !== null
        ? `${inc.latitude.toFixed(4)}, ${inc.longitude.toFixed(4)}`
        : 'Location unavailable'),
    acknowledgedBy: detail.acknowledgedBy || undefined,
    acknowledgedAt: inc.acknowledgedAt || undefined,
    acknowledgementNotes: undefined,
    resolvedBy: detail.resolvedBy || undefined,
    resolvedAt: inc.resolvedAt || undefined,
    resolutionType: inc.resolutionType ? mapBackendResolutionTypeToUi(inc.resolutionType) : undefined,
    resolutionNotes: inc.resolutionNotes || undefined,
    createdAt: inc.createdAt,
    updatedAt: inc.updatedAt,
  }
}
