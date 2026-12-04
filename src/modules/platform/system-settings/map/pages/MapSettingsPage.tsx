import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Activity, KeyRound, MapPin, Pencil, ShieldCheck } from 'lucide-react'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { SuccessModal } from '@/shared/components/SuccessModal'
import { Button } from '@/shared/components/ui/Button'
import { SectionCard, StatusPill } from '@/shared/components/executive'
import { hasPermission } from '@/infrastructure/permissions'
import { useToast } from '@/shared/context/toast'
import { useAuthStore } from '@/store/auth.store'
import { usePlatformPageActions } from '@/modules/platform/layout/platform-page-context'
import {
  ConfiguredBadge,
  MASKED_SECRET,
  SettingsError,
  SettingsLoading,
  SettingsSectionRail,
  secretForUpdate,
  type SettingsSectionRailItem,
} from '@/modules/platform/system-settings/components'
import { useMapSettings, useUpdateMapSettings } from '@/modules/platform/system-settings/hooks'
import {
  MapSettingsEditModal,
  MapStudioPreview,
  MapTestConsole,
  type MapCredentialsDraft,
} from '../components'

type MapSection = 'credentials' | 'capabilities' | 'diagnostics'

interface MapCredentialRow {
  id: string
  label: string
  description: string
  value: string
  configuredBadge?: boolean
}

interface MapCapabilityRow {
  id: string
  label: string
  category: string
  status: string
  tone: 'blue' | 'emerald' | 'slate'
}

function formatMapCapabilityLabel(cap: string): string {
  return cap
    .toLowerCase()
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')
}

