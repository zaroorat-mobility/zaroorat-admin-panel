import React from 'react'
import { AlertCircle } from 'lucide-react'
import { cn } from '@/shared/utils'

export interface ExecutiveTimelineItem {
  title: string
  timestamp?: string
  actor?: string
  description?: string
  icon: React.ReactNode
  nodeBgClass?: string
}

interface ExecutiveTimelineProps {
  items: ExecutiveTimelineItem[]
  emptyText?: string
}

/**
 * Vertical ring-node timeline matching DriverDetailsPage and Financial Operations timelines.
 */
export const ExecutiveTimeline: React.FC<ExecutiveTimelineProps> = ({
  items,
  emptyText = 'No timeline events recorded yet.',
}) => {
  if (!items.length) {
    return (
      <div className="flex items-center justify-center gap-2 py-8 text-xs text-slate-400 dark:text-slate-500">
        <AlertCircle className="w-4 h-4" />
        <span>{emptyText}</span>
      </div>
    )
  }

  return (
    <div className="relative space-y-5 before:absolute before:left-4 before:top-3 before:bottom-3 before:w-0.5 before:bg-slate-200 dark:before:bg-slate-800 text-left">
      {items.map((item, idx) => (
        <div key={idx} className="relative flex items-start gap-3.5">
          <div
            className={cn(
              'w-8 h-8 rounded-full flex items-center justify-center shrink-0 z-10 ring-4 ring-white dark:ring-slate-900 shadow-2xs',
              item.nodeBgClass || 'bg-slate-100 dark:bg-slate-800 text-[#1F2B6D] dark:text-blue-400',
            )}
          >
            {item.icon}
          </div>

          <div className="flex-1 min-w-0 bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 rounded-xl p-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <p className="text-[13px] font-bold text-[#1F2B6D] dark:text-white leading-tight">
                {item.title}
              </p>
              {item.timestamp && (
                <span className="text-[11px] font-mono text-slate-400 dark:text-slate-500 whitespace-nowrap">
                  {item.timestamp}
                </span>
              )}
            </div>
            {item.actor && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                By <span className="font-semibold text-slate-700 dark:text-slate-200">{item.actor}</span>
              </p>
            )}
            {item.description && (
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
                {item.description}
              </p>
            )}
          </div>
        </div>
      ))}
    </div>
  )
}

export default ExecutiveTimeline
