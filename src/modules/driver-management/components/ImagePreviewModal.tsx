import React from 'react'
import { ZoomIn, ZoomOut, Download, ExternalLink, FileText, Image as ImageIcon } from 'lucide-react'
import { Modal } from '@/shared/components/ui/Modal'
import { Button } from '@/shared/components/ui/Button'
import { isPdfUrl } from '@/shared/utils/file-ref'

interface ImagePreviewModalProps {
  isOpen: boolean
  onClose: () => void
  imageUrl: string
  title?: string
}

export const ImagePreviewModal: React.FC<ImagePreviewModalProps> = ({
  isOpen,
  onClose,
  imageUrl,
  title = 'Document Preview',
}) => {
  const [scale, setScale] = React.useState(1)

  React.useEffect(() => {
    if (isOpen) setScale(1)
  }, [isOpen, imageUrl])

  const isPdf = isPdfUrl(imageUrl)

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="2xl"
      className="max-w-4xl"
      icon={isPdf ? <FileText className="w-5 h-5" /> : <ImageIcon className="w-5 h-5" />}
      title={title}
      subtitle={isPdf ? 'PDF document viewer' : `Zoom: ${Math.round(scale * 100)}%`}
      footer={
        <div className="w-full flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            {!isPdf && (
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
              href={imageUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-[#1F2B6D] dark:text-blue-400 hover:bg-slate-50 dark:hover:bg-slate-700 transition"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Open Tab
            </a>
            <a
              href={imageUrl}
              target="_blank"
              rel="noreferrer"
              download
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
        {isPdf ? (
          <div className="w-full h-[66vh] rounded-lg overflow-hidden bg-white shadow-lg">
            <iframe src={imageUrl} title={title} className="w-full h-full border-0" />
          </div>
        ) : (
          <div
            className="transition-transform duration-200 ease-out"
            style={{ transform: `scale(${scale})` }}
          >
            <img
              src={imageUrl}
              alt={title}
              className="max-w-full max-h-[66vh] rounded-lg object-contain shadow-lg"
            />
          </div>
        )}
      </div>
    </Modal>
  )
}

export default ImagePreviewModal
