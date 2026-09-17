/** Registration -> API response mappers. */
import type { Event, Registration, TicketTier, User } from '@prisma/client'
import { relativeTimeAz } from '../utils/format.util'
import { initialsOf } from '../utils/id.util'

export type RegistrationWithRelations = Registration & {
  user?: User | null
  event?: Event | null
  ticketTier?: TicketTier | null
}

/** CompanyApplication shape used by the attendees screen. */
export function toApplication(registration: RegistrationWithRelations) {
  const name = registration.user?.name ?? 'Naməlum'
  return {
    id: registration.id,
    userId: registration.userId,
    name,
    initials: initialsOf(name),
    // Organiser-only response. Legacy rows remain blank rather than exposing
    // a fabricated address that the registrant never supplied.
    email: registration.email ?? '',
    username: registration.user?.username ?? '',
    company: registration.companyName || registration.user?.company || '',
    role: registration.jobRole || registration.user?.role || '',
    event: registration.event?.title ?? '',
    eventId: registration.eventId,
    submittedAt: relativeTimeAz(registration.createdAt),
    status: registration.status,
    registrationType: registration.registrationType,
    // Organiser-facing payment state so declined paid applications can be
    // distinguished from declining something that was never paid.
    paymentStatus: registration.paymentStatus,
    ticketId: registration.ticketCode,
    checkedIn: registration.checkedIn,
  }
}

/** MyEventRegistration shape used by the participant portal. */
export function toMyRegistration(registration: RegistrationWithRelations) {
  // Only an explicitly confirmed payment, or a free registration, can expose
  // a usable ticket. Unknown/future payment states remain unavailable.
  const paymentAllowsTicket =
    registration.paymentStatus === 'paid' ||
    registration.paymentStatus === 'not_required'
  const ticketActive =
    (registration.status === 'approved' ||
      registration.status === 'completed') &&
    paymentAllowsTicket
  const status = (() => {
    if (registration.paymentStatus === 'pending') return 'payment-pending'
    if (registration.status === 'completed') return 'completed'
    if (registration.status === 'declined') return 'participant-declined'
    if (registration.registrationType === 'guest' && ticketActive)
      return 'active-guest'
    if (registration.status === 'approved') return 'participant-approved'
    return 'participant-pending'
  })()

  return {
    id: registration.id,
    eventId: registration.event?.slug ?? registration.eventId,
    registrationType: registration.registrationType,
    status,
    ticketActive,
    ticketCode: ticketActive ? registration.ticketCode : '',
    qrToken: ticketActive ? registration.qrToken : '',
    ticketHolderName: registration.user?.name ?? '',
    ticketTypeId: registration.ticketTierId,
    ticketTypeName: registration.ticketTier?.name ?? '',
    // Authoritative catalogue price from the tier. This is the amount the
    // server resolves for the payment and is never taken from the client. For
    // historical rows whose tier was removed, fall back to the recorded paid
    // amount rather than fabricating a free price.
    ticketPrice: registration.ticketTier?.price ?? registration.paidAmount,
    // Payment snapshot, only populated once FastAPI confirms the payment.
    paidAmount: registration.paidAmount,
    paymentStatus: registration.paymentStatus,
    paymentOrderId: registration.paymentOrderId ?? null,
    paymentUrl: registration.paymentUrl ?? null,
    checkedIn: registration.checkedIn,
    email: registration.email ?? '',
  }
}
