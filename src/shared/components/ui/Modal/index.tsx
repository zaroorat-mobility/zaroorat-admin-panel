import React, { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { Button } from '../Button'

export interface ModalProps {
  isOpen: boolean
  onClose: () => void
  title?: React.ReactNode
  subtitle?: React.ReactNode
  icon?: React.ReactNode
  children: React.ReactNode
  footer?: React.ReactNode
  size?: 'sm' | 'md' | 'lg' | 'xl' | '2xl'
  zIndexClass?: string
  className?: string
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  icon,
  children,
  footer,
  size = 'md',
  zIndexClass = 'z-50',
  className = '',
}) => {
  const dialogRef = useRef<HTMLDivElement>(null)

  // Handle escape key to close only the topmost open modal
  useEffect(() => {
    if (!isOpen) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const handleEscape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      const openDialogs = document.querySelectorAll('[role="dialog"]')
      const topDialog = openDialogs[openDialogs.length - 1]
      if (!topDialog || topDialog === dialogRef.current) {
        onClose()
      }
    }

    window.addEventListener('keydown', handleEscape)
    return () => {
      document.body.style.overflow = prevOverflow || 'unset'
      window.removeEventListener('keydown', handleEscape)
    }
  }, [isOpen, onClose])

  if (!isOpen) return null

  const sizes = {
    sm: 'max-w-md',
    md: 'max-w-lg',
    lg: 'max-w-2xl',
    xl: 'max-w-4xl',
    '2xl': 'max-w-5xl',
  }

  const content = (
    <div className={`fixed inset-0 ${zIndexClass} flex items-center justify-center p-4 sm:p-6`}>
      {/* Backdrop overlay */}
      <div
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      {/* Modal Content container */}
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        className={`relative w-full rounded-2xl bg-white shadow-2xl dark:bg-dark-900 border border-slate-200 dark:border-dark-800 transition-colors flex flex-col max-h-[90vh] overflow-hidden ${sizes[size]} ${className}`}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-slate-100 px-6 py-4 dark:border-dark-800 bg-slate-50/50 dark:bg-dark-950/60">
          {title || icon || subtitle ? (
            <div className="flex items-center gap-3 min-w-0">
              {icon && (
                <div className="w-10 h-10 rounded-xl bg-[#1F2B6D] text-white flex items-center justify-center shrink-0 shadow-xs">
                  {icon}
                </div>
              )}
              <div className="min-w-0 text-left">
                {title && (
                  <h3 className="text-base sm:text-lg font-bold text-[#1F2B6D] dark:text-dark-50 leading-tight truncate">
                    {title}
                  </h3>
                )}
                {subtitle && (
                  <p className="text-xs text-slate-500 dark:text-dark-400 mt-0.5 leading-snug">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>
          ) : (
            <div />
          )}
          <Button
            variant="ghost"
            size="icon"
            aria-label="Close modal"
            className="h-8 w-8 rounded-full shrink-0"
            onClick={onClose}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Body content */}
        <div className="flex-1 overflow-y-auto px-6 py-4 text-sm text-slate-600 dark:text-dark-300">
          {children}
        </div>

        {/* Footer */}
        {footer && (
          <div className="flex items-center justify-end gap-3 border-t border-slate-100 px-6 py-4 dark:border-dark-800 bg-slate-50 dark:bg-dark-950 rounded-b-xl">
            {footer}
          </div>
        )}
      </div>
    </div>
  )

  return typeof document !== 'undefined' ? createPortal(content, document.body) : content
}
export default Modal
