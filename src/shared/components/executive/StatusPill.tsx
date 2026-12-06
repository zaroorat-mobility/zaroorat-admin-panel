import React from 'react'
import { cn } from '@/shared/utils'

export type StatusPillTone =
  | 'emerald'
  | 'rose'
  | 'amber'
  | 'blue'
  | 'indigo'
  | 'purple'
  | 'slate'

const TONE_CLASSES: Record<StatusPillTone, { badge: string; dot: string }> = {
  emerald: {
    badge:
      'bg-[#E8FAF0] text-[#10B981] border-emerald-200/70 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-900',
    dot: 'bg-[#10B981]',
  },
  rose: {
    badge:
      'bg-[#FEF2F2] text-[#DC2626] border-[#FECACA] dark:bg-rose-950/40 dark:text-rose-400 dark:border-rose-900',
    dot: 'bg-[#DC2626]',
  },
  amber: {
    badge:
      'bg-[#FFFBEB] text-[#D97706] border-[#FDE68A] dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-900',
    dot: 'bg-[#D97706]',
  },
  blue: {
    badge:
      'bg-[#EFF6FF] text-[#2563EB] border-[#BFDBFE] dark:bg-blue-950/40 dark:text-blue-400 dark:border-blue-900',
    dot: 'bg-[#2563EB]',
  },
  indigo: {
    badge:
      'bg-indigo-50 text-[#1F2B6D] border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-900',
    dot: 'bg-[#1F2B6D]',
  },
  purple: {
    badge:
      'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-900',
    dot: 'bg-purple-600',
  },
  slate: {
    badge:
      'bg-[#F1F5F9] text-[#64748B] border-[#E2E8F0] dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
    dot: 'bg-[#64748B]',
  },
}

export interface StatusPillProps {
  label: string
  tone?: StatusPillTone
  showDot?: boolean
  pulse?: boolean
  icon?: React.ReactNode
  className?: string
}

/**
 * Semantic rounded-full status pill matching DriversListPage, PricingDashboardPage, and Finance pills.
 */
export const StatusPill: React.FC<StatusPillProps> = ({
  label,
  tone = 'slate',
  showDot = true,
  pulse = false,
  icon,
  className,
}) => {
  const styles = TONE_CLASSES[tone]

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border whitespace-nowrap shadow-2xs',
        styles.badge,
        className,
      )}
    >
      {icon ? (
        icon
      ) : showDot ? (
        <span className={cn('w-1.5 h-1.5 rounded-full shrink-0', styles.dot, pulse && 'animate-pulse')} />
      ) : null}
      <span>{label}</span>
    </span>
  )
}

export function formatStatusLabel(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
}

export default StatusPill
