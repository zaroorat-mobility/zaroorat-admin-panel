import React, { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  RefreshCw,
  ThumbsDown,
  X,
  XCircle,
} from 'lucide-react'
import { FileImage } from '@/shared/components/FileImage'
import { useFileReadUrl } from '@/shared/hooks/useFileReadUrl'
import { isPdfUrl } from '@/shared/utils/file-ref'
import { useToast } from '@/shared/context/toast'
import { useVerifyApplicationDocument } from '../hooks'
import { fmtReviewDateTime, type ReviewDocumentItem } from '../utils/application-review.utils'
import { ReviewActionConfirmModal } from './ReviewActionConfirmModal'

export interface DocumentPreviewModalProps {
  doc: ReviewDocumentItem | null
  applicationId: string
  onClose: () => void
  onOpenDocument: (ref: string, disposition?: 'inline' | 'attachment') => void
}

const PRESET_DOC_REASONS = [
  'Document is unclear',
  'Document is expired',
  "Information doesn't match",
  'Wrong document',
] as const

const STATUS_BADGE_CLASSES: Record<string, string> = {
  Verified: 'bg-[#E8FAF0] text-[#10B981] dark:bg-emerald-950/40 dark:text-emerald-400',
  Rejected: 'bg-[#FEE2E2] text-[#EF4444] dark:bg-rose-950/40 dark:text-rose-400',
  'Re-upload Requested': 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300',
  'Pending Review': 'bg-blue-50 text-[#1F2B6D] dark:bg-blue-950/40 dark:text-blue-300',
}

