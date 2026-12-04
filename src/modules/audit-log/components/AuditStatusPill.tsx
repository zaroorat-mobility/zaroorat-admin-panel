import React from 'react'
import { StatusPill, formatStatusLabel, type StatusPillTone } from '@/shared/components/executive'

export const AUDIT_ENTITY_LABELS: Record<string, string> = {
  driver: 'Driver Ops',
  rider: 'Rider Ops',
  vehicle: 'Vehicle Docs',
  fare_config: 'Fare Config',
  sos: 'SOS Events',
  payment: 'Payments',
  staff_user: 'Staff User',
  promotion: 'Promotions',
  promo_campaign: 'Campaigns',
  audience_segment: 'Segments',
  coupon_batch: 'Coupon Batches',
  coupon: 'Coupons',
  promo_banner: 'Banners',
  referral_program: 'Referral Programs',
  referral_milestone: 'Referral Milestones',
  referral_code: 'Referral Codes',
}

const ACTION_TONES: Record<string, StatusPillTone> = {
  CREATE: 'emerald',
  APPROVE: 'emerald',
  UPDATE: 'blue',
  EXPORT: 'indigo',
  DELETE: 'rose',
  REJECT: 'rose',
  LOGIN: 'slate',
  LOGOUT: 'slate',
}

const ENTITY_TONES: Record<string, StatusPillTone> = {
  driver: 'emerald',
  rider: 'indigo',
  vehicle: 'blue',
  fare_config: 'amber',
  sos: 'rose',
  payment: 'purple',
  staff_user: 'slate',
  promotion: 'indigo',
  promo_campaign: 'blue',
  audience_segment: 'emerald',
  coupon_batch: 'amber',
  coupon: 'amber',
  promo_banner: 'purple',
  referral_program: 'indigo',
  referral_milestone: 'blue',
  referral_code: 'emerald',
}

export const AuditActionPill: React.FC<{ action: string }> = ({ action }) => {
  const key = (action || '').toUpperCase()
  return <StatusPill label={formatStatusLabel(action || 'Unknown')} tone={ACTION_TONES[key] ?? 'slate'} />
}

export const AuditEntityPill: React.FC<{ entityType?: string }> = ({ entityType }) => {
  if (!entityType) return <span className="text-xs text-slate-400">—</span>
  const key = entityType.toLowerCase()
  const label = AUDIT_ENTITY_LABELS[key] ?? formatStatusLabel(entityType)
  return <StatusPill label={label} tone={ENTITY_TONES[key] ?? 'slate'} showDot={false} />
}

export function resolveAuditEntityRoute(entityType?: string, entityId?: string): string | null {
  if (!entityType || !entityId) return null
  switch (entityType) {
    case 'driver':
      return `/driver-management/drivers/${entityId}`
    case 'rider':
      return `/riders/${entityId}`
    case 'vehicle':
      return '/vehicle-management/vehicles'
    case 'staff_user':
      return `/access-control/users?view=${entityId}`
    case 'promotion':
      return `/promotions-management/promotions/${entityId}/edit`
    case 'promo_campaign':
      return '/promotions-management/campaigns'
    case 'audience_segment':
      return '/promotions-management/segments'
    case 'coupon_batch':
    case 'coupon':
      return '/promotions-management/batches'
    case 'promo_banner':
      return '/promotions-management/banners'
    case 'referral_program':
    case 'referral_milestone':
      return `/referral-management/rider/programs/${entityId}/edit`
    case 'referral_code':
      return '/referral-management/rider/codes'
    default:
      return null
  }
}

export function formatAuditTimestamp(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}
