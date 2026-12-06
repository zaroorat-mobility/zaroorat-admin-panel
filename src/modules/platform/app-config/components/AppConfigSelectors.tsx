import React from 'react'
import { Car, Moon, Shield, Sun, User } from 'lucide-react'
import type { AppClient, AppColorScheme } from '../types'

const APP_CHOICES: ReadonlyArray<{ id: AppClient; label: string; icon: React.ElementType }> = [
  { id: 'admin', label: 'Admin', icon: Shield },
  { id: 'driver', label: 'Driver', icon: Car },
  { id: 'rider', label: 'Rider', icon: User },
]

const SCHEME_CHOICES: ReadonlyArray<{ id: AppColorScheme; label: string; icon: React.ElementType }> = [
  { id: 'light', label: 'Light', icon: Sun },
  { id: 'dark', label: 'Dark', icon: Moon },
]

interface AppConfigTargetBarProps {
  app: AppClient
  onAppChange: (app: AppClient) => void
  colorScheme?: AppColorScheme
  onSchemeChange?: (scheme: AppColorScheme) => void
}

/**
 * Compact App Client & Color Scheme segmented pill switcher matching Zaroorat Executive Studio.
 */
export const AppConfigTargetBar: React.FC<AppConfigTargetBarProps> = ({
  app,
  onAppChange,
  colorScheme,
  onSchemeChange,
}) => (
  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-2.5">
    <div className="flex flex-wrap items-center gap-1.5">
      {APP_CHOICES.map((opt) => {
        const Icon = opt.icon
        const active = app === opt.id
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onAppChange(opt.id)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
              active
                ? 'bg-[#1F2B6D] text-white shadow-2xs'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[#1F2B6D]/40'
            }`}
          >
            <Icon className="w-3.5 h-3.5 shrink-0" />
            <span>{opt.label}</span>
          </button>
        )
      })}
    </div>

    {colorScheme && onSchemeChange && (
      <div className="flex items-center gap-1 p-1 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
        {SCHEME_CHOICES.map((opt) => {
          const Icon = opt.icon
          const active = colorScheme === opt.id
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onSchemeChange(opt.id)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold transition cursor-pointer ${
                active
                  ? 'bg-[#1F2B6D] text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-[#1F2B6D]'
              }`}
            >
              <Icon className="w-3 h-3 shrink-0" />
              <span>{opt.label}</span>
            </button>
          )
        })}
      </div>
    )}
  </div>
)

export default AppConfigTargetBar