import React, { useEffect, useState } from 'react'
import {
  ZoomIn,
  ZoomOut,
  Download,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  AlertCircle,
  Loader2,
  Film,
} from 'lucide-react'
import { Modal } from '@/shared/components/ui/Modal'
import { Button } from '@/shared/components/ui/Button'
import { useFileReadUrl } from '@/shared/hooks/useFileReadUrl'
import { isImageContentType, isPdfUrl } from '@/shared/utils/file-ref'

interface ImagePreviewModalProps {
  isOpen: boolean
  onClose: () => void
  imageUrl: string
  title?: string
  contentType?: string
}

function isVideoFile(contentType?: string | null, url?: string | null): boolean {
  if (contentType?.toLowerCase().startsWith('video/')) return true
  if (!url) return false
  return /\.(?:mp4|webm|mov)(?:[?#]|$)/i.test(url)
}

function extensionForMime(mime?: string | null, isPdf?: boolean): string {
  const m = (mime || '').toLowerCase()
  if (isPdf || m.includes('pdf')) return '.pdf'
  if (m.includes('png')) return '.png'
  if (m.includes('webp')) return '.webp'
  if (m.includes('gif')) return '.gif'
  if (m.includes('svg')) return '.svg'
  if (m.includes('jpeg') || m.includes('jpg')) return '.jpg'
  if (m.includes('mp4')) return '.mp4'
  return ''
}

export const ImagePreviewModal: React.FC<ImagePreviewModalProps> = ({
  isOpen,
  onClose,
  imageUrl,
  title = 'Document Preview',
  contentType: propContentType,
}) => {
  const [scale, setScale] = useState(1)
  const [blobState, setBlobState] = useState<{
    source: string
    blobUrl: string | null
    mime: string | null
    fetching: boolean
  }>({ source: '', blobUrl: null, mime: null, fetching: false })
  const [mediaError, setMediaError] = useState(false)

  const {
    url: resolvedUrl,
    contentType: hookContentType,
    loading: resolvingRef,
    error: resolveError,
  } = useFileReadUrl(isOpen ? imageUrl : null)

  useEffect(() => {
    if (isOpen) {
      setScale(1)
      setMediaError(false)
    }
  }, [isOpen, imageUrl])

  useEffect(() => {
    if (!isOpen || !resolvedUrl) {
      setBlobState({ source: '', blobUrl: null, mime: null, fetching: false })
      return
    }

    if (resolvedUrl.startsWith('blob:') || resolvedUrl.startsWith('data:')) {
      setBlobState({
        source: resolvedUrl,
        blobUrl: resolvedUrl,
        mime: propContentType ?? hookContentType ?? null,
        fetching: false,
      })
      return
    }

    let cancelled = false
    let createdObjectUrl: string | null = null
    const controller = new AbortController()

    setBlobState({ source: resolvedUrl, blobUrl: null, mime: null, fetching: true })

    fetch(resolvedUrl, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const blob = await res.blob()
        if (cancelled) return
        const headerMime = res.headers.get('content-type')
        const effectiveMime =
          (blob.type && blob.type !== 'application/octet-stream' ? blob.type : null) ||
          (headerMime && headerMime !== 'application/octet-stream' ? headerMime : null) ||
          propContentType ||
          hookContentType ||
          null
        const typedBlob =
          effectiveMime && blob.type !== effectiveMime
            ? new Blob([blob], { type: effectiveMime })
            : blob
        createdObjectUrl = URL.createObjectURL(typedBlob)
        setBlobState({
          source: resolvedUrl,
          blobUrl: createdObjectUrl,
          mime: effectiveMime,
          fetching: false,
        })
      })
      .catch(() => {
        if (!cancelled) {
          // Fallback to direct URL if fetch/CORS is unavailable (e.g. external CDN or test env)
          setBlobState({
            source: resolvedUrl,
            blobUrl: null,
            mime: propContentType ?? hookContentType ?? null,
            fetching: false,
          })
        }
      })

    return () => {
      cancelled = true
      controller.abort()
      if (createdObjectUrl) {
        URL.revokeObjectURL(createdObjectUrl)
      }
    }
  }, [isOpen, resolvedUrl, propContentType, hookContentType])

  const effectiveMime = blobState.mime || propContentType || hookContentType || null
  const displayUrl =
    blobState.source === resolvedUrl && blobState.blobUrl ? blobState.blobUrl : resolvedUrl || imageUrl

  const isPdf = isPdfUrl(resolvedUrl, effectiveMime) || isPdfUrl(imageUrl, effectiveMime)
  const isVideo = !isPdf && isVideoFile(effectiveMime, resolvedUrl || imageUrl)
  const isImage =
    !isPdf &&
    !isVideo &&
    (isImageContentType(effectiveMime, resolvedUrl || imageUrl) || !effectiveMime)

  const isLoading = resolvingRef || (blobState.fetching && blobState.source === resolvedUrl)
  const downloadHref = displayUrl || imageUrl
  const downloadFileName =
    title.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') +
    extensionForMime(effectiveMime, isPdf)

  const subtitle = isLoading
    ? 'Loading document preview...'
    : isPdf
      ? 'PDF document viewer'
      : isVideo
        ? 'Video document viewer'
        : isImage && !mediaError
          ? `Zoom: ${Math.round(scale * 100)}%`
          : 'Document preview'

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="2xl"
      zIndexClass="z-[110]"
      className="max-w-4xl"
      icon={
        isPdf ? (
          <FileText className="w-5 h-5" />
        ) : isVideo ? (
          <Film className="w-5 h-5" />
        ) : (
          <ImageIcon className="w-5 h-5" />
        )
      }
      title={title}
      subtitle={subtitle}
      footer={
        <div className="w-full flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            {isImage && !isLoading && !mediaError && !resolveError && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setScale((prev) => Math.max(0.5, Number((prev - 0.2).toFixed(1))))}
                  disabled={scale <= 0.5}
                  icon={<ZoomOut className="h-4 w-4" />}
                >
                  Zoom Out
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setScale((prev) => Math.min(3, Number((prev + 0.2).toFixed(1))))}
                  disabled={scale >= 3}
                  icon={<ZoomIn className="h-4 w-4" />}
                >
                  Zoom In
                </Button>
              </>
            )}
            <a
              href={resolvedUrl || imageUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-[#1F2B6D] dark:text-blue-400 hover:bg-slate-50 dark:hover:bg-slate-700 transition"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Open Tab
            </a>
            <a
              href={downloadHref}
              target="_blank"
              rel="noreferrer"
              download={downloadFileName || true}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-[#1F2B6D] dark:text-blue-400 hover:bg-slate-50 dark:hover:bg-slate-700 transition"
            >
              <Download className="h-3.5 w-3.5" />
              Download
            </a>
          </div>
          <Button type="button" variant="primary" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      }
    >
      <div className="bg-slate-950 rounded-xl flex items-center justify-center p-4 min-h-[420px] max-h-[72vh] overflow-auto">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center gap-3 text-slate-300 py-16">
            <Loader2 className="h-8 w-8 animate-spin text-blue-400" />
            <p className="text-xs font-medium">Loading document preview...</p>
          </div>
        ) : resolveError || !displayUrl || mediaError || (!isPdf && !isImage && !isVideo) ? (
          <div className="flex flex-col items-center justify-center text-center gap-3 max-w-sm py-12 px-4">
            <div className="h-12 w-12 rounded-2xl bg-slate-800 flex items-center justify-center text-blue-400">
              {mediaError || resolveError ? (
                <AlertCircle className="h-6 w-6 text-amber-400" />
              ) : (
                <FileText className="h-6 w-6" />
              )}
            </div>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-white">
                {resolveError
                  ? 'Unable to load file preview'
                  : 'Inline preview unavailable for this format'}
              </p>
              <p className="text-xs text-slate-400">
                Use Open Tab or Download below to inspect the uploaded file directly.
              </p>
            </div>
          </div>
        ) : isPdf ? (
          <div className="w-full h-[66vh] rounded-lg overflow-hidden bg-white shadow-lg">
            <iframe
              src={displayUrl}
              title={title}
              className="w-full h-full border-0"
              onError={() => setMediaError(true)}
            />
          </div>
        ) : isVideo ? (
          <video
            src={displayUrl}
            controls
            onError={() => setMediaError(true)}
            className="max-w-full max-h-[66vh] rounded-lg shadow-lg"
          />
        ) : (
          <div
            className="transition-transform duration-200 ease-out"
            style={{ transform: `scale(${scale})` }}
          >
            <img
              src={displayUrl}
              alt={title}
              onError={() => setMediaError(true)}
              className="max-w-full max-h-[66vh] rounded-lg object-contain shadow-lg"
            />
          </div>
        )}
      </div>
    </Modal>
  )
}

export default ImagePreviewModal
