import React, { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'

export type ReviewModalTone = 'emerald' | 'rose' | 'amber' | 'blue'

export interface ReviewActionImpactItem {
  icon: React.ReactNode
  content: React.ReactNode
}

export interface ReviewActionConfirmModalProps {
  isOpen: boolean
  tone: ReviewModalTone
  icon: React.ReactNode
  title: string
  subtitle: string
  summaryCard?: React.ReactNode
  warningBanner?: React.ReactNode
  reasonLabel?: string
  presetReasons?: ReadonlyArray<string>
  reasonValue?: string
  onReasonChange?: (value: string) => void
  reasonPlaceholder?: string
  requireReason?: boolean
  showReasonInput?: boolean
  impacts?: ReadonlyArray<ReviewActionImpactItem>
  cancelText?: string
  confirmText: string
  loadingText?: string
  isPending?: boolean
  onCancel: () => void
  onConfirm: () => void
}

const TONE_STYLES: Record<
  ReviewModalTone,
  {
    outerHalo: string
    midHalo: string
    coreHalo: string
    presetActive: string
    focusRing: string
    impactBox: string
    impactIcon: string
    confirmBtn: string
  }
> = {
  emerald: {
    outerHalo: 'bg-emerald-50 dark:bg-emerald-950/40',
    midHalo: 'bg-emerald-100 dark:bg-emerald-900/50',
    coreHalo: 'bg-[#10B981] shadow-sm shadow-emerald-500/30',
    presetActive: 'bg-emerald-600 text-white border-emerald-600 font-semibold',
    focusRing: 'focus:ring-emerald-500/20 focus:border-emerald-500',
    impactBox:
      'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-100 dark:border-emerald-800/40',
    impactIcon: 'text-emerald-600 dark:text-emerald-400',
    confirmBtn: 'bg-[#059669] hover:bg-emerald-700',
  },
  rose: {
    outerHalo: 'bg-rose-50 dark:bg-rose-950/40',
    midHalo: 'bg-rose-100 dark:bg-rose-900/50',
    coreHalo: 'bg-rose-600 shadow-sm shadow-rose-500/30',
    presetActive: 'bg-rose-600 text-white border-rose-600 font-semibold',
    focusRing: 'focus:ring-rose-500/20 focus:border-rose-500',
    impactBox: 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-100 dark:border-rose-800/40',
    impactIcon: 'text-rose-600 dark:text-rose-400',
    confirmBtn: 'bg-[#DC2626] hover:bg-rose-700',
  },
  amber: {
    outerHalo: 'bg-amber-50 dark:bg-amber-950/40',
    midHalo: 'bg-amber-100 dark:bg-amber-900/50',
    coreHalo: 'bg-amber-500 shadow-sm shadow-amber-500/30',
    presetActive: 'bg-amber-600 text-white border-amber-600 font-semibold',
    focusRing: 'focus:ring-amber-500/20 focus:border-amber-500',
    impactBox: 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-100 dark:border-amber-800/40',
    impactIcon: 'text-amber-600 dark:text-amber-400',
    confirmBtn: 'bg-[#F59E0B] hover:bg-amber-600',
  },
  blue: {
    outerHalo: 'bg-[#1F2B6D]/[0.06] dark:bg-blue-950/40',
    midHalo: 'bg-[#1F2B6D]/[0.12] dark:bg-blue-900/50',
    coreHalo: 'bg-[#1F2B6D] shadow-sm shadow-[#1F2B6D]/30',
    presetActive: 'bg-[#1F2B6D] text-white border-[#1F2B6D] font-semibold',
    focusRing: 'focus:ring-[#1F2B6D]/20 focus:border-[#1F2B6D]',
    impactBox: 'bg-slate-50/90 dark:bg-slate-800/50 border-slate-200/80 dark:border-slate-700',
    impactIcon: 'text-[#1F2B6D] dark:text-blue-400',
    confirmBtn: 'bg-[#1F2B6D] hover:bg-[#182258]',
  },
}

/**
 * Confirmation modal aligned with Pricing Management's 3-ring halo dialogs
 * (`rounded-[24px]`, generous spacing, portal overlay, and `Escape`/backdrop handling).
 */
export const ReviewActionConfirmModal: React.FC<ReviewActionConfirmModalProps> = ({
  isOpen,
  tone,
  icon,
  title,
  subtitle,
  summaryCard,
  warningBanner,
  reasonLabel,
  presetReasons,
  reasonValue = '',
  onReasonChange,
  reasonPlaceholder,
  requireReason = false,
  showReasonInput = false,
  impacts,
  cancelText = 'Cancel',
  confirmText,
  loadingText = 'Processing...',
  isPending = false,
  onCancel,
  onConfirm,
}) => {
  useEffect(() => {
    if (!isOpen) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isPending) onCancel()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [isOpen, isPending, onCancel])

  if (!isOpen) return null

  const styles = TONE_STYLES[tone]
  const confirmDisabled = isPending || (requireReason && !reasonValue.trim())

  return createPortal(
    <div
      className="fixed inset-0 z-[130] m-0 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4 sm:p-6 overflow-y-auto animate-in fade-in duration-200"
      onClick={() => {
        if (!isPending) onCancel()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="relative w-full max-w-[460px] max-h-[90vh] overflow-y-auto bg-white dark:bg-slate-900 rounded-[24px] p-7 sm:p-8 shadow-2xl border border-slate-100 dark:border-slate-800 flex flex-col items-center text-center animate-in zoom-in-95 duration-200 font-sans my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onCancel}
          disabled={isPending}
          aria-label="Close confirmation dialog"
          className="absolute top-5 right-5 p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:text-slate-200 dark:hover:bg-slate-800 transition cursor-pointer disabled:opacity-50"
        >
          <X className="w-4 h-4" />
        </button>

        {/* 3-Ring Concentric Halo matching Pricing Management Popups */}
        <div className="relative mb-5 flex items-center justify-center select-none">
          <div className={`w-[82px] h-[82px] rounded-full flex items-center justify-center ${styles.outerHalo}`}>
            <div className={`w-[64px] h-[64px] rounded-full flex items-center justify-center ${styles.midHalo}`}>
              <div className={`w-[46px] h-[46px] rounded-full flex items-center justify-center text-white ${styles.coreHalo}`}>
                {icon}
              </div>
            </div>
          </div>
        </div>

        <h3 className="text-[20px] sm:text-[21px] font-bold text-[#1F2B6D] dark:text-white tracking-tight mb-2">
          {title}
        </h3>

        <p className="text-[13px] text-slate-500 dark:text-slate-400 leading-relaxed max-w-[360px] mb-5">
          {subtitle}
        </p>

        {summaryCard && (
          <div className="w-full rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50 p-4 mb-5 text-left">
            {summaryCard}
          </div>
        )}

        {warningBanner && <div className="w-full mb-5 text-left">{warningBanner}</div>}

        {(showReasonInput || (presetReasons && presetReasons.length > 0)) && onReasonChange && (
          <div className="w-full mb-5 text-left space-y-2.5">
            {reasonLabel && (
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                {reasonLabel}
                {requireReason && <span className="text-rose-500 ml-0.5">*</span>}
              </label>
            )}

            {presetReasons && presetReasons.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {presetReasons.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => onReasonChange(opt)}
                    className={`text-[11.5px] px-3 py-1.5 rounded-full border transition font-medium cursor-pointer ${
                      reasonValue === opt
                        ? styles.presetActive
                        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/70'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            )}

            <textarea
              rows={3}
              value={reasonValue}
              onChange={(e) => onReasonChange(e.target.value)}
              placeholder={reasonPlaceholder}
              className={`w-full text-xs p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800 resize-none outline-none focus:ring-2 text-slate-800 dark:text-white leading-relaxed ${styles.focusRing}`}
            />
          </div>
        )}

        {impacts && impacts.length > 0 && (
          <div
            className={`w-full rounded-xl border p-3.5 mb-6 space-y-2.5 text-left ${styles.impactBox}`}
          >
            {impacts.map((item, idx) => (
              <div
                key={idx}
                className="flex items-start gap-2.5 text-[12px] text-slate-700 dark:text-slate-300 leading-snug"
              >
                <span className={`shrink-0 mt-0.5 ${styles.impactIcon}`}>{item.icon}</span>
                <span>{item.content}</span>
              </div>
            ))}
          </div>
        )}

        <div className="w-full grid grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            disabled={isPending}
            onClick={onCancel}
            className="w-full py-3 px-4 rounded-[12px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-[#1F2B6D] dark:text-slate-200 font-bold text-[13px] transition-all cursor-pointer disabled:opacity-50"
          >
            {cancelText}
          </button>
          <button
            type="button"
            disabled={confirmDisabled}
            onClick={onConfirm}
            className={`w-full py-3 px-4 rounded-[12px] active:scale-[0.99] text-white font-bold text-[13px] shadow-sm transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed ${styles.confirmBtn}`}
          >
            {isPending ? loadingText : confirmText}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}

export default ReviewActionConfirmModal
