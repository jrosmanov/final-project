import type { Prisma } from '@prisma/client'
import { toPublicEvent } from '../dto/event.dto'
import { toMyRegistration } from '../dto/registration.dto'
import { toPublicUser } from '../dto/user.dto'
import { badRequest, conflict, HttpError, notFound } from '../lib/http-error'
import { prisma } from '../lib/prisma'
import { eventTicketCode, registrationQrToken } from '../utils/id.util'
import { mapAuthenticatedUser } from './authenticated-user.service'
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

/** Platform currency. FastAPI is the authority for the final paid amount. */
const PAYMENT_CURRENCY = 'AZN'
const PAYMENT_QUANTITY = 1

/** Client-safe message when the FastAPI payment service is unreachable. */
const PAYMENT_SERVICE_UNAVAILABLE_MESSAGE =
  'Ödəniş xidməti hazırda əlçatan deyil. Bir az sonra yenidən cəhd edin.'

/**
 * Server-side error when the authoritative ticket price cannot be resolved.
 * A missing/corrupt price must fail the request, never silently become a free
 * ticket.
 */
const PRICE_RESOLUTION_FAILED_MESSAGE =
  'Bilet qiyməti müəyyən edilə bilmədi. Zəhmət olmasa yenidən cəhd edin.'

/**
 * Creates a registration and, for paid tiers, a real FastAPI/Epoint payment
 * order.
 *
 * The database transaction (validation, capacity, registration + ticket
 * creation) is committed first; FastAPI is then called with the Registration
 * id as the idempotency key, so a MySQL transaction never wraps an external
 * HTTP request. On any payment-service failure the just-created pending
 * registration is removed and a server-side error is returned. Existing
 * pending registrations with a payment order are resumed on retry.
 */
export async function createRegistration(
  userId: string,
  input: CreateRegistrationInput,
) {
  const transactionResult = await prisma.$transaction(
    async (tx) => {
      const user = await tx.user.findUniqueOrThrow({ where: { id: userId } })
      const event = await tx.event.findFirst({
        where: { OR: [{ slug: input.eventId }, { id: input.eventId }] },
        include: {
          _count: {
            select: {
              registrations: {
                where: {
                  paymentStatus: { in: ['paid', 'not_required'] },
                  status: { not: 'declined' },
                },
              },
            },
          },
        },
      })
      if (!event) throw notFound('Tədbir tapılmadı.')

      const existing = await tx.registration.findUnique({
        where: { eventId_userId: { eventId: event.id, userId } },
        include: registrationInclude,
      })
      if (existing) {
        // A browser return from Epoint is not payment confirmation, but a
        // still-pending order can safely be resumed instead of creating a
        // second registration or forcing the user into a duplicate error.
        if (
          existing.paymentStatus === 'pending' &&
          existing.paymentOrderId &&
          existing.paymentUrl
        ) {
          return {
            created: existing,
            notificationId: null,
            isPaid: false,
            reusedPendingPayment: true as const,
          }
        }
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

      // Authoritative price from the database tier; never from the client.
      // A missing or corrupt price must reject the registration instead of
      // silently turning a paid ticket into a free one.
      const ticketPrice = ticketTier.price
      if (!Number.isFinite(ticketPrice) || ticketPrice < 0) {
        throw new HttpError(500, PRICE_RESOLUTION_FAILED_MESSAGE)
      }

      const blockedTicketCodes = (
        await tx.registration.findMany({
          where: {
            ticketTierId: ticketTier.id,
            OR: [
              { status: 'declined' },
              { paymentStatus: { notIn: ['paid', 'not_required'] } },
            ],
          },
          select: { ticketCode: true },
        })
      ).map((registration) => registration.ticketCode)
      const issued = await tx.ticketHolder.count({
        where: {
          tierId: ticketTier.id,
          ticketId: { notIn: blockedTicketCodes },
        },
      })
      if (ticketTier.allocation > 0 && issued >= ticketTier.allocation) {
        throw badRequest('Bu bilet növü üzrə yerlər dolub.')
      }

      const isPaid = ticketPrice > 0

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

      return {
        created,
        ticketTier,
        notificationId: notification.id,
        isPaid,
        reusedPendingPayment: false as const,
      }
      },
      { isolationLevel: 'Serializable' },
    )

  if (transactionResult.reusedPendingPayment) {
    return toMyRegistration(transactionResult.created)
  }

  const {
    created: registration,
    ticketTier,
    notificationId,
    isPaid,
  } = transactionResult

  if (isPaid) {
    // Defence in depth: a paid registration must never reach the payment
    // service with a non-positive amount. If the tier relation is missing or
    // its price resolved to 0, fail and roll back instead of creating a free
    // order for a paid ticket.
    if (!ticketTier || !(ticketTier.price > 0)) {
      await removePendingRegistration(
        registration.id,
        registration.eventId,
        registration.ticketCode,
        notificationId,
      )
      throw new HttpError(500, PRICE_RESOLUTION_FAILED_MESSAGE)
    }
    try {
      const payment = await paymentServiceClient.createPayment(
        {
          external_event_id: registration.eventId,
          external_ticket_id: registration.ticketTierId!,
          // Catalog snapshots are Express-side; FastAPI never resolves them.
          event_name: registration.event?.title ?? '',
          ticket_name: ticketTier.name,
          unit_price: ticketTier.price,
          currency: PAYMENT_CURRENCY,
          quantity: PAYMENT_QUANTITY,
          customer_name: registration.user?.name ?? '',
          customer_email: input.email,
          customer_reference: registration.id,
        },
        registration.id,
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
        where: { id: registration.id },
        data: {
          paymentOrderId: payment.order_id,
          paymentUrl: payment.payment_url,
        },
      })
      registration.paymentOrderId = payment.order_id
      registration.paymentUrl = payment.payment_url
    } catch (error) {
      await removePendingRegistration(
        registration.id,
        registration.eventId,
        registration.ticketCode,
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

  return toMyRegistration(registration)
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
