import React, { useCallback, useEffect, useMemo, useState } from 'react'
import {
  BarChart3,
  Layers,
  Palette,
  PanelLeft,
  Pencil,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { SuccessModal } from '@/shared/components/SuccessModal'
import { Button } from '@/shared/components/ui/Button'
import { SectionCard, StatusPill } from '@/shared/components/executive'
import { hasPermission } from '@/infrastructure/permissions'
import { useToast } from '@/shared/context/toast'
import { useAuthStore } from '@/store/auth.store'
import { type ThemeTokens } from '@/design-system/tokens'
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
  PublishBar,
  ThemePreview,
} from '../components'
import {
  ThemeSectionEditModal,
  type ThemeSectionKey,
} from '../components/ThemeSectionEditModal'
import { useThemes, useUpdateTheme } from '../hooks'
import type { ThemeFormValues } from '../schemas'
import {
  buildUpdateThemeBody,
  findThemeRecord,
  resolveThemeTokens,
} from '../services'
import type { AppClient, AppColorScheme } from '../types'

type ThemeSectionFilter = ThemeSectionKey | 'ALL'

interface ThemeTokenRow {
  id: string
  section: ThemeSectionKey
  label: string
  tokenKey: string
  value: string
  isColor: boolean
}

function tokensToFormValues(
  app: AppClient,
  colorScheme: AppColorScheme,
  tokens: ThemeTokens,
): ThemeFormValues {
  return {
    app,
    colorScheme,
    colors: {
      brand: tokens.colors.brand,
      semantic: tokens.colors.semantic,
      surface: tokens.colors.surface,
      sidebar: tokens.colors.sidebar,
      chart: tokens.colors.chart,
    },
    typographySize: { ...tokens.typography.size },
    radii: {
      sm: tokens.radii.sm,
      md: tokens.radii.md,
      lg: tokens.radii.lg,
      xl: tokens.radii.xl,
    },
  }
}

function formValuesToTokens(values: ThemeFormValues, base: ThemeTokens): ThemeTokens {
  return {
    ...base,
    colors: {
      ...base.colors,
      brand: { ...base.colors.brand, ...values.colors.brand },
      semantic: { ...base.colors.semantic, ...values.colors.semantic },
      surface: { ...base.colors.surface, ...values.colors.surface },
      sidebar: { ...base.colors.sidebar, ...values.colors.sidebar },
      chart: { ...base.colors.chart, ...values.colors.chart },
    },
    typography: {
      ...base.typography,
      size: { ...base.typography.size, ...values.typographySize },
    },
    radii: {
      ...base.radii,
      ...values.radii,
    },
  }
}

