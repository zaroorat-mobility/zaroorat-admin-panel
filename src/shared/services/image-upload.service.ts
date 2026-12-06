import { uploadFile, type FilePurpose } from './file-upload.service'
import { trimImageRgbaBuffer } from './image-trim-core'

const VALID_IMAGE_TYPES = [
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/svg+xml',
  'image/webp',
]
const MAX_IMAGE_UPLOAD_BYTES = 5 * 1024 * 1024

export const ACCEPTED_VECTOR_OR_RASTER_IMAGE_TYPES =
  'image/png,image/jpeg,image/webp,image/svg+xml,.svg'

export function isSvgImageFile(file: File): boolean {
  return (
    file.type.toLowerCase() === 'image/svg+xml' ||
    file.name.toLowerCase().endsWith('.svg')
  )
}

export function validateImageAssetFile(file: File): string | null {
  if (!VALID_IMAGE_TYPES.includes(file.type.toLowerCase()) && !isSvgImageFile(file)) {
    return 'Please upload a PNG, WebP, JPEG, or SVG image.'
  }
  if (file.size > MAX_IMAGE_UPLOAD_BYTES) {
    return 'Image file size must be less than 5 MB.'
  }
  return null
}

/**
 * Rasterizes vector SVGs to bounded transparent PNGs in the browser before
 * uploading so backend MIME/EXIF validation and mobile image decoders both
 * receive a safe raster image without losing vector sharpness.
 */
export async function convertSvgToPng(file: File): Promise<File> {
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
                const nextName = /\.svg$/i.test(file.name)
                  ? file.name.replace(/\.svg$/i, '.png')
                  : `${file.name}.png`
                resolve(new File([pngBlob], nextName, { type: 'image/png' }))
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

async function normalizeRasterImagePadding(file: File): Promise<File> {
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return file
  }
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file)
    const img = new Image()

    img.onload = () => {
      try {
        const MAX_DIM = 1024
        let width = img.naturalWidth || img.width || 0
        let height = img.naturalHeight || img.height || 0
        if (width <= 0 || height <= 0) {
          URL.revokeObjectURL(url)
          resolve(file)
          return
        }

        if (width > MAX_DIM || height > MAX_DIM) {
          const scale = Math.min(MAX_DIM / width, MAX_DIM / height)
          width = Math.max(1, Math.round(width * scale))
          height = Math.max(1, Math.round(height * scale))
        }

        const sourceCanvas = document.createElement('canvas')
        sourceCanvas.width = width
        sourceCanvas.height = height
        const sourceCtx = sourceCanvas.getContext('2d')
        if (!sourceCtx) {
          URL.revokeObjectURL(url)
          resolve(file)
          return
        }

        sourceCtx.clearRect(0, 0, width, height)
        sourceCtx.drawImage(img, 0, 0, width, height)

        const imageData = sourceCtx.getImageData(0, 0, width, height)
        const bounds = trimImageRgbaBuffer(imageData.data, width, height)
        const trimmedAnything =
          bounds.clearedWhiteMatte ||
          bounds.cropWidth < width ||
          bounds.cropHeight < height

        if (!trimmedAnything) {
          URL.revokeObjectURL(url)
          resolve(file)
          return
        }

        sourceCtx.putImageData(imageData, 0, 0)
        const pad = Math.max(2, Math.round(Math.max(bounds.cropWidth, bounds.cropHeight) * 0.03))
        const outCanvas = document.createElement('canvas')
        outCanvas.width = bounds.cropWidth + pad * 2
        outCanvas.height = bounds.cropHeight + pad * 2
        const outCtx = outCanvas.getContext('2d')
        if (!outCtx) {
          URL.revokeObjectURL(url)
          resolve(file)
          return
        }

        outCtx.clearRect(0, 0, outCanvas.width, outCanvas.height)
        outCtx.drawImage(
          sourceCanvas,
          bounds.cropX,
          bounds.cropY,
          bounds.cropWidth,
          bounds.cropHeight,
          pad,
          pad,
          bounds.cropWidth,
          bounds.cropHeight,
        )

        outCanvas.toBlob(
          (pngBlob) => {
            URL.revokeObjectURL(url)
            if (!pngBlob) {
              resolve(file)
              return
            }
            const nextName = /\.(png|jpe?g|webp|svg)$/i.test(file.name)
              ? file.name.replace(/\.(png|jpe?g|webp|svg)$/i, '.png')
              : `${file.name}.png`
            resolve(new File([pngBlob], nextName, { type: 'image/png' }))
          },
          'image/png',
          1.0,
        )
      } catch {
        URL.revokeObjectURL(url)
        resolve(file)
      }
    }

    img.onerror = () => {
      URL.revokeObjectURL(url)
      resolve(file)
    }

    img.src = url
  })
}

export async function uploadImageAssetFile(
  file: File,
  purpose: FilePurpose,
): Promise<{ fileId: string; readUrl: string }> {
  const validationError = validateImageAssetFile(file)
  if (validationError) {
    throw new Error(validationError)
  }
  const converted = isSvgImageFile(file) ? await convertSvgToPng(file) : file
  const prepared = await normalizeRasterImagePadding(converted)
  return uploadFile(prepared, purpose)
}
