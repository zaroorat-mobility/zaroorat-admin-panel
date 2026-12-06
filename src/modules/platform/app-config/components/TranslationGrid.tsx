import React, { useMemo } from 'react'
import { SETTINGS_STUDIO_INPUT_CLASS } from '@/modules/platform/system-settings/components'

export interface TranslationGridProps {
  keys: string[]
  locales: string[]
  values: Record<string, Record<string, string>>
  onChange: (key: string, locale: string, value: string) => void
  search?: string
  missingOnly?: boolean
  disabled?: boolean
}

export const TranslationGrid: React.FC<TranslationGridProps> = ({
  keys,
  locales,
  values,
  onChange,
  search = '',
  missingOnly = false,
  disabled = false,
}) => {
  const filteredKeys = useMemo(() => {
    const q = search.trim().toLowerCase()
    return keys.filter((key) => {
      if (missingOnly) {
        const hasBlank = locales.some((locale) => !(values[key]?.[locale] ?? '').trim())
        if (!hasBlank) return false
      }
      if (!q) return true
      if (key.toLowerCase().includes(q)) return true
      return locales.some((locale) => (values[key]?.[locale] ?? '').toLowerCase().includes(q))
    })
  }, [keys, locales, search, missingOnly, values])

  if (filteredKeys.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/30 py-10 px-4 text-center text-xs text-slate-500 dark:text-slate-400">
        No translation keys match your filter.
      </div>
    )
  }

  return (
    <div className="max-h-[480px] overflow-auto rounded-xl border border-slate-200/90 dark:border-slate-700">
      <table className="min-w-full border-collapse text-left text-xs">
        <thead className="sticky top-0 z-20 bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700">
          <tr>
            <th className="sticky left-0 z-30 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-[11px] font-bold uppercase tracking-wider text-[#1F2B6D] dark:text-slate-200">
              Translation Key ({filteredKeys.length})
            </th>
            {locales.map((locale) => (
              <th
                key={locale}
                className="min-w-[200px] px-3 py-2.5 text-[11px] font-bold uppercase tracking-wider text-[#1F2B6D] dark:text-slate-200"
              >
                {locale}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-900">
          {filteredKeys.map((key) => (
            <tr key={key} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30 transition-colors">
              <td className="sticky left-0 z-10 bg-white dark:bg-slate-900 px-3.5 py-2 font-mono text-[11px] text-[#1F2B6D] dark:text-slate-200 border-r border-slate-100 dark:border-slate-800">
                {key}
              </td>
              {locales.map((locale) => (
                <td key={`${key}-${locale}`} className="px-2.5 py-1.5">
                  <input
                    value={values[key]?.[locale] ?? ''}
                    disabled={disabled}
                    onChange={(e) => onChange(key, locale, e.target.value)}
                    placeholder={`Enter ${locale} copy...`}
                    className={`${SETTINGS_STUDIO_INPUT_CLASS} h-9 text-xs disabled:opacity-50`}
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}