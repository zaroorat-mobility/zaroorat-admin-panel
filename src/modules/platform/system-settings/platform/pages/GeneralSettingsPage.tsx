import React, { useCallback, useMemo, useState } from 'react'
import { Car, Eye, Globe, Mail, Pencil, Phone, Sparkles, User } from 'lucide-react'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { SuccessModal } from '@/shared/components/SuccessModal'
import { Button } from '@/shared/components/ui/Button'
import { SectionCard, StatusPill } from '@/shared/components/executive'
import { hasPermission } from '@/infrastructure/permissions'
import { useAuthStore } from '@/store/auth.store'
import { usePlatformPageActions } from '@/modules/platform/layout/platform-page-context'
import {
  AppLauncherBadge,
  AppMobilePreview,
  GeneralBrandingModal,
  GeneralPlatformModal,
  GeneralSupportModal,
  SETTINGS_STUDIO_GRID_CLASS,
  SettingSourceBadge,
  SettingsError,
  SettingsLoading,
  SettingsSectionRail,
  type AppTarget,
  type SettingsSectionRailItem,
} from '@/modules/platform/system-settings/components'
import {
  useGeneralSettings,
  usePaymentSettings,
  useUpdateGeneralSettings,
} from '@/modules/platform/system-settings/hooks'
import type {
  GeneralBrandingFormValues,
  GeneralPlatformFormValues,
  GeneralSupportFormValues,
} from '@/modules/platform/system-settings/schemas'
import {
  buildBrandingTableRows,
  buildGeneralBrandingUpdatePayload,
  buildGeneralSupportUpdatePayload,
  buildSupportTableRows,
  resolveBrandingAppNames,
  type BrandingAppRow,
  type BrandingAppTarget,
  type SupportChannelTarget,
  type SupportContactRow,
} from '@/modules/platform/system-settings/services/general-branding.service'
import type { SettingSource } from '@/modules/platform/system-settings/types'

type GeneralSection = 'brand' | 'support' | 'regional'

const VALID_GENERAL_SECTIONS: ReadonlySet<GeneralSection> = new Set([
  'brand',
  'support',
  'regional',
])

export function resolveInitialGeneralSection(search?: string): GeneralSection {
  const query = search ?? (typeof window !== 'undefined' ? window.location.search : '')
  if (!query) return 'brand'
  const candidate = new URLSearchParams(query).get('section')
  if (candidate && VALID_GENERAL_SECTIONS.has(candidate as GeneralSection)) {
    return candidate as GeneralSection
  }
  return 'brand'
}

interface PlatformRegionalRow {
  id: 'platformName' | 'defaultLanguage' | 'timezone' | 'currency'
  label: string
  subtitle: string
  value: string
  source: SettingSource
}

