import React from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { EXECUTIVE_OUTLINE_BTN_CLASS } from '@/shared/components/executive'

interface PlatformPaginationFooterProps {
  page: number
  totalPages: number
  totalItems: number
  itemLabel?: string
  isFetching?: boolean
  onPrevious: () => void
  onNext: () => void
}

/**
 * Standardized executive table pagination footer used across Security and Operational lists.
 */
export const PlatformPaginationFooter: React.FC<PlatformPaginationFooterProps> = ({
  page,
  totalPages,
  totalItems,
  itemLabel = 'records',
  isFetching = false,
  onPrevious,
  onNext,
}) => (
  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 w-full">
    <span className="text-xs text-slate-500 dark:text-slate-400">
      Page <strong className="text-[#1F2B6D] dark:text-white">{page}</strong> of{' '}
      <strong className="text-slate-700 dark:text-slate-200">{Math.max(1, totalPages)}</strong> ·{' '}
      {totalItems.toLocaleString('en-IN')} total {itemLabel}
    </span>
    <div className="flex items-center gap-2">
      <button
        type="button"
        disabled={page <= 1 || isFetching}
        onClick={onPrevious}
        className={EXECUTIVE_OUTLINE_BTN_CLASS}
      >
        <ChevronLeft className="w-3.5 h-3.5" />
        <span>Previous</span>
      </button>
      <button
        type="button"
        disabled={page >= totalPages || isFetching}
        onClick={onNext}
        className={EXECUTIVE_OUTLINE_BTN_CLASS}
      >
        <span>Next</span>
        <ChevronRight className="w-3.5 h-3.5" />
      </button>
    </div>
  </div>
)
