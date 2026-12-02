import {
  Activity,
  Bell,
  Car,
  Clock,
  CreditCard,
  FileWarning,
  Gauge,
  Globe,
  Languages,
  Layers,
  Lock,
  Mail,
  MapPin,
  MessageSquare,
  Palette,
  Plug,
  RefreshCw,
  Settings,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Type,
  UserCheck,
  Wrench,
  type LucideIcon,
} from 'lucide-react'

export type PlatformSectionId =
  | 'configuration'
  | 'app-config'
  | 'integrations'
  | 'maps'
  | 'monitoring'
  | 'security'
  | 'jobs'

export interface PlatformSectionNavItem {
  to: string
  label: string
  permission: string
  icon?: LucideIcon
  description?: string
}

export interface PlatformSection {
  id: PlatformSectionId
  label: string
  icon: LucideIcon
  permission: string
  defaultHref: string
  items: PlatformSectionNavItem[]
  isActive: (pathname: string) => boolean
  /** When true, content renders full-width without the in-page section nav. */
  hideSectionNav?: boolean
}

const configurationPaths = /^\/platform\/settings\/(general|ride|otp|onboarding|feature-flags|maintenance)(\/|$)/
const appConfigPaths = /^\/platform\/settings\/app-config(\/|$)/
const integrationsPaths = /^\/platform\/settings\/integrations(\/|$)/
const mapPaths = /^\/platform\/settings\/map(\/|$)/
const monitoringPaths = /^\/platform\/monitoring(\/|$)/
const securityPaths = /^\/platform\/security(\/|$)/
const jobsPaths = /^\/platform\/jobs(\/|$)/

export const platformSections: PlatformSection[] = [
  {
    id: 'configuration',
    label: 'Configuration',
    icon: SlidersHorizontal,
    permission: 'settings:read',
    defaultHref: '/platform/settings/general',
    isActive: (pathname) => configurationPaths.test(pathname),
    items: [
      { to: '/platform/settings/general', label: 'General', icon: Settings, permission: 'settings:read' },
      { to: '/platform/settings/ride', label: 'Ride', icon: Car, permission: 'settings:read' },
      { to: '/platform/settings/otp', label: 'OTP', icon: ShieldCheck, permission: 'settings:read' },
      { to: '/platform/settings/onboarding', label: 'Onboarding', icon: UserCheck, permission: 'settings:read' },
      { to: '/platform/settings/feature-flags', label: 'Feature Flags', icon: Layers, permission: 'settings:read' },
      { to: '/platform/settings/maintenance', label: 'Maintenance', icon: Wrench, permission: 'settings:read' },
    ],
  },
  {
    id: 'app-config',
    label: 'App Configuration',
    icon: Palette,
    permission: 'settings:read',
    defaultHref: '/platform/settings/app-config/theme',
    isActive: (pathname) => appConfigPaths.test(pathname),
    items: [
      {
        to: '/platform/settings/app-config/theme',
        label: 'Theme',
        icon: Palette,
        permission: 'settings:read',
        description: 'Edit brand, surface, and semantic color tokens per app and light/dark scheme.',
      },
      {
        to: '/platform/settings/app-config/components',
        label: 'Components',
        icon: SlidersHorizontal,
        permission: 'settings:read',
        description: 'Configure button variant styles stored with each theme bundle.',
      },
      {
        to: '/platform/settings/app-config/fonts',
        label: 'Fonts',
        icon: Type,
        permission: 'settings:read',
        description: 'Manage bundled, Google, and remote font families per client app.',
      },
      {
        to: '/platform/settings/app-config/locales',
        label: 'Locales',
        icon: Globe,
        permission: 'settings:read',
        description: 'Activate locales, RTL flags, and default language ordering.',
      },
      {
        to: '/platform/settings/app-config/translations',
        label: 'Translations',
        icon: Languages,
        permission: 'settings:read',
        description: 'Edit string keys across locales for driver, rider, and admin apps.',
      },
    ],
  },
  {
    id: 'integrations',
    label: 'Integrations',
    icon: Plug,
    permission: 'settings:read',
    defaultHref: '/platform/settings/integrations/overview',
    isActive: (pathname) => integrationsPaths.test(pathname),
    items: [
      { to: '/platform/settings/integrations/overview', label: 'Overview', icon: Plug, permission: 'settings:read' },
      { to: '/platform/settings/integrations/payment', label: 'Payment', icon: CreditCard, permission: 'settings:read' },
      { to: '/platform/settings/integrations/sms', label: 'SMS', icon: MessageSquare, permission: 'settings:read' },
      { to: '/platform/settings/integrations/push', label: 'Push', icon: Bell, permission: 'settings:read' },
      { to: '/platform/settings/integrations/email', label: 'Email', icon: Mail, permission: 'settings:read' },
    ],
  },
  {
    id: 'maps',
    label: 'Maps',
    icon: MapPin,
    permission: 'settings:read',
    defaultHref: '/platform/settings/map',
    isActive: (pathname) => mapPaths.test(pathname),
    hideSectionNav: true,
    items: [
      { to: '/platform/settings/map', label: 'Map Providers', icon: MapPin, permission: 'settings:read' },
    ],
  },
  {
    id: 'monitoring',
    label: 'Monitoring',
    icon: Activity,
    permission: 'monitoring:read',
    defaultHref: '/platform/monitoring/health',
    isActive: (pathname) => monitoringPaths.test(pathname),
    items: [
      {
        to: '/platform/monitoring/health',
        label: 'Health',
        icon: Activity,
        permission: 'monitoring:read',
        description: 'Live readiness checks across API, database, Redis, workers, queues, payment, and map providers.',
      },
      {
        to: '/platform/monitoring/performance',
        label: 'Performance',
        icon: Gauge,
        permission: 'monitoring:read',
        description: 'HTTP throughput, error rates, queue backlog, outbox status, and process resource usage.',
      },
      {
        to: '/platform/monitoring/errors',
        label: 'Errors',
        icon: FileWarning,
        permission: 'monitoring:read',
        description: 'Recent application errors from outbox failures and runtime error tracking.',
      },
      {
        to: '/platform/monitoring/alerts',
        label: 'Alerts',
        icon: Bell,
        permission: 'monitoring:read',
        description: 'Derived alerts from health checks, queue backlogs, outbox status, and API error rates.',
      },
    ],
  },
  {
    id: 'security',
    label: 'Security',
    icon: Shield,
    permission: 'security:read',
    defaultHref: '/platform/security/sessions',
    isActive: (pathname) => securityPaths.test(pathname),
    items: [
      {
        to: '/platform/security/sessions',
        label: 'Sessions',
        icon: ShieldCheck,
        permission: 'security:read',
        description: 'Monitor and revoke admin panel login sessions across staff accounts.',
      },
      {
        to: '/platform/security/login-history',
        label: 'Login History',
        icon: Clock,
        permission: 'security:read',
        description: 'Historical record of admin panel authentication events.',
      },
      {
        to: '/platform/security/events',
        label: 'Security Events',
        icon: Layers,
        permission: 'security:read',
        description: 'Audit trail of security-related admin actions and authentication events.',
      },
      {
        to: '/platform/security/policy',
        label: 'Access Policy',
        icon: Lock,
        permission: 'security:read',
        description: 'Configure session limits, MFA requirements, and access controls for the admin panel.',
      },
    ],
  },
  {
    id: 'jobs',
    label: 'Jobs & Queues',
    icon: RefreshCw,
    permission: 'jobs:read',
    defaultHref: '/platform/jobs',
    isActive: (pathname) => jobsPaths.test(pathname),
    hideSectionNav: true,
    items: [
      { to: '/platform/jobs', label: 'Queue Overview', icon: RefreshCw, permission: 'jobs:read' },
    ],
  },
]

