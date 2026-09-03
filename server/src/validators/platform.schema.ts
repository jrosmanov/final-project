import { z } from 'zod'

export const contactSchema = z.object({
  name: z.string().trim().min(2),
  email: z.string().trim().email(),
  company: z.string().trim().optional().default(''),
  message: z.string().trim().min(10),
})

export const settingsSchema = z.object({
  allowGuestNetworking: z.boolean().optional(),
  modules: z
    .object({
      qrScanner: z.boolean().optional(),
      pdfBuilder: z.boolean().optional(),
      notifications: z.boolean().optional(),
    })
    .optional(),
})

export const auditSchema = z.object({
  action: z.string().trim().min(1),
  actor: z.string().trim().optional().default('Super Admin'),
  target: z.string().trim().optional().default(''),
  level: z.string().trim().optional().default('Əməliyyat'),
})

export type ContactInput = z.infer<typeof contactSchema>
export type SettingsInput = z.infer<typeof settingsSchema>
export type AuditInput = z.infer<typeof auditSchema>
