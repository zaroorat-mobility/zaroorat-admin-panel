import React, { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  MousePointerClick,
  Pencil,
  SlidersHorizontal,
  Sparkles,
  Square,
} from 'lucide-react'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { SuccessModal } from '@/shared/components/SuccessModal'
import { Button } from '@/shared/components/ui/Button'
import { SectionCard, StatusPill } from '@/shared/components/executive'
import { hasPermission } from '@/infrastructure/permissions'
import { useToast } from '@/shared/context/toast'
import { useAuthStore } from '@/store/auth.store'
import {
  type ButtonVariant,
  type ButtonVariantSpec,
  type ComponentSpecs,
} from '@/design-system/tokens'
import {
  SETTINGS_STUDIO_GRID_CLASS,
  SettingsError,
  SettingsLoading,
  SettingsSectionRail,
  type SettingsSectionRailItem,
} from '@/modules/platform/system-settings/components'
import { usePlatformPageActions } from '@/modules/platform/layout/platform-page-context'
import {
  AppConfigTargetBar,
  ComponentStylesPreview,
  PublishBar,
} from '../components'
import { ComponentVariantEditModal } from '../components/ComponentVariantEditModal'
import { useThemes, useUpdateTheme } from '../hooks'
import type { ComponentsFormValues } from '../schemas'
import {
  buildUpdateThemeBody,
  findThemeRecord,
  resolveThemeComponents,
} from '../services'
import type { AppClient, AppColorScheme } from '../types'

type VariantFilter = ButtonVariant | 'ALL'

const VARIANT_ORDER: ReadonlyArray<ButtonVariant> = [
  'primary',
  'secondary',
  'outline',
  'ghost',
  'danger',
  'success',
]

const VARIANT_LABEL: Record<ButtonVariant, string> = {
  primary: 'Primary',
  secondary: 'Secondary',
  outline: 'Outline',
  ghost: 'Ghost',
  danger: 'Danger',
  success: 'Success',
}

interface VariantOverviewRow {
  id: ButtonVariant
  label: string
  bg: string
  text: string
  border: string
  borderRadius: number
  height: number
  fontSize: number
  fontWeight: string
}

interface VariantSpecRow {
  id: string
  label: string
  hint: string
  value: string
  isColor: boolean
}

function normalizeVariant(spec: ComponentSpecs['button'][ButtonVariant]) {
  return {
    background: spec.background,
    backgroundHover: spec.backgroundHover ?? '',
    backgroundActive: spec.backgroundActive ?? '',
    backgroundDisabled: spec.backgroundDisabled ?? '',
    text: spec.text,
    textDisabled: spec.textDisabled ?? '',
    border: spec.border ?? '',
    borderRadius: spec.borderRadius,
    height: spec.height,
    fontSize: spec.fontSize,
    fontWeight: spec.fontWeight,
  }
}

function componentsToForm(
  app: AppClient,
  colorScheme: AppColorScheme,
  components: ComponentSpecs,
): ComponentsFormValues {
  return {
    app,
    colorScheme,
    button: {
      primary: normalizeVariant(components.button.primary),
      secondary: normalizeVariant(components.button.secondary),
      outline: normalizeVariant(components.button.outline),
      ghost: normalizeVariant(components.button.ghost),
      danger: normalizeVariant(components.button.danger),
      success: normalizeVariant(components.button.success),
    },
  }
}

