interface FinanceServerPaginationProps {
  currentPage: number
  totalPages: number
  totalCount: number
  pageSize: number
  label: string
  onPageChange: (nextPage: number) => void
}

export function FinanceServerPagination({
  currentPage,
  totalPages,
  totalCount,
  pageSize,
  label,
  onPageChange,
}: FinanceServerPaginationProps) {
  if (totalCount === 0 && totalPages <= 1) return null

  const start = totalCount === 0 ? 0 : (currentPage - 1) * pageSize + 1
  const end = Math.min(totalCount, currentPage * pageSize)

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300">
      <span>
        Showing <strong className="text-slate-900 dark:text-white">{start}</strong>–
        <strong className="text-slate-900 dark:text-white">{end}</strong> of{' '}
        <strong className="text-slate-900 dark:text-white">{totalCount}</strong> {label}
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, currentPage - 1))}
          disabled={currentPage <= 1}
          className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold text-[#1F2B6D] dark:text-slate-200 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
        >
          Previous
        </button>
        <span className="font-mono text-[11px] font-semibold">
          Page {currentPage} of {Math.max(1, totalPages)}
        </span>
        <button
          type="button"
          onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
          disabled={currentPage >= totalPages}
          className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold text-[#1F2B6D] dark:text-slate-200 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
        >
          Next
        </button>
      </div>
    </div>
  )
}
