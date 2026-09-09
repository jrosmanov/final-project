import { z } from 'zod'

export const companyProfileSchema = z.object({
  organization: z.string().trim().min(2),
  legalName: z.string().trim().optional().default(''),
  email: z.string().trim().email(),
  phone: z.string().trim().optional().default(''),
  website: z.string().trim().optional().default(''),
  address: z.string().trim().optional().default(''),
  description: z.string().trim().optional().default(''),
  logoDataUrl: z.string().optional().default(''),
})

export const supporterSchema = z.object({
  name: z.string().trim().min(2),
  email: z.string().trim().email(),
})

const qrTokenSchema = z.string().trim().min(1).max(512)

export const checkInSchema = z.union([
  z.object({ qrToken: qrTokenSchema }).strict(),
  z.object({ registrationId: z.string().trim().min(1) }).strict(),
])

export const createCompanySchema = z.object({
  name: z.string().trim().min(2),
  contactEmail: z.string().trim().email(),
  logoDataUrl: z.string().optional().default(''),
  industry: z.string().trim().optional().default(''),
  plan: z.enum(['Free', 'Pro', 'Enterprise']).optional().default('Free'),
  username: z.string().trim().optional(),
  password: z.string().trim().optional(),
})

export const updateCompanySchema = z.object({
  name: z.string().trim().min(2).optional(),
  contactEmail: z.string().trim().email().optional(),
  industry: z.string().trim().optional(),
  logoDataUrl: z.string().optional(),
  plan: z.enum(['Free', 'Pro', 'Enterprise']).optional(),
})

export const permissionsSchema = z.object({
  allowPaidTickets: z.boolean(),
  maxEventCount: z.coerce.number().int().min(0).nullable(),
  maxStandsPerEvent: z.coerce.number().int().min(0),
  allowStandMeetings: z.boolean(),
  allowGuestNetworking: z.boolean(),
  commissionRate: z.coerce.number().min(0).max(100),
})

export type CompanyProfileInput = z.infer<typeof companyProfileSchema>
export type SupporterInput = z.infer<typeof supporterSchema>
export type CheckInInput = z.infer<typeof checkInSchema>
export type CreateCompanyInput = z.infer<typeof createCompanySchema>
export type UpdateCompanyInput = z.infer<typeof updateCompanySchema>
export type PermissionsInput = z.infer<typeof permissionsSchema>
