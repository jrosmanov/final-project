import type { Prisma } from '@prisma/client'
import { toPublicEvent } from '../dto/event.dto'
import { toMyRegistration } from '../dto/registration.dto'
import { toPublicUser } from '../dto/user.dto'
import { badRequest, conflict, HttpError, notFound } from '../lib/http-error'
import { prisma } from '../lib/prisma'
import { eventTicketCode, registrationQrToken } from '../utils/id.util'
import { eventInclude, resolveAccessibleStandEvent } from './catalog.service'
import {
  PaymentServiceError,
  PaymentServiceUnavailableError,
  paymentServiceClient,
} from './payment-client.service'
import {
  paymentStatusService,
  type PaymentStatusResult,
} from './payment-status.service'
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
  return toPublicUser(user)
}

export async function updateProfile(userId: string, input: ProfileUpdateInput) {
  const user = await prisma.user.update({
    where: { id: userId },
    data: input,
    include: userInclude,
  })
  return toPublicUser(user)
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

/** Platform currency. FastAPI is the authority for the final paid amount. */
const PAYMENT_CURRENCY = 'AZN'
const PAYMENT_QUANTITY = 1

/** Client-safe message when the FastAPI payment service is unreachable. */
const PAYMENT_SERVICE_UNAVAILABLE_MESSAGE =
  'Ödəniş xidməti hazırda əlçatan deyil. Bir az sonra yenidən cəhd edin.'

/**
 * Creates a registration and, for paid tiers, a real FastAPI/Epoint payment
 * order.
 *
 * The database transaction (validation, capacity, registration + ticket
 * creation) is committed first; FastAPI is then called with the Registration
 * id as the idempotency key, so a MySQL transaction never wraps an external
 * HTTP request. On any payment-service failure the just-created pending
 * registration is removed and a server-side error is returned — a client
 * retry then starts from a clean state.
 */
export async function createRegistration(
  userId: string,
  input: CreateRegistrationInput,
) {
  const { created, notificationId, isPaid } = await prisma.$transaction(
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

      // Authoritative price from the database tier; never from the client.
      const isPaid = ticketTier.price > 0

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
          // A paid registration is only pending until FastAPI/Epoint confirms
          // the payment; paidAmount is synced later from the authoritative
          // amount by PaymentStatusService.
          paymentStatus: isPaid ? 'pending' : 'not_required',
          paidAmount: 0,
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

      const notification = await tx.notification.create({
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

      return { created, notificationId: notification.id, isPaid }
    },
    { isolationLevel: 'Serializable' },
  )

  if (isPaid) {
    try {
      const payment = await paymentServiceClient.createPayment(
        {
          external_event_id: created.eventId,
          external_ticket_id: created.ticketTierId!,
          // Catalog snapshots are Express-side; FastAPI never resolves them.
          event_name: created.event?.title ?? '',
          ticket_name: created.ticketTier?.name ?? '',
          unit_price: created.ticketTier?.price ?? 0,
          currency: PAYMENT_CURRENCY,
          quantity: PAYMENT_QUANTITY,
          customer_name: created.user?.name ?? '',
          customer_email: input.email,
          customer_reference: created.id,
        },
        created.id,
      )

      // Creating an order is not proof of payment, but without a redirect URL
      // the registration could never be paid — treat it as a failure.
      if (!payment.payment_url) {
        throw new PaymentServiceUnavailableError(
          'createPayment',
          'payment service returned no payment redirect URL',
        )
      }

      await prisma.registration.update({
        where: { id: created.id },
        data: {
          paymentOrderId: payment.order_id,
          paymentUrl: payment.payment_url,
        },
      })
      created.paymentOrderId = payment.order_id
      created.paymentUrl = payment.payment_url
    } catch (error) {
      await removePendingRegistration(
        created.id,
        created.eventId,
        created.ticketCode,
        notificationId,
      )
      if (error instanceof PaymentServiceError) {
        // Never claim an Epoint payment "failed" when the problem was
        // FastAPI/network/timeout. This is a server-side, retryable error.
        console.error(error)
        throw new HttpError(503, PAYMENT_SERVICE_UNAVAILABLE_MESSAGE)
      }
      throw error
    }
  }

  return toMyRegistration(created)
}

/**
 * Best-effort rollback of a pending registration whose payment order could
 * not be created. Errors are logged but never mask the original failure.
 */
async function removePendingRegistration(
  registrationId: string,
  eventId: string,
  ticketCode: string,
  notificationId: string,
) {
  try {
    await prisma.$transaction(async (tx) => {
      await tx.ticketHolder.deleteMany({
        where: { eventId, ticketId: ticketCode },
      })
      await tx.notification.deleteMany({ where: { id: notificationId } })
      await tx.registration.delete({ where: { id: registrationId } })
    })
  } catch (error) {
    console.error('Failed to clean up pending registration', error)
  }
}

/**
 * Returns the authoritative payment state for one of the current user's
 * registrations, refreshing it from FastAPI first.
 *
 * The registration must belong to `userId`; any other registration is treated
 * as not found (existing authorization convention). Payment-service failures
 * are surfaced as a generic retryable 503 — never as an Epoint failure and
 * never with internal details.
 */
export async function getPaymentStatus(userId: string, registrationId: string) {
  const registration = await prisma.registration.findFirst({
    where: { id: registrationId, userId },
    select: {
      id: true,
      status: true,
      registrationType: true,
      paymentOrderId: true,
    },
  })
  if (!registration) throw notFound('Qeydiyyat tapılmadı.')

  let latest: PaymentStatusResult
  try {
    latest = await paymentStatusService.refreshPaymentStatus(registrationId)
  } catch (error) {
    if (error instanceof PaymentServiceError) {
      console.error(error)
      throw new HttpError(503, PAYMENT_SERVICE_UNAVAILABLE_MESSAGE)
    }
    throw error
  }

  return {
    registrationId: latest.registrationId,
    registrationStatus: registration.status,
    registrationType: registration.registrationType,
    paymentStatus: latest.paymentStatus,
    paidAmount: latest.paidAmount,
    paymentOrderId: registration.paymentOrderId,
    paidAt: latest.paidAt,
    updated: latest.updated,
    notApplicable: latest.notApplicable ?? false,
  }
}

export async function cancelRegistration(userId: string, id: string) {
  const registration = await prisma.registration.findFirst({
    where: { id, userId },
  })
  if (!registration) throw notFound('Qeydiyyat tapılmadı.')

  // Paid/refunded registrations must be preserved for the manual Epoint
  // refund lifecycle; only free, pending or failed ones may be hard-deleted.
  const preserveForRefund =
    registration.paymentStatus === 'paid' ||
    registration.paymentStatus === 'refunded'

  await prisma.$transaction(async (tx) => {
    await tx.ticketHolder.deleteMany({
      where: {
        eventId: registration.eventId,
        ticketId: registration.ticketCode,
      },
    })

    if (preserveForRefund) {
      // Keep the registration/payment record auditable until Epoint confirms
      // the refund. The ticket is revoked by moving it to declined.
      await tx.registration.update({
        where: { id: registration.id },
        data: { status: 'declined' },
      })
    } else {
      await tx.registration.delete({ where: { id: registration.id } })
    }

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
