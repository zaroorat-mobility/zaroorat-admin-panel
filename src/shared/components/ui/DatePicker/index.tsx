import { useState, useRef, useEffect, useLayoutEffect, forwardRef, useMemo, useId } from 'react'
import { createPortal } from 'react-dom'
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from 'lucide-react'
import { cn } from '@/shared/utils'

export interface DatePickerProps {
  label?: string
  value?: string
  onChange: (value: string) => void
  error?: string
  placeholder?: string
  disabled?: boolean
  compact?: boolean
  clearable?: boolean
  className?: string
  id?: string
  iconPosition?: 'left' | 'right'
}

type ViewMode = 'days' | 'months' | 'years'

function parseDateValue(val?: string): Date | null {
  if (!val) return null
  const ymdMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(val.trim())
  if (ymdMatch) {
    const y = Number(ymdMatch[1])
    const m = Number(ymdMatch[2]) - 1
    const d = Number(ymdMatch[3])
    const parsed = new Date(y, m, d)
    if (!Number.isNaN(parsed.getTime())) return parsed
  }
  const parsed = new Date(val)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

const POPOVER_WIDTH = 288
const POPOVER_ESTIMATED_HEIGHT = 310
const POPOVER_GAP = 6

export const DatePicker = forwardRef<HTMLDivElement, DatePickerProps>(({
  label,
  value = '',
  onChange,
  placeholder = 'Select date...',
  disabled = false,
  compact = false,
  clearable = true,
  error,
  className = '',
  id,
  iconPosition = 'right',
}, ref) => {
  const generatedId = useId()
  const dateId = id || generatedId

  const [isOpen, setIsOpen] = useState(false)
  const [viewMode, setViewMode] = useState<ViewMode>('days')
  const [coords, setCoords] = useState<{ top: number; left: number; openUp: boolean } | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)

  const parsedValue = useMemo(() => parseDateValue(value), [value])
  const initialDate = parsedValue ?? new Date()

  const [currentYear, setCurrentYear] = useState(initialDate.getFullYear())
  const [currentMonth, setCurrentMonth] = useState(initialDate.getMonth())
  const [decadeStartYear, setDecadeStartYear] = useState(
    Math.floor(initialDate.getFullYear() / 15) * 15,
  )

  const updatePosition = () => {
    const trigger = triggerRef.current
    if (!trigger) return
    const rect = trigger.getBoundingClientRect()
    const spaceBelow = window.innerHeight - rect.bottom
    const openUp = spaceBelow < POPOVER_ESTIMATED_HEIGHT + POPOVER_GAP && rect.top > spaceBelow
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - POPOVER_WIDTH - 8))
    setCoords({
      top: openUp ? rect.top - POPOVER_GAP : rect.bottom + POPOVER_GAP,
      left,
      openUp,
    })
  }

  useLayoutEffect(() => {
    if (!isOpen) {
      setCoords(null)
      return
    }
    updatePosition()
  }, [isOpen])

  useEffect(() => {
    if (!isOpen) return

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node
      if (containerRef.current?.contains(target)) return
      if (popoverRef.current?.contains(target)) return
      setIsOpen(false)
      setViewMode('days')
    }

    const handleReposition = () => updatePosition()

    document.addEventListener('mousedown', handleClickOutside)
    window.addEventListener('resize', handleReposition)
    window.addEventListener('scroll', handleReposition, true)

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      window.removeEventListener('resize', handleReposition)
      window.removeEventListener('scroll', handleReposition, true)
    }
  }, [isOpen])

  useEffect(() => {
    if (parsedValue) {
      setCurrentYear(parsedValue.getFullYear())
      setCurrentMonth(parsedValue.getMonth())
      setDecadeStartYear(Math.floor(parsedValue.getFullYear() / 15) * 15)
    }
  }, [parsedValue])

  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ]

  const fullMonths = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ]

  const getDaysInMonth = (year: number, month: number) => new Date(year, month + 1, 0).getDate()
  const getFirstDayOfMonth = (year: number, month: number) => new Date(year, month, 1).getDay()

  const handlePrev = () => {
    if (viewMode === 'days') {
      if (currentMonth === 0) {
        setCurrentMonth(11)
        setCurrentYear((prev) => prev - 1)
      } else {
        setCurrentMonth((prev) => prev - 1)
      }
    } else if (viewMode === 'years') {
      setDecadeStartYear((prev) => prev - 15)
    }
  }

  const handleNext = () => {
    if (viewMode === 'days') {
      if (currentMonth === 11) {
        setCurrentMonth(0)
        setCurrentYear((prev) => prev + 1)
      } else {
        setCurrentMonth((prev) => prev + 1)
      }
    } else if (viewMode === 'years') {
      setDecadeStartYear((prev) => prev + 15)
    }
  }

  const handleSelectYear = (year: number) => {
    setCurrentYear(year)
    setViewMode('months')
  }

  const handleSelectMonth = (monthIndex: number) => {
    setCurrentMonth(monthIndex)
    setViewMode('days')
  }

  const handleSelectDay = (day: number) => {
    const monthStr = String(currentMonth + 1).padStart(2, '0')
    const dayStr = String(day).padStart(2, '0')
    onChange(`${currentYear}-${monthStr}-${dayStr}`)
    setIsOpen(false)
    setViewMode('days')
  }

  const yearsGrid = useMemo(() => {
    const list: number[] = []
    for (let i = 0; i < 15; i++) {
      list.push(decadeStartYear + i)
    }
    return list
  }, [decadeStartYear])

  const daysInMonth = getDaysInMonth(currentYear, currentMonth)
  const firstDayIndex = getFirstDayOfMonth(currentYear, currentMonth)
  const blanks = Array(firstDayIndex).fill(null)
  const dayNumbers = Array.from({ length: daysInMonth }, (_, i) => i + 1)

  const displayValue = useMemo(() => {
    if (!parsedValue) return ''
    return parsedValue.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })
  }, [parsedValue])

  const showClear = clearable && Boolean(value) && !disabled

  const calendarContent = (
    <div
      ref={popoverRef}
      style={
        coords
          ? {
              position: 'fixed',
              top: coords.top,
              left: coords.left,
              width: POPOVER_WIDTH,
              transform: coords.openUp ? 'translateY(-100%)' : undefined,
              zIndex: 9999,
            }
          : undefined
      }
      className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl p-4 animate-in fade-in duration-100"
    >
      <div className="flex items-center justify-between mb-3.5 gap-2">
        <button
          type="button"
          onClick={handlePrev}
          disabled={viewMode === 'months'}
          className="h-7 w-7 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-center hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
        >
          <ChevronLeft className="h-4 w-4 text-slate-500" />
        </button>

        <button
          type="button"
          onClick={() => setViewMode((prev) => (prev === 'days' ? 'years' : 'days'))}
          className="text-xs font-bold text-[#1F2B6D] dark:text-slate-200 hover:bg-[#1F2B6D]/[0.06] dark:hover:bg-slate-800 transition-colors px-2.5 py-1 rounded-lg cursor-pointer"
        >
          {viewMode === 'days' && `${fullMonths[currentMonth]} ${currentYear}`}
          {viewMode === 'months' && `${currentYear} (Select Month)`}
          {viewMode === 'years' && `${decadeStartYear} - ${decadeStartYear + 14}`}
        </button>

        <button
          type="button"
          onClick={handleNext}
          disabled={viewMode === 'months'}
          className="h-7 w-7 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-center hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
        >
          <ChevronRight className="h-4 w-4 text-slate-500" />
        </button>
      </div>

      {viewMode === 'days' && (
        <>
          <div className="grid grid-cols-7 gap-y-1 text-center mb-1">
            {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((wd, i) => (
              <span key={i} className="text-[10px] uppercase font-bold text-slate-400">
                {wd}
              </span>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-y-1 text-center">
            {blanks.map((_, idx) => (
              <div key={`blank-${idx}`} className="h-8" />
            ))}
            {dayNumbers.map((day) => {
              const isSelected =
                parsedValue &&
                parsedValue.getDate() === day &&
                parsedValue.getMonth() === currentMonth &&
                parsedValue.getFullYear() === currentYear

              return (
                <button
                  key={`day-${day}`}
                  type="button"
                  onClick={() => handleSelectDay(day)}
                  className={cn(
                    'h-8 w-8 rounded-lg text-xs font-semibold flex items-center justify-center mx-auto transition-colors cursor-pointer',
                    isSelected
                      ? 'bg-[#1F2B6D] text-white hover:bg-[#182258]'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800',
                  )}
                >
                  {day}
                </button>
              )
            })}
          </div>
        </>
      )}

      {viewMode === 'months' && (
        <div className="grid grid-cols-3 gap-2 text-center py-2">
          {months.map((m, index) => {
            const isSelected = currentMonth === index
            return (
              <button
                key={m}
                type="button"
                onClick={() => handleSelectMonth(index)}
                className={cn(
                  'py-2.5 rounded-lg text-xs font-semibold transition-all cursor-pointer',
                  isSelected
                    ? 'bg-[#1F2B6D] text-white hover:bg-[#182258]'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800',
                )}
              >
                {m}
              </button>
            )
          })}
        </div>
      )}

      {viewMode === 'years' && (
        <div className="grid grid-cols-3 gap-2 text-center py-2">
          {yearsGrid.map((y) => {
            const isSelected = currentYear === y
            return (
              <button
                key={y}
                type="button"
                onClick={() => handleSelectYear(y)}
                className={cn(
                  'py-2.5 rounded-lg text-xs font-semibold transition-all cursor-pointer',
                  isSelected
                    ? 'bg-[#1F2B6D] text-white hover:bg-[#182258]'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800',
                )}
              >
                {y}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )

  return (
    <div
      className={cn('w-full text-left relative', compact ? 'space-y-1' : 'space-y-1.5', className)}
      ref={containerRef}
    >
      {label && (
        <label
          htmlFor={dateId}
          className={cn(
            'block',
            compact
              ? 'text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300'
              : 'text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 uppercase tracking-wider',
          )}
        >
          {label}
        </label>
      )}
      <div className="relative flex items-center" ref={ref} id={dateId}>
        <button
          ref={triggerRef}
          type="button"
          disabled={disabled}
          onClick={() => !disabled && setIsOpen((prev) => !prev)}
          className={cn(
            'flex w-full items-center border transition-all focus:outline-none disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer',
            compact
              ? 'h-9 rounded-lg border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-xs font-semibold shadow-2xs focus:border-[#1F2B6D] focus:ring-2 focus:ring-[#1F2B6D]/20'
              : 'h-10 rounded-xl border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 text-xs sm:text-sm font-semibold shadow-2xs focus:border-[#1F2B6D] focus:ring-2 focus:ring-[#1F2B6D]/15',
            iconPosition === 'left' ? 'gap-2' : 'justify-between gap-2',
            showClear && iconPosition === 'right' ? 'pr-12' : showClear ? 'pr-7' : '',
            error ? 'border-destructive focus:border-destructive focus:ring-destructive/10' : '',
            isOpen ? 'border-[#1F2B6D] ring-2 ring-[#1F2B6D]/20' : '',
          )}
        >
          {iconPosition === 'left' && (
            <CalendarIcon className="h-3.5 w-3.5 text-[#1F2B6D] dark:text-blue-400 pointer-events-none shrink-0" />
          )}
          {displayValue ? (
            <span
              className={cn(
                'truncate text-slate-800 dark:text-slate-200 font-semibold',
                compact ? 'text-xs' : 'text-xs sm:text-sm',
              )}
            >
              {displayValue}
            </span>
          ) : (
            <span className={cn('text-slate-400 truncate', compact ? 'text-xs font-medium' : 'text-xs sm:text-sm')}>
              {placeholder}
            </span>
          )}
          {iconPosition === 'right' && !showClear && (
            <CalendarIcon className="h-3.5 w-3.5 text-[#1F2B6D] dark:text-blue-400 pointer-events-none shrink-0" />
          )}
        </button>

        {showClear && (
          <div
            className={cn(
              'absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1',
            )}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onChange('')
              }}
              aria-label="Clear date"
              title="Clear date"
              className="p-0.5 rounded text-slate-400 hover:text-[#1F2B6D] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-700 transition cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
            {iconPosition === 'right' && (
              <CalendarIcon className="h-3.5 w-3.5 text-[#1F2B6D] dark:text-blue-400 pointer-events-none shrink-0" />
            )}
          </div>
        )}

        {isOpen && coords && typeof document !== 'undefined' && createPortal(calendarContent, document.body)}
      </div>

      {error && <p className="text-xs font-medium text-destructive mt-1">{error}</p>}
    </div>
  )
})

DatePicker.displayName = 'DatePicker'
export default DatePicker
