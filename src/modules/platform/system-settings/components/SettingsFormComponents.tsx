import React, { useState } from 'react'
import { AlertCircle, Check, Eye, EyeOff, FlaskConical, Loader2, Lock, Save } from 'lucide-react'
import {
  StatusPill,
  EXECUTIVE_INPUT_CLASS,
  EXECUTIVE_OUTLINE_BTN_CLASS,
  EXECUTIVE_PRIMARY_BTN_CLASS,
  EXECUTIVE_TEXTAREA_CLASS,
} from '@/shared/components/executive'
import { ConfirmationModal } from '@/shared/components/ConfirmationModal'
import { hasPermission } from '@/infrastructure/permissions'
import { useAuthStore } from '@/store/auth.store'
import { cn } from '@/shared/utils'
import { ConfiguredStatusPill, HealthStatusPill } from '../../components'
import type { SettingSource } from '../types'

export const MASKED_SECRET = '********'

export const SETTINGS_STUDIO_GRID_CLASS =
  'w-full grid grid-cols-1 lg:grid-cols-[215px_minmax(0,1fr)_325px] xl:grid-cols-[225px_minmax(0,1fr)_350px] gap-5 items-start'

export const SETTINGS_STUDIO_INPUT_CLASS = EXECUTIVE_INPUT_CLASS.replace(
  'bg-slate-50 dark:bg-slate-800',
  'bg-white dark:bg-slate-900',
)

export const SETTINGS_STUDIO_TEXTAREA_CLASS = EXECUTIVE_TEXTAREA_CLASS.replace(
  'bg-slate-50 dark:bg-slate-800',
  'bg-white dark:bg-slate-900',
)

export const isMaskedSecret = (value: string | undefined): boolean =>
  !value || value === MASKED_SECRET

export const isSecretDirty = (current: string, saved: string): boolean =>
  current !== saved && !(saved === MASKED_SECRET && current === '')

export const secretForUpdate = (current: string, original: string): string | undefined => {
  if (isMaskedSecret(current) || current === original) return undefined
  return current
}

export const SettingSourceBadge: React.FC<{ source: SettingSource }> = ({ source }) => (
  <StatusPill
    label={source === 'database' ? 'Database' : 'Default'}
    tone={source === 'database' ? 'blue' : 'slate'}
    showDot={false}
  />
)

export const ConfiguredBadge: React.FC<{ configured: boolean }> = ({ configured }) => (
  <ConfiguredStatusPill configured={configured} />
)

interface SettingFieldRowProps {
  label: string
  source?: SettingSource
  children: React.ReactNode
  hint?: string
  rightElement?: React.ReactNode
}

export const SettingFieldRow: React.FC<SettingFieldRowProps> = ({
  label,
  source,
  children,
  hint,
  rightElement,
}) => (
  <div className="space-y-1.5 text-left">
    <div className="flex items-center justify-between gap-2 flex-wrap">
      <div className="flex items-center gap-2">
        <label className="text-xs font-bold text-[#1F2B6D] dark:text-slate-200">
          {label}
        </label>
        {source ? <SettingSourceBadge source={source} /> : null}
      </div>
      {rightElement ? <div>{rightElement}</div> : null}
    </div>
    {children}
    {hint ? (
      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">{hint}</p>
    ) : null}
  </div>
)

interface SecretFieldProps {
  label: string
  value: string
  onChange: (value: string) => void
  configured?: boolean
  placeholder?: string
  hint?: string
}

