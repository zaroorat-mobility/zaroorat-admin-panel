import React, { useEffect, useRef, useState } from 'react'
import { Loader2, RotateCcw, Upload } from 'lucide-react'
import { Button } from '@/shared/components/ui/Button'
import { useToast } from '@/shared/context/toast'
import { uploadFile } from '@/shared/services/file-upload.service'
import { cn } from '@/shared/utils'

export interface LogoUploadFieldProps {
  value: string
  onChange: (url: string) => void
  appName?: string
  previewLabel?: string
  brandBgColor?: string
  brandLabel?: string
  platformName?: string
  disabled?: boolean
}

async function convertSvgToPng(file: File): Promise<File> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = (e) => {
      try {
        let svgText = (e.target?.result as string) || ''

        if (!svgText.includes('xmlns=')) {
          svgText = svgText.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"')
        }

        const hasWidth = /<svg[^>]*\bwidth\s*=/i.test(svgText)
        const hasHeight = /<svg[^>]*\bheight\s*=/i.test(svgText)
        if (!hasWidth || !hasHeight) {
          svgText = svgText.replace(/<svg\b/i, '<svg width="1024" height="1024"')
        }

        const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' })
        const url = URL.createObjectURL(blob)
        const img = new Image()

        img.onload = () => {
          try {
            const MAX_DIM = 1024
            let width = img.naturalWidth || img.width || MAX_DIM
            let height = img.naturalHeight || img.height || MAX_DIM

            if (width > MAX_DIM || height > MAX_DIM) {
              const scale = Math.min(MAX_DIM / width, MAX_DIM / height)
              width = Math.round(width * scale)
              height = Math.round(height * scale)
            }

            const canvas = document.createElement('canvas')
            canvas.width = width
            canvas.height = height

            const ctx = canvas.getContext('2d')
            if (!ctx) {
              URL.revokeObjectURL(url)
              reject(new Error('Failed to obtain canvas context'))
              return
            }

            ctx.clearRect(0, 0, width, height)
            ctx.drawImage(img, 0, 0, width, height)

            canvas.toBlob(
              (pngBlob) => {
                URL.revokeObjectURL(url)
                if (!pngBlob) {
                  reject(new Error('PNG conversion failed'))
                  return
                }
                const convertedFile = new File(
                  [pngBlob],
                  file.name.replace(/\.svg$/i, '.png'),
                  { type: 'image/png' },
                )
                resolve(convertedFile)
              },
              'image/png',
              1.0,
            )
          } catch (err) {
            URL.revokeObjectURL(url)
            reject(err)
          }
        }

        img.onerror = () => {
          URL.revokeObjectURL(url)
          reject(new Error('Invalid SVG content cannot be rendered'))
        }

        img.src = url
      } catch (err) {
        reject(err)
      }
    }
    reader.onerror = () => reject(new Error('Failed to read SVG file'))
    reader.readAsText(file)
  })
}

