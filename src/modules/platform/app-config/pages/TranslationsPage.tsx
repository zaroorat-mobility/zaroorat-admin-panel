import React, { useCallback, useMemo, useState } from 'react'
import { useQueries } from '@tanstack/react-query'
import { Car, Languages, Pencil, Search, Shield, User, X } from 'lucide-react'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { SuccessModal } from '@/shared/components/SuccessModal'
import { Button } from '@/shared/components/ui/Button'
import { SectionCard, StatusPill } from '@/shared/components/executive'
import { hasPermission } from '@/infrastructure/permissions'
import { useToast } from '@/shared/context/toast'
import { useAuthStore } from '@/store/auth.store'
import { defaultLocales, stringsEn } from '@/design-system/tokens'
import {
  SETTINGS_STUDIO_INPUT_CLASS,
  SettingsError,
  SettingsLoading,
  SettingsSectionRail,
  type SettingsSectionRailItem,
} from '@/modules/platform/system-settings/components'
import { usePlatformPageActions } from '@/modules/platform/layout/platform-page-context'
import { PublishBar } from '../components'
import {
  TranslationEditModal,
  type TranslationLocaleMeta,
} from '../components/TranslationEditModal'
import { getTranslations } from '../api'
import { appConfigKey, useLocales, useUpsertTranslations } from '../hooks'
import type { AppClient } from '../types'

const BUNDLED_KEYS = Object.keys(stringsEn)

interface TranslationTableRow {
  id: string
  key: string
  english: string
  byLocale: Record<string, string>
  filledCount: number
  totalCount: number
}

const APP_META: Record<AppClient, { label: string; subtitle: string }> = {
  driver: {
    label: 'Driver App',
    subtitle: 'Manage localized copy for onboarding, trip dispatch, earnings, and wallet flows.',
  },
  rider: {
    label: 'Rider App',
    subtitle: 'Manage localized copy for booking, live tracking, payments, and support flows.',
  },
  admin: {
    label: 'Admin Portal',
    subtitle: 'Manage localized strings synced with the Admin operations dashboard.',
  },
}

