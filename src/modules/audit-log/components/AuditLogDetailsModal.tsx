import React from 'react'
import {
  ArrowUpRight,
  Clock,
  FileText,
  Globe,
  Hash,
  Layers,
  Monitor,
  ShieldCheck,
  User,
} from 'lucide-react'
import {
  DetailsModal,
  ExecutiveDetailsKpiCard,
  SpecList,
  SpecRow,
  EXECUTIVE_PRIMARY_BTN_CLASS,
  type DetailsBadge,
} from '@/shared/components/executive'
import type { AuditLogItem } from '../types'
import {
  AUDIT_ENTITY_LABELS,
  formatAuditTimestamp,
  resolveAuditEntityRoute,
} from './AuditStatusPill'

const ACTION_BADGE_TONE: Record<string, DetailsBadge['tone']> = {
  CREATE: 'emerald',
  APPROVE: 'emerald',
  UPDATE: 'blue',
  EXPORT: 'blue',
  DELETE: 'rose',
  REJECT: 'rose',
  LOGIN: 'slate',
  LOGOUT: 'slate',
}

function formatMetadataJson(metadata: unknown): string | null {
  if (metadata === null || metadata === undefined) return null
  if (typeof metadata === 'object' && Object.keys(metadata as Record<string, unknown>).length === 0) {
    return null
  }
  try {
    return JSON.stringify(metadata, null, 2)
  } catch {
    return String(metadata)
  }
}

export const AuditLogDetailsModal: React.FC<{
  log: AuditLogItem | null
  onClose: () => void
  onNavigateTarget: (path: string) => void
}> = ({ log, onClose, onNavigateTarget }) => {
  if (!log) return null

  const actionKey = (log.action || '').toUpperCase()
  const entityLabel = log.entityType
    ? AUDIT_ENTITY_LABELS[log.entityType.toLowerCase()] ?? log.entityType.replace(/_/g, ' ')
    : 'General System'
  const targetRoute = resolveAuditEntityRoute(log.entityType, log.entityId)
  const metadataJson = formatMetadataJson(log.metadata)

  const badges: DetailsBadge[] = [
    {
      label: actionKey || 'EVENT',
      tone: ACTION_BADGE_TONE[actionKey] ?? 'slate',
    },
    ...(log.entityType
      ? [{ label: entityLabel, tone: 'blue' as const }]
      : []),
  ]

  return (
    <DetailsModal
      isOpen={Boolean(log)}
      onClose={onClose}
      badge={<ShieldCheck className="w-4 h-4" />}
      title={`${actionKey || 'Audit'} · ${entityLabel}`}
      subtitle={`Recorded ${formatAuditTimestamp(log.timestamp)}`}
      statusBadges={badges}
      maxWidthClass="max-w-2xl"
      footerActions={
        targetRoute ? (
          <button
            type="button"
            onClick={() => {
              onClose()
              onNavigateTarget(targetRoute)
            }}
            className={EXECUTIVE_PRIMARY_BTN_CLASS}
          >
            <span>Inspect Target Record</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        ) : undefined
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <ExecutiveDetailsKpiCard
          highlighted
          mono={false}
          icon={<User className="w-3.5 h-3.5" />}
          label="Operator / Actor"
          value={log.actor}
          sublabel={log.actorId ? `ID: ${log.actorId.slice(0, 8)}...` : 'Automated / System'}
        />
        <ExecutiveDetailsKpiCard
          mono={false}
          icon={<Layers className="w-3.5 h-3.5" />}
          label="Entity Category"
          value={entityLabel}
          sublabel={log.entityId ? `Ref: ${log.entityId.slice(0, 12)}` : 'No entity reference'}
        />
        <ExecutiveDetailsKpiCard
          mono={false}
          icon={<Clock className="w-3.5 h-3.5" />}
          label="Timestamp"
          value={new Date(log.timestamp).toLocaleTimeString('en-IN', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          })}
          sublabel={new Date(log.timestamp).toLocaleDateString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          })}
        />
      </div>

      <SpecList>
        <SpecRow
          icon={<Hash className="w-3.5 h-3.5" />}
          label="Audit Event ID"
          value={log.id}
          valueClassName="font-mono text-[11px]"
        />
        <SpecRow
          icon={<User className="w-3.5 h-3.5" />}
          label="Actor Identity"
          value={log.actorId ? `${log.actor} (${log.actorId})` : log.actor}
        />
        <SpecRow
          icon={<Layers className="w-3.5 h-3.5" />}
          label="Target Entity Reference"
          value={log.entityId || '—'}
          valueClassName="font-mono text-[#1F2B6D] dark:text-blue-400"
        />
        <SpecRow
          icon={<FileText className="w-3.5 h-3.5" />}
          label="Summary / Audit Remarks"
          value={log.notes || 'No remarks recorded'}
          highlight
        />
        <SpecRow
          icon={<Globe className="w-3.5 h-3.5" />}
          label="Source IP Address"
          value={log.ipAddress || '—'}
          valueClassName="font-mono"
        />
        <SpecRow
          icon={<Monitor className="w-3.5 h-3.5" />}
          label="User Agent"
          value={log.userAgent || '—'}
          valueClassName="text-[11px] font-normal text-slate-600 dark:text-slate-300"
        />
      </SpecList>

      {metadataJson && (
        <div className="space-y-1.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Payload / Event Metadata
          </p>
          <pre className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-950 text-slate-100 p-4 text-[11px] font-mono overflow-x-auto max-h-56 leading-relaxed">
            {metadataJson}
          </pre>
        </div>
      )}
    </DetailsModal>
  )
}