export const MapSettingsPage: React.FC = () => {
  const { user } = useAuthStore()
  const canWrite = hasPermission(user, 'settings:write')
  const { data, isLoading, isError } = useMapSettings()
  const { mutateAsync: saveAsync, isPending } = useUpdateMapSettings()
  const { error } = useToast()

  const [activeSection, setActiveSection] = useState<MapSection>('credentials')
  const [editModalOpen, setEditModalOpen] = useState(false)
  const [liveDraft, setLiveDraft] = useState<MapCredentialsDraft | null>(null)
  const [successNotice, setSuccessNotice] = useState<{ title: string; message: string } | null>(null)

  const savedDraft = useMemo<MapCredentialsDraft | null>(() => {
    if (!data) return null
    return {
      apiKey: data.providers.google?.configured ? MASKED_SECRET : '',
      clientSdkKey: '',
      baseUrl: data.providers.google?.baseUrl ?? '',
    }
  }, [data])

  useEffect(() => {
    setLiveDraft(null)
  }, [data])

  const currentDraft = liveDraft ?? savedDraft

  const openEdit = useCallback(() => {
    if (!canWrite) return
    setEditModalOpen(true)
  }, [canWrite])

  const headerActions = useMemo(() => {
    if (isLoading || isError || !data) return null
    return (
      <Button
        type="button"
        variant="primary"
        size="sm"
        disabled={!canWrite}
        onClick={openEdit}
        icon={<Pencil className="w-3.5 h-3.5" />}
      >
        Edit Credentials
      </Button>
    )
  }, [canWrite, data, isError, isLoading, openEdit])
  usePlatformPageActions(headerActions)

  const handleSave = useCallback(
    async (values: MapCredentialsDraft) => {
      if (!savedDraft) return
      try {
        const updated = await saveAsync({
          primaryProvider: 'google',
          expectedVersion: data?.version,
          providers: {
            google: {
              apiKey: secretForUpdate(values.apiKey, savedDraft.apiKey),
              clientSdkKey: values.clientSdkKey.trim() || undefined,
              baseUrl: values.baseUrl.trim() || undefined,
            },
          },
        })
        setLiveDraft({
          apiKey: updated.providers.google?.configured ? MASKED_SECRET : '',
          clientSdkKey: '',
          baseUrl: updated.providers.google?.baseUrl ?? '',
        })
        setEditModalOpen(false)
        setSuccessNotice({
          title: 'Map Settings Saved',
          message: 'Google Maps Platform API credentials and endpoint configuration updated.',
        })
      } catch (err) {
        error('Save failed', err instanceof Error ? err.message : 'Could not save settings')
        throw err
      }
    },
    [data?.version, savedDraft, saveAsync, error],
  )

  const credentialRows: MapCredentialRow[] = useMemo(() => {
    if (!currentDraft || !data) return []
    const configured = Boolean(data.providers.google?.configured)
    const clientSdkConfigured = Boolean(data.providers.google?.clientSdkConfigured)
    return [
      {
        id: 'apiKey',
        label: 'Server API Key (Private)',
        description: 'Backend-only key for Directions, Geocoding, and Places API',
        value: '',
        configuredBadge: configured,
      },
      {
        id: 'clientSdkKey',
        label: 'Client SDK Key (Browser)',
        description: 'HTTP-referrer-restricted publishable key for web map tiles',
        value: clientSdkConfigured ? 'Write-only (stored)' : 'Not configured',
      },
      {
        id: 'baseUrl',
        label: 'Base URL Override',
        description: 'Optional enterprise proxy or gateway URL',
        value: currentDraft.baseUrl || 'https://maps.googleapis.com/maps/api (Default)',
      },
    ]
  }, [currentDraft, data])

  const apiCapabilities = useMemo(
    () => data?.providers.google?.capabilities ?? [],
    [data?.providers.google?.capabilities],
  )

  const capabilityRows: MapCapabilityRow[] = useMemo(() => {
    if (!data) return []
    const googleEnabled = Boolean(data.providers.google?.enabled)
    return [
      {
        id: 'policy-engine',
        label: 'Primary Provider',
        category: 'Policy',
        status: data.primaryProvider.toUpperCase(),
        tone: 'blue',
      },
      {
        id: 'policy-state',
        label: 'Provider Status',
        category: 'Policy',
        status: googleEnabled ? 'Enabled' : 'Disabled',
        tone: googleEnabled ? 'emerald' : 'slate',
      },
      {
        id: 'policy-version',
        label: 'Settings Version',
        category: 'Policy',
        status: `v${data.version}`,
        tone: 'slate',
      },
      ...apiCapabilities.map((cap) => ({
        id: `cap-${cap}`,
        label: formatMapCapabilityLabel(cap),
        category: 'GIS API',
        status: 'Supported',
        tone: 'emerald' as const,
      })),
    ]
  }, [apiCapabilities, data])

  if (isLoading) return <SettingsLoading />
  if (isError || !data || !currentDraft) return <SettingsError />

  const leftNavItems: SettingsSectionRailItem<MapSection>[] = [
    { id: 'credentials', label: 'Google Maps Keys', icon: KeyRound, count: credentialRows.length },
    { id: 'capabilities', label: 'Capabilities & Policy', icon: ShieldCheck, count: capabilityRows.length },
    { id: 'diagnostics', label: 'Probe & Geocode Test', icon: Activity },
  ]

  const centerMeta: Record<MapSection, { title: string; subtitle: string; icon: React.ReactNode }> = {
    credentials: {
      title: 'Google Maps Platform Credentials',
      subtitle: 'Configure server-side routing/places credentials, browser tile SDK key, and proxy URL.',
      icon: <KeyRound className="w-4 h-4" />,
    },
    capabilities: {
      title: 'Engine Capabilities & Routing Policy',
      subtitle: 'Declared capabilities and security isolation policy for the exclusive Google Maps engine.',
      icon: <ShieldCheck className="w-4 h-4" />,
    },
    diagnostics: {
      title: 'Live Health Probe & Geocode Console',
      subtitle: 'Verify Google Maps API connectivity, test forward geocoding, and inspect public SDK config.',
      icon: <Activity className="w-4 h-4" />,
    },
  }

  const credentialColumns: DataTableColumn<MapCredentialRow>[] = [
    {
      key: 'label',
      label: 'Credential',
      align: 'left',
      render: (_val: string, row) => (
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-[#1F2B6D]/[0.07] dark:bg-slate-800 text-[#1F2B6D] dark:text-blue-400 flex items-center justify-center shrink-0">
            <KeyRound className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#1F2B6D] dark:text-white truncate">{row.label}</p>
            <p className="text-[10.5px] text-slate-500 dark:text-slate-400 truncate">
              {row.description}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'value',
      label: 'Current Status',
      align: 'left',
      render: (val: string, row) =>
        row.configuredBadge !== undefined ? (
          <ConfiguredBadge configured={row.configuredBadge} />
        ) : (
          <span className="text-xs font-bold font-mono text-slate-900 dark:text-white">{val}</span>
        ),
    },
    {
      key: 'id',
      label: 'Actions',
      align: 'right',
      render: () => (
        <div
          className="inline-flex items-center justify-end"
          onClick={(e) => e.stopPropagation()}
        >
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!canWrite}
            onClick={openEdit}
            icon={<Pencil className="w-3.5 h-3.5" />}
          >
            Edit
          </Button>
        </div>
      ),
    },
  ]

  const capabilityColumns: DataTableColumn<MapCapabilityRow>[] = [
    {
      key: 'label',
      label: 'Capability / Rule',
      align: 'left',
      render: (val: string) => (
        <span className="text-xs font-bold text-[#1F2B6D] dark:text-white">{val}</span>
      ),
    },
    {
      key: 'category',
      label: 'Category',
      align: 'center',
      render: (val: string) => <StatusPill label={val} tone="blue" showDot={false} />,
    },
    {
      key: 'status',
      label: 'Status',
      align: 'right',
      render: (val: string, row) => (
        <StatusPill label={val} tone={row.tone} showDot={false} />
      ),
    },
  ]

  const currentMeta = centerMeta[activeSection]

  return (
    <>
      <div className="w-full grid grid-cols-1 lg:grid-cols-[215px_minmax(0,1fr)_360px] xl:grid-cols-[225px_minmax(0,1fr)_440px] gap-5 items-start">
        {/* Column 1: Inner Vertical Sub-Section Rail */}
        <SettingsSectionRail
          items={leftNavItems}
          activeId={activeSection}
          onSelect={(sec) => setActiveSection(sec)}
        />

        {/* Column 2: Focused Google Maps Studio Card */}
        <div className="min-w-0 space-y-4">
          <SectionCard
            title={currentMeta.title}
            subtitle={currentMeta.subtitle}
            icon={currentMeta.icon}
            hideDividers
            className="rounded-2xl"
            bodyClassName={activeSection === 'diagnostics' ? 'p-5 pt-4 space-y-4' : 'p-0'}
            headerRight={
              <div className="flex flex-wrap items-center gap-2">
                <ConfiguredBadge configured={Boolean(data.providers.google?.configured)} />
                <StatusPill label="Google Maps Only" tone="blue" showDot={false} />
                <StatusPill label={`v${data.version}`} tone="slate" showDot={false} />
              </div>
            }
          >
            {activeSection === 'credentials' && (
              <>
                <div className="px-5 pt-3 pb-2">
                  <div className="rounded-xl border border-blue-200/80 dark:border-blue-900/50 bg-blue-50/60 dark:bg-blue-950/20 px-3.5 py-2.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <MapPin className="w-4 h-4 text-[#1F2B6D] dark:text-blue-400 shrink-0" />
                      <span className="text-xs font-bold text-[#1F2B6D] dark:text-white truncate">
                        Exclusive GIS Engine: Google Maps Platform
                      </span>
                    </div>
                    <StatusPill label="Active" tone="emerald" pulse />
                  </div>
                </div>

                <DataTable
                  key="credentials"
                  columns={credentialColumns}
                  data={credentialRows}
                  rowIdKey="id"
                  pageSizeOptions={[20]}
                  hideToolbar
                  hidePagination
                  compact
                  onRowClick={openEdit}
                  className="border-0 rounded-none shadow-none"
                />
              </>
            )}

            {activeSection === 'capabilities' && (
              <div className="pt-2">
                <DataTable
                  key="capabilities"
                  columns={capabilityColumns}
                  data={capabilityRows}
                  rowIdKey="id"
                  pageSizeOptions={[20]}
                  hideToolbar
                  hidePagination
                  compact
                  className="border-0 rounded-none shadow-none"
                />
              </div>
            )}

            {activeSection === 'diagnostics' && (
              <MapTestConsole
                embedded
                primaryProvider="google"
                activeCredentials={{
                  apiKey: currentDraft.apiKey,
                  baseUrl: currentDraft.baseUrl,
                }}
              />
            )}
          </SectionCard>
        </div>

        {/* Column 3: Sticky Right Interactive Google Map Studio */}
        <div className="lg:sticky lg:top-4">
          <MapStudioPreview />
        </div>
      </div>

      <MapSettingsEditModal
        isOpen={editModalOpen}
        values={currentDraft}
        googleConfigured={Boolean(data.providers.google?.configured)}
        isPending={isPending}
        onClose={() => setEditModalOpen(false)}
        onSubmit={handleSave}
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

export default MapSettingsPage