export const ComponentStylesPage: React.FC = () => {
  const { user } = useAuthStore()
  const canWrite = hasPermission(user, 'settings:write')
  const { error } = useToast()
  const { data: themes = [], isLoading, isError } = useThemes()
  const updateTheme = useUpdateTheme()

  const [app, setApp] = useState<AppClient>('admin')
  const [colorScheme, setColorScheme] = useState<AppColorScheme>('light')
  const [activeFilter, setActiveFilter] = useState<VariantFilter>('ALL')
  const [previewVariant, setPreviewVariant] = useState<ButtonVariant>('primary')
  const [editModalOpen, setEditModalOpen] = useState(false)
  const [editVariant, setEditVariant] = useState<ButtonVariant | null>(null)
  const [liveOverrides, setLiveOverrides] = useState<Record<string, ComponentsFormValues>>({})
  const [successNotice, setSuccessNotice] = useState<{ title: string; message: string } | null>(null)

  useEffect(() => {
    setLiveOverrides({})
  }, [themes])

  const overrideKey = `${app}:${colorScheme}`

  const savedValues = useMemo(() => {
    const record = findThemeRecord(themes, app, colorScheme)
    const components = resolveThemeComponents(record, app, colorScheme)
    return componentsToForm(app, colorScheme, components)
  }, [app, colorScheme, themes])

  const currentValues = liveOverrides[overrideKey] ?? savedValues

  const headerActions = useMemo(
    () => <PublishBar compact app={app} colorScheme={colorScheme} />,
    [app, colorScheme],
  )
  usePlatformPageActions(headerActions)

  const openEdit = useCallback(
    (variant: ButtonVariant) => {
      if (!canWrite) return
      setPreviewVariant(variant)
      setEditVariant(variant)
      setEditModalOpen(true)
    },
    [canWrite],
  )

  const handleSave = useCallback(
    async (values: ComponentsFormValues) => {
      const base = resolveThemeComponents(
        findThemeRecord(themes, values.app, values.colorScheme),
        values.app,
        values.colorScheme,
      )
      const cleanVariant = (
        variant: ComponentsFormValues['button'][ButtonVariant],
        fallback: ButtonVariantSpec,
      ): ButtonVariantSpec => ({
        background: variant.background || fallback.background,
        text: variant.text || fallback.text,
        borderRadius: variant.borderRadius ?? fallback.borderRadius,
        height: variant.height ?? fallback.height,
        fontSize: variant.fontSize ?? fallback.fontSize,
        fontWeight: variant.fontWeight || fallback.fontWeight,
        ...(variant.backgroundHover ? { backgroundHover: variant.backgroundHover } : {}),
        ...(variant.backgroundActive ? { backgroundActive: variant.backgroundActive } : {}),
        ...(variant.backgroundDisabled ? { backgroundDisabled: variant.backgroundDisabled } : {}),
        ...(variant.textDisabled ? { textDisabled: variant.textDisabled } : {}),
        ...(variant.border ? { border: variant.border } : {}),
      })
      const components: ComponentSpecs = {
        ...base,
        button: {
          primary: cleanVariant(values.button.primary, base.button.primary),
          secondary: cleanVariant(values.button.secondary, base.button.secondary),
          outline: cleanVariant(values.button.outline, base.button.outline),
          ghost: cleanVariant(values.button.ghost, base.button.ghost),
          danger: cleanVariant(values.button.danger, base.button.danger),
          success: cleanVariant(values.button.success, base.button.success),
        },
      }
      try {
        await updateTheme.mutateAsync(
          buildUpdateThemeBody(values.app, values.colorScheme, undefined, components),
        )
        setLiveOverrides((prev) => ({
          ...prev,
          [`${values.app}:${values.colorScheme}`]: values,
        }))
        setEditModalOpen(false)
        setEditVariant(null)
        setSuccessNotice({
          title: 'Component Styles Saved',
          message: `${values.app} ${values.colorScheme} button styles have been updated successfully.`,
        })
      } catch (err) {
        error('Save failed', err instanceof Error ? err.message : 'Could not save components')
        throw err
      }
    },
    [themes, updateTheme, error],
  )

  const overviewRows: VariantOverviewRow[] = useMemo(
    () =>
      VARIANT_ORDER.map((v) => {
        const spec = currentValues.button[v]
        return {
          id: v,
          label: `${VARIANT_LABEL[v]} Button`,
          bg: spec.background,
          text: spec.text,
          border: spec.border ?? '',
          borderRadius: spec.borderRadius,
          height: spec.height,
          fontSize: spec.fontSize,
          fontWeight: spec.fontWeight,
        }
      }),
    [currentValues],
  )

  const detailRows: VariantSpecRow[] = useMemo(() => {
    if (activeFilter === 'ALL') return []
    const spec = currentValues.button[activeFilter]
    return [
      { id: 'bg', label: 'Background', hint: 'Default button fill color', value: spec.background, isColor: true },
      {
        id: 'bgHover',
        label: 'Background Hover',
        hint: 'Fill color on pointer hover',
        value: spec.backgroundHover || '—',
        isColor: Boolean(spec.backgroundHover),
      },
      { id: 'text', label: 'Text Color', hint: 'Label & icon color', value: spec.text, isColor: true },
      {
        id: 'border',
        label: 'Border Color',
        hint: 'Stroke color (if outlined)',
        value: spec.border || 'Transparent',
        isColor: Boolean(spec.border),
      },
      { id: 'radius', label: 'Border Radius', hint: 'Corner roundness', value: `${spec.borderRadius} px`, isColor: false },
      { id: 'height', label: 'Height', hint: 'Button container height', value: `${spec.height} px`, isColor: false },
      { id: 'fontSize', label: 'Font Size', hint: 'Label text size', value: `${spec.fontSize} px`, isColor: false },
      { id: 'fontWeight', label: 'Font Weight', hint: 'CSS font weight token', value: spec.fontWeight, isColor: false },
    ]
  }, [activeFilter, currentValues])

  if (isLoading) return <SettingsLoading />
  if (isError) return <SettingsError />

  const leftNavItems: SettingsSectionRailItem<VariantFilter>[] = [
    { id: 'ALL', label: 'All Variants', icon: SlidersHorizontal, count: VARIANT_ORDER.length },
    { id: 'primary', label: 'Primary Button', icon: Sparkles },
    { id: 'secondary', label: 'Secondary Button', icon: Square },
    { id: 'outline', label: 'Outline Button', icon: SlidersHorizontal },
    { id: 'ghost', label: 'Ghost Button', icon: MousePointerClick },
    { id: 'danger', label: 'Danger Button', icon: AlertTriangle },
    { id: 'success', label: 'Success Button', icon: CheckCircle2 },
  ]

  const overviewColumns: DataTableColumn<VariantOverviewRow>[] = [
    {
      key: 'label',
      label: 'Variant',
      align: 'left',
      render: (_val: string, row) => (
        <div className="flex items-center gap-3">
          <span
            className="inline-flex items-center justify-center px-3 text-[11px] shrink-0"
            style={{
              backgroundColor: row.bg,
              color: row.text,
              border: row.border ? `1px solid ${row.border}` : '1px solid transparent',
              borderRadius: `${Math.min(row.borderRadius, 12)}px`,
              height: '28px',
              fontWeight: row.fontWeight,
            }}
          >
            {VARIANT_LABEL[row.id]}
          </span>
          <span className="text-xs font-bold text-[#1F2B6D] dark:text-white truncate">
            {row.label}
          </span>
        </div>
      ),
    },
    {
      key: 'bg',
      label: 'Colors (BG / Text)',
      align: 'left',
      render: (_val: string, row) => (
        <div className="inline-flex items-center gap-2 font-mono text-xs text-slate-700 dark:text-slate-200">
          <span
            className="w-3.5 h-3.5 rounded-full border border-slate-200 dark:border-slate-700"
            style={{ backgroundColor: row.bg }}
          />
          <span>{row.bg}</span>
          <span className="text-slate-400">/</span>
          <span
            className="w-3.5 h-3.5 rounded-full border border-slate-200 dark:border-slate-700"
            style={{ backgroundColor: row.text }}
          />
          <span>{row.text}</span>
        </div>
      ),
    },
    {
      key: 'height',
      label: 'Box & Type',
      align: 'center',
      render: (_val: number, row) => (
        <span className="text-xs font-mono text-slate-600 dark:text-slate-300">
          {row.height}px · r:{row.borderRadius} · {row.fontSize}px
        </span>
      ),
    },
    {
      key: 'id',
      label: 'Actions',
      align: 'right',
      render: (_val: string, row) => {
        const isPreviewing = previewVariant === row.id
        return (
          <div
            className="inline-flex items-center justify-end gap-1.5"
            onClick={(e) => e.stopPropagation()}
          >
            <Button
              type="button"
              variant={isPreviewing ? 'primary' : 'outline'}
              size="sm"
              onClick={() => setPreviewVariant(row.id)}
              icon={<Eye className="w-3.5 h-3.5" />}
            >
              {isPreviewing ? 'Previewing' : 'Preview'}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!canWrite}
              onClick={() => openEdit(row.id)}
              icon={<Pencil className="w-3.5 h-3.5" />}
            >
              Edit
            </Button>
          </div>
        )
      },
    },
  ]

  const detailColumns: DataTableColumn<VariantSpecRow>[] = [
    {
      key: 'label',
      label: 'Property',
      align: 'left',
      render: (_val: string, row) => (
        <div className="min-w-0">
          <p className="text-xs font-bold text-[#1F2B6D] dark:text-white truncate">{row.label}</p>
          <p className="text-[10.5px] text-slate-500 dark:text-slate-400 truncate">{row.hint}</p>
        </div>
      ),
    },
    {
      key: 'value',
      label: 'Current Value',
      align: 'left',
      render: (val: string, row) => (
        <div className="inline-flex items-center gap-2">
          {row.isColor && (
            <span
              className="w-4 h-4 rounded-md border border-slate-200 dark:border-slate-700 shrink-0"
              style={{ backgroundColor: val }}
            />
          )}
          <span className="text-xs font-bold font-mono text-slate-900 dark:text-white">
            {val}
          </span>
        </div>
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
            onClick={() => {
              if (activeFilter !== 'ALL') openEdit(activeFilter)
            }}
            icon={<Pencil className="w-3.5 h-3.5" />}
          >
            Edit
          </Button>
        </div>
      ),
    },
  ]

  const targetVariantForHeader: ButtonVariant =
    activeFilter === 'ALL' ? previewVariant : activeFilter

  return (
    <>
      <div className={SETTINGS_STUDIO_GRID_CLASS}>
        {/* Column 1: Button Variant Selector Rail */}
        <SettingsSectionRail
          items={leftNavItems}
          activeId={activeFilter}
          onSelect={(sec) => {
            setActiveFilter(sec)
            if (sec !== 'ALL') setPreviewVariant(sec)
          }}
        />

        {/* Column 2: Variant Table */}
        <div className="min-w-0 space-y-4">
          <SectionCard
            title={
              activeFilter === 'ALL'
                ? 'All Button Variants'
                : `Button Variant · ${VARIANT_LABEL[activeFilter]}`
            }
            subtitle="Configure colors, hover contrast, corner radius, height, and font weight for remote buttons."
            icon={<SlidersHorizontal className="w-4 h-4" />}
            hideDividers
            className="rounded-2xl"
            bodyClassName="p-0"
            headerRight={
              <div className="flex items-center gap-2">
                <StatusPill
                  label={
                    activeFilter === 'ALL'
                      ? `${overviewRows.length} Variants`
                      : `${detailRows.length} Specs`
                  }
                  tone="blue"
                  showDot={false}
                />
                {canWrite && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => openEdit(targetVariantForHeader)}
                    icon={<Pencil className="w-3.5 h-3.5" />}
                  >
                    Edit {VARIANT_LABEL[targetVariantForHeader]}
                  </Button>
                )}
              </div>
            }
          >
            <div className="px-5 pt-3 pb-3">
              <AppConfigTargetBar
                app={app}
                onAppChange={setApp}
                colorScheme={colorScheme}
                onSchemeChange={setColorScheme}
              />
            </div>

            {activeFilter === 'ALL' ? (
              <DataTable
                key="overview"
                columns={overviewColumns}
                data={overviewRows}
                rowIdKey="id"
                pageSizeOptions={[20]}
                hideToolbar
                hidePagination
                compact
                onRowClick={(row) => setPreviewVariant(row.id)}
                className="border-0 rounded-none shadow-none"
              />
            ) : (
              <DataTable
                key="detail"
                columns={detailColumns}
                data={detailRows}
                rowIdKey="id"
                pageSizeOptions={[20]}
                hideToolbar
                hidePagination
                compact
                onRowClick={() => openEdit(activeFilter)}
                className="border-0 rounded-none shadow-none"
              />
            )}
          </SectionCard>
        </div>

        {/* Column 3: Sticky Button Variant Live Showcase */}
        <div className="lg:sticky lg:top-4">
          <ComponentStylesPreview
            button={currentValues.button}
            activeVariant={previewVariant}
            app={app}
            colorScheme={colorScheme}
          />
        </div>
      </div>

      <ComponentVariantEditModal
        isOpen={editModalOpen}
        variant={editVariant}
        app={app}
        colorScheme={colorScheme}
        allValues={currentValues}
        isPending={updateTheme.isPending}
        onClose={() => {
          setEditModalOpen(false)
          setEditVariant(null)
        }}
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

export default ComponentStylesPage
