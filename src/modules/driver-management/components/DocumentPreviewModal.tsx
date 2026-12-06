import React, { useEffect, useState } from 'react'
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
  XCircle,
} from 'lucide-react'
import { Modal } from '@/shared/components/ui/Modal'
import { Button } from '@/shared/components/ui/Button'
import { SuccessModal } from '@/shared/components/SuccessModal'
import { FileImage } from '@/shared/components/FileImage'
import { useFileReadUrl } from '@/shared/hooks/useFileReadUrl'
import { isFileId, isPdfUrl } from '@/shared/utils/file-ref'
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

interface InlinePdfFrameProps {
  rawRef: string
  resolvedUrl: string | null
  resolving: boolean
  title: string
  onOpenDocument: (ref: string, disposition?: 'inline' | 'attachment') => void
}

const InlinePdfFrame: React.FC<InlinePdfFrameProps> = ({
  rawRef,
  resolvedUrl,
  resolving,
  title,
  onOpenDocument,
}) => {
  const effectiveUrl = resolvedUrl || (rawRef && !isFileId(rawRef) ? rawRef : null)
  const [blobUrl, setBlobUrl] = useState<string | null>(null)

  useEffect(() => {
    setBlobUrl(null)
    if (!effectiveUrl || effectiveUrl.startsWith('blob:') || effectiveUrl.startsWith('data:')) {
      return
    }
    if (typeof fetch !== 'function' || typeof URL.createObjectURL !== 'function') return

    let cancelled = false
    let objectUrl: string | null = null
    const controller = new AbortController()

    fetch(effectiveUrl, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const blob = await res.blob()
        if (cancelled) return
        const pdfBlob =
          blob.type && blob.type.toLowerCase().includes('pdf')
            ? blob
            : new Blob([blob], { type: 'application/pdf' })
        objectUrl = URL.createObjectURL(pdfBlob)
        setBlobUrl(objectUrl)
      })
      .catch(() => {
        // Keep the direct effectiveUrl iframe active if cross-origin fetch is unavailable.
      })

    return () => {
      cancelled = true
      controller.abort()
      if (objectUrl && typeof URL.revokeObjectURL === 'function') {
        URL.revokeObjectURL(objectUrl)
      }
    }
  }, [effectiveUrl])

  if (resolving && !effectiveUrl) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center gap-3 bg-white dark:bg-slate-800 p-6">
        <div className="w-8 h-8 border-3 border-rose-500/30 border-t-rose-600 rounded-full animate-spin" />
        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
          Loading PDF document...
        </p>
      </div>
    )
  }

  if (!effectiveUrl) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center gap-3 p-6 text-center">
        <FileText className="w-10 h-10 text-rose-500" />
        <p className="text-xs text-slate-500 dark:text-slate-400">Unable to load PDF preview.</p>
        <Button type="button" variant="outline" size="sm" onClick={() => onOpenDocument(rawRef, 'inline')}>
          Open in New Tab
        </Button>
      </div>
    )
  }

  const iframeSrc = blobUrl || `${effectiveUrl}#toolbar=1`
  return (
    <iframe
      key={blobUrl ? 'blob-pdf' : 'direct-pdf'}
      src={iframeSrc}
      className="w-full h-full border-0 bg-white"
      title={title}
    />
  )
}

