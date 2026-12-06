import React from 'react'
import { ChevronDown, Search } from 'lucide-react'
import { DatePicker, type DatePickerProps } from '@/shared/components/ui/DatePicker'
import { cn } from '@/shared/utils'

export interface ExecutiveFilterBarProps {
  children: React.ReactNode
  onReset?: () => void
  hasActiveFilters?: boolean
  className?: string
}

/**
 * Filter card matching FareRulesListPage, InvoiceGenerationPage, and Financial lists.
 */
export const ExecutiveFilterBar: React.FC<ExecutiveFilterBarProps> = ({
  children,
  onReset,
  hasActiveFilters = false,
  className,
}) => {
  return (
    <div
      className={cn(
        'bg-white dark:bg-slate-900 rounded-xl border border-slate-200/90 dark:border-slate-800 p-4 sm:px-5 shadow-sm w-full min-w-0 text-left',
        className,
      )}
    >
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
        <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
          {children}
        </div>
        {hasActiveFilters && onReset && (
          <button
            type="button"
            onClick={onReset}
            className="h-9 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-[#1F2B6D] dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer shrink-0"
          >
            Reset
          </button>
        )}
      </div>
    </div>
  )
}

export interface ExecutiveFilterSelectProps {
  label?: string
  value: string
  onChange: (value: string) => void
  options: Array<{ value: string; label: string }>
  className?: string
}

const hasColSpanClass = (className?: string) =>
  /\b(?:sm:|md:|lg:|xl:)?col-span-/.test(className ?? '')

export const ExecutiveFilterSelect: React.FC<ExecutiveFilterSelectProps> = ({
  label,
  value,
  onChange,
  options,
  className,
}) => (
  <div className={cn(!hasColSpanClass(className) && 'lg:col-span-3', className)}>
    {label && (
      <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 mb-1">
        {label}
      </label>
    )}
    <div className="relative">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full h-9 text-xs font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg pl-3 pr-8 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#1F2B6D]/20 focus:border-[#1F2B6D] appearance-none shadow-2xs cursor-pointer"
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
    </div>
  </div>
)

export interface ExecutiveSearchInputProps {
  label?: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  className?: string
  inputClassName?: string
}

export const ExecutiveSearchInput: React.FC<ExecutiveSearchInputProps> = ({
  label,
  value,
  onChange,
  placeholder = 'Search...',
  className,
  inputClassName,
}) => (
  <div className={cn(!hasColSpanClass(className) && 'lg:col-span-5', className)}>
    {label && (
      <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 mb-1">
        {label}
      </label>
    )}
    <div className="relative">
      <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={cn(
          'w-full h-9 pl-9 pr-3 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1F2B6D]/20 focus:border-[#1F2B6D] shadow-2xs',
          inputClassName,
        )}
      />
    </div>
  </div>
)

export interface ExecutiveDateInputProps
  extends Omit<DatePickerProps, 'compact' | 'clearable'> {
  clearable?: boolean
}

export const ExecutiveDateInput: React.FC<ExecutiveDateInputProps> = ({
  className,
  clearable = true,
  ...props
}) => (
  <div className={cn(!hasColSpanClass(className) && 'lg:col-span-2', className)}>
    <DatePicker compact clearable={clearable} {...props} />
  </div>
)
