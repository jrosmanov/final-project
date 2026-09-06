import { z } from 'zod'

export const companyEventSchema = z.object({
  title: z.string().trim().min(3),
  subtitle: z.string().trim().optional().default(''),
  date: z.string().trim().min(4),
  endDate: z.string().trim().optional().default(''),
  startTime: z.string().trim().optional().default(''),
  endTime: z.string().trim().optional().default(''),
  venue: z.string().trim().optional().default(''),
  location: z.string().trim().optional().default(''),
  hall: z.string().trim().optional().default(''),
  zone: z.string().trim().optional().default(''),
  mapUrl: z.string().trim().max(2048).optional().default(''),
  mapNote: z.string().trim().optional().default(''),
  price: z.string().trim().optional().default('Ödənişsiz'),
  capacity: z.coerce.number().int().min(1).max(100000),
  status: z.enum(['draft', 'scheduled', 'live']).optional().default('draft'),
  description: z.string().optional().default(''),
  shortDescription: z.string().optional().default(''),
  bannerDataUrl: z.string().optional().default(''),
  bannerAlt: z.string().optional().default(''),
  organizerDetail: z.string().optional().default(''),
  categories: z.array(z.string()).optional().default([]),
  agenda: z
    .array(
      z.object({
        time: z.string().trim().default(''),
        title: z.string().trim().default(''),
        speaker: z.string().trim().optional().default(''),
        description: z.string().trim().optional().default(''),
      }),
    )
    .optional()
    .default([]),
  speakers: z
    .array(
      z.object({
        name: z.string().trim().default(''),
        role: z.string().trim().optional().default(''),
        avatarUrl: z.string().trim().optional().default(''),
      }),
    )
    .optional()
    .default([]),
  standAssignments: z
    .array(
      z.object({
        id: z.string().optional(),
        hall: z.string().trim(),
        count: z.coerce.number().int().min(0),
      }),
    )
    .optional()
    .default([]),
})

export type CompanyEventInput = z.infer<typeof companyEventSchema>
