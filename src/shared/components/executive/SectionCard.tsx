import React from 'react'
import { cn } from '@/shared/utils'

export interface SectionCardProps {
  title?: React.ReactNode
  subtitle?: React.ReactNode
  description?: React.ReactNode
  count?: number
  icon?: React.ReactNode
  iconTone?: 'subtle' | 'solid'
  headerRight?: React.ReactNode
  footer?: React.ReactNode
  hideDividers?: boolean
  children: React.ReactNode
  className?: string
  bodyClassName?: string
}

/**
 * Standard executive card container with slate/navy icon badge and header bar.
 */
export const SectionCard: React.FC<SectionCardProps> = ({
  title,
  subtitle,
  description,
  count,
  icon,
  iconTone = 'subtle',
  headerRight,
  footer,
  hideDividers = false,
  children,
  className,
  bodyClassName,
}) => {
  const resolvedSubtitle = subtitle ?? description
  const hasHeader = Boolean(title || icon || headerRight || count !== undefined)

  return (
    <div
      className={cn(
        'bg-white dark:bg-slate-900 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-sm overflow-hidden flex flex-col w-full min-w-0 text-left',
        className,
      )}
    >
      {hasHeader && (
        <div
          className={cn(
            'flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900',
            hideDividers
              ? 'px-5 pt-5 pb-1'
              : 'p-4 sm:px-5 border-b border-slate-100 dark:border-slate-800',
          )}
        >
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            {icon && (
              <div
                className={cn(
                  'w-9 h-9 flex items-center justify-center shrink-0',
                  hideDividers ? 'rounded-full' : 'rounded-lg',
                  iconTone === 'solid'
                    ? 'bg-[#1F2B6D] text-white shadow-2xs'
                    : hideDividers
                      ? 'bg-[#1F2B6D]/[0.07] dark:bg-slate-800 text-[#1F2B6D] dark:text-blue-400'
                      : 'bg-slate-100 dark:bg-slate-800 text-[#1F2B6D] dark:text-blue-400',
                )}
              >
                {icon}
              </div>
            )}
            <div className="min-w-0">
              {(title || count !== undefined) && (
                <div className="flex items-center gap-2 min-w-0">
                  {typeof title === 'string' ? (
                    <h3 className="text-[15px] font-bold text-[#1F2B6D] dark:text-white leading-tight truncate">
                      {title}
                    </h3>
                  ) : (
                    title
                  )}
                  {count !== undefined && (
                    <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#1F2B6D]/[0.08] text-[#1F2B6D] dark:bg-blue-500/15 dark:text-blue-400 shrink-0">
                      {count}
                    </span>
                  )}
                </div>
              )}
              {resolvedSubtitle && (
                <p
                  className={cn(
                    'text-xs text-slate-500 dark:text-slate-400 mt-0.5',
                    hideDividers ? 'leading-relaxed' : 'truncate',
                  )}
                >
                  {resolvedSubtitle}
                </p>
              )}
            </div>
          </div>

          {headerRight && (
            <div className="flex items-center gap-2.5 flex-wrap shrink-0">{headerRight}</div>
          )}
        </div>
      )}

      <div className={cn('flex-1 min-w-0', bodyClassName)}>{children}</div>

      {footer && (
        <div
          className={cn(
            'px-5 flex items-center justify-between gap-3 text-xs bg-white dark:bg-slate-900',
            hideDividers
              ? 'pt-2 pb-5'
              : 'py-3 border-t border-slate-100 dark:border-slate-800',
          )}
        >
          {footer}
        </div>
      )}
    </div>
  )
}

export default SectionCard
