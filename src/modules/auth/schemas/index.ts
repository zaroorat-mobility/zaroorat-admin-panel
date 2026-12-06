import { z } from 'zod'
import { emailSchema, phoneSchema } from '@/shared/schemas'

export const loginSchema = z.object({
  email: emailSchema,
  password: z
    .string()
    .min(1, 'Password is required')
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password is too long'),
  rememberMe: z.boolean().optional(),
})

export const adminOtpSendSchema = z.object({
  phoneNumber: phoneSchema,
})

export const adminOtpVerifySchema = z.object({
  phoneNumber: phoneSchema,
  code: z.string().regex(/^\d{6}$/, 'Enter the 6-digit code'),
  challengeId: z.string().min(1),
})

export type LoginFormData = z.infer<typeof loginSchema>
export type AdminOtpSendData = z.infer<typeof adminOtpSendSchema>
export type AdminOtpVerifyData = z.infer<typeof adminOtpVerifySchema>
