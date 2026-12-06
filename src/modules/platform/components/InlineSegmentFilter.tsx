import { cn } from '@/shared/utils'

export interface InlineSegmentOption<T extends string = string> {
  id: T
  label: string
  count?: number
  dotTone?: 'emerald' | 'amber' | 'rose' | 'blue'
}

interface InlineSegmentFilterProps<T extends string> {
  options: InlineSegmentOption<T>[]
  value: T
  onChange: (value: T) => void
  className?: string
}

const DOT_TONES: Record<NonNullable<InlineSegmentOption['dotTone']>, string> = {
  emerald: 'bg-emerald-500',
  amber: 'bg-amber-500',
  rose: 'bg-rose-500',
  blue: 'bg-blue-500',
}

/**
 * Compact segmented pill toggle for embedding inside SectionCard headers or filter bars
 * without stacking a second full-width PillTabs row beneath module navigation.
 */
export function InlineSegmentFilter<T extends string>({
  options,
  value,
  onChange,
  className,
}: InlineSegmentFilterProps<T>) {
  return (
    <div
      role="tablist"
      className={cn(
        'inline-flex flex-wrap items-center gap-1 rounded-xl border border-slate-200/90 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-800/80 p-1',
        className,
      )}
    >
      {options.map((option) => {
        const active = value === option.id
        return (
          <button
            key={option.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(option.id)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer whitespace-nowrap',
              active
                ? 'bg-[#1F2B6D] text-white shadow-2xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-[#1F2B6D] dark:hover:text-white hover:bg-white/70 dark:hover:bg-slate-700/60',
            )}
          >
            {option.dotTone && (
              <span
                className={cn(
                  'w-1.5 h-1.5 rounded-full shrink-0',
                  active ? 'bg-white/90' : DOT_TONES[option.dotTone],
                )}
              />
            )}
            <span>{option.label}</span>
            {option.count !== undefined && (
              <span
                className={cn(
                  'rounded-full px-1.5 py-0.25 text-[10px] font-extrabold leading-tight',
                  active
                    ? 'bg-white/20 text-white'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200/70 dark:border-slate-700',
                )}
              >
                {option.count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
