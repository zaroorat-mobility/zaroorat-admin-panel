import React from 'react'
import { StatusPill, formatStatusLabel, type StatusPillTone } from '@/shared/components/executive'

export const HealthStatusPill: React.FC<{ status: string }> = ({ status }) => {
  const key = (status || '').toUpperCase()
  const tone: StatusPillTone =
    key === 'HEALTHY' || key === 'UP' || key === 'OK'
      ? 'emerald'
      : key === 'DEGRADED' || key === 'WARNING'
        ? 'amber'
        : 'rose'
  return <StatusPill label={formatStatusLabel(status || 'Unknown')} tone={tone} pulse={tone === 'emerald'} />
}

export const ConfiguredStatusPill: React.FC<{ configured: boolean }> = ({ configured }) => (
  <StatusPill
    label={configured ? 'Configured' : 'Not Configured'}
    tone={configured ? 'emerald' : 'amber'}
    showDot={false}
  />
)

export const SeverityStatusPill: React.FC<{ severity: string }> = ({ severity }) => {
  const key = (severity || '').toLowerCase()
  const tone: StatusPillTone =
    key === 'critical' || key === 'error'
      ? 'rose'
      : key === 'operational' || key === 'warning' || key === 'warn'
        ? 'amber'
        : 'blue'
  return <StatusPill label={formatStatusLabel(severity || 'Info')} tone={tone} />
}

export const JobStatusPill: React.FC<{ status: string }> = ({ status }) => {
  const key = (status || '').toLowerCase()
  const tone: StatusPillTone =
    key === 'completed'
      ? 'emerald'
      : key === 'failed'
        ? 'rose'
        : key === 'active'
          ? 'blue'
          : key === 'delayed'
            ? 'amber'
            : 'slate'
  return <StatusPill label={formatStatusLabel(status || 'Waiting')} tone={tone} pulse={key === 'active'} />
}

export const SecurityActionPill: React.FC<{ action: string }> = ({ action }) => {
  const key = (action || '').toUpperCase()
  const tone: StatusPillTone =
    key === 'CREATE' || key === 'APPROVE'
      ? 'emerald'
      : key === 'DELETE' || key === 'REJECT'
        ? 'rose'
        : key === 'UPDATE'
          ? 'blue'
          : key === 'EXPORT'
            ? 'indigo'
            : 'slate'
  return <StatusPill label={formatStatusLabel(action || 'Event')} tone={tone} showDot={false} />
}

export function formatPlatformTimestamp(iso: string | null | undefined): string {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}
