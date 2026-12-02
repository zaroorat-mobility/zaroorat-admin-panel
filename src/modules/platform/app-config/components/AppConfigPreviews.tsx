import React from 'react'
import { Check, Globe, Info, SlidersHorizontal, Sparkles, Type } from 'lucide-react'
import { SpecList, SpecRow, StatusPill } from '@/shared/components/executive'
import type { ButtonVariant } from '@/design-system/tokens'
import type { ComponentsFormValues } from '../schemas'
import type { AppClient, AppColorScheme } from '../types'

interface ComponentStylesPreviewProps {
  button: ComponentsFormValues['button']
  activeVariant: ButtonVariant
  app: AppClient
  colorScheme: AppColorScheme
}

export const ComponentStylesPreview: React.FC<ComponentStylesPreviewProps> = ({
  button,
  activeVariant,
  app,
  colorScheme,
}) => {
  const activeSpec = button[activeVariant]

  const renderStyledButton = (
    variantKey: ButtonVariant,
    label: string,
    state: 'default' | 'hover' | 'disabled' = 'default',
  ) => {
    const spec = button[variantKey]
    const bg =
      state === 'hover' && spec.backgroundHover
        ? spec.backgroundHover
        : state === 'disabled' && spec.backgroundDisabled
          ? spec.backgroundDisabled
          : spec.background
    const color =
      state === 'disabled' && spec.textDisabled ? spec.textDisabled : spec.text
    return (
      <button
        type="button"
        disabled={state === 'disabled'}
        className="px-4 inline-flex items-center justify-center transition cursor-default capitalize"
        style={{
          backgroundColor: bg,
          color,
          border: spec.border ? `1px solid ${spec.border}` : '1px solid transparent',
          borderRadius: `${spec.borderRadius}px`,
          height: `${spec.height}px`,
          fontSize: `${spec.fontSize}px`,
          fontWeight: spec.fontWeight,
          opacity: state === 'disabled' && !spec.backgroundDisabled ? 0.5 : 1,
        }}
      >
        {label}
      </button>
    )
  }

  return (
    <div className="w-full bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-sm p-4 space-y-3.5 select-none text-left">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <h3 className="text-xs sm:text-sm font-bold text-[#1F2B6D] dark:text-white">
            Interactive Preview
          </h3>
          <span
            title="Live button state and variant comparison synced with your draft specs"
            className="text-slate-400 hover:text-[#1F2B6D] cursor-help"
          >
            <Info className="w-3.5 h-3.5" />
          </span>
        </div>
        <StatusPill
          label={`${app} · ${colorScheme}`}
          tone="blue"
          className="capitalize"
          showDot={false}
        />
      </div>

      {/* Light Theme Showcase */}
      <div className="rounded-2xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/90 dark:border-slate-700/80 p-4 space-y-3.5">
        <div className="space-y-2">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Selected · {activeVariant} States
          </p>
          <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 p-3 flex flex-wrap items-center gap-2 shadow-2xs">
            {renderStyledButton(activeVariant, 'Default', 'default')}
            {renderStyledButton(activeVariant, 'Hover', 'hover')}
            {renderStyledButton(activeVariant, 'Disabled', 'disabled')}
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            All Variants Matrix
          </p>
          <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 p-3 flex flex-wrap gap-2 shadow-2xs">
            {(['primary', 'secondary', 'outline', 'ghost', 'danger', 'success'] as const).map(
              (variantKey) => (
                <React.Fragment key={variantKey}>
                  {renderStyledButton(variantKey, variantKey)}
                </React.Fragment>
              ),
            )}
          </div>
        </div>
      </div>

      <SpecList>
        <SpecRow
          icon={<SlidersHorizontal className="w-3.5 h-3.5" />}
          label="Size / Radius"
          value={`${activeSpec.height}px height · ${activeSpec.borderRadius}px`}
          valueClassName="font-mono"
        />
        <SpecRow
          icon={<Type className="w-3.5 h-3.5" />}
          label="Typography"
          value={`${activeSpec.fontSize}px · weight ${activeSpec.fontWeight}`}
          valueClassName="font-mono text-[#1F2B6D] dark:text-blue-400"
          highlight
        />
      </SpecList>
    </div>
  )
}

interface FontDraftItem {
  family?: string
  weight?: string
  style?: 'normal' | 'italic'
  source?: 'bundled' | 'google' | 'remote'
  isActive?: boolean
}

interface FontsPreviewProps {
  fonts: FontDraftItem[]
  app: AppClient
}

