import React, { useMemo, useState } from 'react'
import { Check, Search, X } from 'lucide-react'
import { cn } from '@/shared/utils'

export type MultiCheckOption = {
  value: string
  label: string
  hint?: string
}

type MultiCheckPickerProps = {
  label: string
  options: MultiCheckOption[]
  value: string[]
  onChange: (next: string[]) => void
  placeholder?: string
  emptyHint?: string
  className?: string
}

export const MultiCheckPicker: React.FC<MultiCheckPickerProps> = ({
  label,
  options,
  value,
  onChange,
  placeholder = 'Search…',
  emptyHint = 'None selected = applies to all',
  className,
}) => {
  const [query, setQuery] = useState('')
  const selected = new Set(value)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return options
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        o.value.toLowerCase().includes(q) ||
        (o.hint?.toLowerCase().includes(q) ?? false),
    )
  }, [options, query])

  const toggle = (id: string) => {
    if (selected.has(id)) onChange(value.filter((v) => v !== id))
    else onChange([...value, id])
  }

  const selectAllFiltered = () => {
    const next = new Set(value)
    for (const o of filtered) next.add(o.value)
    onChange(Array.from(next))
  }

  const clearAll = () => onChange([])

  const selectedOptions = options.filter((o) => selected.has(o.value))

  return (
    <div className={cn('space-y-2 text-xs', className)}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold text-[#1F2B6D] dark:text-slate-200">{label}</span>
        <div className="flex items-center gap-2 text-[11px]">
          <button
            type="button"
            className="font-semibold text-[#1F2B6D] dark:text-blue-400 hover:underline disabled:opacity-40 cursor-pointer"
            disabled={filtered.length === 0}
            onClick={selectAllFiltered}
          >
            Select {query.trim() ? 'filtered' : 'all'}
          </button>
          <span className="text-slate-300 dark:text-slate-700">·</span>
          <button
            type="button"
            className="text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 hover:underline disabled:opacity-40 cursor-pointer"
            disabled={value.length === 0}
            onClick={clearAll}
          >
            Clear
          </button>
        </div>
      </div>

      {selectedOptions.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {selectedOptions.map((o) => (
            <button
              key={o.value}
              type="button"
              onClick={() => toggle(o.value)}
              className="inline-flex items-center gap-1 rounded-full bg-[#1F2B6D]/10 text-[#1F2B6D] dark:bg-blue-950/60 dark:text-blue-300 px-2.5 py-0.5 text-[11px] font-semibold hover:bg-[#1F2B6D]/15 cursor-pointer"
              title="Remove"
            >
              <span>{o.label}</span>
              <X className="h-3 w-3 opacity-70" />
            </button>
          ))}
        </div>
      ) : (
        <p className="text-[11px] text-slate-400">{emptyHint}</p>
      )}

      <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900 overflow-hidden">
        <div className="flex items-center gap-2 px-3 py-2 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800">
          <Search className="h-3.5 w-3.5 text-slate-400 shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={placeholder}
            className="w-full bg-transparent text-xs font-medium text-slate-800 dark:text-slate-100 outline-none placeholder:text-slate-400"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>

        <ul className="max-h-44 overflow-y-auto py-1">
          {filtered.length === 0 ? (
            <li className="px-3 py-4 text-xs text-center text-slate-400">No matching options</li>
          ) : (
            filtered.map((o) => {
              const checked = selected.has(o.value)
              return (
                <li key={o.value}>
                  <button
                    type="button"
                    onClick={() => toggle(o.value)}
                    className={cn(
                      'w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-white dark:hover:bg-slate-800 transition-colors cursor-pointer',
                      checked && 'bg-[#1F2B6D]/5 dark:bg-blue-950/30',
                    )}
                  >
                    <span
                      className={cn(
                        'flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors',
                        checked
                          ? 'border-[#1F2B6D] bg-[#1F2B6D] text-white'
                          : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900',
                      )}
                    >
                      {checked ? <Check className="h-3 w-3" /> : null}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                        {o.label}
                      </span>
                      {o.hint ? (
                        <span className="block text-[10.5px] text-slate-500 dark:text-slate-400 truncate">
                          {o.hint}
                        </span>
                      ) : null}
                    </span>
                  </button>
                </li>
              )
            })
          )}
        </ul>
      </div>

      <p className="text-[11px] text-slate-500">
        {value.length} selected{options.length ? ` of ${options.length}` : ''}
      </p>
    </div>
  )
}
