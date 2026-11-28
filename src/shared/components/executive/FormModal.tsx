import React, { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import {
  EXECUTIVE_OUTLINE_BTN_CLASS,
  EXECUTIVE_PRIMARY_BTN_CLASS,
} from './ExecutivePageHeader'

export interface FormModalProps {
  isOpen: boolean
  onClose: () => void
  icon: React.ReactNode
  title: string
  subtitle?: string
  maxWidthClass?: string
  onSubmit?: (e: React.FormEvent) => void
  submitLabel?: string
  cancelLabel?: string
  isSubmitting?: boolean
  submitDisabled?: boolean
  submitTone?: 'primary' | 'emerald' | 'rose'
  footerLeft?: React.ReactNode
  footerActions?: React.ReactNode
  children: React.ReactNode
}

const SUBMIT_TONE_CLASSES: Record<NonNullable<FormModalProps['submitTone']>, string> = {
  primary: EXECUTIVE_PRIMARY_BTN_CLASS,
  emerald:
    'bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white px-4 py-2 rounded-[10px] text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 shadow-sm transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap',
  rose:
    'bg-rose-600 hover:bg-rose-700 active:scale-[0.98] text-white px-4 py-2 rounded-[10px] text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 shadow-sm transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap',
}

/**
 * Shared portal modal shell for create/edit/action forms matching Pricing & Financial Management modals.
 */
export const FormModal: React.FC<FormModalProps> = ({
  isOpen,
  onClose,
  icon,
  title,
  subtitle,
  maxWidthClass = 'max-w-2xl',
  onSubmit,
  submitLabel = 'Save',
  cancelLabel = 'Cancel',
  isSubmitting = false,
  submitDisabled = false,
  submitTone = 'primary',
  footerLeft,
  footerActions,
  children,
}) => {
  useEffect(() => {
    if (!isOpen) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [isOpen, isSubmitting, onClose])

  if (!isOpen) return null

  const footerContent = (
    <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/80 flex items-center justify-between gap-3 flex-wrap">
      <div className="flex items-center gap-2 flex-wrap">{footerLeft}</div>
      <div className="flex items-center gap-2.5 flex-wrap ml-auto">
        <button
          type="button"
          onClick={onClose}
          disabled={isSubmitting}
          className={EXECUTIVE_OUTLINE_BTN_CLASS}
        >
          {cancelLabel}
        </button>
        {footerActions ? (
          footerActions
        ) : onSubmit ? (
          <button
            type="submit"
            disabled={isSubmitting || submitDisabled}
            className={SUBMIT_TONE_CLASSES[submitTone]}
          >
            {submitLabel}
          </button>
        ) : null}
      </div>
    </div>
  )

  return createPortal(
    <div
      className="fixed inset-0 z-[100] m-0 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 sm:p-6"
      onClick={() => {
        if (!isSubmitting) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className={`bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full ${maxWidthClass} max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150 text-left`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4 bg-slate-50/60 dark:bg-slate-900/80">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#1F2B6D] flex items-center justify-center text-white shadow-sm shrink-0">
              {icon}
            </div>
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-bold text-[#1F2B6D] dark:text-white leading-tight truncate">
                {title}
              </h3>
              {subtitle && (
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close modal"
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:text-slate-200 dark:hover:bg-slate-800 transition cursor-pointer shrink-0 disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {onSubmit ? (
          <form onSubmit={onSubmit} className="flex flex-col flex-1 overflow-hidden">
            <div className="p-6 space-y-4 overflow-y-auto flex-1 text-xs">{children}</div>
            {footerContent}
          </form>
        ) : (
          <div className="flex flex-col flex-1 overflow-hidden">
            <div className="p-6 space-y-4 overflow-y-auto flex-1 text-xs">{children}</div>
            {footerContent}
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}

export default FormModal
