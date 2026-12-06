import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  BarChart3,
  Check,
  Layers,
  Palette,
  PanelLeft,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react'
import { Button } from '@/shared/components/ui/Button'
import { Modal } from '@/shared/components/ui/Modal'
import { ConfirmationModal } from '@/shared/components/ConfirmationModal'
import {
  SETTINGS_STUDIO_INPUT_CLASS,
  SettingFieldRow,
} from '@/modules/platform/system-settings/components'
import { cn } from '@/shared/utils'
import { themeFormSchema, type ThemeFormValues } from '../schemas'
import type { AppClient, AppColorScheme } from '../types'

export type ThemeSectionKey = 'brand' | 'semantic' | 'surface' | 'sidebar' | 'chart' | 'scale'

export interface ThemeSectionEditModalProps {
  isOpen: boolean
  section: ThemeSectionKey | null
  app: AppClient
  colorScheme: AppColorScheme
  values: ThemeFormValues
  isPending?: boolean
  onClose: () => void
  onSubmit: (values: ThemeFormValues) => Promise<void>
}

interface ColorTokenSpec<G extends keyof ThemeFormValues['colors']> {
  key: keyof ThemeFormValues['colors'][G] & string
  label: string
}

const SECTION_META: Record<
  ThemeSectionKey,
  { title: string; subtitle: string; icon: React.ReactNode; confirmDescription: string }
> = {
  brand: {
    title: 'Brand Color Palette',
    subtitle: 'Configure primary brand actions, hover states, contrast foreground, and light tints.',
    icon: <Palette className="w-5 h-5" />,
    confirmDescription:
      'Updated brand palette tokens will apply to the selected app & color scheme draft immediately.',
  },
  semantic: {
    title: 'Semantic Status Tokens',
    subtitle: 'Success, warning, danger, and informational badge and alert color pairs.',
    icon: <ShieldCheck className="w-5 h-5" />,
    confirmDescription:
      'Updated semantic status colors will affect badges, alerts, and toast surfaces for this theme.',
  },
  surface: {
    title: 'Surfaces, Borders & Text',
    subtitle: 'Page canvas, card backgrounds, borders, input fields, and foreground typography.',
    icon: <Layers className="w-5 h-5" />,
    confirmDescription:
      'Updated surface, border, and foreground tokens will alter the base visual theme.',
  },
  sidebar: {
    title: 'Navigation Sidebar Palette',
    subtitle: 'Background, active indicators, hover accents, and border colors for side navigation.',
    icon: <PanelLeft className="w-5 h-5" />,
    confirmDescription:
      'Updated sidebar palette tokens will apply to navigation containers in this theme.',
  },
  chart: {
    title: 'Analytics Chart Palette',
    subtitle: 'Sequential color series applied across dashboard and metrics charts.',
    icon: <BarChart3 className="w-5 h-5" />,
    confirmDescription:
      'Updated chart palette colors will apply to analytics visualizations for this bundle.',
  },
  scale: {
    title: 'Typography Scale & Border Radii',
    subtitle: 'Remote font pixel scale (xs–3xl) and rounded corner radii (sm–xl) per bundle.',
    icon: <SlidersHorizontal className="w-5 h-5" />,
    confirmDescription:
      'Typography sizes and border radii changes will adjust spacing and geometry across the theme.',
  },
}

const BRAND_FIELDS: ReadonlyArray<ColorTokenSpec<'brand'>> = [
  { key: 'primary', label: 'Primary' },
  { key: 'primaryHover', label: 'Primary Hover' },
  { key: 'primaryActive', label: 'Primary Active' },
  { key: 'onPrimary', label: 'On Primary' },
  { key: 'primaryLight', label: 'Primary Light' },
]

const SEMANTIC_FIELDS: ReadonlyArray<ColorTokenSpec<'semantic'>> = [
  { key: 'success', label: 'Success' },
  { key: 'successSurface', label: 'Success Surface' },
  { key: 'warning', label: 'Warning' },
  { key: 'warningSurface', label: 'Warning Surface' },
  { key: 'danger', label: 'Danger' },
  { key: 'dangerSurface', label: 'Danger Surface' },
  { key: 'info', label: 'Info' },
  { key: 'infoSurface', label: 'Info Surface' },
]

