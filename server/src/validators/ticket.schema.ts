import { z } from 'zod'

export const ticketTierSchema = z.object({
  eventId: z.string().trim().min(1),
  name: z.string().trim().min(1),
  price: z.coerce.number().min(0),
  allocation: z.coerce.number().int().min(0),
  privileges: z.array(z.string()).optional().default([]),
  active: z.boolean().optional().default(true),
})

export const ticketHolderSchema = z.object({
  eventId: z.string().trim().min(1),
  tierId: z.string().trim().min(1),
  name: z.string().trim().min(2),
  email: z.string().trim().email(),
})

export type TicketTierInput = z.infer<typeof ticketTierSchema>
export type TicketHolderInput = z.infer<typeof ticketHolderSchema>
