export type SettingSource = 'database' | 'default'

export type SettingField<T> = {
  value: T
  source: SettingSource
}

export type MaskedSecret = '********' | ''

export type FeatureFlagStatus = 'ON' | 'OFF' | 'PARTIAL'

export type MapProviderName = 'google'

export type PaymentGatewayName = 'mock' | 'razorpay' | 'stripe'

export type SmsProviderName = 'mock' | 'airtel'

export type PushProviderName = 'mock' | 'fcm'

export type EmailProviderName = 'smtp' | 'mock'

export type IntegrationKind = 'payment' | 'sms' | 'push' | 'email' | 'maps'

export type IntegrationHealthStatus = 'HEALTHY' | 'WARNING' | 'CRITICAL' | 'DOWN'

export type CanonicalHomeRideTileKey =
  | 'auto'
  | 'bike'
  | 'car'
  | 'outstation'
  | 'rentals'
  | 'scheduled'

export type HomeRideTileKey = CanonicalHomeRideTileKey | (string & {})

export interface HomeRideTileSetting {
  key: HomeRideTileKey
  label: string
  iconUrl: string
  enabled: boolean
  displayOrder: number
}

export interface GeneralSettings {
  platformName: SettingField<string>
  customerAppName?: SettingField<string>
  driverAppName?: SettingField<string>
  logoUrl: SettingField<string>
  customerLogoUrl?: SettingField<string>
  driverLogoUrl?: SettingField<string>
  homeRideTiles?: SettingField<HomeRideTileSetting[]>
  supportPhone: SettingField<string>
  supportEmail: SettingField<string>
  defaultLanguage: SettingField<string>
  timezone: SettingField<string>
  currency: SettingField<string>
}

export interface UpdateGeneralSettingsBody {
  platformName?: string
  customerAppName?: string
  driverAppName?: string
  logoUrl?: string
  customerLogoUrl?: string
  driverLogoUrl?: string
  homeRideTiles?: HomeRideTileSetting[]
  supportPhone?: string
  supportEmail?: string
  defaultLanguage?: string
  timezone?: string
  currency?: string
}

export interface RideSettings {
  requestExpiryMinutes: SettingField<number>
  dispatchTimeoutSeconds: SettingField<number>
  dispatchBatchSize: SettingField<number>
  searchRadiusMeters: SettingField<number>
  maxSearchRadiusMeters: SettingField<number>
  cancellationGraceMinutes: SettingField<number>
  defaultCancellationFee: SettingField<number>
  pickupGeofenceMeters?: SettingField<number>
  dropGeofenceMeters?: SettingField<number>
  arrivalMaxAccuracyMeters?: SettingField<number>
  arrivalRequiredFixes?: SettingField<number>
  dispatchMaxRounds?: SettingField<number>
  dispatchMaxAttemptedDrivers?: SettingField<number>
  commissionMinOnlineBalance?: SettingField<number>
  scheduledMinLeadMinutes?: SettingField<number>
  scheduledMaxAdvanceDays?: SettingField<number>
}

export interface UpdateRideSettingsBody {
  requestExpiryMinutes?: number
  dispatchTimeoutSeconds?: number
  dispatchBatchSize?: number
  searchRadiusMeters?: number
  maxSearchRadiusMeters?: number
  cancellationGraceMinutes?: number
  defaultCancellationFee?: number
  pickupGeofenceMeters?: number
  dropGeofenceMeters?: number
  arrivalMaxAccuracyMeters?: number
  arrivalRequiredFixes?: number
  dispatchMaxRounds?: number
  dispatchMaxAttemptedDrivers?: number
  commissionMinOnlineBalance?: number
  scheduledMinLeadMinutes?: number
  scheduledMaxAdvanceDays?: number
}

export interface OtpSettings {
  enabled: SettingField<boolean>
  codeLength: SettingField<number>
  ttlSeconds: SettingField<number>
  maxVerifyAttempts: SettingField<number>
  lockoutSeconds: SettingField<number>
  resendIntervalSeconds: SettingField<number>
}

export interface UpdateOtpSettingsBody {
  enabled?: boolean
  codeLength?: number
  ttlSeconds?: number
  maxVerifyAttempts?: number
  lockoutSeconds?: number
  resendIntervalSeconds?: number
}

