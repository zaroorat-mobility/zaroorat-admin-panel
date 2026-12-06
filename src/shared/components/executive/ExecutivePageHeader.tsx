import React from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, RefreshCw } from 'lucide-react'
import { cn } from '@/shared/utils'

export const EXECUTIVE_PAGE_WRAPPER_CLASS =
  'space-y-4 pt-1 pb-6 px-3 sm:px-5 w-full max-w-full overflow-x-hidden text-left'

export const EXECUTIVE_INPUT_CLASS =
  'w-full h-10 px-3 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-700 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1F2B6D]/20 focus:border-[#1F2B6D] transition-colors'

export const EXECUTIVE_TEXTAREA_CLASS =
  'w-full p-3 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-700 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1F2B6D]/20 focus:border-[#1F2B6D] transition-colors'

export const EXECUTIVE_PRIMARY_BTN_CLASS =
  'bg-[#1F2B6D] hover:bg-[#182258] active:scale-[0.98] text-white px-4 py-2 rounded-[10px] text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 shadow-sm transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap'

export const EXECUTIVE_OUTLINE_BTN_CLASS =
  'px-3.5 py-2 rounded-[10px] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center justify-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 active:scale-[0.98] transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap'

export function formatExecutiveTimestamp(date: Date = new Date()): string {
  return (
    date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) +
    ', ' +
    date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
  )
}

export interface ExecutivePageHeaderProps {
  title: string
  description?: string
  backTo?: string
  onBack?: () => void
  backTitle?: string
  lastUpdated?: string
  onRefresh?: () => void
  isRefreshing?: boolean
  liveIndicator?: boolean
  badge?: React.ReactNode
  actions?: React.ReactNode
}

/**
 * Executive page header matching Pricing, Geographic, Driver, and Financial Operations consoles.
 */
export const ExecutivePageHeader: React.FC<ExecutivePageHeaderProps> = ({
  title,
  description,
  backTo,
  onBack,
  backTitle = 'Go back',
  lastUpdated,
  onRefresh,
  isRefreshing = false,
  liveIndicator = false,
  badge,
  actions,
}) => {
  const navigate = useNavigate()

  const handleBack = () => {
    if (onBack) onBack()
    else if (backTo) navigate(backTo)
  }

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 w-full min-w-0">
      <div className="flex items-center gap-3 min-w-0">
        {(backTo !== undefined || onBack !== undefined) && (
          <button
            type="button"
            onClick={handleBack}
            title={backTitle}
            aria-label={backTitle}
            className="p-2 border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition shadow-2xs cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4 text-[#1F2B6D] dark:text-white" />
          </button>
        )}
        <div className="min-w-0">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#1F2B6D] dark:text-white truncate">
              {title}
            </h1>
            {badge}
          </div>
          {description && (
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
              {description}
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2.5 sm:gap-3 flex-wrap shrink-0">
        {liveIndicator && (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60 shadow-2xs">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            Live
          </span>
        )}
        {lastUpdated && (
          <span className="text-xs text-slate-500 dark:text-slate-400 hidden sm:inline">
            Last updated {lastUpdated}
          </span>
        )}
        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            title="Refresh data"
            aria-label="Refresh data"
            className="p-2 border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition shadow-2xs cursor-pointer"
          >
            <RefreshCw
              className={cn(
                'w-4 h-4',
                isRefreshing && 'animate-spin text-[#1F2B6D] dark:text-blue-400',
              )}
            />
          </button>
        )}
        {actions}
      </div>
    </div>
  )
}

export default ExecutivePageHeader