export const SecretField: React.FC<SecretFieldProps> = ({
  label,
  value,
  onChange,
  configured,
  placeholder = 'Enter new secret key to update',
  hint,
}) => {
  const [showPassword, setShowPassword] = useState(false)
  const isMasked = isMaskedSecret(value)

  return (
    <SettingFieldRow
      label={label}
      hint={hint}
      rightElement={configured !== undefined ? <ConfiguredBadge configured={configured} /> : null}
    >
      <div className="relative flex items-center w-full">
        <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-slate-400 dark:text-slate-500">
          <Lock className="w-3.5 h-3.5" />
        </span>

        <input
          type={showPassword ? 'text' : 'password'}
          value={isMasked ? '' : value}
          placeholder={
            configured ? '•••••••••••••••• (Stored securely — leave blank to keep)' : placeholder
          }
          onChange={(e) => onChange(e.target.value)}
          autoComplete="off"
          className={`${SETTINGS_STUDIO_INPUT_CLASS} pl-9 pr-10 font-mono`}
        />

        <button
          type="button"
          onClick={() => setShowPassword((prev) => !prev)}
          className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-[#1F2B6D] dark:hover:text-white cursor-pointer transition-colors"
          title={showPassword ? 'Hide Secret' : 'Show Secret'}
        >
          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>
    </SettingFieldRow>
  )
}

interface SettingsToggleRowProps {
  title: string
  description?: string
  checked: boolean
  disabled?: boolean
  source?: SettingSource
  onChange: (checked: boolean) => void
}

export const SettingsToggleRow: React.FC<SettingsToggleRowProps> = ({
  title,
  description,
  checked,
  disabled = false,
  source,
  onChange,
}) => (
  <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 flex items-center justify-between gap-4 text-left">
    <div className="min-w-0">
      <div className="flex items-center gap-2 flex-wrap">
        <p className="text-xs font-bold text-[#1F2B6D] dark:text-white">{title}</p>
        {source ? <SettingSourceBadge source={source} /> : null}
      </div>
      {description && (
        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
          {description}
        </p>
      )}
    </div>
    <button
      type="button"
      role="switch"
      disabled={disabled}
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors',
        disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer',
        checked ? 'bg-[#1F2B6D]' : 'bg-slate-300 dark:bg-slate-700',
      )}
    >
      <span
        className={cn(
          'pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition',
          checked ? 'translate-x-5' : 'translate-x-0',
        )}
      />
    </button>
  </div>
)

interface SettingsFormActionsProps {
  onSave: () => void
  isSaving?: boolean
  onTest?: () => void
  isTesting?: boolean
  testLabel?: string
}

export const SettingsFormActions: React.FC<SettingsFormActionsProps> = ({
  onSave,
  isSaving,
  onTest,
  isTesting,
  testLabel = 'Test active provider',
}) => {
  const { user } = useAuthStore()
  const canWrite = hasPermission(user, 'settings:write')

  return (
    <div className="flex flex-wrap items-center justify-end gap-2.5 pt-4 border-t border-slate-100 dark:border-slate-800">
      {onTest ? (
        <button
          type="button"
          className={EXECUTIVE_OUTLINE_BTN_CLASS}
          onClick={onTest}
          disabled={!canWrite || isTesting}
        >
          <FlaskConical className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
          <span>{isTesting ? 'Testing...' : testLabel}</span>
        </button>
      ) : null}

      <button
        type="button"
        className={EXECUTIVE_PRIMARY_BTN_CLASS}
        onClick={onSave}
        disabled={!canWrite || isSaving}
      >
        <Save className="w-3.5 h-3.5" />
        <span>{isSaving ? 'Saving...' : 'Save Changes'}</span>
      </button>
    </div>
  )
}

export const SettingsLoading: React.FC = () => (
  <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-sm p-10 flex items-center justify-center gap-2.5 text-xs font-semibold text-slate-500">
    <Loader2 className="w-4 h-4 animate-spin text-[#1F2B6D]" />
    <span>Loading configuration settings...</span>
  </div>
)

export const SettingsError: React.FC = () => (
  <div className="p-5 rounded-xl bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-800 text-xs font-semibold text-rose-700 dark:text-rose-300 flex items-center justify-center gap-2">
    <AlertCircle className="w-4 h-4 shrink-0" />
    <span>Failed to load configuration. Please refresh or verify your permissions.</span>
  </div>
)

interface HealthStatusBadgeProps {
  status: 'HEALTHY' | 'WARNING' | 'CRITICAL' | 'DOWN'
}

export const HealthStatusBadge: React.FC<HealthStatusBadgeProps> = ({ status }) => (
  <HealthStatusPill status={status} />
)

export interface SettingsSectionRailItem<T extends string = string> {
  id: T
  label: string
  icon: React.ElementType
  dirty?: boolean
  count?: number
}

interface SettingsSectionRailProps<T extends string> {
  items: SettingsSectionRailItem<T>[]
  activeId: T
  onSelect: (id: T) => void
}

/**
 * Sticky vertical sub-section selector card for 3-column Settings Studio pages.
 */
