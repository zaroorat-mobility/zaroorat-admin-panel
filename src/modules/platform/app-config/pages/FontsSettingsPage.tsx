import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Car, Pencil, Plus, Shield, Trash2, Type, User } from 'lucide-react'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { Button } from '@/shared/components/ui/Button'
import { ConfirmationModal } from '@/shared/components/ConfirmationModal'
import { SuccessModal } from '@/shared/components/SuccessModal'
import { SectionCard, StatusPill } from '@/shared/components/executive'
import { hasPermission } from '@/infrastructure/permissions'
import { useToast } from '@/shared/context/toast'
import { useAuthStore } from '@/store/auth.store'
import { defaultFonts, type AppFontSpec } from '@/design-system/tokens'
import {
  SETTINGS_STUDIO_GRID_CLASS,
  SettingsError,
  SettingsLoading,
  SettingsSectionRail,
  type SettingsSectionRailItem,
} from '@/modules/platform/system-settings/components'
import { usePlatformPageActions } from '@/modules/platform/layout/platform-page-context'
import { FontsPreview, PublishBar } from '../components'
import { FontEditModal } from '../components/FontEditModal'
import { useFonts, useUpdateFonts } from '../hooks'
import { buildUpdateFontsBody, mapFontRecordsToSpecs } from '../services'
import type { AppClient } from '../types'

interface FontTableRow {
  id: string
  index: number
  family: string
  weight: string
  style: 'normal' | 'italic'
  source: 'bundled' | 'google' | 'remote'
  url: string | null
  isActive: boolean
}

const APP_META: Record<AppClient, { label: string; subtitle: string }> = {
  admin: {
    label: 'Admin Portal',
    subtitle: 'Manage display, UI sans, and monospace font stack bundled with the Admin Portal.',
  },
  driver: {
    label: 'Driver App',
    subtitle: 'Manage mobile partner font families, weights, and remote font URLs.',
  },
  rider: {
    label: 'Rider App',
    subtitle: 'Manage rider mobile typography stack synced via the public app config bundle.',
  },
}

const SOURCE_LABEL: Record<'bundled' | 'google' | 'remote', string> = {
  bundled: 'Bundled',
  google: 'Google Fonts',
  remote: 'Remote CDN',
}

