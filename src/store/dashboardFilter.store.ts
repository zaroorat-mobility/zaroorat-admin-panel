import { create } from 'zustand'
import type { SupportedLocale } from './i18n.store'

export type DateRangePreset = 'today' | '7d' | '30d' | 'custom'

export function getIstTodayKey(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}

export function shiftIstDateKey(dateKey: string, deltaDays: number): string {
  const base = new Date(`${dateKey}T12:00:00+05:30`)
  const shifted = new Date(base.getTime() + deltaDays * 24 * 60 * 60 * 1000)
  return getIstTodayKey(shifted)
}

export function formatShortDate(dateKey: string, locale: SupportedLocale = 'en'): string {
  const dt = new Date(`${dateKey}T12:00:00+05:30`)
  const intlLocale = locale === 'hi' ? 'hi-IN' : locale === 'ur' ? 'ur-PK' : 'en-US'
  return new Intl.DateTimeFormat(intlLocale, {
    timeZone: 'Asia/Kolkata',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(dt)
}

export function formatDateRangeDisplay(
  startDate: string,
  endDate: string,
  locale: SupportedLocale = 'en',
): string {
  if (startDate === endDate) {
    return formatShortDate(startDate, locale)
  }
  return `${formatShortDate(startDate, locale)} – ${formatShortDate(endDate, locale)}`
}

export interface DashboardFilterState {
  preset: DateRangePreset
  startDate: string
  endDate: string
  setPreset: (preset: Exclude<DateRangePreset, 'custom'>) => void
  setCustomRange: (startDate: string, endDate: string) => void
  reset: () => void
}

const initialToday = getIstTodayKey()

export const useDashboardFilterStore = create<DashboardFilterState>((set) => ({
  preset: 'today',
  startDate: initialToday,
  endDate: initialToday,
  setPreset: (preset) => {
    const today = getIstTodayKey()
    if (preset === 'today') {
      set({ preset, startDate: today, endDate: today })
    } else if (preset === '7d') {
      set({ preset, startDate: shiftIstDateKey(today, -6), endDate: today })
    } else {
      set({ preset, startDate: shiftIstDateKey(today, -29), endDate: today })
    }
  },
  setCustomRange: (startDate, endDate) => {
    if (!startDate || !endDate) return
    const ordered = startDate <= endDate ? [startDate, endDate] : [endDate, startDate]
    set({ preset: 'custom', startDate: ordered[0], endDate: ordered[1] })
  },
  reset: () => {
    const today = getIstTodayKey()
    set({ preset: 'today', startDate: today, endDate: today })
  },
}))