export const DocumentPreviewModal: React.FC<DocumentPreviewModalProps> = ({
  doc,
  applicationId,
  onClose,
  onOpenDocument,
}) => {
  const [action, setAction] = useState<'none' | 'verify' | 'reject' | 'reupload'>('none')
  const [message, setMessage] = useState('')
  const [successNotice, setSuccessNotice] = useState<{ title: string; message: string } | null>(null)
  const { error: showError } = useToast()
  const { mutate: verifyDocument, isPending } = useVerifyApplicationDocument()

  const { url: frontUrl, isPdf: isFrontPdfHook, loading: frontLoading } = useFileReadUrl(doc?.image)
  const { url: backUrl, isPdf: isBackPdfHook, loading: backLoading } = useFileReadUrl(doc?.backImage)

  const hasBack = Boolean(doc?.backImage)
  const isFrontPdf = Boolean(doc?.isPdf || isFrontPdfHook || isPdfUrl(doc?.image))
  const isBackPdf = Boolean(isBackPdfHook || isPdfUrl(doc?.backImage))
  const isSinglePdf = isFrontPdf && !hasBack
  const showTwoSides = Boolean((doc?.twoSided || hasBack) && !isSinglePdf)

  useEffect(() => {
    setAction('none')
    setMessage('')
  }, [doc?.id])

  if (!doc) {
    return (
      <SuccessModal
        isOpen={Boolean(successNotice)}
        onClose={() => setSuccessNotice(null)}
        title={successNotice?.title}
        message={successNotice?.message}
        primaryButtonText="Back to Documents"
      />
    )
  }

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
          const docLabel = doc.name
          setAction('none')
          setMessage('')
          onClose()
          if (status === 'approved') {
            setSuccessNotice({
              title: 'Document Verified',
              message: `${docLabel} has been marked as verified.`,
            })
          } else if (status === 'reupload_requested') {
            setSuccessNotice({
              title: 'Re-upload Requested',
              message: `${docLabel} has been flagged for driver re-upload.`,
            })
          } else {
            setSuccessNotice({
              title: 'Document Rejected',
              message: `${docLabel} has been marked as rejected.`,
            })
          }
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

  const handleOuterClose = () => {
    if (action === 'none' && !isPending) {
      onClose()
    }
  }

  return (
    <>
      <Modal
        isOpen={Boolean(doc)}
        onClose={handleOuterClose}
        size="2xl"
        className="max-w-4xl"
        icon={<FileText className="w-5 h-5" />}
        title={doc.name}
        subtitle={`Doc No: ${doc.number} • Uploaded ${doc.uploaded}${doc.expiryDate && doc.expiryDate !== '—' ? ` • Expires ${doc.expiryDate}` : ''}`}
        footer={
          doc.status === 'Verified' ? (
            <div className="w-full flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-emerald-100 dark:bg-emerald-900/50 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                </div>
                <div className="text-left">
                  <p className="font-bold text-emerald-800 dark:text-emerald-400 text-xs sm:text-sm">
                    Document Verified
                  </p>
                  {doc.rawDoc.verifiedAt && (
                    <p className="text-emerald-600 dark:text-emerald-500/80 text-[11px]">
                      Verified on {fmtReviewDateTime(doc.rawDoc.verifiedAt)}
                    </p>
                  )}
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={() => onOpenDocument(doc.image)}
                disabled={!doc.image}
                icon={<Download className="w-4 h-4" />}
              >
                Download
              </Button>
            </div>
          ) : (
            <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {([
                  ['Open document', doc.image],
                  ['Open back', doc.backImage],
                ] as const)
                  .filter(([label, src]) => label === 'Open document' || src)
                  .map(([label, src]) => (
                    <Button
                      key={label}
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => onOpenDocument(src, 'inline')}
                      disabled={!src}
                      icon={<ExternalLink className="w-3.5 h-3.5" />}
                    >
                      {label}
                    </Button>
                  ))}
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  onClick={() => {
                    setMessage('')
                    setAction('reject')
                  }}
                  icon={<ThumbsDown className="w-3.5 h-3.5" />}
                >
                  Reject
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setMessage('')
                    setAction('reupload')
                  }}
                  className="border-amber-200 text-amber-700 bg-amber-50/70 hover:bg-amber-100/80 dark:border-amber-900/40 dark:bg-amber-950/20 dark:text-amber-400"
                  icon={<RefreshCw className="w-3.5 h-3.5" />}
                >
                  Request Re-upload
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => setAction('verify')}
                  className="bg-[#059669] hover:bg-emerald-700"
                  icon={<CheckCircle2 className="w-4 h-4" />}
                >
                  Verify Document
                </Button>
              </div>
            </div>
          )
        }
      >
        <div className="p-6 sm:p-7 space-y-5 bg-slate-50/50 dark:bg-slate-950/50 text-left">
          {/* Status Pills */}
          <div className="max-w-3xl mx-auto flex items-center gap-2 flex-wrap">
            <span
              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold ${statusPillClass}`}
            >
              {doc.status}
            </span>
            {isFrontPdf && (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400">
                {isSinglePdf ? 'Single PDF (All Pages)' : 'PDF Document'}
              </span>
            )}
            {!isFrontPdf && showTwoSides && (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-50 text-[#1F2B6D] dark:bg-indigo-950/40 dark:text-indigo-300">
                Front + Back Sides
              </span>
            )}
            {doc.isExpired && (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#FEE2E2] text-[#EF4444] dark:bg-rose-950/40 dark:text-rose-400">
                Expired
              </span>
            )}
          </div>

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
                  <InlinePdfFrame
                    rawRef={doc.image}
                    resolvedUrl={frontUrl}
                    resolving={frontLoading}
                    title={`${doc.name} PDF Preview`}
                    onOpenDocument={onOpenDocument}
                  />
                </div>
              </div>
            ) : frontLoading && !doc.backImage && doc.twoSided ? (
              <div className="w-full min-h-[420px] bg-white dark:bg-slate-800 border border-slate-200/90 dark:border-slate-700 rounded-xl flex flex-col items-center justify-center gap-3 shadow-sm p-6">
                <div className="w-9 h-9 border-3 border-blue-600/30 border-t-[#1F2B6D] dark:border-t-blue-400 rounded-full animate-spin" />
                <p className="text-[13px] font-semibold text-slate-500 dark:text-slate-400">
                  Loading document preview...
                </p>
              </div>
            ) : showTwoSides ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
                {([
                  {
                    side: 'Front',
                    src: doc.image,
                    sideIsPdf: isFrontPdf,
                    resolved: frontUrl,
                    loading: frontLoading,
                  },
                  {
                    side: 'Back',
                    src: doc.backImage,
                    sideIsPdf: isBackPdf,
                    resolved: backUrl,
                    loading: backLoading,
                  },
                ] as const).map(({ side, src, sideIsPdf, resolved, loading }) => (
                  <div
                    key={side}
                    className="bg-white dark:bg-slate-800 border border-slate-200/90 dark:border-slate-700 rounded-xl min-h-[360px] flex flex-col overflow-hidden shadow-sm"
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
                      {src && sideIsPdf ? (
                        <div className="w-full h-[360px] rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700">
                          <InlinePdfFrame
                            rawRef={src}
                            resolvedUrl={resolved}
                            resolving={loading}
                            title={`${doc.name} (${side}) PDF Preview`}
                            onOpenDocument={onOpenDocument}
                          />
                        </div>
                      ) : (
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
                      )}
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
      </Modal>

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
    </>
  )
}
