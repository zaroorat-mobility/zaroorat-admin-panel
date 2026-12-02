import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { AlignRight, CheckCircle2, Globe, Pencil, Plus } from 'lucide-react'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { SuccessModal } from '@/shared/components/SuccessModal'
import { Button } from '@/shared/components/ui/Button'
import { SectionCard, StatusPill } from '@/shared/components/executive'
import { hasPermission } from '@/infrastructure/permissions'
import { useToast } from '@/shared/context/toast'
import { useAuthStore } from '@/store/auth.store'
import { defaultLocales, type AppLocaleSpec } from '@/design-system/tokens'
import {
  SETTINGS_STUDIO_GRID_CLASS,
  SettingsError,
  SettingsLoading,
  SettingsSectionRail,
  type SettingsSectionRailItem,
} from '@/modules/platform/system-settings/components'
import { usePlatformPageActions } from '@/modules/platform/layout/platform-page-context'
import { LocalesPreview, PublishBar } from '../components'
import { LocaleEditModal } from '../components/LocaleEditModal'
import { useLocales, useUpdateLocale } from '../hooks'

type LocaleFilter = 'all' | 'active' | 'rtl'

interface LocaleTableRow extends AppLocaleSpec {
  id: string
}

const FILTER_SUBTITLE: Record<LocaleFilter, string> = {
  all: 'Configure supported languages, native labels, RTL script layout, and picker display order.',
  active: 'Viewing locales currently enabled in mobile and admin language pickers.',
  rtl: 'Viewing right-to-left locales such as Urdu and Arabic.',
}