export type ApplicationIdFormat = 'TIMESTAMP_RANDOM' | 'DATE_SEQUENCE' | 'PADDED_SEQUENCE'
export type ApplicationIdSeparator = '_' | '-' | ''

export interface OnboardingSettings {
  driverRequiredDocuments: SettingField<string[]>
  vehicleRequiredDocuments: SettingField<string[]>
  driverDocExpiryWarningDays: SettingField<number>
  requireApprovedDocuments: SettingField<boolean>
  applicationIdPrefix?: SettingField<string>
  applicationIdFormat?: SettingField<ApplicationIdFormat>
  applicationIdSeparator?: SettingField<ApplicationIdSeparator>
  applicationIdSequenceDigits?: SettingField<number>
  applicationIdSample?: SettingField<string>
  customerIdPrefix?: SettingField<string>
  customerIdFormat?: SettingField<ApplicationIdFormat>
  customerIdSeparator?: SettingField<ApplicationIdSeparator>
  customerIdSequenceDigits?: SettingField<number>
  customerIdSample?: SettingField<string>
}

export interface UpdateOnboardingSettingsBody {
  driverRequiredDocuments?: string[]
  vehicleRequiredDocuments?: string[]
  driverDocExpiryWarningDays?: number
  requireApprovedDocuments?: boolean
  applicationIdPrefix?: string
  applicationIdFormat?: ApplicationIdFormat
  applicationIdSeparator?: ApplicationIdSeparator
  applicationIdSequenceDigits?: number
  customerIdPrefix?: string
  customerIdFormat?: ApplicationIdFormat
  customerIdSeparator?: ApplicationIdSeparator
  customerIdSequenceDigits?: number
}

export interface FeatureFlag {
  id: string
  key: string
  name: string | null
  description: string | null
  status: FeatureFlagStatus
  rolloutPercentage: number
  isActive: boolean
}

export interface UpdateFeatureFlagItem {
  key: string
  status?: FeatureFlagStatus
  rolloutPercentage?: number
  isActive?: boolean
}

export interface UpdateFeatureFlagsBody {
  flags: UpdateFeatureFlagItem[]
}

export interface MaintenanceWindow {
  id: string
  title: string
  description: string | null
  affectedServices: string[]
  startsAt: string
  endsAt: string
  isActive: boolean
  createdAt: string
}

export interface MaintenanceSettings {
  enabled: boolean
  message: string
  allowAdminAccess: boolean
  activeWindow: MaintenanceWindow | null
  scheduled: MaintenanceWindow[]
}

export interface UpdateMaintenanceSettingsBody {
  enabled?: boolean
  message?: string
  allowAdminAccess?: boolean
  schedule?: {
    title: string
    description?: string
    startsAt: string
    endsAt: string
    affectedServices?: string[]
  }
}

export interface MapProviderConfigView {
  enabled: boolean
  configured: boolean
  clientSdkConfigured?: boolean
  baseUrl?: string
  capabilities?: string[]
}

export interface MapSettingsView {
  primaryProvider: MapProviderName
  version: number
  providers: {
    google: MapProviderConfigView
  }
}

export interface UpdateMapSettingsBody {
  primaryProvider: MapProviderName
  expectedVersion?: number
  providers?: {
    // `clientSdkKey` is the publishable browser key, not a server credential.
    // It is write-only here on purpose: the backend accepts it but never returns
    // it on `MapSettingsView`, so it has no place on that type.
    google?: { enabled?: boolean; apiKey?: string; clientSdkKey?: string; baseUrl?: string }
  }
}

export interface TestProviderHealthBody {
  providerName: MapProviderName
  apiKey?: string
  baseUrl?: string
}

export interface TestProviderHealthResult {
  ok: boolean
  providerName: string
  message: string
  responseTimeMs: number
}

export type PaymentEnvironment = 'sandbox' | 'live'

export interface PaymentProviderView {
  enabled: boolean
  environment: PaymentEnvironment
  configured: boolean
  webhookConfigured: boolean
}

