import React from 'react'
import { cn } from '@/shared/utils'

export interface ExecutiveTabItem {
  id: string
  label: string
  count?: number
  icon?: React.ElementType
}

interface ExecutiveTabsProps {
  tabs: ExecutiveTabItem[]
  activeTab: string
  onChange: (tabId: string) => void
  className?: string
}

/**
 * Pill-style segmented tabs matching InvoiceGenerationPage and Financial lists.
 */
export const PillTabs: React.FC<ExecutiveTabsProps> = ({
  tabs,
  activeTab,
  onChange,
  className,
}) => {
  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)}>
      {tabs.map((tab) => {
        const Icon = tab.icon
        const active = activeTab === tab.id
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChange(tab.id)}
            className={cn(
              'inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-[13px] font-bold transition cursor-pointer whitespace-nowrap',
              active
                ? 'bg-[#1F2B6D] text-white shadow-sm'
                : 'bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800',
            )}
          >
            {Icon && <Icon className="w-4 h-4 shrink-0" />}
            <span>{tab.label}</span>
            {tab.count !== undefined && (
              <span
                className={cn(
                  'text-[11px] px-2 py-0.5 rounded-full font-bold',
                  active
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400',
                )}
              >
                {tab.count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

/**
 * Icon + underline navigation tabs matching DriverDetailsPage and detail pages.
 */
export const UnderlineTabs: React.FC<ExecutiveTabsProps> = ({
  tabs,
  activeTab,
  onChange,
  className,
}) => {
  return (
    <div
      className={cn(
        'flex items-center gap-1 overflow-x-auto pb-0 border-b border-slate-200 dark:border-slate-800 pt-1',
        className,
      )}
    >
      {tabs.map((tab) => {
        const Icon = tab.icon
        const isActive = activeTab === tab.id
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChange(tab.id)}
            className={cn(
              'flex items-center gap-2 py-2.5 px-4 text-[13px] font-bold transition-all relative border-b-2 whitespace-nowrap cursor-pointer',
              isActive
                ? 'border-[#1F2B6D] dark:border-blue-400 text-[#1F2B6D] dark:text-blue-400 bg-blue-50/50 dark:bg-blue-950/20 rounded-t-lg'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:border-slate-300',
            )}
          >
            {Icon && <Icon className="w-4 h-4 shrink-0" />}
            <span>{tab.label}</span>
            {tab.count !== undefined && (
              <span
                className={cn(
                  'text-[11px] px-2 py-0.5 rounded-full font-bold',
                  isActive
                    ? 'bg-[#1F2B6D] text-white dark:bg-blue-600'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400',
                )}
              >
                {tab.count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