function buildThemeRows(values: ThemeFormValues): ThemeTokenRow[] {
  const pushColors = (
    section: Exclude<ThemeSectionKey, 'scale'>,
    entries: Array<[string, string, string]>,
  ): ThemeTokenRow[] =>
    entries.map(([key, label, val]) => ({
      id: `${section}.${key}`,
      section,
      label,
      tokenKey: `colors.${section}.${key}`,
      value: val,
      isColor: true,
    }))

  return [
    ...pushColors('brand', [
      ['primary', 'Primary', values.colors.brand.primary],
      ['primaryHover', 'Primary Hover', values.colors.brand.primaryHover],
      ['primaryActive', 'Primary Active', values.colors.brand.primaryActive],
      ['onPrimary', 'On Primary', values.colors.brand.onPrimary],
      ['primaryLight', 'Primary Light', values.colors.brand.primaryLight],
    ]),
    ...pushColors('semantic', [
      ['success', 'Success', values.colors.semantic.success],
      ['successSurface', 'Success Surface', values.colors.semantic.successSurface],
      ['warning', 'Warning', values.colors.semantic.warning],
      ['warningSurface', 'Warning Surface', values.colors.semantic.warningSurface],
      ['danger', 'Danger', values.colors.semantic.danger],
      ['dangerSurface', 'Danger Surface', values.colors.semantic.dangerSurface],
      ['info', 'Info', values.colors.semantic.info],
      ['infoSurface', 'Info Surface', values.colors.semantic.infoSurface],
    ]),
    ...pushColors('surface', [
      ['background', 'Background', values.colors.surface.background],
      ['foreground', 'Foreground', values.colors.surface.foreground],
      ['card', 'Card', values.colors.surface.card],
      ['muted', 'Muted', values.colors.surface.muted],
      ['mutedForeground', 'Muted Foreground', values.colors.surface.mutedForeground],
      ['accent', 'Accent', values.colors.surface.accent],
      ['accentForeground', 'Accent Foreground', values.colors.surface.accentForeground],
      ['border', 'Border', values.colors.surface.border],
      ['input', 'Input', values.colors.surface.input],
      ['ring', 'Ring', values.colors.surface.ring],
      ['popover', 'Popover', values.colors.surface.popover],
      ['popoverForeground', 'Popover Foreground', values.colors.surface.popoverForeground],
    ]),
    ...pushColors('sidebar', [
      ['background', 'Background', values.colors.sidebar.background],
      ['foreground', 'Foreground', values.colors.sidebar.foreground],
      ['primary', 'Primary', values.colors.sidebar.primary],
      ['primaryForeground', 'Primary Foreground', values.colors.sidebar.primaryForeground],
      ['accent', 'Accent', values.colors.sidebar.accent],
      ['accentForeground', 'Accent Foreground', values.colors.sidebar.accentForeground],
      ['border', 'Border', values.colors.sidebar.border],
      ['ring', 'Ring', values.colors.sidebar.ring],
    ]),
    ...pushColors('chart', [
      ['chart1', 'Chart 1', values.colors.chart.chart1],
      ['chart2', 'Chart 2', values.colors.chart.chart2],
      ['chart3', 'Chart 3', values.colors.chart.chart3],
      ['chart4', 'Chart 4', values.colors.chart.chart4],
      ['chart5', 'Chart 5', values.colors.chart.chart5],
    ]),
    ...(['xs', 'sm', 'md', 'lg', 'xl', '2xl', '3xl'] as const).map((k) => ({
      id: `scale.type.${k}`,
      section: 'scale' as const,
      label: `Font Size · ${k.toUpperCase()}`,
      tokenKey: `typography.size.${k}`,
      value: `${values.typographySize[k]} px`,
      isColor: false,
    })),
    ...(['sm', 'md', 'lg', 'xl'] as const).map((k) => ({
      id: `scale.radii.${k}`,
      section: 'scale' as const,
      label: `Corner Radius · ${k.toUpperCase()}`,
      tokenKey: `radii.${k}`,
      value: `${values.radii[k]} px`,
      isColor: false,
    })),
  ]
}

const SECTION_ICONS: Record<ThemeSectionKey, React.ReactNode> = {
  brand: <Palette className="w-3.5 h-3.5" />,
  semantic: <ShieldCheck className="w-3.5 h-3.5" />,
  surface: <Layers className="w-3.5 h-3.5" />,
  sidebar: <PanelLeft className="w-3.5 h-3.5" />,
  chart: <BarChart3 className="w-3.5 h-3.5" />,
  scale: <SlidersHorizontal className="w-3.5 h-3.5" />,
}

const SECTION_LABEL: Record<ThemeSectionKey, string> = {
  brand: 'Brand',
  semantic: 'Semantic',
  surface: 'Surfaces',
  sidebar: 'Sidebar',
  chart: 'Chart',
  scale: 'Type & Radii',
}

const SECTION_TITLE: Record<ThemeSectionFilter, string> = {
  ALL: 'All Theme Tokens',
  brand: 'Brand Color Palette',
  semantic: 'Semantic Status Tokens',
  surface: 'Surfaces, Borders & Text',
  sidebar: 'Navigation Sidebar Palette',
  chart: 'Analytics Chart Palette',
  scale: 'Typography Scale & Border Radii',
}

