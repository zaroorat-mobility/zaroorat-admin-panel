import React, { useEffect, useRef, useState } from 'react'
import { Loader2, RotateCcw, Upload } from 'lucide-react'
import { Button } from '@/shared/components/ui/Button'
import { useToast } from '@/shared/context/toast'
import { cn } from '@/shared/utils'
import {
  uploadBrandingAssetFile,
  validateBrandingImageFile,
} from '../services/branding-image-upload'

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
    const validationError = validateBrandingImageFile(file)
    if (validationError) {
      error('Invalid file', validationError)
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
      const readUrl = await uploadBrandingAssetFile(file)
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
