import React, { useMemo, useState } from 'react'
import { Braces, Check, Copy } from 'lucide-react'
import { cn } from '@/shared/utils'

interface JsonPayloadViewerProps {
  title: string
  data: unknown
  emptyMessage?: string
  maxHeightClass?: string
  className?: string
}

/**
 * Light-surface JSON inspector matching Platform Studio cards (no dark/black terminal block).
 */
export const JsonPayloadViewer: React.FC<JsonPayloadViewerProps> = ({
  title,
  data,
  emptyMessage = 'No payload data recorded.',
  maxHeightClass = 'max-h-60',
  className,
}) => {
  const [copied, setCopied] = useState(false)

  const formatted = useMemo(() => {
    if (data == null) return null
    try {
      return JSON.stringify(data, null, 2)
    } catch {
      return String(data)
    }
  }, [data])

  const fieldCount = useMemo(() => {
    if (!data || typeof data !== 'object' || Array.isArray(data)) return null
    return Object.keys(data as Record<string, unknown>).length
  }, [data])

  const handleCopy = async () => {
    if (!formatted || typeof navigator === 'undefined' || !navigator.clipboard) return
    try {
      await navigator.clipboard.writeText(formatted)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      // Clipboard write may be blocked in restricted browser contexts.
    }
  }

  return (
    <div
      className={cn(
        'rounded-xl border border-slate-200/90 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/50 overflow-hidden',
        className,
      )}
    >
      <div className="px-3.5 py-2 border-b border-slate-200/80 dark:border-slate-700 bg-white/90 dark:bg-slate-900/70 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Braces className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400 shrink-0" />
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#1F2B6D] dark:text-slate-200 truncate">
            {title}
          </span>
          {fieldCount !== null && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
              {fieldCount} {fieldCount === 1 ? 'field' : 'fields'}
            </span>
          )}
        </div>

        {formatted !== null && (
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] font-semibold text-slate-600 dark:text-slate-200 hover:text-[#1F2B6D] dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-700 transition cursor-pointer shrink-0"
          >
            {copied ? (
              <>
                <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                <span className="text-emerald-700 dark:text-emerald-400">Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3 h-3" />
                <span>Copy JSON</span>
              </>
            )}
          </button>
        )}
      </div>

      {formatted === null ? (
        <p className="p-3.5 text-xs text-slate-500 dark:text-slate-400">{emptyMessage}</p>
      ) : (
        <pre
          className={cn(
            'p-4 text-[11px] leading-relaxed font-mono text-slate-800 dark:text-slate-100 overflow-x-auto overflow-y-auto',
            maxHeightClass,
          )}
        >
          {formatted}
        </pre>
      )}
    </div>
  )
}
