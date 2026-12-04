import type { OverviewDateFilterParams } from '../types'

export type OverviewDatePreset = 'all_time' | 'today' | 'last_7_days' | 'last_30_days' | 'custom'

export interface ResolvedOverviewDateRange extends OverviewDateFilterParams {
  label: string
}

const IST_OFFSET_MS = 330 * 60 * 1000

export function getIstTodayYmd(now: Date = new Date()): string {
  const ist = new Date(now.getTime() + IST_OFFSET_MS)
  const y = ist.getUTCFullYear()
  const m = String(ist.getUTCMonth() + 1).padStart(2, '0')
  const d = String(ist.getUTCDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function shiftYmd(ymd: string, deltaDays: number): string {
  const [y, m, d] = ymd.split('-').map((n) => Number.parseInt(n, 10))
  const utc = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + deltaDays))
  return utc.toISOString().slice(0, 10)
}

export function resolveOverviewDateRange(
  preset: OverviewDatePreset,
  customStartDate?: string,
  customEndDate?: string,
  now: Date = new Date(),
): ResolvedOverviewDateRange {
  const today = getIstTodayYmd(now)

  if (preset === 'today') {
    return { startDate: today, endDate: today, label: 'Today' }
  }
  if (preset === 'last_7_days') {
    return { startDate: shiftYmd(today, -6), endDate: today, label: 'Last 7 days' }
  }
  if (preset === 'last_30_days') {
    return { startDate: shiftYmd(today, -29), endDate: today, label: 'Last 30 days' }
  }
  if (preset === 'custom') {
    const start = customStartDate?.trim() || undefined
    const end = customEndDate?.trim() || undefined
    if (start && end && start > end) {
      return { startDate: end, endDate: start, label: `${end} – ${start}` }
    }
    const label =
      start && end
        ? `${start} – ${end}`
        : start
          ? `From ${start}`
          : end
            ? `Until ${end}`
            : 'Custom range'
    return {
      ...(start ? { startDate: start } : {}),
      ...(end ? { endDate: end } : {}),
      label,
    }
  }

  return { label: 'All time' }
}
