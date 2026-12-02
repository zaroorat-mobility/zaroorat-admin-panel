import { api as apiClient, API_ENDPOINTS } from '@/infrastructure/api';

export type MapProviderName = 'google';

export type MapCapability =
  | 'autocomplete'
  | 'place_details'
  | 'geocode'
  | 'reverse_geocode'
  | 'route'
  | 'route_matrix'
  | 'snap_to_road';

export interface MapProviderConfigView {
  enabled: boolean;
  configured: boolean;
  baseUrl?: string;
  capabilities: MapCapability[];
  lastHealthOk?: boolean;
  lastHealthAt?: string;
}

export interface MapSettingsView {
  primaryProvider: MapProviderName;
  version: number;
  providers: {
    google: MapProviderConfigView;
  };
}

export interface UpdateMapSettingsPayload {
  primaryProvider: MapProviderName;
  expectedVersion?: number;
  providers?: {
    google?: { apiKey?: string; clientSdkKey?: string; baseUrl?: string };
  };
}

export interface TestProviderHealthInput {
  providerName: MapProviderName;
  apiKey?: string;
  baseUrl?: string;
}

export interface TestProviderHealthResult {
  ok: boolean;
  providerName: string;
  message: string;
  responseTimeMs: number;
}

export const mapSettingsService = {
  async getMapSettings(): Promise<MapSettingsView> {
    const response = await apiClient.get<{ data: MapSettingsView }>(API_ENDPOINTS.settings.maps);
    return response.data.data;
  },

  async updateMapSettings(payload: UpdateMapSettingsPayload): Promise<MapSettingsView> {
    const response = await apiClient.put<{ data: MapSettingsView }>(
      API_ENDPOINTS.settings.maps,
      payload,
    );
    return response.data.data;
  },

  async testProviderHealth(input: TestProviderHealthInput): Promise<TestProviderHealthResult> {
    const response = await apiClient.post<{ data: TestProviderHealthResult }>(
      API_ENDPOINTS.settings.mapsTest,
      input,
    );
    return response.data.data;
  },
};
