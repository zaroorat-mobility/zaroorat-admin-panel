import React from 'react'
import { Controller, type Control, type FieldPath, type FieldValues } from 'react-hook-form'
import { SETTINGS_STUDIO_INPUT_CLASS } from '@/modules/platform/system-settings/components'
import { cn } from '@/shared/utils'

interface ColorTokenFieldProps<T extends FieldValues> {
  control: Control<T>
  name: FieldPath<T>
  label: string
  className?: string
}

export function ColorTokenField<T extends FieldValues>({
  control,
  name,
  label,
  className,
}: ColorTokenFieldProps<T>): React.ReactElement {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        const value = typeof field.value === 'string' ? field.value : '#000000'
        const pickerValue = /^#[0-9A-Fa-f]{6}$/.test(value) ? value : '#000000'
        return (
          <div className={cn('space-y-1.5 text-left', className)}>
            <label className="block text-xs font-bold text-[#1F2B6D] dark:text-slate-200 truncate">
              {label}
            </label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={pickerValue}
                onChange={(e) => field.onChange(e.target.value.toUpperCase())}
                className="h-10 w-10 shrink-0 cursor-pointer rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-900 shadow-2xs"
                aria-label={`${label} color picker`}
              />
              <input
                value={value}
                onChange={(e) => field.onChange(e.target.value)}
                onBlur={field.onBlur}
                className={cn(
                  SETTINGS_STUDIO_INPUT_CLASS,
                  'font-mono text-xs',
                  fieldState.error
                    ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15'
                    : '',
                )}
              />
            </div>
            {fieldState.error?.message && (
              <p className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
                {fieldState.error.message}
              </p>
            )}
          </div>
        )
      }}
    />
  )
}