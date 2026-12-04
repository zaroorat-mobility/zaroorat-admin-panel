import React from 'react'
import { cn } from '@/shared/utils'

export const SpecList: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className,
}) => (
  <div
    className={cn(
      'rounded-xl border border-slate-200/90 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden',
      className,
    )}
  >
    {children}
  </div>
)

export interface SpecRowProps {
  icon?: React.ReactNode
  label: string
  value: React.ReactNode
  valueClassName?: string
  highlight?: boolean
}

export const SpecRow: React.FC<SpecRowProps> = ({
  icon,
  label,
  value,
  valueClassName,
  highlight = false,
}) => (
  <div
    className={cn(
      'px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs',
      highlight ? 'bg-blue-50/50 dark:bg-blue-950/20' : 'bg-white dark:bg-slate-900',
    )}
  >
    <div className="flex items-center gap-2 font-medium text-slate-500 dark:text-slate-400 shrink-0">
      {icon && <span className="text-slate-400 dark:text-slate-500 shrink-0">{icon}</span>}
      <span>{label}</span>
    </div>
    <div
      className={cn(
        'font-bold text-slate-900 dark:text-white sm:text-right break-words min-w-0',
        valueClassName,
      )}
    >
      {value}
    </div>
  </div>
)
