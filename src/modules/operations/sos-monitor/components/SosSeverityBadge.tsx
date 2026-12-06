import React from 'react'
import { StatusPill, type StatusPillTone, formatStatusLabel } from '@/shared/components/executive'
import type { SosPriority } from '../types'

interface SosSeverityBadgeProps {
  priority: SosPriority
}

const PRIORITY_TONE: Record<SosPriority, StatusPillTone> = {
  critical: 'rose',
  high: 'amber',
  medium: 'blue',
  low: 'slate',
}

export const SosSeverityBadge: React.FC<SosSeverityBadgeProps> = ({ priority }) => (
  <StatusPill
    label={formatStatusLabel(priority)}
    tone={PRIORITY_TONE[priority] ?? 'slate'}
    pulse={priority === 'critical'}
  />
)

export default SosSeverityBadge
