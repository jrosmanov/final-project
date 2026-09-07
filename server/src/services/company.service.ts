import type { Company } from '@prisma/client'
import { toCompanyEvent } from '../dto/event.dto'
import { toApplication } from '../dto/registration.dto'
import { toCompanyProfile } from '../dto/company.dto'
import { toHall, toStand } from '../dto/stand.dto'
import { toSupporter } from '../dto/supporter.dto'
import { toTicketHolder, toTicketTier } from '../dto/ticket.dto'
import { conflict, notFound } from '../lib/http-error'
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

  const updated = await prisma.$transaction(async (tx) => {
    const reviewed = await tx.registration.update({
      where: { id: registration.id },
      data: { status: input.status },
      include: { event: true, user: true },
    })

    if (input.status === 'declined') {
      await tx.stand.updateMany({
        where: {
          eventId: registration.eventId,
          participantId: registration.userId,
        },
        data: { participantId: null, status: 'empty' },
      })
      await tx.personalStand.updateMany({
        where: {
          userId: registration.userId,
          eventName: registration.event?.title ?? '',
        },
        data: {
          standNumber: '',
          hall: '',
          location: '',
          eventName: '',
        },
      })
    }

    const approvedParticipantCount = await tx.registration.count({
      where: {
        userId: registration.userId,
        registrationType: 'participant',
        status: { in: ['approved', 'completed'] },
      },
    })
    await tx.user.update({
      where: { id: registration.userId },
      data: {
        portalRole: approvedParticipantCount > 0 ? 'participant' : 'guest',
      },
    })

    // A declined paid registration keeps paymentStatus = paid until Epoint
    // confirms the (manual) refund. Never mark it refunded here.
    const declinedRefundNote =
      input.status === 'declined' && registration.paymentStatus === 'paid'
        ? ' Ödənişiniz əl ilə (Epoint panelindən) geri qaytarılacaq.'
        : ''

    await tx.notification.create({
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
            : `${registration.event?.title} üçün müraciətiniz təsdiqlənmədi.${declinedRefundNote}`,
        eventName: registration.event?.title ?? '',
      },
    })

    return reviewed
  })

  return toApplication(updated)
}

/** Used by both the organiser dashboard and the supporter QR scanner. */
export async function checkIn(
  company: Company,
  input: CheckInInput,
  supporterId?: string,
) {
  return prisma.$transaction(async (tx) => {
    const registration = await tx.registration.findFirst({
      where: {
        event: { companyId: company.id },
        ...('registrationId' in input
          ? { id: input.registrationId }
          : { qrToken: input.qrToken }),
      },
      include: { user: true, event: true },
    })

    // Do not reveal whether an opaque token belongs to another organiser or
    // to a registration that is not eligible for entry. A QR is only valid
    // when the registration is approved/completed and its payment state does
    // not invalidate the ticket (still pending, failed, or refunded).
    const paymentBlocksEntry =
      registration != null &&
      (registration.paymentStatus === 'pending' ||
        registration.paymentStatus === 'failed' ||
        registration.paymentStatus === 'refunded')
    if (
      !registration ||
      (registration.status !== 'approved' &&
        registration.status !== 'completed') ||
      paymentBlocksEntry
    ) {
      throw notFound('Belə bir istifadəçi yoxdur')
    }

    if (registration.checkedIn) {
      throw conflict('İstifadəçi artıq qeydiyyatdan keçib')
    }

    const checkedInAt = new Date()
    const claimed = await tx.registration.updateMany({
      where: {
        id: registration.id,
        checkedIn: false,
        status: { in: ['approved', 'completed'] },
      },
      data: { checkedIn: true, checkedInAt },
    })

    // A concurrent scanner may have claimed the same registration between
    // the lookup and update. Only the first request is successful.
    if (claimed.count !== 1) {
      throw conflict('İstifadəçi artıq qeydiyyatdan keçib')
    }

    const updated = await tx.registration.findUniqueOrThrow({
      where: { id: registration.id },
      include: { user: true, event: true },
    })

    if (supporterId) {
      await tx.supporter.update({
        where: { id: supporterId },
        data: { lastActiveAt: checkedInAt, status: 'active' },
      })
    }

    return { result: 'success' as const, attendee: toApplication(updated) }
  })
}

export async function listParticipants(company: Company, eventId: string) {
  const event = await prisma.event.findFirst({
    where: { id: eventId, companyId: company.id },
  })
  if (!event) throw notFound('Tədbir tapılmadı.')

  const registrations = await prisma.registration.findMany({
    where: {
      eventId: event.id,
      event: { companyId: company.id },
      status: 'approved',
      registrationType: 'participant',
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