export function SettingsSectionRail<T extends string>({
  items,
  activeId,
  onSelect,
}: SettingsSectionRailProps<T>) {
  return (
    <aside className="lg:sticky lg:top-4">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-2 shadow-sm space-y-1 text-left">
        {items.map((item) => {
          const Icon = item.icon
          const active = activeId === item.id
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              className={cn(
                'w-full flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-xs transition-all cursor-pointer text-left',
                active
                  ? 'bg-[#1F2B6D]/[0.08] dark:bg-[#1F2B6D]/25 text-[#1F2B6D] dark:text-white font-bold'
                  : 'text-slate-600 dark:text-slate-300 font-medium hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-[#1F2B6D]',
              )}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon
                  className={cn(
                    'w-4 h-4 shrink-0',
                    active ? 'text-[#1F2B6D] dark:text-blue-400' : 'text-slate-400',
                  )}
                />
                <span className="truncate">{item.label}</span>
              </span>
              <span className="flex items-center gap-1.5 shrink-0">
                {item.dirty && (
                  <span
                    title="Unsaved changes"
                    className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0"
                  />
                )}
                {item.count !== undefined && (
                  <span
                    className={cn(
                      'text-[10px] font-bold px-1.5 py-0.5 rounded-full min-w-[20px] text-center',
                      active
                        ? 'bg-[#1F2B6D] text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400',
                    )}
                  >
                    {item.count}
                  </span>
                )}
              </span>
            </button>
          )
        })}
      </div>
    </aside>
  )
}

interface SettingsStudioFooterProps {
  isDirty: boolean
  isSaving?: boolean
  onDiscard: () => void
  onSave: () => void
  /** If provided, a confirmation dialog is shown before saving. */
  confirmTitle?: string
  /** Body text inside the confirm dialog. */
  confirmDescription?: string
}

/**
 * Studio card footer with optional dirty pulse, Discard / Save Changes buttons,
 * and an optional pre-save confirmation dialog.
 */
export const SettingsStudioFooter: React.FC<SettingsStudioFooterProps> = ({
  isDirty,
  isSaving = false,
  onDiscard,
  onSave,
  confirmTitle,
  confirmDescription,
}) => {
  const { user } = useAuthStore()
  const canWrite = hasPermission(user, 'settings:write')
  const [confirmOpen, setConfirmOpen] = useState(false)

  const handleSaveClick = () => {
    if (confirmTitle) {
      setConfirmOpen(true)
    } else {
      onSave()
    }
  }

  const handleConfirm = () => {
    setConfirmOpen(false)
    onSave()
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 w-full">
        {isDirty ? (
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
            Unsaved changes
          </span>
        ) : (
          <span />
        )}

        <div className="flex items-center gap-2.5 ml-auto">
          <button
            type="button"
            disabled={!isDirty || isSaving}
            onClick={onDiscard}
            className={EXECUTIVE_OUTLINE_BTN_CLASS}
          >
            Discard Changes
          </button>
          <button
            type="button"
            disabled={!canWrite || !isDirty || isSaving}
            onClick={handleSaveClick}
            className={EXECUTIVE_PRIMARY_BTN_CLASS}
          >
            <Check className="w-3.5 h-3.5" />
            <span>{isSaving ? 'Saving...' : 'Save Changes'}</span>
          </button>
        </div>
      </div>

      {confirmTitle && (
        <ConfirmationModal
          isOpen={confirmOpen}
          title={confirmTitle}
          description={
            confirmDescription ??
            'Your changes will be applied immediately across all connected apps.'
          }
          confirmText="Save Changes"
          cancelText="Go Back"
          variant="info"
          loading={isSaving}
          onConfirm={handleConfirm}
          onCancel={() => setConfirmOpen(false)}
        />
      )}
    </>
  )
}

interface SettingsUnitNumberInputProps {
  value: number
  onChange: (value: number) => void
  unit?: string
  min?: number
  max?: number
  step?: number
  disabled?: boolean
}

/**
 * White studio numeric input with inline trailing unit badge and accidental wheel protection.
 */
export const SettingsUnitNumberInput: React.FC<SettingsUnitNumberInputProps> = ({
  value,
  onChange,
  unit,
  min = 0,
  max,
  step = 1,
  disabled = false,
}) => (
  <div className="relative flex items-center">
    <input
      type="number"
      min={min}
      max={max}
      step={step}
      value={value}
      disabled={disabled}
      onChange={(e) => {
        const raw = e.target.value
        onChange(raw === '' ? 0 : Math.max(0, Number(raw) || 0))
      }}
      onBlur={() => {
        if (value < min) onChange(min)
        else if (max !== undefined && value > max) onChange(max)
      }}
      onWheel={(e) => e.currentTarget.blur()}
      className={cn(
        SETTINGS_STUDIO_INPUT_CLASS,
        'font-mono font-semibold text-[#1F2B6D] dark:text-white',
        unit ? 'pr-16' : '',
      )}
    />
    {unit && (
      <span className="pointer-events-none absolute right-3 text-[11px] font-semibold text-slate-400 dark:text-slate-500 select-none">
        {unit}
      </span>
    )}
  </div>
)