export const FontsPreview: React.FC<FontsPreviewProps> = ({ fonts, app }) => {
  const activeFonts = fonts.filter((f) => f.isActive !== false)
  const primaryFont = activeFonts[0] ?? fonts[0]
  const sources = Array.from(new Set(fonts.map((f) => f.source || 'bundled')))

  return (
    <div className="w-full bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-sm p-4 space-y-3.5 select-none text-left">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <h3 className="text-xs sm:text-sm font-bold text-[#1F2B6D] dark:text-white">
            Interactive Preview
          </h3>
          <span
            title="Live client typography specimen using active draft families"
            className="text-slate-400 hover:text-[#1F2B6D] cursor-help"
          >
            <Info className="w-3.5 h-3.5" />
          </span>
        </div>
        <StatusPill label={`${app} app`} tone="blue" className="capitalize" showDot={false} />
      </div>

      <div className="rounded-2xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/90 dark:border-slate-700/80 p-4 space-y-3">
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 p-3.5 space-y-2 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Type Specimen · {primaryFont?.family || 'Inter'}
          </p>
          <p
            className="text-lg text-[#1F2B6D] dark:text-white leading-tight truncate"
            style={{
              fontFamily: primaryFont?.family || 'inherit',
              fontWeight: primaryFont?.weight || '700',
              fontStyle: primaryFont?.style || 'normal',
            }}
          >
            Seamless Urban Rides
          </p>
          <p
            className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed"
            style={{
              fontFamily: primaryFont?.family || 'inherit',
              fontStyle: primaryFont?.style || 'normal',
            }}
          >
            Pickup arriving in 3 mins · Fare INR 180
          </p>
        </div>

        <div className="space-y-1.5 max-h-40 overflow-y-auto pr-0.5">
          {fonts.map((f, idx) => (
            <div
              key={`${f.family}-${f.weight}-${idx}`}
              className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 px-3 py-2 flex items-center justify-between gap-2 text-xs shadow-2xs"
            >
              <div className="min-w-0">
                <p
                  className="font-semibold text-[#1F2B6D] dark:text-white truncate"
                  style={{ fontFamily: f.family || 'inherit' }}
                >
                  {f.family || 'Untitled'}
                </p>
                <p className="text-[10px] font-mono text-slate-400">
                  {f.weight || '400'} · {f.style || 'normal'} · {f.source || 'bundled'}
                </p>
              </div>
              <StatusPill
                label={f.isActive !== false ? 'Active' : 'Inactive'}
                tone={f.isActive !== false ? 'emerald' : 'slate'}
                showDot={false}
              />
            </div>
          ))}
        </div>
      </div>

      <SpecList>
        <SpecRow
          icon={<Type className="w-3.5 h-3.5" />}
          label="Total Entries"
          value={`${fonts.length} (${activeFonts.length} active)`}
          valueClassName="font-mono"
        />
        <SpecRow
          icon={<Sparkles className="w-3.5 h-3.5" />}
          label="Font Sources"
          value={sources.join(', ')}
          valueClassName="font-mono capitalize text-[#1F2B6D] dark:text-blue-400"
          highlight
        />
      </SpecList>
    </div>
  )
}

interface LocaleDraftItem {
  code?: string
  label?: string
  nativeLabel?: string
  isRtl?: boolean
  isActive?: boolean
  isDefault?: boolean
  sortOrder?: number
}

interface LocalesPreviewProps {
  locales: LocaleDraftItem[]
}

export const LocalesPreview: React.FC<LocalesPreviewProps> = ({ locales }) => {
  const sorted = [...locales].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
  const activeCount = locales.filter((l) => l.isActive !== false).length
  const rtlLocales = locales.filter((l) => Boolean(l.isRtl))
  const defaultLoc = locales.find((l) => l.isDefault) ?? locales[0]

  return (
    <div className="w-full bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-sm p-4 space-y-3.5 select-none text-left">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <h3 className="text-xs sm:text-sm font-bold text-[#1F2B6D] dark:text-white">
            Interactive Preview
          </h3>
          <span
            title="Simulated client language switcher sorted by display order"
            className="text-slate-400 hover:text-[#1F2B6D] cursor-help"
          >
            <Info className="w-3.5 h-3.5" />
          </span>
        </div>
        <StatusPill label={`${activeCount} Active`} tone="emerald" />
      </div>

      <div className="rounded-2xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/90 dark:border-slate-700/80 p-4 space-y-2.5">
        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          App Language Picker Order
        </p>
        <div className="space-y-1.5 max-h-56 overflow-y-auto pr-0.5">
          {sorted.length === 0 ? (
            <div className="rounded-xl bg-white/80 dark:bg-slate-900/50 border border-dashed border-slate-300 dark:border-slate-700 p-4 text-center text-[11px] text-slate-500">
              No locales configured.
            </div>
          ) : (
            sorted.map((loc, idx) => (
              <div
                key={`${loc.code}-${idx}`}
                className={`rounded-xl border px-3 py-2 flex items-center justify-between gap-2 text-xs shadow-2xs ${
                  loc.isDefault
                    ? 'bg-blue-50/80 dark:bg-blue-950/30 border-[#1F2B6D]/30 dark:border-blue-500/40'
                    : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-700'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-[#1F2B6D] dark:text-white truncate">
                      {loc.nativeLabel || loc.label || loc.code || '—'}
                    </span>
                    <span className="text-[10px] font-mono text-slate-400 uppercase">
                      {loc.code || '—'}
                    </span>
                  </div>
                  {loc.label && loc.nativeLabel && loc.label !== loc.nativeLabel && (
                    <p className="text-[10px] text-slate-500 truncate">{loc.label}</p>
                  )}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {loc.isRtl && <StatusPill label="RTL" tone="amber" showDot={false} />}
                  {loc.isDefault && (
                    <span className="w-5 h-5 rounded-full bg-[#1F2B6D] text-white flex items-center justify-center">
                      <Check className="w-3 h-3" />
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <SpecList>
        <SpecRow
          icon={<Globe className="w-3.5 h-3.5" />}
          label="Default Locale"
          value={defaultLoc ? `${defaultLoc.label || defaultLoc.code}` : 'None'}
          valueClassName="font-mono"
        />
        <SpecRow
          icon={<Sparkles className="w-3.5 h-3.5" />}
          label="RTL Support"
          value={rtlLocales.length > 0 ? `${rtlLocales.length} locale(s)` : 'LTR only'}
          valueClassName="font-mono text-[#1F2B6D] dark:text-blue-400"
          highlight={rtlLocales.length > 0}
        />
      </SpecList>
    </div>
  )
}