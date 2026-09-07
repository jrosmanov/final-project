import type { Company } from '@prisma/client'
import { toTicketHolder, toTicketTier } from '../dto/ticket.dto'
import { badRequest, forbidden, notFound } from '../lib/http-error'
import { prisma } from '../lib/prisma'
import { eventTicketCode } from '../utils/id.util'
import { ownedEvent } from './event.service'
import type {
  TicketHolderInput,
  TicketTierInput,
} from '../validators/ticket.schema'

export async function createTier(company: Company, input: TicketTierInput) {
  await ownedEvent(company, input.eventId)

  if (input.price > 0 && !company.allowPaidTickets) {
    throw forbidden('Ödənişli bilet üçün icazəniz yoxdur.')
  }

  const tier = await prisma.ticketTier.create({ data: input })
  return toTicketTier(tier)
}

export async function updateTier(
  company: Company,
  id: string,
  input: TicketTierInput,
) {
  const existing = await prisma.ticketTier.findFirst({
    where: { id, event: { companyId: company.id } },
  })
  if (!existing) throw notFound('Bilet tipi tapılmadı.')

  if (input.price > 0 && !company.allowPaidTickets) {
    throw forbidden('Ödənişli bilet üçün icazəniz yoxdur.')
  }

  const tier = await prisma.ticketTier.update({
    where: { id: existing.id },
    data: input,
  })
  return toTicketTier(tier)
}

export async function issueTicket(company: Company, input: TicketHolderInput) {
  const event = await ownedEvent(company, input.eventId)

  const tier = await prisma.ticketTier.findFirst({
    where: { id: input.tierId, eventId: event.id },
  })
  if (!tier) throw badRequest('Bilet tipi bu tədbirə aid deyil.')

  const blockedTicketCodes = (
    await prisma.registration.findMany({
      where: {
        ticketTierId: tier.id,
        OR: [
          { status: 'declined' },
          { paymentStatus: { notIn: ['paid', 'not_required'] } },
        ],
      },
      select: { ticketCode: true },
    })
  ).map((registration) => registration.ticketCode)
  const issued = await prisma.ticketHolder.count({
    where: {
      tierId: tier.id,
      ticketId: { notIn: blockedTicketCodes },
    },
  })
  if (tier.allocation > 0 && issued >= tier.allocation) {
    throw badRequest('Bu bilet tipi üzrə kvota dolub.')
  }

  const holder = await prisma.ticketHolder.create({
    data: {
      eventId: event.id,
      tierId: tier.id,
      name: input.name,
      email: input.email,
      ticketId: eventTicketCode(event.title, input.name),
    },
  })

  return toTicketHolder(holder)
}

export async function markDelivered(company: Company, id: string) {
  const existing = await prisma.ticketHolder.findFirst({
    where: { id, event: { companyId: company.id } },
  })
  if (!existing) throw notFound('Bilet tapılmadı.')

  const holder = await prisma.ticketHolder.update({
    where: { id: existing.id },
    data: { deliveryStatus: 'sent' },
  })
  return toTicketHolder(holder)
}
