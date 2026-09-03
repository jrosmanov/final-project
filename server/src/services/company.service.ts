import type { Company } from '@prisma/client'
import { toCompanyEvent } from '../dto/event.dto'
import { toApplication } from '../dto/registration.dto'
import { toCompanyProfile } from '../dto/company.dto'
import { toHall, toStand } from '../dto/stand.dto'
import { toSupporter } from '../dto/supporter.dto'
import { toTicketHolder, toTicketTier } from '../dto/ticket.dto'
import { notFound } from '../lib/http-error'
import { prisma } from '../lib/prisma'
import { eventInclude } from './catalog.service'
import type { CompanyProfileInput } from '../validators/company.schema'
import type { ReviewApplicationInput } from '../validators/registration.schema'
import type { CheckInInput } from '../validators/company.schema'

export function toPermissions(company: Company) {
  return {
    allowPaidTickets: company.allowPaidTickets,
    maxEventCount: company.maxEventCount,
    maxStandsPerEvent: company.maxStandsPerEvent,
    allowStandMeetings: company.allowStandMeetings,
    allowGuestNetworking: company.allowGuestNetworking,
    commissionRate: company.commissionRate,
  }
}

/** One call that powers the entire organiser dashboard. */
export async function getOverview(company: Company) {
  const scope = { event: { companyId: company.id } }

  const [
    events,
    registrations,
    supporters,
    ticketTiers,
    ticketHolders,
    halls,
    stands,
  ] = await Promise.all([
    prisma.event.findMany({
      where: { companyId: company.id },
      include: eventInclude,
      orderBy: { date: 'asc' },
    }),
    prisma.registration.findMany({
      where: scope,
      include: { user: true, event: true },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.supporter.findMany({
      where: { companyId: company.id },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.ticketTier.findMany({ where: scope, orderBy: { createdAt: 'asc' } }),
    prisma.ticketHolder.findMany({
      where: scope,
      orderBy: { issuedAt: 'desc' },
    }),
    prisma.exhibitionHall.findMany({ where: scope }),
    prisma.stand.findMany({ where: scope, orderBy: { number: 'asc' } }),
  ])

  return {
    profile: toCompanyProfile(company),
    permissions: toPermissions(company),
    events: events.map(toCompanyEvent),
    applications: registrations.map(toApplication),
    supporters: supporters.map(toSupporter),
    ticketTiers: ticketTiers.map(toTicketTier),
    ticketHolders: ticketHolders.map(toTicketHolder),
    exhibitionHalls: halls.map(toHall),
    companyStands: stands.map(toStand),
    publishedStandEventIds: [
      ...new Set(
        stands
          .filter((stand) => stand.status === 'published')
          .map((stand) => stand.eventId),
      ),
    ],
  }
}

export async function listApplications(company: Company) {
  const registrations = await prisma.registration.findMany({
    where: { event: { companyId: company.id } },
    include: { user: true, event: true },
    orderBy: { createdAt: 'desc' },
  })
  return registrations.map(toApplication)
}

export async function reviewApplication(
  company: Company,
  id: string,
  input: ReviewApplicationInput,
) {
  const registration = await prisma.registration.findFirst({
    where: { id, event: { companyId: company.id } },
    include: { event: true, user: true },
  })
  if (!registration) throw notFound('Müraciət tapılmadı.')

  const updated = await prisma.registration.update({
    where: { id: registration.id },
    data: { status: input.status },
    include: { event: true, user: true },
  })

  await prisma.notification.create({
    data: {
      userId: registration.userId,
      kind: 'event',
      title:
        input.status === 'approved'
          ? 'Müraciətiniz təsdiqləndi'
          : 'Müraciətiniz rədd edildi',
      message:
        input.status === 'approved'
          ? `${registration.event?.title} üçün iştirakçı statusunuz aktivdir. Bilet kodu: ${registration.ticketCode}`
          : `${registration.event?.title} üçün müraciətiniz təsdiqlənmədi.`,
      eventName: registration.event?.title ?? '',
    },
  })

  return toApplication(updated)
}

/** Used by both the organiser dashboard and the supporter QR scanner. */
export async function checkIn(
  company: Company,
  input: CheckInInput,
  supporterId?: string,
) {
  const registration = await prisma.registration.findFirst({
    where: {
      event: { companyId: company.id },
      ...(input.registrationId
        ? { id: input.registrationId }
        : { ticketCode: (input.ticketId ?? '').toUpperCase() }),
    },
    include: { user: true, event: true },
  })

  if (!registration) return { result: 'invalid' as const }

  if (
    registration.status !== 'approved' &&
    registration.status !== 'completed'
  ) {
    return { result: 'invalid' as const, reason: 'not-approved' }
  }

  if (registration.checkedIn) {
    return {
      result: 'already' as const,
      attendee: toApplication(registration),
    }
  }

  const updated = await prisma.registration.update({
    where: { id: registration.id },
    data: { checkedIn: true, checkedInAt: new Date() },
    include: { user: true, event: true },
  })

  if (supporterId) {
    await prisma.supporter.update({
      where: { id: supporterId },
      data: { lastActiveAt: new Date(), status: 'active' },
    })
  }

  return { result: 'success' as const, attendee: toApplication(updated) }
}

export async function listParticipants(company: Company, eventId?: string) {
  const registrations = await prisma.registration.findMany({
    where: {
      event: { companyId: company.id },
      status: 'approved',
      registrationType: 'participant',
      ...(eventId ? { eventId } : {}),
    },
    include: { user: true, event: true },
  })
  return registrations.map(toApplication)
}

export async function updateProfile(
  company: Company,
  input: CompanyProfileInput,
) {
  const updated = await prisma.company.update({
    where: { id: company.id },
    data: {
      name: input.organization,
      legalName: input.legalName,
      contactEmail: input.email,
      phone: input.phone,
      website: input.website,
      address: input.address,
      description: input.description,
      logoDataUrl: input.logoDataUrl,
    },
  })
  return toCompanyProfile(updated)
}