const SURFACE_FIELDS: ReadonlyArray<ColorTokenSpec<'surface'>> = [
  { key: 'background', label: 'Background' },
  { key: 'foreground', label: 'Foreground' },
  { key: 'card', label: 'Card' },
  { key: 'muted', label: 'Muted' },
  { key: 'mutedForeground', label: 'Muted Foreground' },
  { key: 'accent', label: 'Accent' },
  { key: 'accentForeground', label: 'Accent Foreground' },
  { key: 'border', label: 'Border' },
  { key: 'input', label: 'Input' },
  { key: 'ring', label: 'Ring' },
  { key: 'popover', label: 'Popover' },
  { key: 'popoverForeground', label: 'Popover Foreground' },
]

const SIDEBAR_FIELDS: ReadonlyArray<ColorTokenSpec<'sidebar'>> = [
  { key: 'background', label: 'Background' },
  { key: 'foreground', label: 'Foreground' },
  { key: 'primary', label: 'Primary' },
  { key: 'primaryForeground', label: 'Primary Foreground' },
  { key: 'accent', label: 'Accent' },
  { key: 'accentForeground', label: 'Accent Foreground' },
  { key: 'border', label: 'Border' },
  { key: 'ring', label: 'Ring' },
]

const CHART_FIELDS: ReadonlyArray<ColorTokenSpec<'chart'>> = [
  { key: 'chart1', label: 'Chart 1' },
  { key: 'chart2', label: 'Chart 2' },
  { key: 'chart3', label: 'Chart 3' },
  { key: 'chart4', label: 'Chart 4' },
  { key: 'chart5', label: 'Chart 5' },
]

const TYPE_KEYS = ['xs', 'sm', 'md', 'lg', 'xl', '2xl', '3xl'] as const
const RADII_KEYS = ['sm', 'md', 'lg', 'xl'] as const

interface ColorInputCellProps {
  label: string
  value: string
  onChange: (val: string) => void
}

const ColorInputCell: React.FC<ColorInputCellProps> = ({ label, value, onChange }) => {
  const pickerValue = /^#[0-9A-Fa-f]{6}$/.test(value) ? value : '#000000'
  return (
    <div className="space-y-1.5 text-left">
      <label className="block text-xs font-bold text-[#1F2B6D] dark:text-slate-200 truncate">
        {label}
      </label>
      <div className="flex items-center gap-2">
        <input
          type="color"
          value={pickerValue}
          onChange={(e) => onChange(e.target.value.toUpperCase())}
          className="h-10 w-10 shrink-0 cursor-pointer rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-900 shadow-2xs"
          aria-label={`${label} color picker`}
        />
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={cn(SETTINGS_STUDIO_INPUT_CLASS, 'font-mono text-xs')}
        />
      </div>
    </div>
  )
}

