import type { Prisma } from '@prisma/client'
import { toPublicEvent } from '../dto/event.dto'
import { toMyRegistration } from '../dto/registration.dto'
import { toPublicUser } from '../dto/user.dto'
import { badRequest, conflict, notFound } from '../lib/http-error'
import { prisma } from '../lib/prisma'
import { eventTicketCode, registrationQrToken } from '../utils/id.util'
import { eventInclude, resolveAccessibleStandEvent } from './catalog.service'
import { mapAuthenticatedUser } from './authenticated-user.service'
import * as ticketEmailService from './ticket-email.service'
import type {
  CreateRegistrationInput,
  ProfileUpdateInput,
} from '../validators/registration.schema'

const userInclude = {
  personalStand: true,
  registrations: { include: { event: true } },
} as const

const registrationInclude = {
  event: true,
  user: true,
  ticketTier: true,
} as const

export async function getProfile(userId: string) {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    include: userInclude,
  })
  return mapAuthenticatedUser(user)
}

export async function updateProfile(userId: string, input: ProfileUpdateInput) {
  const user = await prisma.user.update({
    where: { id: userId },
    data: input,
    include: userInclude,
  })
  return mapAuthenticatedUser(user)
}

export async function listMyRegistrations(userId: string) {
  const registrations = await prisma.registration.findMany({
    where: { userId },
    include: registrationInclude,
    orderBy: { createdAt: 'desc' },
  })
  return registrations.map(toMyRegistration)
}

export async function listMyEvents(userId: string) {
  const registrations = await prisma.registration.findMany({
    where: { userId },
    include: {
      event: { include: eventInclude },
      user: true,
      ticketTier: true,
    },
    orderBy: { createdAt: 'desc' },
  })

  return registrations
    .filter((registration) => registration.event)
    .map((registration) => ({
      registration: toMyRegistration(registration),
      event: toPublicEvent(registration.event),
    }))
}

/** Events whose stands the authenticated user is allowed to access. */
export async function listMyApprovedEvents(userId: string) {
  const registrations = await prisma.registration.findMany({
    where: {
      userId,
      status: { in: ['approved', 'completed'] },
    },
    include: { event: { include: eventInclude } },
    orderBy: { createdAt: 'desc' },
  })

  return registrations.map((registration) => toPublicEvent(registration.event))
}

