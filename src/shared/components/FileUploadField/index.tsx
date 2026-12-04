import React, { useRef, useState } from 'react'
import { Eye, FileText, Loader2, Upload, User, X } from 'lucide-react'
import { Button, IconButton } from '@/shared/components/ui/Button'
import { cn } from '@/shared/utils'
import { uploadFile, type FilePurpose } from '@/shared/services/file-upload.service'
import { useFileReadUrl } from '@/shared/hooks/useFileReadUrl'
import { isFileId } from '@/shared/utils/file-ref'

export interface FileUploadFieldProps {
  label: string
  value: string
  onChange: (value: string) => void
  purpose: FilePurpose
  error?: string
  helperText?: string
  required?: boolean
  variant?: 'avatar' | 'document'
  accept?: string
  onPreview?: (url: string, title: string) => void
  onFileMetaChange?: (meta: { contentType: string | null; isPdf: boolean }) => void
}

const DEFAULT_ACCEPT: Record<FilePurpose, string> = {
  PROFILE_IMAGE: 'image/jpeg,image/png,image/webp',
  DRIVER_DOCUMENT: 'image/jpeg,image/png,image/webp,application/pdf',
  VEHICLE_DOCUMENT: 'image/jpeg,image/png,image/webp,application/pdf',
  PROMO_BANNER: 'image/jpeg,image/png,image/webp',
  VEHICLE_IMAGE: 'image/jpeg,image/png,image/webp',
}

export const FileUploadField: React.FC<FileUploadFieldProps> = ({
  label,
  value,
  onChange,
  purpose,
  error,
  helperText,
  required = false,
  variant = 'document',
  accept,
  onPreview,
  onFileMetaChange,
}) => {
  const inputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [thumbError, setThumbError] = useState(false)
  const { url: previewUrl, loading: previewLoading, contentType, isPdf } = useFileReadUrl(value)
  const metaCallbackRef = useRef(onFileMetaChange)
  metaCallbackRef.current = onFileMetaChange

  React.useEffect(() => {
    setThumbError(false)
  }, [value, previewUrl])

  React.useEffect(() => {
    if (!value) {
      metaCallbackRef.current?.({ contentType: null, isPdf: false })
      return
    }
    if (!previewLoading && (contentType !== null || isPdf)) {
      metaCallbackRef.current?.({ contentType, isPdf })
    }
  }, [value, previewLoading, contentType, isPdf])

  const imageOnlyPurpose =
    purpose === 'PROFILE_IMAGE' || purpose === 'VEHICLE_IMAGE' || purpose === 'PROMO_BANNER'

  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    const fileIsPdf =
      file.type.toLowerCase() === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
    if (imageOnlyPurpose && fileIsPdf) {
      setUploadError('Only JPG, PNG, or WEBP images are allowed (PDF is not accepted)')
      return
    }

    setUploading(true)
    setUploadError(null)
    try {
      const { fileId } = await uploadFile(file, purpose)
      metaCallbackRef.current?.({
        contentType: file.type || (fileIsPdf ? 'application/pdf' : null),
        isPdf: fileIsPdf,
      })
      onChange(fileId)
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Upload failed')
    } finally {
      setUploading(false)
    }
  }

  const handleClear = () => {
    metaCallbackRef.current?.({ contentType: null, isPdf: false })
    onChange('')
    setUploadError(null)
  }

  const hasValue = Boolean(value)
  const displayError = error || uploadError

  return (
    <div className="w-full space-y-1.5 text-left">
      <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300 uppercase tracking-wider">
        {label}
        {required ? ' *' : ''}
      </label>

      <div
        className={cn(
          'rounded-xl border bg-slate-50/70 dark:bg-slate-900/50 transition-colors',
          displayError ? 'border-destructive' : 'border-slate-200 dark:border-slate-800',
          variant === 'avatar' ? 'p-3' : 'p-3.5',
        )}
      >
        <div
          className={cn(
            'flex items-center gap-3',
            variant === 'avatar' ? 'flex-row' : 'flex-wrap justify-between',
          )}
        >
          <div className="flex items-center gap-3 min-w-[140px] flex-1">
            <div
              className={cn(
                'rounded-lg overflow-hidden bg-[#1F2B6D]/[0.07] dark:bg-slate-800 flex items-center justify-center shrink-0',
                variant === 'avatar' ? 'h-12 w-12' : 'h-10 w-10',
              )}
            >
              {previewLoading || uploading ? (
                <Loader2 className="h-4 w-4 animate-spin text-[#1F2B6D] dark:text-blue-400" />
              ) : isPdf ? (
                <FileText className="h-5 w-5 text-[#1F2B6D] dark:text-blue-400" />
              ) : previewUrl && !thumbError ? (
                <img
                  src={previewUrl}
                  alt={label}
                  className="h-full w-full object-cover"
                  onError={() => setThumbError(true)}
                />
              ) : hasValue && !isFileId(value) ? (
                <FileText className="h-4 w-4 text-[#1F2B6D] dark:text-blue-400" />
              ) : variant === 'avatar' ? (
                <User className="h-5 w-5 text-[#1F2B6D] dark:text-blue-400" />
              ) : (
                <FileText className="h-4 w-4 text-[#1F2B6D] dark:text-blue-400" />
              )}
            </div>

            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                {hasValue ? (isPdf ? 'PDF uploaded' : 'File uploaded') : 'No file uploaded'}
              </p>
              <p className="text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                {helperText ??
                  'Upload JPG, PNG, ' + (imageOnlyPurpose ? 'or WEBP' : 'WEBP, or PDF')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {hasValue && (previewUrl || isFileId(value)) && onPreview && (
              <IconButton
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onPreview(previewUrl || value, label)}
                aria-label={`Preview ${label}`}
                title={`Preview ${label}`}
                icon={<Eye className="h-3.5 w-3.5 text-[#1F2B6D] dark:text-blue-400" />}
              />
            )}
            {hasValue && (
              <IconButton
                type="button"
                variant="outline"
                size="sm"
                onClick={handleClear}
                aria-label={`Remove ${label}`}
                title={`Remove ${label}`}
                className="text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-900/60 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                icon={<X className="h-3.5 w-3.5" />}
              />
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => inputRef.current?.click()}
              disabled={uploading}
              icon={<Upload className="h-3.5 w-3.5 text-[#1F2B6D] dark:text-blue-400" />}
            >
              {hasValue ? 'Replace' : 'Upload'}
            </Button>
          </div>
        </div>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept={accept ?? DEFAULT_ACCEPT[purpose]}
        className="hidden"
        onChange={handleFileSelect}
      />

      {displayError ? (
        <p className="text-xs font-medium text-destructive mt-1">{displayError}</p>
      ) : null}
    </div>
  )
}

export default FileUploadField
