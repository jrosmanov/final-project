/** Ticket tier / holder -> API response mappers. */
import type { TicketHolder, TicketTier } from '@prisma/client'

export function toTicketTier(tier: TicketTier) {
  return {
    id: tier.id,
    eventId: tier.eventId,
    name: tier.name,
    price: tier.price,
    allocation: tier.allocation,
    privileges: tier.privileges,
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