export const LocalesSettingsPage: React.FC = () => {
  const { user } = useAuthStore()
  const canWrite = hasPermission(user, 'settings:write')
  const { error } = useToast()

  const [filter, setFilter] = useState<LocaleFilter>('all')
  const [modalOpen, setModalOpen] = useState(false)
  const [modalMode, setModalMode] = useState<'add' | 'edit'>('edit')
  const [editingLocale, setEditingLocale] = useState<AppLocaleSpec | null>(null)
  const [liveLocales, setLiveLocales] = useState<AppLocaleSpec[] | null>(null)
  const [successNotice, setSuccessNotice] = useState<{ title: string; message: string } | null>(null)

  const { data: localeRecords = [], isLoading, isError } = useLocales()
  const updateLocale = useUpdateLocale()

  useEffect(() => {
    setLiveLocales(null)
  }, [localeRecords])

  const baseLocales = useMemo<AppLocaleSpec[]>(() => {
    if (localeRecords.length === 0) return defaultLocales
    return localeRecords.map((l) => ({
      code: l.code,
      label: l.label,
      nativeLabel: l.nativeLabel,
      isRtl: l.isRtl,
      isActive: l.isActive,
      isDefault: l.isDefault,
      sortOrder: l.sortOrder,
    }))
  }, [localeRecords])

  const currentLocales = useMemo(
    () => liveLocales ?? baseLocales,
    [liveLocales, baseLocales],
  )

  const rows: LocaleTableRow[] = useMemo(() => {
    return currentLocales
      .filter((loc) => {
        if (filter === 'active') return loc.isActive !== false
        if (filter === 'rtl') return Boolean(loc.isRtl)
        return true
      })
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
      .map((loc) => ({ ...loc, id: loc.code }))
  }, [currentLocales, filter])

  const headerActions = useMemo(() => <PublishBar compact showReset={false} />, [])
  usePlatformPageActions(headerActions)

  const openAdd = useCallback(() => {
    if (!canWrite) return
    setModalMode('add')
    setEditingLocale(null)
    setModalOpen(true)
  }, [canWrite])

  const openEdit = useCallback(
    (loc: AppLocaleSpec) => {
      if (!canWrite) return
      setModalMode('edit')
      setEditingLocale(loc)
      setModalOpen(true)
    },
    [canWrite],
  )

  const handleSaveLocale = useCallback(
    async (saved: AppLocaleSpec) => {
      try {
        await updateLocale.mutateAsync({
          code: saved.code,
          label: saved.label,
          nativeLabel: saved.nativeLabel,
          isRtl: saved.isRtl,
          isActive: saved.isActive,
          isDefault: saved.isDefault,
          sortOrder: saved.sortOrder,
        })
        setLiveLocales((prev) => {
          const list = prev ?? baseLocales
          const exists = list.some((l) => l.code === saved.code)
          const next = exists
            ? list.map((l) =>
                l.code === saved.code
                  ? saved
                  : saved.isDefault
                    ? { ...l, isDefault: false }
                    : l,
              )
            : [
                ...(saved.isDefault
                  ? list.map((l) => ({ ...l, isDefault: false }))
                  : list),
                saved,
              ]
          return next
        })
        setModalOpen(false)
        setEditingLocale(null)
        setSuccessNotice({
          title: 'Locale Updated',
          message: `${saved.label} (${saved.code.toUpperCase()}) configuration has been saved.`,
        })
      } catch (err) {
        error('Save failed', err instanceof Error ? err.message : 'Could not update locale')
        throw err
      }
    },
    [updateLocale, baseLocales, error],
  )

  if (isLoading) return <SettingsLoading />
  if (isError) return <SettingsError />

  const activeCount = currentLocales.filter((l) => l.isActive !== false).length
  const rtlCount = currentLocales.filter((l) => Boolean(l.isRtl)).length

  const leftNavItems: SettingsSectionRailItem<LocaleFilter>[] = [
    { id: 'all', label: 'All Locales', icon: Globe, count: currentLocales.length },
    { id: 'active', label: 'Active Only', icon: CheckCircle2, count: activeCount },
    { id: 'rtl', label: 'RTL Scripts', icon: AlignRight, count: rtlCount },
  ]

  const columns: DataTableColumn<LocaleTableRow>[] = [
    {
      key: 'code',
      label: 'Locale',
      align: 'left',
      render: (_val: string, row) => (
        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center justify-center px-2 h-6 rounded-lg bg-[#1F2B6D]/10 dark:bg-blue-500/20 text-[11px] font-bold text-[#1F2B6D] dark:text-blue-300 font-mono uppercase shrink-0">
            {row.code}
          </span>
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#1F2B6D] dark:text-white truncate">
              {row.nativeLabel || row.label}
            </p>
            <p className="text-[10.5px] text-slate-500 dark:text-slate-400 truncate">
              {row.label}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'isRtl',
      label: 'Direction',
      align: 'center',
      render: (val: boolean) => (
        <StatusPill label={val ? 'RTL' : 'LTR'} tone={val ? 'amber' : 'slate'} showDot={false} />
      ),
    },
    {
      key: 'isDefault',
      label: 'Default',
      align: 'center',
      render: (val: boolean) =>
        val ? (
          <StatusPill label="Default" tone="indigo" showDot={false} />
        ) : (
          <span className="text-xs text-slate-400">—</span>
        ),
    },
    {
      key: 'sortOrder',
      label: 'Order',
      align: 'center',
      render: (val: number) => (
        <span className="text-xs font-mono font-bold text-slate-800 dark:text-slate-200">
          #{val}
        </span>
      ),
    },
    {
      key: 'isActive',
      label: 'Status',
      align: 'center',
      render: (val: boolean) => (
        <StatusPill
          label={val ? 'Active' : 'Inactive'}
          tone={val ? 'emerald' : 'slate'}
          showDot={false}
        />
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
            onClick={() => openEdit(row)}
            icon={<Pencil className="w-3.5 h-3.5" />}
          >
            Edit
          </Button>
        </div>
      ),
    },
  ]

  return (
    <>
      <div className={SETTINGS_STUDIO_GRID_CLASS}>
        {/* Column 1: Locale Filter Rail */}
        <SettingsSectionRail
          items={leftNavItems}
          activeId={filter}
          onSelect={(nextFilter) => setFilter(nextFilter)}
        />

        {/* Column 2: Locales Table */}
        <div className="min-w-0 space-y-4">
          <SectionCard
            title="Supported Locales"
            subtitle={FILTER_SUBTITLE[filter]}
            icon={<Globe className="w-4 h-4" />}
            hideDividers
            className="rounded-2xl"
            bodyClassName="p-0"
            headerRight={
              <div className="flex items-center gap-2">
                <StatusPill label={`${rows.length} Locales`} tone="blue" showDot={false} />
                {canWrite && (
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={openAdd}
                    icon={<Plus className="w-3.5 h-3.5" />}
                  >
                    Add Locale
                  </Button>
                )}
              </div>
            }
          >
            <div className="pt-2">
              <DataTable
                columns={columns}
                data={rows}
                rowIdKey="id"
                pageSizeOptions={[50]}
                hideToolbar
                hidePagination
                compact
                onRowClick={(row) => openEdit(row)}
                className="border-0 rounded-none shadow-none"
              />
            </div>
          </SectionCard>
        </div>

        {/* Column 3: Sticky Right Interactive Language Picker Preview */}
        <div className="lg:sticky lg:top-4">
          <LocalesPreview locales={currentLocales} />
        </div>
      </div>

      <LocaleEditModal
        isOpen={modalOpen}
        mode={modalMode}
        initialLocale={editingLocale}
        nextSortOrder={currentLocales.length}
        isPending={updateLocale.isPending}
        onClose={() => {
          setModalOpen(false)
          setEditingLocale(null)
        }}
        onSubmit={handleSaveLocale}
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

export default LocalesSettingsPage
