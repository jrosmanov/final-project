import { z } from 'zod'

export const hallSchema = z.object({
  eventId: z.string().trim().min(1),
  name: z.string().trim().min(1),
  zone: z.string().trim().min(1),
  location: z.string().trim().optional().default(''),
})

export const standSchema = z.object({
  eventId: z.string().trim().min(1),
  hallId: z.string().trim().min(1),
  number: z.string().trim().min(1),
})

export const assignStandSchema = z.object({
  participantId: z.string().trim().nullable(),
})

export const publishStandsSchema = z.object({
  eventId: z.string().trim().min(1),
  assignments: z
    .array(
      z.object({
        standId: z.string().trim().min(1),
        participantId: z.string().trim().min(1).nullable(),
      }),
    )
    .max(1000),
})

export type HallInput = z.infer<typeof hallSchema>
export type StandInput = z.infer<typeof standSchema>
export type AssignStandInput = z.infer<typeof assignStandSchema>
export type PublishStandsInput = z.infer<typeof publishStandsSchema>
