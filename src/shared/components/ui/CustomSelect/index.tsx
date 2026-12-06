import { useState, useRef, useEffect, useLayoutEffect, useId, forwardRef } from 'react'
import { createPortal } from 'react-dom'
import { ChevronDown, Check } from 'lucide-react'
import { cn } from '@/shared/utils'

export interface CustomSelectOption {
  label: string
  value: string
  description?: string
}

export interface CustomSelectProps {
  label?: string
  options: CustomSelectOption[]
  value?: string
  onChange: (value: string) => void
  placeholder?: string
  disabled?: boolean
  error?: string
  className?: string
  id?: string
}

export const CustomSelect = forwardRef<HTMLDivElement, CustomSelectProps>(({
  label,
  options,
  value,
  onChange,
  placeholder = 'Select option...',
  disabled = false,
  error,
  className = '',
  id,
}, ref) => {
  const [isOpen, setIsOpen] = useState(false)
  const [coords, setCoords] = useState<{ top: number; left: number; width: number; openUp: boolean } | null>(null)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const generatedId = useId()
  const selectId = id || `select-${generatedId}`

  const updatePosition = () => {
    const trigger = triggerRef.current
    if (!trigger) return
    const rect = trigger.getBoundingClientRect()
    const spaceBelow = window.innerHeight - rect.bottom
    const openUp = spaceBelow < 220 && rect.top > spaceBelow
    setCoords({
      top: openUp ? rect.top - 4 : rect.bottom + 4,
      left: rect.left,
      width: rect.width,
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
      if (dropdownRef.current?.contains(target)) return
      if (menuRef.current?.contains(target)) return
      setIsOpen(false)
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

  const selectedOption = options.find((opt) => opt.value === value)

  const handleSelect = (option: CustomSelectOption) => {
    onChange(option.value)
    setIsOpen(false)
  }

  const menuContent = coords && (
    <div
      ref={menuRef}
      style={{
        position: 'fixed',
        top: coords.top,
        left: coords.left,
        width: coords.width,
        transform: coords.openUp ? 'translateY(-100%)' : undefined,
        zIndex: 9999,
      }}
      className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl max-h-60 overflow-y-auto py-1"
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => handleSelect(option)}
          className={cn(
            'w-full px-3 py-2 text-left text-xs sm:text-sm cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors flex items-start justify-between gap-2 text-slate-700 dark:text-slate-200',
            value === option.value
              ? 'bg-[#1F2B6D]/[0.07] text-[#1F2B6D] dark:bg-blue-500/15 dark:text-blue-400 font-semibold'
              : '',
          )}
        >
          <span className="min-w-0 flex-1">
            <span className="block truncate">{option.label}</span>
            {option.description && (
              <span className="block text-[11px] font-normal text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                {option.description}
              </span>
            )}
          </span>
          {value === option.value && (
            <Check className="h-4 w-4 text-[#1F2B6D] dark:text-blue-400 shrink-0 mt-0.5" />
          )}
        </button>
      ))}
    </div>
  )

  return (
    <div className={cn('w-full space-y-1.5 text-left relative', className)} ref={dropdownRef}>
      {label && (
        <label
          htmlFor={selectId}
          className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 uppercase tracking-wider"
        >
          {label}
        </label>
      )}
      <div className="relative" ref={ref} id={selectId}>
        <button
          ref={triggerRef}
          type="button"
          disabled={disabled}
          onClick={() => !disabled && setIsOpen((prev) => !prev)}
          className={cn(
            'flex h-10 w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 text-xs sm:text-sm text-slate-800 dark:text-slate-100 shadow-2xs transition-all focus:border-[#1F2B6D] dark:focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-[#1F2B6D]/15 disabled:cursor-not-allowed disabled:opacity-50 items-center justify-between cursor-pointer',
            error ? 'border-destructive focus:border-destructive focus:ring-destructive/15' : '',
            isOpen ? 'border-[#1F2B6D] ring-2 ring-[#1F2B6D]/15' : '',
          )}
        >
          {selectedOption ? (
            <span className="truncate text-slate-800 dark:text-slate-100 font-medium">
              {selectedOption.label}
            </span>
          ) : (
            <span className="text-slate-400 font-normal truncate">{placeholder}</span>
          )}
          <ChevronDown
            className={cn(
              'h-4 w-4 text-[#1F2B6D] dark:text-blue-400 transition-transform shrink-0',
              isOpen ? 'rotate-180' : '',
            )}
          />
        </button>

        {isOpen && coords && typeof document !== 'undefined' && createPortal(menuContent, document.body)}
      </div>

      {error && <p className="text-xs font-medium text-destructive mt-1">{error}</p>}
    </div>
  )
})

CustomSelect.displayName = 'CustomSelect'
export default CustomSelect
