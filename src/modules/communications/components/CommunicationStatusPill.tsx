import React from 'react'
import { StatusPill, type StatusPillTone, formatStatusLabel } from '@/shared/components/executive'
import type { BroadcastStatus, DeliveryStatus, NotificationChannel } from '../types'

const BROADCAST_TONES: Record<BroadcastStatus, StatusPillTone> = {
  SENT: 'emerald',
  FAILED: 'rose',
  SCHEDULED: 'amber',
  SENDING: 'blue',
  DRAFT: 'slate',
  CANCELLED: 'slate',
}

const DELIVERY_TONES: Record<DeliveryStatus, StatusPillTone> = {
  DELIVERED: 'emerald',
  READ: 'indigo',
  FAILED: 'rose',
  PENDING: 'amber',
  QUEUED: 'blue',
  SENT: 'purple',
}

const CHANNEL_TONES: Record<NotificationChannel, StatusPillTone> = {
  PUSH: 'indigo',
  SMS: 'blue',
  EMAIL: 'purple',
  IN_APP: 'amber',
  WHATSAPP: 'emerald',
}

export const BroadcastStatusPill: React.FC<{ status: BroadcastStatus }> = ({ status }) => (
  <StatusPill label={formatStatusLabel(status)} tone={BROADCAST_TONES[status] ?? 'slate'} />
)

export const DeliveryStatusPill: React.FC<{ status: DeliveryStatus }> = ({ status }) => (
  <StatusPill label={formatStatusLabel(status)} tone={DELIVERY_TONES[status] ?? 'slate'} />
)

export const ChannelPill: React.FC<{ channel: NotificationChannel }> = ({ channel }) => (
  <StatusPill label={channel.replace('_', ' ')} tone={CHANNEL_TONES[channel] ?? 'slate'} showDot={false} />
)

export const ActiveStatusPill: React.FC<{ isActive: boolean }> = ({ isActive }) => (
  <StatusPill label={isActive ? 'Active' : 'Inactive'} tone={isActive ? 'emerald' : 'slate'} />
)