export const LogoUploadField: React.FC<LogoUploadFieldProps> = ({
  value,
  onChange,
  appName = 'App',
  previewLabel,
  brandBgColor = '#1F2B6D',
  brandLabel,
  platformName = 'Zaroorat',
  disabled = false,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [localBlobUrl, setLocalBlobUrl] = useState<string | null>(null)
  const [imgError, setImgError] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const { success, error } = useToast()

  useEffect(() => {
    setLocalBlobUrl(null)
    setImgError(false)
  }, [value])

  const effectiveUrl = localBlobUrl || value
  const hasImage = Boolean(effectiveUrl && !imgError)
  const resolvedLabel = (previewLabel || platformName || appName).trim()

  const triggerPicker = () => {
    if (!disabled && !isUploading) {
      fileInputRef.current?.click()
    }
  }

  const handleReset = () => {
    setLocalBlobUrl(null)
    setImgError(false)
    onChange('')
  }

  const handleFileProcess = async (file: File) => {
    const validTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/svg+xml', 'image/webp']
    const isSvg = file.type === 'image/svg+xml' || file.name.toLowerCase().endsWith('.svg')
    if (!validTypes.includes(file.type.toLowerCase()) && !isSvg) {
      error('Invalid format', 'Please upload a PNG, WebP, JPEG, or SVG image.')
      return
    }

    if (file.size > 5 * 1024 * 1024) {
      error('File too large', 'Logo file size must be less than 5 MB.')
      return
    }

    try {
      const localBlob = URL.createObjectURL(file)
      setLocalBlobUrl(localBlob)
      setImgError(false)
    } catch {
      // ignore object URL error
    }

    try {
      setIsUploading(true)
      let fileToUpload = file
      if (isSvg) {
        fileToUpload = await convertSvgToPng(file)
      }
      const { readUrl } = await uploadFile(fileToUpload, 'PROMO_BANNER')
      onChange(readUrl)
      success('Logo Uploaded', 'New icon stored on CDN. Click "Save Changes" to apply.')
    } catch (err: unknown) {
      const serverMessage =
        (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error
          ?.message || (err instanceof Error ? err.message : 'Could not upload file to storage.')
      error('Upload failed', serverMessage)
    } finally {
      setIsUploading(false)
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
    }
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    if (!disabled && !isUploading && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void handleFileProcess(e.dataTransfer.files[0])
    }
  }

  return (
    <div className="space-y-2 text-left">
      <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wider">
        App Logo
      </label>

      <div
        onDrop={handleDrop}
        onDragOver={(e) => {
          e.preventDefault()
          if (!disabled && !isUploading) setIsDragging(true)
        }}
        onDragLeave={(e) => {
          e.preventDefault()
          setIsDragging(false)
        }}
        onClick={triggerPicker}
        className={cn(
          'rounded-xl border border-dashed p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all',
          disabled || isUploading ? 'opacity-60 pointer-events-none' : 'cursor-pointer',
          isDragging
            ? 'border-[#1F2B6D] bg-[#1F2B6D]/5 dark:border-blue-400'
            : 'border-slate-300 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/40 hover:border-[#1F2B6D]/50 dark:hover:border-slate-500',
        )}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/svg+xml,image/webp"
          className="hidden"
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) {
              void handleFileProcess(e.target.files[0])
            }
          }}
        />

        <div className="flex items-center gap-3.5 min-w-0 flex-1">
          <div
            className="w-14 h-14 rounded-[22%] overflow-hidden flex items-center justify-center shrink-0 border border-black/10 shadow-xs select-none"
            style={{ backgroundColor: brandBgColor }}
            title={brandLabel}
          >
            {isUploading ? (
              <Loader2 className="w-5 h-5 animate-spin text-white" />
            ) : hasImage ? (
              <img
                src={effectiveUrl}
                alt={resolvedLabel}
                className="w-full h-full object-contain p-1.5"
                onError={() => setImgError(true)}
              />
            ) : (
              <span className="text-white font-extrabold text-xl leading-none">
                {resolvedLabel.charAt(0).toUpperCase()}
              </span>
            )}
          </div>

          <div className="min-w-0 flex-1 text-left">
            <p className="text-sm font-bold text-[#1F2B6D] dark:text-white truncate">
              {resolvedLabel}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
              {isUploading
                ? 'Uploading logo to CDN...'
                : hasImage
                  ? 'Custom launcher icon ready'
                  : 'Drop logo here or upload PNG, WebP, JPG, SVG (min 512 × 512 px)'}
            </p>
          </div>
        </div>

        <div
          className="flex items-center gap-2 shrink-0"
          onClick={(e) => e.stopPropagation()}
        >
          <Button
            type="button"
            variant="outline"
            size="sm"
            loading={isUploading}
            disabled={disabled || isUploading}
            onClick={triggerPicker}
            icon={<Upload className="w-3.5 h-3.5" />}
            aria-label={hasImage ? `Replace ${appName} icon` : `Upload ${appName} icon`}
          >
            {hasImage ? 'Replace' : 'Upload Logo'}
          </Button>

          {effectiveUrl && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={disabled || isUploading}
              onClick={handleReset}
              icon={<RotateCcw className="w-3.5 h-3.5" />}
              aria-label={`Reset ${appName} icon`}
              className="text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-950/40"
            >
              Reset
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}

export default LogoUploadField