export interface PaymentSettingsView {
  defaultCurrency: string
  version: number
  activeProvider: PaymentGatewayName
  defaultGateway?: PaymentGatewayName
  configured?: boolean
  webhookConfigured?: boolean
  providers?: {
    razorpay: PaymentProviderView & {
      keyId: MaskedSecret
      keySecret: MaskedSecret
      webhookSecret: MaskedSecret
      previousWebhookSecret?: MaskedSecret
      previousWebhookSecretExpiresAt?: string | null
    }
    stripe: PaymentProviderView & { secretKey: MaskedSecret; webhookSecret: MaskedSecret }
  }
  razorpay?: Partial<PaymentProviderView> & {
    keyId: MaskedSecret
    keySecret: MaskedSecret
    configured: boolean
    webhookSecret?: MaskedSecret
    previousWebhookSecret?: MaskedSecret
    previousWebhookSecretExpiresAt?: string | null
  }
  stripe?: Partial<PaymentProviderView> & { secretKey: MaskedSecret; configured: boolean; webhookSecret?: MaskedSecret }
  /** Company email sent with every driver payment ('' = not set) and the
   *  Driver App's method switches; UPI is always on, so it has none. */
  driverPayments?: DriverPaymentsSettings
}

export interface DriverPaymentsSettings {
  checkoutEmail: string
  methods: { netbanking: boolean; wallet: boolean; card: boolean }
  pilotDriverIds?: string[]
}

export interface UpdatePaymentSettingsBody {
  defaultCurrency?: string
  activeProvider?: PaymentGatewayName
  defaultGateway?: PaymentGatewayName
  providers?: {
    razorpay?: {
      enabled?: boolean
      environment?: PaymentEnvironment
      keyId?: string
      keySecret?: string
      webhookSecret?: string
      previousWebhookSecret?: string
      previousWebhookSecretExpiresAt?: string | null
    }
    stripe?: {
      enabled?: boolean
      environment?: PaymentEnvironment
      secretKey?: string
      webhookSecret?: string
    }
  }
  driverPayments?: Partial<DriverPaymentsSettings>
  expectedVersion?: number
  razorpayKeyId?: string
  razorpayKeySecret?: string
  stripeSecretKey?: string
  webhookSecret?: string
}


export interface SmsSettingsView {
  provider: SmsProviderName
  configured: boolean
  version: number
  airtel: {
    apiKey: MaskedSecret
    username: string
    password: MaskedSecret
    customerId: string
    senderId: string
    entityId: string
    otpTemplateId: string
    timeoutMs: number
    configured: boolean
  }
}

export interface UpdateSmsSettingsBody {
  provider?: SmsProviderName
  airtelApiKey?: string
  airtelUsername?: string
  airtelPassword?: string
  airtelCustomerId?: string
  airtelSenderId?: string
  airtelEntityId?: string
  airtelOtpTemplateId?: string
  timeoutMs?: number
  expectedVersion?: number
}

export interface PushSettingsView {
  provider: PushProviderName
  configured: boolean
  version: number
  fcm: { serverKey: MaskedSecret; configured: boolean }
}

export interface UpdatePushSettingsBody {
  provider?: PushProviderName
  fcmServerKey?: string
  expectedVersion?: number
}

export interface EmailSettingsView {
  provider: EmailProviderName
  configured: boolean
  version: number
  smtp: {
    host: string
    port: number
    user: string
    password: MaskedSecret
    fromAddress: string
    configured: boolean
  }
}

export interface UpdateEmailSettingsBody {
  provider?: EmailProviderName
  smtpHost?: string
  smtpPort?: number
  smtpUser?: string
  smtpPassword?: string
  fromAddress?: string
  expectedVersion?: number
}

export interface IntegrationTestInput {
  provider?: string
  testPhone?: string
  testEmail?: string
}

export interface IntegrationTestResult {
  ok: boolean
  integration: IntegrationKind
  provider: string
  message: string
  responseTimeMs: number
}

export interface IntegrationHealthSnapshot {
  integration: IntegrationKind
  provider: string
  status: IntegrationHealthStatus
  configured: boolean
  lastSuccessAt: string | null
  lastFailureAt: string | null
  recentFailureCount: number
  p95ResponseTimeMs: number | null
  message: string
  probedAt: string | null
}

export interface IntegrationsStatusView {
  overall: IntegrationHealthStatus
  integrations: IntegrationHealthSnapshot[]
}
