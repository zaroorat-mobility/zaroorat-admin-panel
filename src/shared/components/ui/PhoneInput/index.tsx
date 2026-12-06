import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  type Country,
  getCountries,
  getCountryCallingCode,
} from 'react-phone-number-input'
import en from 'react-phone-number-input/locale/en'
import * as Flags from 'country-flag-icons/react/3x2'
import 'react-phone-number-input/style.css'
import { ChevronDown, Search, X } from 'lucide-react'
import { cn } from '@/shared/utils'

export interface PhoneInputProps {
  label?: string
  name?: string
  value?: string
  onChange: (value: string | undefined) => void
  required?: boolean
  error?: string
  placeholder?: string
  disabled?: boolean
  defaultCountry?: Country
}

interface CountryOption {
  value: Country
  label: string
}

export const PhoneInput: React.FC<PhoneInputProps> = ({
  label,
  name,
  value,
  onChange,
  required = false,
  error,
  placeholder = 'Enter phone number',
  disabled = false,
  defaultCountry = 'IN' as Country,
}) => {
  const [country, setCountry] = useState<Country>(defaultCountry)
  const [isCountryOpen, setIsCountryOpen] = useState(false)
  const [countrySearch, setCountrySearch] = useState('')
  const [coords, setCoords] = useState<{ top: number; left: number; openUp: boolean } | null>(null)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (defaultCountry) setCountry(defaultCountry)
  }, [defaultCountry])

  const updatePosition = () => {
    const trigger = triggerRef.current
    if (!trigger) return
    const rect = trigger.getBoundingClientRect()
    const spaceBelow = window.innerHeight - rect.bottom
    const openUp = spaceBelow < 260 && rect.top > spaceBelow
    setCoords({
      top: openUp ? rect.top - 4 : rect.bottom + 4,
      left: rect.left,
      openUp,
    })
  }

  useLayoutEffect(() => {
    if (!isCountryOpen) {
      setCoords(null)
      return
    }
    updatePosition()
  }, [isCountryOpen])

  useEffect(() => {
    if (!isCountryOpen) return
    const handler = (e: MouseEvent) => {
      const target = e.target as Node
      if (dropdownRef.current?.contains(target)) return
      if (menuRef.current?.contains(target)) return
      setIsCountryOpen(false)
      setCountrySearch('')
    }
    const handleReposition = () => updatePosition()

    document.addEventListener('mousedown', handler)
    window.addEventListener('resize', handleReposition)
    window.addEventListener('scroll', handleReposition, true)
    return () => {
      document.removeEventListener('mousedown', handler)
      window.removeEventListener('resize', handleReposition)
      window.removeEventListener('scroll', handleReposition, true)
    }
  }, [isCountryOpen])

  const countryOptions = useMemo<CountryOption[]>(
    () =>
      getCountries().map((c) => ({
        value: c,
        label: `${(en as any)[c] || c} (+${getCountryCallingCode(c)})`,
      })),
    [],
  )

  const filteredCountryOptions = countryOptions.filter((o) =>
    o.label.toLowerCase().includes(countrySearch.toLowerCase()),
  )

  const FlagComponent = country && (Flags as any)[country] ? (Flags as any)[country] : null
  const selectedCountry = countryOptions.find((o) => o.value === country)

  const callingCode = getCountryCallingCode(country)
  const localDigits = (() => {
    if (!value) return ''
    const prefix = `+${callingCode}`
    if (value.startsWith(prefix)) return value.slice(prefix.length)
    return value.replace(/\D/g, '').slice(callingCode.length)
  })()

  const handleLocalChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const digits = e.target.value.replace(/\D/g, '').replace(/^0+/, '').slice(0, 10)
    onChange(digits ? `+${callingCode}${digits}` : undefined)
  }

  const menuContent = coords && (
    <div
      ref={menuRef}
      style={{
        position: 'fixed',
        top: coords.top,
        left: coords.left,
        width: 264,
        transform: coords.openUp ? 'translateY(-100%)' : undefined,
        zIndex: 9999,
      }}
      className="bg-white border border-slate-200 rounded-xl shadow-xl max-h-60 overflow-hidden flex flex-col dark:bg-slate-950 dark:border-slate-800"
    >
      <div className="p-2 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2">
        <Search className="h-3.5 w-3.5 text-[#1F2B6D] dark:text-blue-400 shrink-0" />
        <input
          type="text"
          autoFocus
          placeholder="Search country..."
          value={countrySearch}
          onChange={(e) => setCountrySearch(e.target.value)}
          className="w-full text-xs bg-transparent border-none outline-none text-slate-800 dark:text-slate-100 placeholder:text-slate-400 py-0.5"
        />
        {countrySearch && (
          <button
            type="button"
            onClick={() => setCountrySearch('')}
            aria-label="Clear search"
            className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded text-slate-400 cursor-pointer"
          >
            <X className="h-3 w-3" />
          </button>
        )}
      </div>
      <ul className="overflow-y-auto max-h-48 py-1">
        {filteredCountryOptions.length > 0 ? (
          filteredCountryOptions.map((option) => {
            const OptionFlag = (Flags as any)[option.value] ? (Flags as any)[option.value] : null
            return (
              <li
                key={option.value}
                className={cn(
                  'px-3 py-2 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-900 flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200',
                  country === option.value
                    ? 'bg-[#1F2B6D]/[0.07] text-[#1F2B6D] dark:bg-blue-500/15 dark:text-blue-400 font-semibold'
                    : '',
                )}
                onClick={() => {
                  setCountry(option.value)
                  setIsCountryOpen(false)
                  setCountrySearch('')
                  if (localDigits) {
                    onChange(`+${getCountryCallingCode(option.value)}${localDigits}`)
                  }
                }}
              >
                {OptionFlag && (
                  <OptionFlag className="w-5 h-3.5 object-cover rounded-sm border border-slate-100" />
                )}
                <span className="truncate">{option.label}</span>
              </li>
            )
          })
        ) : (
          <li className="px-3 py-3 text-xs text-center text-slate-400">No results found</li>
        )}
      </ul>
    </div>
  )

  return (
    <div className="flex flex-col gap-1.5 text-left w-full">
      {label && (
        <span className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 uppercase tracking-wider">
          {label} {required && <span className="text-rose-500 ml-0.5">*</span>}
        </span>
      )}

      <div className="flex items-stretch shadow-2xs rounded-xl">
        {/* Country selector */}
        <div className="relative" ref={dropdownRef}>
          <button
            ref={triggerRef}
            type="button"
            className="h-10 px-3 flex items-center gap-1.5 border border-slate-200 dark:border-slate-800 rounded-l-xl bg-white hover:border-[#1F2B6D] dark:hover:border-blue-400 transition-all dark:bg-slate-900 border-r-0 cursor-pointer disabled:opacity-50"
            onClick={() => !disabled && setIsCountryOpen((v) => !v)}
            disabled={disabled}
          >
            {FlagComponent ? (
              <FlagComponent
                title={selectedCountry?.label}
                className="w-5 h-3.5 object-cover rounded-sm border border-slate-100"
              />
            ) : (
              <span className="text-xs">{country}</span>
            )}
            <ChevronDown className="h-3.5 w-3.5 text-[#1F2B6D] dark:text-blue-400" />
          </button>

          {isCountryOpen && coords && typeof document !== 'undefined' && createPortal(menuContent, document.body)}
        </div>

        {/* Number input */}
        <div
          className={cn(
            'flex items-center flex-1 min-w-0 h-10 border border-slate-200 dark:border-slate-800 rounded-r-xl bg-white dark:bg-slate-900 focus-within:ring-2 focus-within:ring-[#1F2B6D]/15 focus-within:border-[#1F2B6D] dark:focus-within:border-blue-400 transition-all',
            error ? 'border-destructive focus-within:border-destructive focus-within:ring-destructive/15' : '',
          )}
        >
          <div className="pl-3 text-slate-500 dark:text-slate-400 font-semibold select-none text-xs shrink-0">
            +{callingCode}
          </div>
          <input
            id={name}
            type="text"
            inputMode="numeric"
            value={localDigits}
            onChange={handleLocalChange}
            disabled={disabled}
            placeholder={placeholder}
            maxLength={10}
            className="w-full h-9 px-2.5 bg-transparent border-none outline-none text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100 placeholder:text-slate-400 placeholder:font-normal focus:ring-0 focus:border-none"
          />
        </div>
      </div>

      {error && <p className="text-xs font-medium text-destructive mt-0.5">{error}</p>}
    </div>
  )
}

export default PhoneInput
