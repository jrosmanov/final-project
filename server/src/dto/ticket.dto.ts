/** Ticket tier / holder -> API response mappers. */
import type { TicketHolder, TicketTier } from '@prisma/client'
import { jsonStringArray } from '../utils/json.util'

type PublicTicketTier = TicketTier & { _count: { holders: number } }

export function toPublicTicketTier(tier: PublicTicketTier) {
  const remaining =
    tier.allocation > 0
      ? Math.max(tier.allocation - tier._count.holders, 0)
      : null

  return {
    id: tier.id,
    eventId: tier.eventId,
    name: tier.name,
    price: tier.price,
    privileges: jsonStringArray(tier.privileges),
    allocation: tier.allocation,
    issued: tier._count.holders,
    remaining,
    soldOut: remaining === 0,
  }
}

export function toTicketTier(tier: TicketTier) {
  return {
    id: tier.id,
    eventId: tier.eventId,
    name: tier.name,
    price: tier.price,
    allocation: tier.allocation,
    privileges: jsonStringArray(tier.privileges),
    active: tier.active,
  }
}

export function toTicketHolder(holder: TicketHolder) {
  return {
    id: holder.id,
    eventId: holder.eventId,
    name: holder.name,
    email: holder.email,
    tierId: holder.tierId,
    ticketId: holder.ticketId,
    issuedAt: holder.issuedAt.toISOString(),
    deliveryStatus: holder.deliveryStatus,
  }
}