export const TranslationsPage: React.FC = () => {
  const { user } = useAuthStore()
  const canWrite = hasPermission(user, 'settings:write')
  const { error } = useToast()

  const [app, setApp] = useState<AppClient>('driver')
  const [search, setSearch] = useState('')
  const [missingOnly, setMissingOnly] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingKey, setEditingKey] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [liveOverrides, setLiveOverrides] = useState<
    Partial<Record<AppClient, Record<string, Record<string, string>>>>
  >({})
  const [successNotice, setSuccessNotice] = useState<{ title: string; message: string } | null>(null)

  const {
    data: localeRecords = [],
    isLoading: localesLoading,
    isError: localesError,
  } = useLocales()

  const localesMeta: TranslationLocaleMeta[] = useMemo(() => {
    if (localeRecords.length > 0) {
      return localeRecords.map((l) => ({
        code: l.code,
        label: l.label,
        nativeLabel: l.nativeLabel,
        isRtl: l.isRtl,
      }))
    }
    return defaultLocales.map((l) => ({
      code: l.code,
      label: l.label,
      nativeLabel: l.nativeLabel,
      isRtl: Boolean(l.isRtl),
    }))
  }, [localeRecords])

  const localeCodes = useMemo(() => localesMeta.map((l) => l.code), [localesMeta])

  const translationQueries = useQueries({
    queries: localeCodes.map((locale) => ({
      queryKey: [...appConfigKey, 'translations', app, locale],
      queryFn: () => getTranslations(app, locale),
      enabled: !localesLoading,
    })),
  })

  const queriesLoading = translationQueries.some((q) => q.isLoading)
  const queriesError = translationQueries.some((q) => q.isError)
  const upsert = useUpsertTranslations()

  const baseEntries = useMemo(() => {
    const next: Record<string, Record<string, string>> = {}
    const enMap = stringsEn as Record<string, string>
    for (const key of BUNDLED_KEYS) {
      next[key] = {}
      for (const locale of localeCodes) {
        next[key][locale] = locale === 'en' ? (enMap[key] ?? '') : ''
      }
    }
    localeCodes.forEach((locale, i) => {
      const rows = translationQueries[i]?.data ?? []
      for (const row of rows) {
        if (!next[row.key]) next[row.key] = {}
        next[row.key][locale] = row.value
      }
    })
    return next
  }, [localeCodes, translationQueries])

  const currentEntries = useMemo(() => {
    const appOverrides = liveOverrides[app]
    if (!appOverrides) return baseEntries
    const merged: Record<string, Record<string, string>> = { ...baseEntries }
    for (const [k, v] of Object.entries(appOverrides)) {
      merged[k] = { ...(merged[k] ?? {}), ...v }
    }
    return merged
  }, [app, baseEntries, liveOverrides])

  const headerActions = useMemo(
    () => <PublishBar compact app={app} showReset={false} />,
    [app],
  )
  usePlatformPageActions(headerActions)

  const openEdit = useCallback(
    (key: string) => {
      if (!canWrite) return
      setEditingKey(key)
      setModalOpen(true)
    },
    [canWrite],
  )

  const handleSaveTranslation = useCallback(
    async (key: string, valuesByLocale: Record<string, string>) => {
      const prevByLocale = currentEntries[key] ?? {}
      const modifiedLocales = localeCodes.filter(
        (loc) => (valuesByLocale[loc] ?? '') !== (prevByLocale[loc] ?? ''),
      )
      if (modifiedLocales.length === 0) return

      setIsSaving(true)
      try {
        const nextEntriesMap: Record<string, Record<string, string>> = {
          ...currentEntries,
          [key]: valuesByLocale,
        }
        for (const locale of modifiedLocales) {
          const localeEntries = Object.entries(nextEntriesMap)
            .map(([entryKey, byLocale]) => ({
              key: entryKey,
              value: byLocale[locale] ?? '',
            }))
            .filter((entry) => entry.value.trim().length > 0)

          await upsert.mutateAsync({
            app,
            locale,
            entries: localeEntries,
          })
        }
        setLiveOverrides((prev) => ({
          ...prev,
          [app]: {
            ...(prev[app] ?? {}),
            [key]: valuesByLocale,
          },
        }))
        setModalOpen(false)
        setEditingKey(null)
        setSuccessNotice({
          title: 'Translation Saved',
          message: `Updated "${key}" across ${modifiedLocales.length} locale(s).`,
        })
      } catch (err) {
        error('Save failed', err instanceof Error ? err.message : 'Could not save translations')
        throw err
      } finally {
        setIsSaving(false)
      }
    },
    [app, currentEntries, localeCodes, upsert, error],
  )

  const allKeys = useMemo(() => Object.keys(currentEntries), [currentEntries])

  const rows: TranslationTableRow[] = useMemo(() => {
    const q = search.trim().toLowerCase()
    return allKeys
      .map((key) => {
        const byLocale = currentEntries[key] ?? {}
        const filledCount = localeCodes.filter(
          (loc) => (byLocale[loc] ?? '').trim().length > 0,
        ).length
        return {
          id: key,
          key,
          english: byLocale.en ?? '',
          byLocale,
          filledCount,
          totalCount: localeCodes.length,
        }
      })
      .filter((row) => {
        if (missingOnly && row.filledCount === row.totalCount) return false
        if (!q) return true
        if (row.key.toLowerCase().includes(q)) return true
        return localeCodes.some((loc) =>
          (row.byLocale[loc] ?? '').toLowerCase().includes(q),
        )
      })
  }, [allKeys, currentEntries, localeCodes, missingOnly, search])

  if (localesLoading || queriesLoading) return <SettingsLoading />
  if (localesError || queriesError) return <SettingsError />

  const totalCells = allKeys.length * localeCodes.length
  const translatedCells = allKeys.reduce(
    (sum, key) =>
      sum +
      localeCodes.filter((locale) => (currentEntries[key]?.[locale] ?? '').trim().length > 0)
        .length,
    0,
  )
  const coveragePct = totalCells > 0 ? Math.round((translatedCells / totalCells) * 100) : 100
  const missingKeysCount = allKeys.filter((key) =>
    localeCodes.some((locale) => !(currentEntries[key]?.[locale] ?? '').trim()),
  ).length

  const leftNavItems: SettingsSectionRailItem<AppClient>[] = [
    { id: 'driver', label: 'Driver App', icon: Car, count: BUNDLED_KEYS.length },
    { id: 'rider', label: 'Rider App', icon: User, count: BUNDLED_KEYS.length },
    { id: 'admin', label: 'Admin Portal', icon: Shield, count: BUNDLED_KEYS.length },
  ]

  const columns: DataTableColumn<TranslationTableRow>[] = [
    {
      key: 'key',
      label: 'Translation Key',
      align: 'left',
      render: (val: string) => (
        <span className="text-xs font-mono font-bold text-[#1F2B6D] dark:text-blue-300">
          {val}
        </span>
      ),
    },
    {
      key: 'english',
      label: 'English Copy (en)',
      align: 'left',
      render: (val: string) => (
        <span className="text-xs text-slate-700 dark:text-slate-200 line-clamp-2 max-w-[340px]">
          {val || <span className="text-slate-400 italic">Not set</span>}
        </span>
      ),
    },
    {
      key: 'filledCount',
      label: 'Locales',
      align: 'center',
      render: (_val: number, row) => (
        <div className="inline-flex flex-wrap items-center justify-center gap-1">
          {localeCodes.map((loc) => {
            const hasVal = (row.byLocale[loc] ?? '').trim().length > 0
            return (
              <StatusPill
                key={loc}
                label={loc.toUpperCase()}
                tone={hasVal ? 'emerald' : 'amber'}
                showDot={false}
              />
            )
          })}
        </div>
      ),
    },
    {
      key: 'id',
      label: 'Actions',
      align: 'right',
      render: (_val: string, row) => (
        <div
          className="inline-flex items-center justify-end"
          onClick={(e) => e.stopPropagation()}
        >
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!canWrite}
            onClick={() => openEdit(row.key)}
            icon={<Pencil className="w-3.5 h-3.5" />}
          >
            Edit
          </Button>
        </div>
      ),
    },
  ]

  const activeMeta = APP_META[app]

  return (
    <>
      <div className="w-full grid grid-cols-1 lg:grid-cols-[225px_minmax(0,1fr)] gap-5 items-start">
        {/* Column 1: Client App Selector Rail */}
        <SettingsSectionRail
          items={leftNavItems}
          activeId={app}
          onSelect={(nextApp) => setApp(nextApp)}
        />

        {/* Column 2: Translation Keys Table */}
        <div className="min-w-0 space-y-4">
          <SectionCard
            title={`${activeMeta.label} Copy & Translations`}
            subtitle={activeMeta.subtitle}
            icon={<Languages className="w-4 h-4" />}
            hideDividers
            className="rounded-2xl"
            bodyClassName="p-0"
            headerRight={
              <StatusPill
                label={`${translatedCells}/${totalCells} filled (${coveragePct}%)`}
                tone={coveragePct === 100 ? 'emerald' : 'blue'}
                showDot={false}
              />
            }
          >
            {/* Search & Filter Controls */}
            <div className="px-5 pt-3 pb-3">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-2.5">
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search by translation key or localized text..."
                    className={`${SETTINGS_STUDIO_INPUT_CLASS} pl-9 pr-8 h-9 text-xs`}
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#1F2B6D] cursor-pointer"
                      title="Clear search"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setMissingOnly(false)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                      !missingOnly
                        ? 'bg-[#1F2B6D] text-white shadow-2xs'
                        : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    All ({allKeys.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setMissingOnly(true)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                      missingOnly
                        ? 'bg-[#1F2B6D] text-white shadow-2xs'
                        : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Missing ({missingKeysCount})
                  </button>
                </div>
              </div>
            </div>

            <DataTable
              key={`${app}-${missingOnly}-${search}`}
              columns={columns}
              data={rows}
              rowIdKey="id"
              pageSizeOptions={[15, 25, 50]}
              resultLabel="keys"
              hideToolbar
              compact
              onRowClick={(row) => openEdit(row.key)}
              className="border-0 rounded-none shadow-none"
            />
          </SectionCard>
        </div>
      </div>

      <TranslationEditModal
        isOpen={modalOpen}
        app={app}
        translationKey={editingKey}
        locales={localesMeta}
        initialByLocale={editingKey ? (currentEntries[editingKey] ?? {}) : {}}
        isPending={isSaving || upsert.isPending}
        onClose={() => {
          setModalOpen(false)
          setEditingKey(null)
        }}
        onSubmit={handleSaveTranslation}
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

export default TranslationsPage
