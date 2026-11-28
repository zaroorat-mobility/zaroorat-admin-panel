import { useEffect, useState } from 'react'
import { getFileReadInfo } from '@/shared/services/file-upload.service'
import { isFileId, isPdfUrl } from '@/shared/utils/file-ref'

export function useFileReadUrl(ref?: string | null) {
  const [url, setUrl] = useState<string | null>(null)
  const [contentType, setContentType] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(false)

  useEffect(() => {
    if (!ref) {
      setUrl(null)
      setContentType(null)
      setError(false)
      return
    }

    if (!isFileId(ref)) {
      setUrl(ref)
      setContentType(null)
      setError(false)
      return
    }

    let cancelled = false
    setLoading(true)
    setError(false)
    setUrl(null)
    setContentType(null)

    getFileReadInfo(ref)
      .then((data) => {
        if (!cancelled) {
          setUrl(data.url)
          setContentType(data.contentType)
          setError(false)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setUrl(null)
          setContentType(null)
          setError(true)
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [ref])

  const isPdf = isPdfUrl(url, contentType) || isPdfUrl(ref)

  return { url, loading, error, contentType, isPdf }
}

