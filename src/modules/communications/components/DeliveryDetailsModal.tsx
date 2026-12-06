import React from 'react'
import { Activity, AlertCircle, Calendar, CheckCircle2, Mail, Tag, User } from 'lucide-react'
import {
  DetailsModal,
  ExecutiveDetailsKpiCard,
  SpecList,
  SpecRow,
  formatStatusLabel,
  type DetailsBadge,
} from '@/shared/components/executive'
import type { DeliveryHistoryItem, DeliveryStatus } from '../types'

const getDeliveryTone = (status: DeliveryStatus): DetailsBadge['tone'] => {
  if (status === 'DELIVERED' || status === 'READ') return 'emerald'
  if (status === 'FAILED') return 'rose'
  if (status === 'QUEUED' || status === 'PENDING') return 'amber'
  return 'blue'
}

interface DeliveryDetailsModalProps {
  item: DeliveryHistoryItem | null
  onClose: () => void
}

export const DeliveryDetailsModal: React.FC<DeliveryDetailsModalProps> = ({ item, onClose }) => {
  if (!item) return null

  return (
    <DetailsModal
      isOpen={Boolean(item)}
      onClose={onClose}
      badge={<Activity className="w-4 h-4" />}
      title={`Delivery · ${item.id.slice(0, 8)}`}
      subtitle={`Notification dispatch audit record for ${item.channel} channel.`}
      statusBadges={[
        { label: formatStatusLabel(item.status), tone: getDeliveryTone(item.status) },
        { label: item.channel, tone: 'blue' },
      ]}
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <ExecutiveDetailsKpiCard
          highlighted
          mono={false}
          icon={<Mail className="w-3.5 h-3.5" />}
          label="Channel"
          value={item.channel}
          sublabel={formatStatusLabel(item.status)}
        />
        <ExecutiveDetailsKpiCard
          mono={false}
          icon={<User className="w-3.5 h-3.5" />}
          label="Recipient"
          value={item.recipient || 'System Target'}
          sublabel={item.templateId ? `Template ${item.templateId.slice(0, 8)}` : 'Direct push'}
        />
        <ExecutiveDetailsKpiCard
          mono={false}
          icon={<CheckCircle2 className="w-3.5 h-3.5" />}
          label="Read / Opened"
          value={item.openedAt ? 'Opened' : item.deliveredAt ? 'Delivered' : 'Pending'}
          sublabel={new Date(item.createdAt).toLocaleTimeString('en-IN')}
        />
      </div>

      <SpecList>
        <SpecRow
          icon={<Tag className="w-4 h-4" />}
          label="Delivery ID"
          value={item.id}
          valueClassName="font-mono"
        />
        <SpecRow
          icon={<User className="w-4 h-4" />}
          label="Recipient"
          value={item.recipient || '—'}
          valueClassName="font-mono"
        />
        <SpecRow
          icon={<Tag className="w-4 h-4" />}
          label="Template ID"
          value={item.templateId || '—'}
          valueClassName="font-mono"
        />
        <SpecRow
          icon={<Calendar className="w-4 h-4" />}
          label="Created At"
          value={new Date(item.createdAt).toLocaleString('en-IN')}
          valueClassName="font-mono"
        />
        {item.sentAt && (
          <SpecRow
            icon={<Calendar className="w-4 h-4" />}
            label="Sent At"
            value={new Date(item.sentAt).toLocaleString('en-IN')}
            valueClassName="font-mono"
          />
        )}
        {item.deliveredAt && (
          <SpecRow
            icon={<CheckCircle2 className="w-4 h-4" />}
            label="Delivered At"
            value={new Date(item.deliveredAt).toLocaleString('en-IN')}
            valueClassName="font-mono"
          />
        )}
        {item.openedAt && (
          <SpecRow
            icon={<CheckCircle2 className="w-4 h-4" />}
            label="Opened At"
            value={new Date(item.openedAt).toLocaleString('en-IN')}
            valueClassName="font-mono"
          />
        )}
        {item.failureReason && (
          <SpecRow
            highlight
            icon={<AlertCircle className="w-4 h-4 text-rose-500" />}
            label="Failure Reason"
            value={item.failureReason}
            valueClassName="text-rose-600 dark:text-rose-400"
          />
        )}
      </SpecList>
    </DetailsModal>
  )
}

export default DeliveryDetailsModal
