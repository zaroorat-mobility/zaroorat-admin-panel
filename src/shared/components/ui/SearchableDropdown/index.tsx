import React, { useState, useRef, useEffect, useLayoutEffect, useMemo } from 'react'
import { createPortal } from 'react-dom'
import { Search, ChevronDown, X, Check } from 'lucide-react'
import { cn } from '@/shared/utils'

export interface SearchableDropdownItem {
  id: string | number
  name: string
}

export interface SearchableDropdownProps {
  label?: string
  items: SearchableDropdownItem[]
  selectedId?: string | number
  selectedLabel?: string
  onSelect: (value: string | number) => void
  placeholder?: string
  disabled?: boolean
  error?: string
  className?: string
}

export const SearchableDropdown: React.FC<SearchableDropdownProps> = ({
  label,
  items,
  selectedId,
  selectedLabel,
  onSelect,
  placeholder = 'Select item...',
  disabled = false,
  error,
  className = '',
}) => {
  const [isOpen, setIsOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [highlightIndex, setHighlightIndex] = useState(0)
  const [coords, setCoords] = useState<{ top: number; left: number; width: number; openUp: boolean } | null>(null)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLUListElement>(null)

  const updatePosition = () => {
    const trigger = triggerRef.current
    if (!trigger) return
    const rect = trigger.getBoundingClientRect()
    const spaceBelow = window.innerHeight - rect.bottom
    const openUp = spaceBelow < 260 && rect.top > spaceBelow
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
      setSearch('')
      setHighlightIndex(0)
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

  const safeItems = useMemo(
    () =>
      items.filter(
        (item): item is SearchableDropdownItem =>
          item != null &&
          item.id != null &&
          item.id !== '' &&
          typeof item.name === 'string' &&
          item.name.length > 0,
      ),
    [items],
  )

  const filteredItems = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return safeItems
    return safeItems.filter((item) => item.name.toLowerCase().includes(query))
  }, [safeItems, search])

  useEffect(() => {
    setHighlightIndex(0)
  }, [search, isOpen])

  useEffect(() => {
    if (!isOpen || !listRef.current) return
    const active = listRef.current.children[highlightIndex] as HTMLElement | undefined
    active?.scrollIntoView({ block: 'nearest' })
  }, [highlightIndex, isOpen])

  const displayText = useMemo(() => {
    if (selectedLabel) return selectedLabel
    const found = safeItems.find((item) => item.id === selectedId)
    if (found) return found.name
    if (selectedId != null && selectedId !== '') return String(selectedId)
    return ''
  }, [safeItems, selectedId, selectedLabel])

  const handleSelectItem = (item: SearchableDropdownItem) => {
    onSelect(item.id)
    setIsOpen(false)
    setSearch('')
    setHighlightIndex(0)
  }

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      e.stopPropagation()
      const item = filteredItems[highlightIndex] ?? filteredItems[0]
      if (item) handleSelectItem(item)
      return
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (filteredItems.length === 0) return
      setHighlightIndex((index) => Math.min(index + 1, filteredItems.length - 1))
      return
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault()
      if (filteredItems.length === 0) return
      setHighlightIndex((index) => Math.max(index - 1, 0))
      return
    }

    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      setIsOpen(false)
      setSearch('')
      setHighlightIndex(0)
    }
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
      className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl max-h-60 overflow-hidden flex flex-col"
    >
      <div className="p-2 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2">
        <Search className="h-3.5 w-3.5 text-[#1F2B6D] dark:text-blue-400 shrink-0" />
        <input
          type="text"
          autoFocus
          placeholder="Search..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={handleSearchKeyDown}
          className="w-full text-xs sm:text-sm bg-transparent border-none outline-none text-slate-800 dark:text-slate-100 placeholder:text-slate-400 py-1"
        />
        {search && (
          <button
            type="button"
            onClick={() => setSearch('')}
            aria-label="Clear search"
            className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded text-slate-400 cursor-pointer"
          >
            <X className="h-3 w-3" />
          </button>
        )}
      </div>

      <ul ref={listRef} className="overflow-y-auto max-h-48 py-1">
        {filteredItems.length > 0 ? (
          filteredItems.map((item, index) => (
            <li
              key={String(item.id)}
              onClick={() => handleSelectItem(item)}
              onMouseEnter={() => setHighlightIndex(index)}
              className={cn(
                'px-3 py-2 text-xs sm:text-sm cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors flex items-center justify-between text-slate-700 dark:text-slate-200',
                selectedId === item.id
                  ? 'bg-[#1F2B6D]/[0.07] text-[#1F2B6D] dark:bg-blue-500/15 dark:text-blue-400 font-semibold'
                  : '',
                highlightIndex === index ? 'bg-slate-50 dark:bg-slate-900' : '',
              )}
            >
              <span>{item.name}</span>
              {selectedId === item.id && (
                <Check className="h-4 w-4 text-[#1F2B6D] dark:text-blue-400" />
              )}
            </li>
          ))
        ) : (
          <li className="px-3 py-4 text-xs text-center text-slate-400">No options found</li>
        )}
      </ul>
    </div>
  )

  return (
    <div className={cn('w-full space-y-1.5 text-left relative', className)} ref={dropdownRef}>
      {label && (
        <span className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 uppercase tracking-wider">
          {label}
        </span>
      )}
      <div className="relative">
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
          {displayText ? (
            <span className="truncate text-slate-800 dark:text-slate-100 font-medium">{displayText}</span>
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
}

export default SearchableDropdown
