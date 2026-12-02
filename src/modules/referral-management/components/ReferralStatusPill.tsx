import React from 'react'
import { StatusPill, formatStatusLabel, type StatusPillTone } from '@/shared/components/executive'

export const ReferralActivePill: React.FC<{ isActive: boolean }> = ({ isActive }) => (
  <StatusPill
    label={isActive ? 'Active' : 'Inactive'}
    tone={isActive ? 'emerald' : 'rose'}
    pulse={isActive}
  />
)

const HISTORY_STATUS_TONES: Record<string, StatusPillTone> = {
  PENDING: 'amber',
  SIGNED_UP: 'blue',
  QUALIFIED: 'indigo',
  REWARDED: 'emerald',
  EXPIRED: 'slate',
  CANCELLED: 'rose',
}

export const ReferralHistoryStatusPill: React.FC<{ status: string }> = ({ status }) => {
  const key = (status || '').toUpperCase()
  const tone = HISTORY_STATUS_TONES[key] ?? 'slate'
  return <StatusPill label={formatStatusLabel(status || 'Unknown')} tone={tone} />
}

const REWARD_STATUS_TONES: Record<string, StatusPillTone> = {
  CREDITED: 'emerald',
  REWARDED: 'emerald',
  COMPLETED: 'emerald',
  PENDING: 'amber',
  EXPIRED: 'slate',
  CANCELLED: 'rose',
  FAILED: 'rose',
}

export const RewardCreditStatusPill: React.FC<{ status: string }> = ({ status }) => {
  const key = (status || '').toUpperCase()
  const tone = REWARD_STATUS_TONES[key] ?? 'slate'
  return <StatusPill label={formatStatusLabel(status || 'Unknown')} tone={tone} showDot={false} />
}

export const SegmentTypeBadge: React.FC<{ monetary: boolean }> = ({ monetary }) => (
  <StatusPill
    label={monetary ? 'Monetary · Driver Wallet' : 'Non-Monetary · Ride Tracking'}
    tone={monetary ? 'indigo' : 'slate'}
    showDot={false}
  />
)
