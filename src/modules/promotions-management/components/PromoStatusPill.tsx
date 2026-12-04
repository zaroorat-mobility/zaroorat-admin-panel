import React from 'react'
import { StatusPill, formatStatusLabel, type StatusPillTone } from '@/shared/components/executive'

export const PromoActivePill: React.FC<{ isActive: boolean }> = ({ isActive }) => (
  <StatusPill label={isActive ? 'Active' : 'Inactive'} tone={isActive ? 'emerald' : 'rose'} />
)

const CAMPAIGN_TONE: Record<string, StatusPillTone> = {
  RUNNING: 'emerald',
  SCHEDULED: 'blue',
  DRAFT: 'slate',
  PAUSED: 'amber',
  COMPLETED: 'indigo',
  CANCELLED: 'rose',
}

export const CampaignStatusPill: React.FC<{ status: string }> = ({ status }) => {
  const upper = status.toUpperCase()
  return (
    <StatusPill
      label={formatStatusLabel(status)}
      tone={CAMPAIGN_TONE[upper] ?? 'slate'}
      pulse={upper === 'RUNNING'}
    />
  )
}

export const DiscountTypePill: React.FC<{ discountType: string }> = ({ discountType }) => {
  const upper = discountType.toUpperCase()
  return (
    <StatusPill
      label={upper === 'PERCENT' ? 'Percentage' : 'Fixed Amount'}
      tone={upper === 'PERCENT' ? 'indigo' : 'blue'}
      showDot={false}
    />
  )
}

export const PlacementPill: React.FC<{ placement: string }> = ({ placement }) => (
  <StatusPill label={placement.toUpperCase()} tone="blue" showDot={false} />
)

const COUPON_TONE: Record<string, StatusPillTone> = {
  ACTIVE: 'emerald',
  ASSIGNED: 'blue',
  ISSUED: 'blue',
  REDEEMED: 'indigo',
  USED: 'indigo',
  EXPIRED: 'rose',
  VOID: 'slate',
  REVOKED: 'rose',
}

export const CouponStatusPill: React.FC<{ status: string }> = ({ status }) => {
  const upper = status.toUpperCase()
  return (
    <StatusPill label={formatStatusLabel(status)} tone={COUPON_TONE[upper] ?? 'slate'} />
  )
}