export function getActivePlatformSection(pathname: string): PlatformSection | undefined {
  return platformSections.find((section) => section.isActive(pathname))
}

export function shouldShowSectionNav(section: PlatformSection, visibleItemCount: number): boolean {
  if (section.hideSectionNav || visibleItemCount <= 1) return false
  return true
}

export function isPlatformNavItemActive(pathname: string, to: string): boolean {
  if (pathname === to) return true
  if (to === '/platform/jobs') return pathname.startsWith('/platform/jobs/')
  return pathname.startsWith(`${to}/`)
}

const sectionTitles: Partial<Record<PlatformSectionId, string>> = {
  configuration: 'Platform Settings',
}

const sectionDescriptions: Record<PlatformSectionId, string> = {
  configuration: "Configure your platform's core behaviour, app identity, and appearance.",
  'app-config': 'Remote theme tokens, fonts, locales, and translations for driver, rider, and admin apps.',
  integrations: 'Payment, SMS, push, and email provider configuration.',
  maps: 'Map provider keys, routing, and geocoding settings.',
  monitoring: 'System health, performance metrics, errors, and alerts.',
  security: 'Sessions, login history, security events, and access policy.',
  jobs: 'BullMQ queue backlogs, scheduled jobs, and worker pipeline health.',
}

export function getActivePlatformNavItem(
  pathname: string,
  section?: PlatformSection,
): PlatformSectionNavItem | undefined {
  if (!section) return undefined
  return section.items.find((item) => isPlatformNavItemActive(pathname, item.to))
}

export function getPlatformPageMeta(
  pathname: string,
  section: PlatformSection | undefined,
  showSectionNav: boolean,
): { title: string; description: string } {
  const queueMatch = pathname.match(/^\/platform\/jobs\/queues\/([^/]+)/)
  if (queueMatch) {
    return {
      title: `Queue: ${queueMatch[1]}`,
      description: 'Browse jobs by status, inspect payloads, and retry or remove failed jobs.',
    }
  }

  if (!section) {
    return {
      title: 'Platform Settings',
      description: 'System configuration, integrations, monitoring, security, and background jobs.',
    }
  }

  const activeItem = getActivePlatformNavItem(pathname, section)
  const title = sectionTitles[section.id] ?? section.label

  if (showSectionNav && activeItem?.description) {
    return {
      title,
      description: activeItem.description,
    }
  }

  return {
    title,
    description: sectionDescriptions[section.id] ?? '',
  }
}