export const DocumentPreviewModal: React.FC<DocumentPreviewModalProps> = ({
  doc,
  applicationId,
  onClose,
  onOpenDocument,
}) => {
  const [action, setAction] = useState<'none' | 'verify' | 'reject' | 'reupload'>('none')
  const [message, setMessage] = useState('')
  const { success: showSuccess, error: showError } = useToast()
  const { mutate: verifyDocument, isPending } = useVerifyApplicationDocument()

  const { url: frontUrl, isPdf: isPdfHook, loading: frontLoading } = useFileReadUrl(doc?.image)
  const isFrontPdf = Boolean(doc?.isPdf || isPdfHook || isPdfUrl(doc?.image))
  const isSinglePdf = isFrontPdf && !doc?.backImage

  useEffect(() => {
    setAction('none')
    setMessage('')
  }, [doc?.id])

  useEffect(() => {
    if (!doc) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && action === 'none') {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [doc, action, onClose])

  if (!doc) return null

  const handleConfirm = () => {
    let status: 'approved' | 'rejected' | 'reupload_requested' = 'approved'
    if (action === 'reject') status = 'rejected'
    else if (action === 'reupload') status = 'reupload_requested'

    verifyDocument(
      {
        applicationId,
        documentId: doc.rawDoc.id,
        status,
        comment: message.trim(),
      },
      {
        onSuccess: () => {
          if (status === 'approved') {
            showSuccess('Document Verified', `${doc.name} has been marked as verified.`)
          } else if (status === 'reupload_requested') {
            showSuccess('Re-upload Requested', `${doc.name} has been flagged for driver re-upload.`)
          } else {
            showSuccess('Document Rejected', `${doc.name} has been marked as rejected.`)
          }
          setAction('none')
          setMessage('')
          onClose()
        },
        onError: (err) => showError('Update failed', err.message),
      },
    )
  }

  const docSummaryCard = (toneBg: string, toneText: string) => (
    <div className="flex items-center gap-3.5">
      <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${toneBg} ${toneText}`}>
        <FileText className="w-5 h-5" />
      </div>
      <div className="min-w-0 flex-1">
        <h4 className="font-bold text-[#1F2B6D] dark:text-white text-[13.5px] truncate">
          {doc.name}
        </h4>
        <p className="text-[11.5px] text-slate-500 dark:text-slate-400 font-mono truncate mt-0.5">
          {doc.number} • Uploaded {doc.uploaded}
        </p>
      </div>
    </div>
  )

  const statusPillClass =
    STATUS_BADGE_CLASSES[doc.status] ??
    'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'

  return createPortal(
    <div
      className="fixed inset-0 z-[110] m-0 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget && action === 'none') onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-slate-900 w-full max-w-4xl max-h-[90vh] rounded-2xl shadow-2xl flex flex-col overflow-hidden border border-slate-200 dark:border-slate-800 animate-in fade-in zoom-in-95 duration-150 text-left"
      >
        {/* Header aligned with PricingDetailsModal */}
        <div className="px-6 sm:px-7 py-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4 bg-slate-50/60 dark:bg-slate-900/80">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#1F2B6D] flex items-center justify-center text-white shadow-sm shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-lg font-bold text-[#1F2B6D] dark:text-white leading-tight truncate">
                  {doc.name}
                </h3>
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold ${statusPillClass}`}
                >
                  {doc.status}
                </span>
                {isSinglePdf && (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400">
                    PDF Document
                  </span>
                )}
                {doc.isExpired && (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#FEE2E2] text-[#EF4444] dark:bg-rose-950/40 dark:text-rose-400">
                    Expired
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-[13px] text-slate-500 dark:text-slate-400 mt-1">
                Doc No: <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">{doc.number}</span> • Uploaded {doc.uploaded}
                {doc.expiryDate && doc.expiryDate !== '—' ? ` • Expires ${doc.expiryDate}` : ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close document preview"
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:text-slate-200 dark:hover:bg-slate-800 transition cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-6 sm:p-7 space-y-5 bg-slate-50/50 dark:bg-slate-950/50 custom-scrollbar">
          {/* Expiry & Prior Review Note Banners */}
          {(doc.isExpired || doc.rawDoc.comment) && (
            <div className="w-full max-w-3xl mx-auto space-y-3">
              {doc.isExpired && (
                <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 p-3.5 text-xs text-rose-700 dark:text-rose-300 font-semibold leading-relaxed">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400 mt-0.5" />
                  <span>
                    This document expired on {doc.expiryDate}. Request a valid replacement before
                    approving the application.
                  </span>
                </div>
              )}
              {doc.rawDoc.comment && (
                <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/30 p-3.5 text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
                  <span>
                    <strong className="font-bold">Previous review note:</strong> {doc.rawDoc.comment}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Document Viewport */}
          <div className="w-full max-w-3xl mx-auto">
            {isSinglePdf ? (
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between px-4 py-3 bg-rose-50/80 dark:bg-rose-950/30 border border-rose-200/80 dark:border-rose-900/40 rounded-xl text-xs font-semibold text-rose-800 dark:text-rose-300">
                  <span className="flex items-center gap-2 font-bold">
                    <FileText className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                    Complete Digital Document (PDF contains all pages)
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenDocument(doc.image, 'inline')}
                    className="text-[#1F2B6D] dark:text-blue-400 hover:underline flex items-center gap-1.5 text-xs font-bold cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Open in New Tab
                  </button>
                </div>
                <div className="w-full bg-white dark:bg-slate-800 border border-slate-200/90 dark:border-slate-700 rounded-xl h-[54vh] min-h-[400px] overflow-hidden shadow-sm flex flex-col">
                  {frontLoading && !frontUrl && !isPdfUrl(doc.image) ? (
                    <div className="w-full h-full flex flex-col items-center justify-center gap-3 bg-white dark:bg-slate-800">
                      <div className="w-8 h-8 border-3 border-rose-500/30 border-t-rose-600 rounded-full animate-spin" />
                      <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        Loading PDF document...
                      </p>
                    </div>
                  ) : (
                    <iframe
                      src={`${frontUrl || doc.image}#toolbar=1`}
                      className="w-full h-full border-0 bg-white"
                      title={`${doc.name} PDF Preview`}
                    />
                  )}
                </div>
              </div>
            ) : frontLoading && !doc.backImage && doc.twoSided ? (
              <div className="w-full min-h-[420px] bg-white dark:bg-slate-800 border border-slate-200/90 dark:border-slate-700 rounded-xl flex flex-col items-center justify-center gap-3 shadow-sm p-6">
                <div className="w-9 h-9 border-3 border-blue-600/30 border-t-[#1F2B6D] dark:border-t-blue-400 rounded-full animate-spin" />
                <p className="text-[13px] font-semibold text-slate-500 dark:text-slate-400">
                  Loading document preview...
                </p>
              </div>
            ) : doc.twoSided ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
                {([
                  ['Front', doc.image],
                  ['Back', doc.backImage],
                ] as const).map(([side, src]) => (
                  <div
                    key={side}
                    className="bg-white dark:bg-slate-800 border border-slate-200/90 dark:border-slate-700 rounded-xl min-h-[340px] flex flex-col overflow-hidden shadow-sm"
                  >
                    <div className="px-4 py-3 text-xs font-bold text-slate-600 dark:text-slate-300 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between bg-slate-50/60 dark:bg-slate-800/80">
                      <span>{side} Side</span>
                      {src && (
                        <button
                          type="button"
                          onClick={() => onOpenDocument(src, 'inline')}
                          className="text-[11.5px] text-[#1F2B6D] dark:text-blue-400 hover:underline flex items-center gap-1 font-semibold cursor-pointer"
                        >
                          <ExternalLink className="w-3.5 h-3.5" /> View Full
                        </button>
                      )}
                    </div>
                    <div className="flex-1 flex items-center justify-center p-4">
                      <FileImage
                        src={src}
                        alt={`${doc.name} (${side.toLowerCase()})`}
                        className="max-w-full h-auto object-contain max-h-[50vh] rounded-lg"
                        fallback={
                          <p className="text-slate-400 dark:text-slate-500 font-medium text-sm text-center px-4">
                            {side === 'Back' && !src
                              ? 'Back not provided'
                              : 'No Document Image Available'}
                          </p>
                        }
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="w-full bg-white dark:bg-slate-800 border border-slate-200/90 dark:border-slate-700 rounded-xl min-h-[440px] flex flex-col items-center justify-center relative overflow-hidden shadow-sm p-5 sm:p-6">
                <FileImage
                  src={doc.image}
                  alt={doc.name}
                  className="max-w-full h-auto object-contain max-h-[56vh] z-10 rounded-lg"
                  fallback={
                    <div className="flex flex-col items-center py-10">
                      <ImageIcon className="w-16 h-16 text-slate-200 dark:text-slate-700 mb-4" />
                      <p className="text-slate-400 dark:text-slate-500 font-medium text-[15px]">
                        No Document Image Available
                      </p>
                    </div>
                  }
                />
                <div className="absolute inset-0 bg-gradient-to-tr from-slate-50/40 to-transparent pointer-events-none dark:from-slate-800/30" />
              </div>
            )}
          </div>
        </div>

        {/* Footer aligned with PricingDetailsModal */}
        <div className="px-6 sm:px-7 py-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/80">
          {doc.status === 'Verified' ? (
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-emerald-100 dark:bg-emerald-900/50 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                </div>
                <div>
                  <p className="font-bold text-emerald-800 dark:text-emerald-400 text-sm">
                    Document Verified
                  </p>
                  {doc.rawDoc.verifiedAt && (
                    <p className="text-emerald-600 dark:text-emerald-500/80 text-xs mt-0.5">
                      Verified on {fmtReviewDateTime(doc.rawDoc.verifiedAt)}
                    </p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onOpenDocument(doc.image)}
                disabled={!doc.image}
                className="px-5 py-2.5 rounded-[10px] border border-[#1F2B6D] text-[#1F2B6D] bg-white hover:bg-slate-50 dark:border-blue-400 dark:bg-slate-800 dark:text-blue-400 dark:hover:bg-slate-700 font-semibold transition-colors text-xs sm:text-[13px] flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Download className="w-4 h-4" /> Download
              </button>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                {([
                  ['Open document', doc.image],
                  ['Open back', doc.backImage],
                ] as const)
                  .filter(([label, src]) => label === 'Open document' || src)
                  .map(([label, src]) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => onOpenDocument(src, 'inline')}
                      disabled={!src}
                      className="px-4 py-2.5 rounded-[10px] border border-slate-200 text-[#1F2B6D] bg-white hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-blue-400 dark:hover:bg-slate-700 font-semibold transition-all text-xs sm:text-[13px] flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-2xs"
                    >
                      <ExternalLink className="w-3.5 h-3.5" /> {label}
                    </button>
                  ))}
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setMessage('')
                    setAction('reject')
                  }}
                  className="px-4 sm:px-5 py-2.5 rounded-[10px] border border-rose-200 text-rose-600 bg-rose-50/70 hover:bg-rose-100/80 dark:border-rose-900/40 dark:bg-rose-950/20 dark:text-rose-400 dark:hover:bg-rose-900/30 font-semibold transition-all text-xs sm:text-[13px] flex items-center gap-1.5 cursor-pointer shadow-2xs"
                >
                  <ThumbsDown className="w-3.5 h-3.5" /> Reject
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMessage('')
                    setAction('reupload')
                  }}
                  className="px-4 sm:px-5 py-2.5 rounded-[10px] border border-amber-200 text-amber-700 bg-amber-50/70 hover:bg-amber-100/80 dark:border-amber-900/40 dark:bg-amber-950/20 dark:text-amber-400 dark:hover:bg-amber-900/30 font-semibold transition-all text-xs sm:text-[13px] flex items-center gap-1.5 cursor-pointer shadow-2xs"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Request Re-upload
                </button>
                <button
                  type="button"
                  onClick={() => setAction('verify')}
                  className="px-5 sm:px-6 py-2.5 rounded-[10px] bg-[#059669] hover:bg-emerald-700 text-white font-semibold transition-all shadow-sm text-xs sm:text-[13px] flex items-center gap-1.5 cursor-pointer active:scale-[0.98]"
                >
                  <CheckCircle2 className="w-4 h-4" /> Verify Document
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Document Action Confirmations using Pricing-style 3-ring halo dialogs */}
      <ReviewActionConfirmModal
        isOpen={action === 'verify'}
        tone="emerald"
        icon={<Check className="w-6 h-6 stroke-[2.5]" />}
        title="Verify Document?"
        subtitle="Are you sure you want to mark this document as verified?"
        summaryCard={docSummaryCard('bg-emerald-50 dark:bg-emerald-950/40', 'text-emerald-600 dark:text-emerald-400')}
        warningBanner={
          doc.isExpired ? (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 p-3.5 text-xs text-rose-700 dark:text-rose-300 font-semibold leading-relaxed">
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
              <span>
                Note: This document expired on {doc.expiryDate}. Verifying it will still block full
                application approval until a valid copy is uploaded.
              </span>
            </div>
          ) : undefined
        }
        impacts={[
          {
            icon: <CheckCircle2 className="w-4 h-4" />,
            content: (
              <>
                Document will be marked as{' '}
                <strong className="text-emerald-800 dark:text-emerald-300 font-semibold">
                  Verified
                </strong>
              </>
            ),
          },
          {
            icon: <CheckCircle2 className="w-4 h-4" />,
            content: 'Application progress will update automatically',
          },
        ]}
        confirmText="Yes, Verify Document"
        loadingText="Verifying..."
        isPending={isPending}
        onCancel={() => setAction('none')}
        onConfirm={handleConfirm}
      />

      <ReviewActionConfirmModal
        isOpen={action === 'reject'}
        tone="rose"
        icon={<ThumbsDown className="w-6 h-6 stroke-[2.2]" />}
        title="Reject Document?"
        subtitle="Please provide a clear reason for rejecting this document."
        summaryCard={docSummaryCard('bg-rose-50 dark:bg-rose-950/40', 'text-rose-600 dark:text-rose-400')}
        reasonLabel="Select Rejection Reason"
        presetReasons={PRESET_DOC_REASONS}
        reasonValue={message}
        onReasonChange={setMessage}
        reasonPlaceholder="Provide details for the driver..."
        requireReason
        impacts={[
          {
            icon: <XCircle className="w-4 h-4" />,
            content: (
              <>
                Document will be marked as{' '}
                <strong className="text-rose-800 dark:text-rose-300 font-semibold">
                  Rejected
                </strong>
              </>
            ),
          },
          {
            icon: <XCircle className="w-4 h-4" />,
            content: 'Driver will be notified of the rejection reason',
          },
        ]}
        confirmText="Yes, Reject Document"
        loadingText="Rejecting..."
        isPending={isPending}
        onCancel={() => setAction('none')}
        onConfirm={handleConfirm}
      />

      <ReviewActionConfirmModal
        isOpen={action === 'reupload'}
        tone="amber"
        icon={<RefreshCw className="w-6 h-6 stroke-[2.2]" />}
        title="Request Document Re-upload?"
        subtitle="Driver will receive a request to upload a fresh copy of this document."
        summaryCard={docSummaryCard('bg-amber-50 dark:bg-amber-950/40', 'text-amber-600 dark:text-amber-400')}
        reasonLabel="Select Reason"
        presetReasons={PRESET_DOC_REASONS}
        reasonValue={message}
        onReasonChange={setMessage}
        reasonPlaceholder="Instructions for driver on what to re-upload..."
        requireReason
        impacts={[
          {
            icon: <AlertTriangle className="w-4 h-4" />,
            content:
              'Document will be flagged for replacement with your note so the driver must upload a fresh copy',
          },
          {
            icon: <AlertTriangle className="w-4 h-4" />,
            content: 'Application approval stays blocked until the replacement is verified',
          },
        ]}
        confirmText="Send Re-upload Request"
        loadingText="Sending Request..."
        isPending={isPending}
        onCancel={() => setAction('none')}
        onConfirm={handleConfirm}
      />
    </div>,
    document.body,
  )
}
