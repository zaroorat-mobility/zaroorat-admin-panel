import { forwardRef, type InputHTMLAttributes } from 'react'
import { cn } from '@/shared/utils'

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: React.ReactNode
  error?: string
  helperText?: string
  rightElement?: React.ReactNode
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className = '', label, error, helperText, type = 'text', id, rightElement, ...props }, ref) => {
    const inputId = id || `input-${Math.random().toString(36).substr(2, 9)}`

    return (
      <div className="w-full space-y-1.5 text-left">
        {label && (
          <label
            htmlFor={inputId}
            className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 uppercase tracking-wider"
          >
            {label} {props.required && <span className="text-rose-500 ml-0.5">*</span>}
          </label>
        )}
        <div className="relative flex items-center">
          <input
            id={inputId}
            type={type}
            ref={ref}
            className={cn(
              'flex h-10 w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100 shadow-2xs transition-all placeholder:text-slate-400 placeholder:font-normal focus:border-[#1F2B6D] dark:focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-[#1F2B6D]/15 disabled:cursor-not-allowed disabled:opacity-50',
              rightElement ? 'pr-10' : '',
              error
                ? 'border-destructive focus:border-destructive focus:ring-destructive/15'
                : '',
              className,
            )}
            {...props}
          />
          {rightElement && (
            <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center text-slate-400">
              {rightElement}
            </div>
          )}
        </div>
        {error ? (
          <p className="text-xs font-medium text-destructive mt-1">{error}</p>
        ) : helperText ? (
          <p className="text-xs text-muted-foreground mt-1">{helperText}</p>
        ) : null}
      </div>
    )
  }
)

Input.displayName = 'Input'
