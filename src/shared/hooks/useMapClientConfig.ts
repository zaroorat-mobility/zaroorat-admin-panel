import { useQuery } from '@tanstack/react-query'
import { api, API_ENDPOINTS } from '@/infrastructure/api'
import { hasPermission } from '@/infrastructure/permissions'
import { useAuthStore } from '@/store/auth.store'
import type { MapClientConfig } from '@/shared/utils/map-tiles'

export const useMapClientConfig = () => {
  const user = useAuthStore((state) => state.user)
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)
  const canReadSettings = hasPermission(user, 'settings:read')
  const canReadOps = hasPermission(user, 'operations:read')
  const endpoint = canReadSettings
    ? API_ENDPOINTS.settings.mapsClientConfig
    : API_ENDPOINTS.dashboard.mapConfig

  return useQuery({
    queryKey:
      canReadSettings || !user
        ? (['settings', 'maps', 'client-config'] as const)
        : (['dashboard', 'map-config'] as const),
    queryFn: async (): Promise<MapClientConfig> => {
      const response = await api.get<{ data: MapClientConfig }>(endpoint)
      return response.data.data
    },
    enabled: (!user && !isAuthenticated) || canReadSettings || canReadOps,
    staleTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
    retry: (failureCount, error) => {
      const status = (error as { status?: number } | null)?.status
      if (status === 401 || status === 403) return false
      return failureCount < 1
    },
  })
}
