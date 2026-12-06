import {
  uploadImageAssetFile,
  validateImageAssetFile,
} from '@/shared/services/image-upload.service'

export const validateBrandingImageFile = validateImageAssetFile

export async function uploadBrandingAssetFile(file: File): Promise<string> {
  const { readUrl } = await uploadImageAssetFile(file, 'PROMO_BANNER')
  return readUrl
}
