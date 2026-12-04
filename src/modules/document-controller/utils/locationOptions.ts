import { STATE_OFFICIAL_DISTRICTS } from '@/modules/geographic-management/services/officialDistrictsData'

export interface LocationOption {
  value: string
  label: string
}

/**
 * Combines live Geographic Management cities/districts, Zaroorat's served J&K district list,
 * and any cities present on document compliance records into a sorted, case-insensitively
 * deduplicated list for the Location filter.
 */
export function buildServedLocationOptions(
  citiesFromApi?: Array<{ name?: string | null; isActive?: boolean }>,
  recordCities?: Array<string | null | undefined>,
  fallbackDistricts: Array<{ name: string }> = STATE_OFFICIAL_DISTRICTS.JK ?? [],
): LocationOption[] {
  const seen = new Map<string, string>()

  const register = (raw?: string | null) => {
    const trimmed = typeof raw === 'string' ? raw.trim() : ''
    if (!trimmed || trimmed === '—' || trimmed === '-' || trimmed.toLowerCase() === 'unknown') {
      return
    }
    const key = trimmed.toLowerCase()
    if (!seen.has(key)) {
      seen.set(key, trimmed)
    }
  }

  for (const city of citiesFromApi ?? []) {
    if (city.isActive === false) continue
    register(city.name)
  }
  for (const district of fallbackDistricts) {
    register(district.name)
  }
  for (const city of recordCities ?? []) {
    register(city)
  }

  const sorted = Array.from(seen.values()).sort((a, b) => a.localeCompare(b))
  return [
    { value: 'all', label: 'All Locations' },
    ...sorted.map((name) => ({ value: name, label: name })),
  ]
}