export const ThemeSectionEditModal: React.FC<ThemeSectionEditModalProps> = ({
  isOpen,
  section,
  app,
  colorScheme,
  values,
  isPending = false,
  onClose,
  onSubmit,
}) => {
  const wasOpenRef = useRef(false)
  const [draft, setDraft] = useState<ThemeFormValues>(values)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  useEffect(() => {
    const justOpened = isOpen && !wasOpenRef.current
    wasOpenRef.current = isOpen
    if (!justOpened) return
    setDraft(values)
    setSaveError(null)
    setConfirmOpen(false)
  }, [isOpen, values])

  const isDirty = useMemo(
    () => JSON.stringify(draft) !== JSON.stringify(values),
    [draft, values],
  )

  const updateColor = <G extends keyof ThemeFormValues['colors']>(
    group: G,
    key: keyof ThemeFormValues['colors'][G] & string,
    val: string,
  ) => {
    setDraft((prev) => ({
      ...prev,
      colors: {
        ...prev.colors,
        [group]: {
          ...prev.colors[group],
          [key]: val,
        },
      },
    }))
  }

  const handleSaveClick = () => {
    const parsed = themeFormSchema.safeParse(draft)
    if (!parsed.success) {
      setSaveError(parsed.error.issues[0]?.message ?? 'Please enter valid color or numeric tokens.')
      return
    }
    setSaveError(null)
    setConfirmOpen(true)
  }

  const handleConfirm = async () => {
    setConfirmOpen(false)
    setSaveError(null)
    try {
      const parsed = themeFormSchema.parse(draft)
      await onSubmit(parsed)
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Could not save theme tokens')
    }
  }

  const handleClose = () => {
    if (!isPending) onClose()
  }

  if (!section) return null

  const meta = SECTION_META[section]

  const renderColorGroup = <G extends keyof ThemeFormValues['colors']>(
    group: G,
    specs: ReadonlyArray<ColorTokenSpec<G>>,
  ) => (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      {specs.map((spec) => (
        <ColorInputCell
          key={spec.key}
          label={spec.label}
          value={String(draft.colors[group][spec.key])}
          onChange={(val) => updateColor(group, spec.key, val)}
        />
      ))}
    </div>
  )

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={handleClose}
        size="lg"
        icon={meta.icon}
        title={`${meta.title} · ${app.toUpperCase()} (${colorScheme})`}
        subtitle={meta.subtitle}
        footer={
          <div className="flex items-center justify-between w-full gap-3">
            <div className="hidden sm:block text-xs text-slate-500 dark:text-slate-400">
              Publish bundle to push saved tokens to live apps.
            </div>
            <div className="flex items-center gap-2.5 ml-auto">
              <Button variant="outline" size="md" onClick={handleClose} disabled={isPending}>
                Cancel
              </Button>
              <Button
                type="button"
                variant="primary"
                size="md"
                loading={isPending}
                disabled={isPending || !isDirty}
                onClick={handleSaveClick}
                icon={<Check className="w-4 h-4" />}
              >
                Save Changes
              </Button>
            </div>
          </div>
        }
      >
        <div className="space-y-5 text-left">
          {saveError && (
            <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 px-4 py-3 text-xs font-medium text-rose-700 dark:text-rose-300">
              {saveError}
            </div>
          )}

          {section === 'brand' && renderColorGroup('brand', BRAND_FIELDS)}
          {section === 'semantic' && renderColorGroup('semantic', SEMANTIC_FIELDS)}
          {section === 'surface' && renderColorGroup('surface', SURFACE_FIELDS)}
          {section === 'sidebar' && renderColorGroup('sidebar', SIDEBAR_FIELDS)}
          {section === 'chart' && renderColorGroup('chart', CHART_FIELDS)}

          {section === 'scale' && (
            <div className="space-y-5">
              <div className="space-y-3">
                <p className="text-xs font-bold text-[#1F2B6D] dark:text-white">
                  Typography Sizes (px)
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {TYPE_KEYS.map((key) => (
                    <SettingFieldRow key={key} label={key.toUpperCase()}>
                      <input
                        type="number"
                        value={draft.typographySize[key]}
                        onChange={(e) => {
                          const val = Number(e.target.value)
                          setDraft((prev) => ({
                            ...prev,
                            typographySize: { ...prev.typographySize, [key]: val },
                          }))
                        }}
                        onWheel={(e) => e.currentTarget.blur()}
                        className={`${SETTINGS_STUDIO_INPUT_CLASS} font-mono font-semibold text-[#1F2B6D] dark:text-white`}
                      />
                    </SettingFieldRow>
                  ))}
                </div>
              </div>

              <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                <p className="text-xs font-bold text-[#1F2B6D] dark:text-white">
                  Corner Radii (px)
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {RADII_KEYS.map((key) => (
                    <SettingFieldRow key={key} label={key.toUpperCase()}>
                      <input
                        type="number"
                        value={draft.radii[key]}
                        onChange={(e) => {
                          const val = Number(e.target.value)
                          setDraft((prev) => ({
                            ...prev,
                            radii: { ...prev.radii, [key]: val },
                          }))
                        }}
                        onWheel={(e) => e.currentTarget.blur()}
                        className={`${SETTINGS_STUDIO_INPUT_CLASS} font-mono font-semibold text-[#1F2B6D] dark:text-white`}
                      />
                    </SettingFieldRow>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </Modal>

      <ConfirmationModal
        isOpen={confirmOpen}
        title={`Save ${meta.title}?`}
        description={meta.confirmDescription}
        confirmText="Save Changes"
        cancelText="Go Back"
        variant="info"
        loading={isPending}
        onConfirm={() => void handleConfirm()}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  )
}

export default ThemeSectionEditModal
