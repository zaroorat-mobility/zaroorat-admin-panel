import React from 'react'
import { BarChart3, Info, Palette, SlidersHorizontal, Type } from 'lucide-react'
import { SpecList, SpecRow, StatusPill } from '@/shared/components/executive'
import type { ThemeFormValues } from '../schemas'
import type { AppClient, AppColorScheme } from '../types'

interface ThemePreviewProps {
  draft: Pick<ThemeFormValues, 'colors' | 'radii' | 'typographySize'>
  app?: AppClient
  colorScheme?: AppColorScheme
}

/**
 * Interactive right-hand Theme token preview synced live with draft colors, radii, and type scale.
 * Uses inline styles exclusively for the simulated app surface so admin panel chrome stays isolated.
 */
export const ThemePreview: React.FC<ThemePreviewProps> = ({
  draft,
  app = 'admin',
  colorScheme = 'light',
}) => {
  const { colors, radii, typographySize } = draft
  const radius = `${radii.md}px`
  const fontSize = `${typographySize.md}px`

  return (
    <div className="w-full bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-sm p-4 space-y-3.5 select-none text-left">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <h3 className="text-xs sm:text-sm font-bold text-[#1F2B6D] dark:text-white">
            Interactive Preview
          </h3>
          <span
            title="Live app surface, semantic pills, chart palette, and typography simulation"
            className="text-slate-400 hover:text-[#1F2B6D] cursor-help"
          >
            <Info className="w-3.5 h-3.5" />
          </span>
        </div>
        <StatusPill
          label={`${app} · ${colorScheme}`}
          tone={colorScheme === 'dark' ? 'indigo' : 'blue'}
          className="capitalize"
          showDot={false}
        />
      </div>

      {/* Live Token Surface Canvas */}
      <div
        className="rounded-2xl border border-slate-200/90 dark:border-slate-700 p-3.5 space-y-3"
        style={{ backgroundColor: colors.surface.background, color: colors.surface.foreground }}
      >
        <div
          style={{
            backgroundColor: colors.surface.card,
            border: `1px solid ${colors.surface.border}`,
            borderRadius: `${radii.lg}px`,
            padding: 14,
            boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
          }}
        >
          <p
            style={{
              fontSize: `${typographySize.lg}px`,
              fontWeight: 700,
              color: colors.surface.foreground,
              marginBottom: 4,
            }}
          >
            Sample Card Title
          </p>
          <p
            style={{
              fontSize,
              color: colors.surface.mutedForeground,
              marginBottom: 10,
              lineHeight: 1.4,
            }}
          >
            Live surface, input, and button tokens from your draft.
          </p>

          <input
            readOnly
            value="Sample field input"
            style={{
              width: '100%',
              height: 36,
              borderRadius: radius,
              border: `1px solid ${colors.surface.input}`,
              backgroundColor: colors.surface.card,
              color: colors.surface.foreground,
              padding: '0 10px',
              fontSize,
              marginBottom: 10,
            }}
          />

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              style={{
                height: 32,
                padding: '0 12px',
                borderRadius: radius,
                border: 'none',
                backgroundColor: colors.brand.primary,
                color: colors.brand.onPrimary,
                fontSize: `${typographySize.sm}px`,
                fontWeight: 600,
              }}
            >
              Primary
            </button>
            <button
              type="button"
              style={{
                height: 32,
                padding: '0 12px',
                borderRadius: radius,
                border: `1px solid ${colors.surface.border}`,
                backgroundColor: colors.surface.muted,
                color: colors.surface.foreground,
                fontSize: `${typographySize.sm}px`,
                fontWeight: 600,
              }}
            >
              Secondary
            </button>
            <button
              type="button"
              style={{
                height: 32,
                padding: '0 12px',
                borderRadius: radius,
                border: 'none',
                backgroundColor: colors.semantic.danger,
                color: '#FFFFFF',
                fontSize: `${typographySize.sm}px`,
                fontWeight: 600,
              }}
            >
              Danger
            </button>
          </div>
        </div>

        {/* Semantic & Chart Swatches Strip */}
        <div
          className="flex items-center justify-between gap-2 px-3 py-2"
          style={{
            backgroundColor: colors.surface.card,
            border: `1px solid ${colors.surface.border}`,
            borderRadius: `${radii.md}px`,
          }}
        >
          <div className="flex items-center gap-1.5">
            {[
              colors.semantic.success,
              colors.semantic.warning,
              colors.semantic.danger,
              colors.semantic.info,
            ].map((hex, idx) => (
              <span
                key={idx}
                className="w-4 h-4 rounded-full border border-black/10"
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
          <div className="flex items-center gap-1">
            {Object.values(colors.chart).map((hex, idx) => (
              <span
                key={idx}
                className="w-2.5 h-5 rounded-sm"
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Telemetry Readout */}
      <SpecList>
        <SpecRow
          icon={<Palette className="w-3.5 h-3.5" />}
          label="Brand Primary"
          value={colors.brand.primary}
          valueClassName="font-mono uppercase"
        />
        <SpecRow
          icon={<SlidersHorizontal className="w-3.5 h-3.5" />}
          label="Radius / Card"
          value={`${radii.md}px · ${radii.lg}px`}
          valueClassName="font-mono"
        />
        <SpecRow
          icon={<Type className="w-3.5 h-3.5" />}
          label="Body Scale"
          value={`${typographySize.sm}px / ${typographySize.md}px`}
          valueClassName="font-mono"
        />
        <SpecRow
          icon={<BarChart3 className="w-3.5 h-3.5" />}
          label="Sidebar Accent"
          value={colors.sidebar.primary}
          valueClassName="font-mono uppercase text-[#1F2B6D] dark:text-blue-400"
          highlight
        />
      </SpecList>
    </div>
  )
}

export default ThemePreview