export async function createRegistration(
  userId: string,
  input: CreateRegistrationInput,
) {
  const registration = await prisma.$transaction(
    async (tx) => {
      const user = await tx.user.findUniqueOrThrow({ where: { id: userId } })
      const event = await tx.event.findFirst({
        where: { OR: [{ slug: input.eventId }, { id: input.eventId }] },
        include: { _count: { select: { registrations: true } } },
      })
      if (!event) throw notFound('Tədbir tapılmadı.')

      const existing = await tx.registration.findUnique({
        where: { eventId_userId: { eventId: event.id, userId } },
      })
      if (existing) {
        throw conflict('Bu tədbirə artıq qeydiyyatdan keçmisiniz.')
      }

      if (event._count.registrations >= event.capacity) {
        throw badRequest('Tədbirdə boş yer qalmayıb.')
      }

      const ticketTier = await tx.ticketTier.findFirst({
        where: {
          id: input.ticketTypeId,
          eventId: event.id,
          active: true,
        },
      })
      if (!ticketTier) {
        throw badRequest('Bilet növü bu tədbirə aid deyil və ya aktiv deyil.')
      }

      const issued = await tx.ticketHolder.count({
        where: { tierId: ticketTier.id },
      })
      if (ticketTier.allocation > 0 && issued >= ticketTier.allocation) {
        throw badRequest('Bu bilet növü üzrə yerlər dolub.')
      }

      // This project has no real provider. The browser converts its in-memory
      // demo card result into a non-sensitive token; raw card values never
      // cross the API boundary.
      if (
        ticketTier.price > 0 &&
        input.paymentToken !== 'demo_payment_approved'
      ) {
        throw badRequest(
          'Demo ödəniş uğursuz oldu. Kartı yoxlayıb yenidən sınayın.',
        )
      }

      const ticketCode = eventTicketCode(event.title, user.name)
      const qrToken = registrationQrToken()
      const created = await tx.registration.create({
        data: {
          eventId: event.id,
          userId,
          ticketTierId: ticketTier.id,
          registrationType: input.registrationType,
          // Guests are confirmed instantly; participants need organiser review.
          status: input.registrationType === 'guest' ? 'approved' : 'pending',
          paymentStatus: ticketTier.price > 0 ? 'paid' : 'not_required',
          paidAmount: ticketTier.price,
          ticketCode,
          qrToken,
          email: input.email,
          companyName: input.company || user.company,
          jobRole: input.jobRole || user.role,
        },
        include: registrationInclude,
      })

      await tx.ticketHolder.create({
        data: {
          eventId: event.id,
          tierId: ticketTier.id,
          name: user.name,
          email: input.email,
          ticketId: ticketCode,
        },
      })

      await tx.notification.create({
        data: {
          userId,
          kind: 'event',
          title: 'Qeydiyyat tamamlandı',
          message:
            input.registrationType === 'guest'
              ? `${event.title} tədbirinə ${ticketTier.name} bileti yaradıldı.`
              : `${event.title} üçün iştirakçı müraciətiniz təşkilatçıya göndərildi.`,
          eventName: event.title,
        },
      })

      if (created.status === 'approved') {
        await tx.notification.create({
          data: {
            userId,
            kind: 'event',
            title: 'Biletiniz təsdiqləndi',
            message: `${event.title} üçün ${ticketTier.name} biletiniz təsdiqləndi. Yekun bilet e-poçtunuza göndərilir.`,
            eventName: event.title,
          },
        })
      }

      return created
    },
    { isolationLevel: 'Serializable' },
  )

  // Email is intentionally outside the transaction: delivery failures must
  // never roll back a successfully purchased/created ticket.
  await ticketEmailService.sendTicketCreatedEmail(registration)
  if (registration.status === 'approved') {
    await ticketEmailService.sendTicketApprovedEmail(registration)
  }

  return toMyRegistration(registration)
}

export async function cancelRegistration(userId: string, id: string) {
  const registration = await prisma.registration.findFirst({
    where: { id, userId },
  })
  if (!registration) throw notFound('Qeydiyyat tapılmadı.')

  await prisma.$transaction(async (tx) => {
    await tx.ticketHolder.deleteMany({
      where: {
        eventId: registration.eventId,
        ticketId: registration.ticketCode,
      },
    })
    await tx.registration.delete({ where: { id: registration.id } })

    if (registration.registrationType === 'participant') {
      await tx.stand.updateMany({
        where: { eventId: registration.eventId, participantId: userId },
        data: { participantId: null, status: 'empty' },
      })

      const approvedParticipantCount = await tx.registration.count({
        where: {
          userId,
          registrationType: 'participant',
          status: { in: ['approved', 'completed'] },
        },
      })
      await tx.user.update({
        where: { id: userId },
        data: {
          portalRole: approvedParticipantCount > 0 ? 'participant' : 'guest',
        },
      })
    }
  })
  return { ok: true as const }
}

export async function listDirectory(userId: string, eventId?: string) {
  const accessibleEventIds = eventId
    ? [
        await resolveAccessibleStandEvent(
          { sub: userId, type: 'user' },
          eventId,
        ),
      ]
    : (
        await prisma.registration.findMany({
          where: {
            userId,
            status: { in: ['approved', 'completed'] },
          },
          select: { eventId: true },
        })
      ).map((registration) => registration.eventId)

  if (accessibleEventIds.length === 0) return []

  const approved: Prisma.RegistrationWhereInput = {
    status: { in: ['approved', 'completed'] },
    eventId: { in: accessibleEventIds },
  }

  const users = await prisma.user.findMany({
    where: {
      id: { not: userId },
      registrations: {
        some: approved,
      },
    },
    include: {
      registrations: { where: approved, include: { event: true } },
    },
    orderBy: { name: 'asc' },
    take: 200,
  })

  return users.map(toPublicUser)
}
