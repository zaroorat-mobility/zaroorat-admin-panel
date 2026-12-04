import { z } from 'zod'

const optionalLogoUrlSchema = z
  .string()
  .trim()
  .refine(
    (val) => {
      if (!val) return true
      try {
        const parsed = new URL(val)
        return parsed.protocol === 'http:' || parsed.protocol === 'https:'
      } catch {
        return false
      }
    },
    { message: 'Enter a valid HTTP/HTTPS logo URL or clear the field' },
  )

export const generalBrandingSchema = z.object({
  customerAppName: z
    .string()
    .trim()
    .min(1, 'Customer app name is required')
    .max(120, 'Customer app name must be 120 characters or fewer'),
  customerLogoUrl: optionalLogoUrlSchema,
  driverAppName: z
    .string()
    .trim()
    .min(1, 'Driver app name is required')
    .max(120, 'Driver app name must be 120 characters or fewer'),
  driverLogoUrl: optionalLogoUrlSchema,
})

export type GeneralBrandingFormValues = z.infer<typeof generalBrandingSchema>

export const generalSupportSchema = z.object({
  supportPhone: z
    .string()
    .trim()
    .max(20, 'Support phone must be 20 characters or fewer'),
  supportEmail: z
    .string()
    .trim()
    .email('Enter a valid support email address')
    .or(z.literal('')),
})

export type GeneralSupportFormValues = z.infer<typeof generalSupportSchema>

export const generalPlatformSchema = z.object({
  platformName: z
    .string()
    .trim()
    .min(1, 'Platform name is required')
    .max(120, 'Platform name must be 120 characters or fewer'),
  defaultLanguage: z
    .string()
    .trim()
    .min(2, 'Language code must be at least 2 characters')
    .max(10, 'Language code must be 10 characters or fewer'),
  timezone: z
    .string()
    .trim()
    .min(1, 'Timezone is required')
    .max(64, 'Timezone must be 64 characters or fewer'),
  currency: z
    .string()
    .trim()
    .length(3, 'Currency must be a 3-letter ISO code (e.g. INR)')
    .transform((v) => v.toUpperCase()),
})

export type GeneralPlatformFormValues = z.infer<typeof generalPlatformSchema>
