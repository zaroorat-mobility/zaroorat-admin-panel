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
