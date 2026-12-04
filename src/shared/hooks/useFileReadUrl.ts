import { useEffect, useState } from 'react'
import { getFileReadInfo } from '@/shared/services/file-upload.service'
import { isFileId, isPdfUrl } from '@/shared/utils/file-ref'

type FileReadInfo = Awaited<ReturnType<typeof getFileReadInfo>>

const READ_URL_TTL_MS = 5 * 60 * 1000
const readInfoCache = new Map<string, { info: FileReadInfo; expiresAt: number }>()
const inFlightRequests = new Map<string, Promise<FileReadInfo>>()

function fetchFileReadInfoCached(ref: string): Promise<FileReadInfo> {
  const cached = readInfoCache.get(ref)
  if (cached && cached.expiresAt > Date.now()) {
    return Promise.resolve(cached.info)
  }
  const existing = inFlightRequests.get(ref)
  if (existing) return existing

  const req = getFileReadInfo(ref)
    .then((info) => {
      readInfoCache.set(ref, { info, expiresAt: Date.now() + READ_URL_TTL_MS })
      return info
    })
    .finally(() => {
      inFlightRequests.delete(ref)
    })
  inFlightRequests.set(ref, req)
  return req
}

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

    fetchFileReadInfoCached(ref)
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