export const GeneralSettingsPage: React.FC = () => {
  const { user } = useAuthStore()
  const canWrite = hasPermission(user, 'settings:write')
  const { data, isLoading, isError } = useGeneralSettings()
  const { data: paymentData } = usePaymentSettings()
  const { mutateAsync: saveAsync, isPending } = useUpdateGeneralSettings()

  const [activeSection, setActiveSection] = useState<GeneralSection>(() =>
    resolveInitialGeneralSection(),
  )
  const [previewTarget, setPreviewTarget] = useState<AppTarget>('customer')
  const [brandingModalOpen, setBrandingModalOpen] = useState(false)
  const [brandingFocusApp, setBrandingFocusApp] = useState<BrandingAppTarget | null>(null)
  const [supportModalOpen, setSupportModalOpen] = useState(false)
  const [supportFocusChannel, setSupportFocusChannel] = useState<SupportChannelTarget | null>(null)
  const [regionalModalOpen, setRegionalModalOpen] = useState(false)
  const [successNotice, setSuccessNotice] = useState<{ title: string; message: string } | null>(null)

  const savedRegional = useMemo<GeneralPlatformFormValues>(() => {
    if (!data) {
      return {
        platformName: 'Zaroorat',
        defaultLanguage: 'en',
        timezone: 'Asia/Kolkata',
        currency: 'INR',
      }
    }
    return {
      platformName: data.platformName.value,
      defaultLanguage: data.defaultLanguage.value,
      timezone: data.timezone.value,
      currency: data.currency.value,
    }
  }, [data])

  const regionalRows = useMemo<PlatformRegionalRow[]>(() => {
    if (!data) return []
    return [
      {
        id: 'platformName',
        label: 'Platform Name',
        subtitle: 'Primary brand identifier across admin & transactional messages',
        value: data.platformName.value,
        source: data.platformName.source,
      },
      {
        id: 'defaultLanguage',
        label: 'Default Language',
        subtitle: 'Fallback ISO locale code when user locale is unset',
        value: data.defaultLanguage.value,
        source: data.defaultLanguage.source,
      },
      {
        id: 'timezone',
        label: 'Platform Timezone',
        subtitle: 'Canonical IANA timezone for schedules & operational cutoffs',
        value: data.timezone.value,
        source: data.timezone.source,
      },
      {
        id: 'currency',
        label: 'Billing Currency',
        subtitle: 'ISO-4217 currency code for fares, payouts, and receipts',
        value: data.currency.value,
        source: data.currency.source,
      },
    ]
  }, [data])

  const savedBranding = useMemo<GeneralBrandingFormValues>(() => {
    if (!data) {
      return {
        customerAppName: 'Zaroorat Mobility',
        customerLogoUrl: '',
        driverAppName: 'Zaroorat Partner',
        driverLogoUrl: '',
      }
    }
    const { customerAppName, driverAppName } = resolveBrandingAppNames(data)
    return {
      customerAppName,
      customerLogoUrl: data.customerLogoUrl?.value || '',
      driverAppName,
      driverLogoUrl: data.driverLogoUrl?.value || '',
    }
  }, [data])

  const savedSupport = useMemo<GeneralSupportFormValues>(() => {
    if (!data) {
      return { supportPhone: '', supportEmail: '' }
    }
    return {
      supportPhone: data.supportPhone.value,
      supportEmail: data.supportEmail.value,
    }
  }, [data])

  const effectiveCustomerLogo = savedBranding.customerLogoUrl || data?.logoUrl.value || ''
  const effectiveDriverLogo = savedBranding.driverLogoUrl || data?.logoUrl.value || ''
  const activeCurrency = paymentData?.defaultCurrency || data?.currency.value || 'INR'

  const brandingRows = useMemo(() => (data ? buildBrandingTableRows(data) : []), [data])
  const supportRows = useMemo(() => (data ? buildSupportTableRows(data) : []), [data])

  const openBrandingModal = useCallback((focusApp: BrandingAppTarget | null = null) => {
    setBrandingFocusApp(focusApp)
    setBrandingModalOpen(true)
  }, [])

  const openSupportModal = useCallback((focusChannel: SupportChannelTarget | null = null) => {
    setSupportFocusChannel(focusChannel)
    setSupportModalOpen(true)
  }, [])

  const headerActions = useMemo(() => {
    if (isLoading || isError || !data) {
      return null
    }

    if (activeSection === 'brand') {
      return (
        <Button
          type="button"
          variant="primary"
          size="sm"
          disabled={!canWrite}
          onClick={() => openBrandingModal(null)}
          icon={<Pencil className="w-3.5 h-3.5" />}
        >
          Edit Branding
        </Button>
      )
    }

    if (activeSection === 'regional') {
      return (
        <Button
          type="button"
          variant="primary"
          size="sm"
          disabled={!canWrite}
          onClick={() => setRegionalModalOpen(true)}
          icon={<Pencil className="w-3.5 h-3.5" />}
        >
          Edit Platform Defaults
        </Button>
      )
    }

    return (
      <Button
        type="button"
        variant="primary"
        size="sm"
        disabled={!canWrite}
        onClick={() => openSupportModal(null)}
        icon={<Pencil className="w-3.5 h-3.5" />}
      >
        Edit Contact Info
      </Button>
    )
  }, [activeSection, canWrite, data, isError, isLoading, openBrandingModal, openSupportModal])

  usePlatformPageActions(headerActions)

  const handleSaveRegional = async (values: GeneralPlatformFormValues) => {
    await saveAsync({
      platformName: values.platformName,
      defaultLanguage: values.defaultLanguage,
      timezone: values.timezone,
      currency: values.currency,
    })
    setRegionalModalOpen(false)
    setSuccessNotice({
      title: 'Platform Defaults Saved',
      message: 'Platform name, language, timezone, and currency settings have been updated.',
    })
  }

  const handleSaveBranding = async (
    values: GeneralBrandingFormValues,
    submittedApp?: BrandingAppTarget,
  ) => {
    await saveAsync(buildGeneralBrandingUpdatePayload(values))
    if (submittedApp || brandingFocusApp) {
      setPreviewTarget(submittedApp ?? brandingFocusApp!)
    }
    setBrandingModalOpen(false)
    setBrandingFocusApp(null)
    setSuccessNotice({
      title: 'Branding Settings Saved',
      message: 'App display names and launcher logos have been updated.',
    })
  }

  const handleSaveSupport = async (values: GeneralSupportFormValues) => {
    await saveAsync(buildGeneralSupportUpdatePayload(values))
    setSupportModalOpen(false)
    setSupportFocusChannel(null)
    setSuccessNotice({
      title: 'Support Contact Saved',
      message: 'Support hotline and email desk details have been updated.',
    })
  }

  const brandingColumns: DataTableColumn<BrandingAppRow>[] = useMemo(
    () => [
      {
        key: 'appLabel',
        label: 'App',
        align: 'left',
        render: (_val: string, row) => (
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-[#1F2B6D]/[0.07] dark:bg-slate-800 text-[#1F2B6D] dark:text-blue-400 flex items-center justify-center shrink-0">
              {row.id === 'customer' ? (
                <User className="w-3.5 h-3.5" />
              ) : (
                <Car className="w-3.5 h-3.5" />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#1F2B6D] dark:text-white truncate">
                {row.appLabel}
              </p>
              <p className="text-[10.5px] text-slate-500 dark:text-slate-400 truncate">
                {row.appSubtitle}
              </p>
            </div>
          </div>
        ),
      },
      {
        key: 'displayName',
        label: 'Logo & Name',
        align: 'left',
        render: (_val: string, row) => {
          const effectiveIcon = row.logoUrl || row.fallbackLogoUrl
          const initial = row.displayName.charAt(0).toUpperCase() || 'Z'
          return (
            <div className="flex items-center gap-2.5 min-w-0">
              <AppLauncherBadge
                title={row.displayName}
                logoUrl={effectiveIcon}
                bgColor={row.brandBgColor}
                fallbackInitial={initial}
              />
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                  {row.displayName}
                </p>
                <p className="text-[10.5px] text-slate-500 dark:text-slate-400 truncate">
                  {row.logoUrl ? 'Custom uploaded icon' : 'Default app icon'}
                </p>
              </div>
            </div>
          )
        },
      },
      {
        key: 'source',
        label: 'Source',
        align: 'center',
        render: (val: BrandingAppRow['source']) => <SettingSourceBadge source={val} />,
      },
      {
        key: 'id',
        label: 'Actions',
        align: 'right',
        render: (_val: string, row) => {
          const isPreviewing = previewTarget === row.id
          return (
            <div
              className="inline-flex items-center justify-end gap-1.5"
              onClick={(e) => e.stopPropagation()}
            >
              <Button
                type="button"
                variant={isPreviewing ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setPreviewTarget(row.id)}
                icon={<Eye className="w-3.5 h-3.5" />}
              >
                {isPreviewing ? 'Previewing' : 'Preview'}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!canWrite}
                onClick={() => openBrandingModal(row.id)}
                icon={<Pencil className="w-3.5 h-3.5" />}
              >
                Edit
              </Button>
            </div>
          )
        },
      },
    ],
    [canWrite, openBrandingModal, previewTarget],
  )

  const supportColumns: DataTableColumn<SupportContactRow>[] = useMemo(
    () => [
      {
        key: 'channelLabel',
        label: 'Channel',
        align: 'left',
        render: (_val: string, row) => (
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-[#1F2B6D]/[0.07] dark:bg-slate-800 text-[#1F2B6D] dark:text-blue-400 flex items-center justify-center shrink-0">
              {row.id === 'phone' ? (
                <Phone className="w-3.5 h-3.5" />
              ) : (
                <Mail className="w-3.5 h-3.5" />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#1F2B6D] dark:text-white truncate">
                {row.channelLabel}
              </p>
              <p className="text-[10.5px] text-slate-500 dark:text-slate-400 truncate">
                {row.channelSubtitle}
              </p>
            </div>
          </div>
        ),
      },
      {
        key: 'value',
        label: 'Contact Value',
        align: 'left',
        render: (val: string, row) => (
          <span
            className={`text-xs ${
              row.id === 'phone' ? 'font-mono font-bold' : 'font-semibold'
            } ${val ? 'text-slate-900 dark:text-white' : 'text-slate-400 italic'}`}
          >
            {val || row.placeholder}
          </span>
        ),
      },
      {
        key: 'source',
        label: 'Source',
        align: 'center',
        render: (val: SupportContactRow['source']) => <SettingSourceBadge source={val} />,
      },
      {
        key: 'id',
        label: 'Actions',
        align: 'right',
        render: (_val: string, row) => (
          <div
            className="inline-flex items-center justify-end gap-1.5"
            onClick={(e) => e.stopPropagation()}
          >
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!canWrite}
              onClick={() => openSupportModal(row.id)}
              icon={<Pencil className="w-3.5 h-3.5" />}
            >
              Edit
            </Button>
          </div>
        ),
      },
    ],
    [canWrite, openSupportModal],
  )

  const regionalColumns: DataTableColumn<PlatformRegionalRow>[] = useMemo(
    () => [
      {
        key: 'label',
        label: 'Setting',
        align: 'left',
        render: (_val: string, row) => (
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#1F2B6D] dark:text-white truncate">{row.label}</p>
            <p className="text-[10.5px] text-slate-500 dark:text-slate-400 truncate">
              {row.subtitle}
            </p>
          </div>
        ),
      },
      {
        key: 'value',
        label: 'Active Value',
        align: 'left',
        render: (val: string) => (
          <span className="text-xs font-mono font-bold text-slate-900 dark:text-white">{val}</span>
        ),
      },
      {
        key: 'source',
        label: 'Source',
        align: 'center',
        render: (val: PlatformRegionalRow['source']) => <SettingSourceBadge source={val} />,
      },
      {
        key: 'id',
        label: 'Actions',
        align: 'right',
        render: () => (
          <div
            className="inline-flex items-center justify-end gap-1.5"
            onClick={(e) => e.stopPropagation()}
          >
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!canWrite}
              onClick={() => setRegionalModalOpen(true)}
              icon={<Pencil className="w-3.5 h-3.5" />}
            >
              Edit
            </Button>
          </div>
        ),
      },
    ],
    [canWrite],
  )

  if (isLoading) return <SettingsLoading />
  if (isError || !data) return <SettingsError />

  const leftNavItems: SettingsSectionRailItem<GeneralSection>[] = [
    {
      id: 'brand',
      label: 'Brand & Identity',
      icon: Sparkles,
      count: brandingRows.length,
    },
    {
      id: 'support',
      label: 'Contact & Support',
      icon: Phone,
      count: supportRows.length,
    },
    {
      id: 'regional',
      label: 'Platform & Regional',
      icon: Globe,
      count: regionalRows.length,
    },
  ]

  const centerMeta: Record<
    GeneralSection,
    { title: string; subtitle: string; icon: React.ReactNode; badgeLabel: string }
  > = {
    brand: {
      title: 'Brand & App Identity',
      subtitle:
        'Configure app display names and launcher logos for Customer and Driver apps.',
      icon: <Sparkles className="w-4 h-4" />,
      badgeLabel: `${brandingRows.length} Apps`,
    },
    support: {
      title: 'Contact & Support Hotlines',
      subtitle:
        'Configure customer and driver helpdesk contact details via popup and verify them in the table.',
      icon: <Phone className="w-4 h-4" />,
      badgeLabel: `${supportRows.length} Channels`,
    },
    regional: {
      title: 'Platform & Regional Defaults',
      subtitle:
        'Configure canonical platform name, default locale, timezone, and currency persisted in system_settings.',
      icon: <Globe className="w-4 h-4" />,
      badgeLabel: `${regionalRows.length} Keys`,
    },
  }

  const currentMeta = centerMeta[activeSection]
  const configuredSupportCount = [savedSupport.supportPhone, savedSupport.supportEmail].filter(
    (v) => v.trim().length > 0,
  ).length

  return (
    <>
      <div className={SETTINGS_STUDIO_GRID_CLASS}>
        {/* Column 1: Inner Vertical Sub-Section Rail */}
        <SettingsSectionRail
          items={leftNavItems}
          activeId={activeSection}
          onSelect={(sec) => setActiveSection(sec)}
        />

        {/* Column 2: Main Configuration SectionCard */}
        <div className="min-w-0 space-y-4">
          <SectionCard
            title={currentMeta.title}
            subtitle={currentMeta.subtitle}
            icon={currentMeta.icon}
            hideDividers
            className="rounded-2xl"
            bodyClassName="p-0"
            headerRight={
              <StatusPill label={currentMeta.badgeLabel} tone="blue" showDot={false} />
            }
          >
            {activeSection === 'brand' ? (
              <div className="pt-2">
                <DataTable
                  columns={brandingColumns}
                  data={brandingRows}
                  rowIdKey="id"
                  hideToolbar
                  hidePagination
                  compact
                  onRowClick={(row) => setPreviewTarget(row.id)}
                  className="border-0 rounded-none shadow-none"
                />
              </div>
            ) : activeSection === 'regional' ? (
              <div className="pt-2">
                <DataTable
                  columns={regionalColumns}
                  data={regionalRows}
                  rowIdKey="id"
                  hideToolbar
                  hidePagination
                  compact
                  className="border-0 rounded-none shadow-none"
                />
              </div>
            ) : (
              <div>
                <div className="px-5 pt-3 pb-4">
                  <div className="rounded-xl border border-blue-100/80 dark:border-slate-800 bg-blue-50/50 dark:bg-blue-950/30 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Support Coverage
                      </span>
                      <span className="text-xs font-bold text-[#1F2B6D] dark:text-white">
                        {configuredSupportCount} of {supportRows.length} channels configured
                      </span>
                    </div>

                    <StatusPill
                      label={configuredSupportCount === supportRows.length ? 'Ready' : 'Partial'}
                      tone={configuredSupportCount === supportRows.length ? 'emerald' : 'amber'}
                      showDot={false}
                    />
                  </div>
                </div>

                <DataTable
                  columns={supportColumns}
                  data={supportRows}
                  rowIdKey="id"
                  hideToolbar
                  hidePagination
                  compact
                  className="border-0 rounded-none shadow-none"
                />
              </div>
            )}
          </SectionCard>
        </div>

        {/* Column 3: Sticky Right Interactive Preview Card */}
        <div className="lg:sticky lg:top-4">
          <AppMobilePreview
            platformName={data.platformName.value}
            customerAppName={savedBranding.customerAppName}
            driverAppName={savedBranding.driverAppName}
            customerLogoUrl={effectiveCustomerLogo}
            driverLogoUrl={effectiveDriverLogo}
            supportPhone={savedSupport.supportPhone}
            supportEmail={savedSupport.supportEmail}
            currency={activeCurrency}
            initialMode="ios-home"
            compact
            targetApp={previewTarget}
            onTargetAppChange={setPreviewTarget}
          />
        </div>
      </div>

      <GeneralBrandingModal
        isOpen={brandingModalOpen}
        initialValues={savedBranding}
        focusApp={brandingFocusApp}
        isPending={isPending}
        onClose={() => {
          setBrandingModalOpen(false)
          setBrandingFocusApp(null)
        }}
        onSubmit={handleSaveBranding}
      />

      <GeneralSupportModal
        isOpen={supportModalOpen}
        initialValues={savedSupport}
        focusChannel={supportFocusChannel}
        isPending={isPending}
        onClose={() => {
          setSupportModalOpen(false)
          setSupportFocusChannel(null)
        }}
        onSubmit={handleSaveSupport}
      />

      <GeneralPlatformModal
        isOpen={regionalModalOpen}
        initialValues={savedRegional}
        isPending={isPending}
        onClose={() => setRegionalModalOpen(false)}
        onSubmit={handleSaveRegional}
      />

      <SuccessModal
        isOpen={Boolean(successNotice)}
        onClose={() => setSuccessNotice(null)}
        title={successNotice?.title}
        message={successNotice?.message}
        primaryButtonText="Done"
      />
    </>
  )
}

export default GeneralSettingsPage