export const FontsSettingsPage: React.FC = () => {
  const { user } = useAuthStore()
  const canWrite = hasPermission(user, 'settings:write')
  const { error } = useToast()

  const [app, setApp] = useState<AppClient>('admin')
  const { data: fontRecords = [], isLoading, isError } = useFonts(app)
  const updateFonts = useUpdateFonts()

  const [liveFontsByApp, setLiveFontsByApp] = useState<Partial<Record<AppClient, AppFontSpec[]>>>({})
  const [successNotice, setSuccessNotice] = useState<{ title: string; message: string } | null>(null)

  useEffect(() => {
    setLiveFontsByApp({})
  }, [fontRecords])
  const [modalOpen, setModalOpen] = useState(false)
  const [modalMode, setModalMode] = useState<'add' | 'edit'>('edit')
  const [editIndex, setEditIndex] = useState<number | null>(null)
  const [deleteIndex, setDeleteIndex] = useState<number | null>(null)

  const mapped = useMemo(() => mapFontRecordsToSpecs(fontRecords), [fontRecords])
  const currentFonts = useMemo<AppFontSpec[]>(
    () => liveFontsByApp[app] ?? (mapped.length > 0 ? mapped : defaultFonts),
    [liveFontsByApp, app, mapped],
  )

  const rows: FontTableRow[] = useMemo(
    () =>
      currentFonts.map((f, index) => ({
        id: `${index}-${f.family}-${f.weight}`,
        index,
        family: f.family,
        weight: f.weight,
        style: f.style ?? 'normal',
        source: f.source ?? 'bundled',
        url: f.url ?? null,
        isActive: f.isActive !== false,
      })),
    [currentFonts],
  )

  const headerActions = useMemo(
    () => <PublishBar compact app={app} showReset={false} />,
    [app],
  )
  usePlatformPageActions(headerActions)

  const openAdd = useCallback(() => {
    if (!canWrite) return
    setModalMode('add')
    setEditIndex(null)
    setModalOpen(true)
  }, [canWrite])

  const openEdit = useCallback(
    (index: number) => {
      if (!canWrite) return
      setModalMode('edit')
      setEditIndex(index)
      setModalOpen(true)
    },
    [canWrite],
  )

  const persistFonts = useCallback(
    async (nextFonts: AppFontSpec[], toastMsg: string) => {
      await updateFonts.mutateAsync(buildUpdateFontsBody(app, nextFonts))
      setLiveFontsByApp((prev) => ({ ...prev, [app]: nextFonts }))
      setSuccessNotice({
        title: 'Font Stack Updated',
        message: toastMsg,
      })
    },
    [app, updateFonts],
  )

  const handleSaveFont = useCallback(
    async (font: AppFontSpec) => {
      const nextFonts =
        modalMode === 'add'
          ? [...currentFonts, font]
          : currentFonts.map((item, idx) => (idx === editIndex ? font : item))
      try {
        await persistFonts(nextFonts, `${app} font stack updated.`)
        setModalOpen(false)
        setEditIndex(null)
      } catch (err) {
        error('Save failed', err instanceof Error ? err.message : 'Could not save fonts')
        throw err
      }
    },
    [modalMode, currentFonts, editIndex, persistFonts, app, error],
  )

  const handleConfirmDelete = async () => {
    if (deleteIndex === null || currentFonts.length <= 1) return
    const removed = currentFonts[deleteIndex]
    const nextFonts = currentFonts.filter((_, idx) => idx !== deleteIndex)
    try {
      await persistFonts(nextFonts, `Removed ${removed?.family ?? 'font'} from ${app}.`)
      setDeleteIndex(null)
    } catch (err) {
      setDeleteIndex(null)
      error('Remove failed', err instanceof Error ? err.message : 'Could not remove font')
    }
  }

  if (isLoading) return <SettingsLoading />
  if (isError) return <SettingsError />

  const leftNavItems: SettingsSectionRailItem<AppClient>[] = [
    {
      id: 'admin',
      label: 'Admin Portal',
      icon: Shield,
      count: app === 'admin' ? currentFonts.length : undefined,
    },
    {
      id: 'driver',
      label: 'Driver App',
      icon: Car,
      count: app === 'driver' ? currentFonts.length : undefined,
    },
    {
      id: 'rider',
      label: 'Rider App',
      icon: User,
      count: app === 'rider' ? currentFonts.length : undefined,
    },
  ]

  const columns: DataTableColumn<FontTableRow>[] = [
    {
      key: 'family',
      label: 'Font Family',
      align: 'left',
      render: (_val: string, row) => (
        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-[#1F2B6D]/10 dark:bg-blue-500/20 text-[11px] font-bold text-[#1F2B6D] dark:text-blue-300 font-mono shrink-0">
            {row.index + 1}
          </span>
          <div className="min-w-0">
            <p
              className="text-xs font-bold text-[#1F2B6D] dark:text-white truncate"
              style={{ fontFamily: row.family || 'inherit' }}
            >
              {row.family}
            </p>
            {row.url && (
              <p className="text-[10.5px] font-mono text-slate-400 truncate max-w-[220px]">
                {row.url}
              </p>
            )}
          </div>
        </div>
      ),
    },
    {
      key: 'weight',
      label: 'Weight & Style',
      align: 'left',
      render: (_val: string, row) => (
        <span className="text-xs font-mono font-semibold text-slate-800 dark:text-slate-200 capitalize">
          {row.weight} · {row.style}
        </span>
      ),
    },
    {
      key: 'source',
      label: 'Source',
      align: 'center',
      render: (val: FontTableRow['source']) => (
        <StatusPill label={SOURCE_LABEL[val]} tone="blue" showDot={false} />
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
          className="inline-flex items-center justify-end gap-1.5"
          onClick={(e) => e.stopPropagation()}
        >
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!canWrite}
            onClick={() => openEdit(row.index)}
            icon={<Pencil className="w-3.5 h-3.5" />}
          >
            Edit
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!canWrite || currentFonts.length <= 1 || updateFonts.isPending}
            onClick={() => setDeleteIndex(row.index)}
            icon={<Trash2 className="w-3.5 h-3.5 text-rose-500" />}
            aria-label={`Remove ${row.family}`}
          />
        </div>
      ),
    },
  ]

  const activeMeta = APP_META[app]
  const fontBeingRemoved = deleteIndex !== null ? currentFonts[deleteIndex] : null

  return (
    <>
      <div className={SETTINGS_STUDIO_GRID_CLASS}>
        {/* Column 1: Client App Selector Rail */}
        <SettingsSectionRail
          items={leftNavItems}
          activeId={app}
          onSelect={(nextApp) => setApp(nextApp)}
        />

        {/* Column 2: Fonts Table */}
        <div className="min-w-0 space-y-4">
          <SectionCard
            title={`${activeMeta.label} Font Stack`}
            subtitle={activeMeta.subtitle}
            icon={<Type className="w-4 h-4" />}
            hideDividers
            className="rounded-2xl"
            bodyClassName="p-0"
            headerRight={
              <div className="flex items-center gap-2">
                <StatusPill label={`${rows.length} Fonts`} tone="blue" showDot={false} />
                {canWrite && (
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={openAdd}
                    icon={<Plus className="w-3.5 h-3.5" />}
                  >
                    Add Font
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
                onRowClick={(row) => openEdit(row.index)}
                className="border-0 rounded-none shadow-none"
              />
            </div>
          </SectionCard>
        </div>

        {/* Column 3: Sticky Right Interactive Font Preview */}
        <div className="lg:sticky lg:top-4">
          <FontsPreview fonts={currentFonts} app={app} />
        </div>
      </div>

      <FontEditModal
        isOpen={modalOpen}
        app={app}
        mode={modalMode}
        initialFont={editIndex !== null ? (currentFonts[editIndex] ?? null) : null}
        isPending={updateFonts.isPending}
        onClose={() => {
          setModalOpen(false)
          setEditIndex(null)
        }}
        onSubmit={handleSaveFont}
      />

      <ConfirmationModal
        isOpen={deleteIndex !== null}
        title={`Remove ${fontBeingRemoved?.family ?? 'Font'}?`}
        description={`This removes ${fontBeingRemoved?.family ?? 'this font'} (${fontBeingRemoved?.weight ?? '400'}) from the ${app} font stack.`}
        confirmText="Remove Font"
        cancelText="Cancel"
        variant="danger"
        loading={updateFonts.isPending}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteIndex(null)}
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

export default FontsSettingsPage