const SECTION_SUBTITLE: Record<ThemeSectionFilter, string> = {
  ALL: 'All design tokens for the selected app and color scheme. Click Edit on any group to modify.',
  brand: 'Configure primary brand actions, hover states, contrast foreground, and light tints.',
  semantic: 'Success, warning, danger, and informational badge and alert color pairs.',
  surface: 'Page canvas, card backgrounds, borders, input fields, and foreground typography.',
  sidebar: 'Background, active indicators, hover accents, and border colors for side navigation.',
  chart: 'Sequential color series applied across dashboard and metrics charts.',
  scale: 'Remote font pixel scale (xs–3xl) and rounded corner radii (sm–xl) per bundle.',
}

export const ThemeSettingsPage: React.FC = () => {
  const { user } = useAuthStore()
  const canWrite = hasPermission(user, 'settings:write')
  const { error } = useToast()
  const { data: themes = [], isLoading, isError } = useThemes()
  const updateTheme = useUpdateTheme()

  const [app, setApp] = useState<AppClient>('admin')
  const [colorScheme, setColorScheme] = useState<AppColorScheme>('light')
  const [activeSection, setActiveSection] = useState<ThemeSectionFilter>('brand')
  const [editModalOpen, setEditModalOpen] = useState(false)
  const [editSection, setEditSection] = useState<ThemeSectionKey | null>(null)
  const [liveOverrides, setLiveOverrides] = useState<Record<string, ThemeFormValues>>({})
  const [successNotice, setSuccessNotice] = useState<{ title: string; message: string } | null>(null)

  useEffect(() => {
    setLiveOverrides({})
  }, [themes])

  const overrideKey = `${app}:${colorScheme}`

  const savedValues = useMemo(() => {
    const record = findThemeRecord(themes, app, colorScheme)
    const tokens = resolveThemeTokens(record, app, colorScheme)
    return tokensToFormValues(app, colorScheme, tokens)
  }, [app, colorScheme, themes])

  const currentValues = liveOverrides[overrideKey] ?? savedValues

  const rows = useMemo(() => buildThemeRows(currentValues), [currentValues])

  const visibleRows = useMemo(
    () => (activeSection === 'ALL' ? rows : rows.filter((r) => r.section === activeSection)),
    [rows, activeSection],
  )

  const headerActions = useMemo(
    () => <PublishBar compact app={app} colorScheme={colorScheme} />,
    [app, colorScheme],
  )
  usePlatformPageActions(headerActions)

  const openEdit = useCallback(
    (section: ThemeSectionKey) => {
      if (!canWrite) return
      setEditSection(section)
      setEditModalOpen(true)
    },
    [canWrite],
  )

  const handleSave = useCallback(
    async (values: ThemeFormValues) => {
      const base = resolveThemeTokens(
        findThemeRecord(themes, values.app, values.colorScheme),
        values.app,
        values.colorScheme,
      )
      const tokens = formValuesToTokens(values, base)
      try {
        await updateTheme.mutateAsync(
          buildUpdateThemeBody(values.app, values.colorScheme, tokens),
        )
        setLiveOverrides((prev) => ({
          ...prev,
          [`${values.app}:${values.colorScheme}`]: values,
        }))
        setEditModalOpen(false)
        setEditSection(null)
        setSuccessNotice({
          title: 'Theme Tokens Saved',
          message: `${values.app} ${values.colorScheme} theme tokens have been updated.`,
        })
      } catch (err) {
        error('Save failed', err instanceof Error ? err.message : 'Could not save theme')
        throw err
      }
    },
    [themes, updateTheme, error],
  )

  if (isLoading) return <SettingsLoading />
  if (isError) return <SettingsError />

  const leftNavItems: SettingsSectionRailItem<ThemeSectionFilter>[] = [
    { id: 'ALL', label: 'All Tokens', icon: Palette, count: rows.length },
    { id: 'brand', label: 'Brand Palette', icon: Palette },
    { id: 'semantic', label: 'Semantic Status', icon: ShieldCheck },
    { id: 'surface', label: 'Surfaces & Text', icon: Layers },
    { id: 'sidebar', label: 'Navigation Sidebar', icon: PanelLeft },
    { id: 'chart', label: 'Chart Palette', icon: BarChart3 },
    { id: 'scale', label: 'Type & Radii', icon: SlidersHorizontal },
  ]

  const currentIcon =
    activeSection === 'ALL' ? (
      <Palette className="w-4 h-4" />
    ) : (
      SECTION_ICONS[activeSection]
    )

  const columns: DataTableColumn<ThemeTokenRow>[] = [
    {
      key: 'label',
      label: 'Token',
      align: 'left',
      render: (_val: string, row) => (
        <div className="flex items-center gap-2.5">
          {row.isColor ? (
            <span
              className="w-7 h-7 rounded-lg border border-slate-200 dark:border-slate-700 shadow-2xs shrink-0"
              style={{ backgroundColor: row.value }}
            />
          ) : (
            <div className="w-7 h-7 rounded-lg bg-[#1F2B6D]/[0.07] dark:bg-slate-800 text-[#1F2B6D] dark:text-blue-400 flex items-center justify-center shrink-0">
              {SECTION_ICONS[row.section]}
            </div>
          )}
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#1F2B6D] dark:text-white truncate">
              {row.label}
            </p>
            <p className="text-[10.5px] font-mono text-slate-400 dark:text-slate-500 truncate">
              {row.tokenKey}
            </p>
          </div>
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
              className="w-3.5 h-3.5 rounded-full border border-slate-200 dark:border-slate-700 shrink-0"
              style={{ backgroundColor: val }}
            />
          )}
          <span className="text-xs font-bold font-mono text-slate-900 dark:text-white">
            {val}
          </span>
        </div>
      ),
    },
    ...(activeSection === 'ALL'
      ? [
          {
            key: 'section' as keyof ThemeTokenRow,
            label: 'Group',
            align: 'center' as const,
            render: (val: string) => (
              <StatusPill
                label={SECTION_LABEL[val as ThemeSectionKey]}
                tone="blue"
                showDot={false}
              />
            ),
          },
        ]
      : []),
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
            onClick={() => openEdit(row.section)}
            icon={<Pencil className="w-3.5 h-3.5" />}
          >
            Edit
          </Button>
        </div>
      ),
    },
  ]

  const targetSectionForHeader: ThemeSectionKey =
    activeSection === 'ALL' ? 'brand' : activeSection

  return (
    <>
      <div className={SETTINGS_STUDIO_GRID_CLASS}>
        {/* Column 1: Inner Vertical Sub-Section Rail */}
        <SettingsSectionRail
          items={leftNavItems}
          activeId={activeSection}
          onSelect={(sec) => setActiveSection(sec)}
        />

        {/* Column 2: Target Switcher + Token Table */}
        <div className="min-w-0 space-y-4">
          <SectionCard
            title={SECTION_TITLE[activeSection]}
            subtitle={SECTION_SUBTITLE[activeSection]}
            icon={currentIcon}
            hideDividers
            className="rounded-2xl"
            bodyClassName="p-0"
            headerRight={
              <div className="flex items-center gap-2">
                <StatusPill
                  label={`${visibleRows.length} Tokens`}
                  tone="blue"
                  showDot={false}
                />
                {canWrite && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => openEdit(targetSectionForHeader)}
                    icon={<Pencil className="w-3.5 h-3.5" />}
                  >
                    Edit {SECTION_LABEL[targetSectionForHeader]}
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

            <DataTable
              columns={columns}
              data={visibleRows}
              rowIdKey="id"
              pageSizeOptions={[100]}
              hideToolbar
              hidePagination
              compact
              onRowClick={(row) => openEdit(row.section)}
              className="border-0 rounded-none shadow-none"
            />
          </SectionCard>
        </div>

        {/* Column 3: Sticky Right Interactive Theme Preview */}
        <div className="lg:sticky lg:top-4">
          <ThemePreview
            draft={{
              colors: currentValues.colors,
              radii: currentValues.radii,
              typographySize: currentValues.typographySize,
            }}
            app={app}
            colorScheme={colorScheme}
          />
        </div>
      </div>

      <ThemeSectionEditModal
        isOpen={editModalOpen}
        section={editSection}
        app={app}
        colorScheme={colorScheme}
        values={currentValues}
        isPending={updateTheme.isPending}
        onClose={() => {
          setEditModalOpen(false)
          setEditSection(null)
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

export default ThemeSettingsPage
