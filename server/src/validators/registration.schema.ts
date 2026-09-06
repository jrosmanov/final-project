import { z } from 'zod'
import {
  legacyProfessionalRoleSchema,
  professionalRoleSchema,
} from '../domain/professional-role'

export const profileUpdateSchema = z.object({
  name: z.string().trim().min(3).optional(),
  age: z.coerce.number().int().min(16).max(100).optional(),
  role: z
    .union([professionalRoleSchema, legacyProfessionalRoleSchema])
    .optional(),
  bio: z.string().trim().optional(),
  company: z.string().trim().optional(),
  location: z.string().trim().optional(),
  linkedin: z.string().trim().optional(),
  github: z.string().trim().optional(),
  instagram: z.string().trim().optional(),
  facebook: z.string().trim().optional(),
})

export const createRegistrationSchema = z
  .object({
    eventId: z.string().trim().min(1),
    ticketTypeId: z.string().trim().min(1),
    registrationType: z.enum(['guest', 'participant']),
    email: z
      .string()
      .trim()
      .max(191)
      .email('Düzgün e-poçt ünvanı daxil edin.')
      .toLowerCase(),
    company: z.string().trim().optional().default(''),
    jobRole: z
      .union([professionalRoleSchema, z.literal('')])
      .optional()
      .default(''),
    paymentToken: z
      .enum(['demo_payment_approved', 'demo_payment_declined'])
      .optional(),
  })
  .superRefine((input, context) => {
    if (input.registrationType === 'participant' && !input.jobRole) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['jobRole'],
        message: 'İştirakçı üçün ixtisas rolu tələb olunur.',
      })
    }
  })

export const reviewApplicationSchema = z.object({
  status: z.enum(['approved', 'declined']),
})

export const meetingSchema = z.object({
  company: z.string().trim().min(1),
  standId: z.string().trim().min(1),
  hall: z.string().trim().optional().default(''),
  proposedTime: z.string().trim().min(1),
  location: z.enum(['my-stand', 'their-stand']),
})

export const meetingResponseSchema = z.object({
  status: z.enum(['accepted', 'declined']),
})

export const personalStandSchema = z.object({
  standNumber: z.string().trim().optional().default(''),
  hall: z.string().trim().optional().default(''),
  location: z.string().trim().optional().default(''),
  eventName: z.string().trim().optional().default(''),
  companyName: z.string().trim().optional().default(''),
  category: z.string().trim().optional().default('Texnologiya'),
  bio: z.string().trim().optional().default(''),
  products: z.array(z.string().trim()).optional().default([]),
  contacts: z
    .object({
      website: z.string().trim().optional().default(''),
      linkedin: z.string().trim().optional().default(''),
      email: z.string().trim().optional().default(''),
      phone: z.string().trim().optional().default(''),
    })
    .optional()
    .default({ website: '', linkedin: '', email: '', phone: '' }),
})

export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>
export type CreateRegistrationInput = z.infer<typeof createRegistrationSchema>
export type ReviewApplicationInput = z.infer<typeof reviewApplicationSchema>
export type MeetingInput = z.infer<typeof meetingSchema>
export type MeetingResponseInput = z.infer<typeof meetingResponseSchema>
export type PersonalStandInput = z.infer<typeof personalStandSchema>
