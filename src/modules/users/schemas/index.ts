import { z } from 'zod'
import { emailSchema, passwordSchema } from '@/shared/schemas'

const e164PhoneSchema = z
  .string()
  .trim()
  .min(8, 'Enter a valid phone number with country code (e.g. +919876543210)')
  .max(16, 'Phone number must not exceed 15 digits')
  .regex(/^\+[1-9]\d{6,14}$/, 'Enter a valid phone number with country code (e.g. +919876543210)')

export const userFormSchema = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters'),
    email: emailSchema,
    phone: e164PhoneSchema,
    role: z.string().trim().min(1, 'Select a role'),
    sendSetupLink: z.boolean().optional(),
    password: z.union([z.literal(''), passwordSchema]).optional(),
  })
  .superRefine((data, ctx) => {
    // When manual password mode is explicitly selected (sendSetupLink === false),
    // require a non-empty valid password. When undefined/API-only without sendSetupLink,
    // require password if provided; in default invite-link UI mode (sendSetupLink === true),
    // empty password is allowed.
    if (data.sendSetupLink === false && (!data.password || data.password.length === 0)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['password'],
        message: 'Enter an initial password or choose Email password setup link',
      })
    }
  })

export const userEditFormSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters'),
  email: emailSchema,
  phone: e164PhoneSchema,
  role: z.string().trim().min(1, 'Select a role'),
  password: z.union([z.literal(''), passwordSchema]).optional(),
})

export type UserFormData = z.infer<typeof userFormSchema>
export type UserEditFormData = z.infer<typeof userEditFormSchema>
