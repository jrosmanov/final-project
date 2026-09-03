/** Registration -> API response mappers. */
import type { Event, Registration, User } from '@prisma/client'
import { relativeTimeAz } from '../utils/format.util'
import { initialsOf } from '../utils/id.util'

export type RegistrationWithRelations = Registration & {
  user?: User | null
  event?: Event | null
}

/** CompanyApplication shape used by the attendees screen. */
export function toApplication(registration: RegistrationWithRelations) {
  const name = registration.user?.name ?? 'Naməlum'
  return {
    id: registration.id,
    userId: registration.userId,
    name,
    initials: initialsOf(name),
    email: registration.user?.username
      ? `${registration.user.username}@temas.az`
      : '',
    username: registration.user?.username ?? '',
    company: registration.companyName || registration.user?.company || '',
    role: registration.jobRole || registration.user?.role || '',
    event: registration.event?.title ?? '',
    eventId: registration.eventId,
    submittedAt: relativeTimeAz(registration.createdAt),
    status: registration.status,
    registrationType: registration.registrationType,
    ticketId: registration.ticketCode,
    checkedIn: registration.checkedIn,
  }
}

/** MyEventRegistration shape used by the participant portal. */
export function toMyRegistration(registration: RegistrationWithRelations) {
  const status = (() => {
    if (registration.status === 'completed') return 'completed'
    if (registration.registrationType === 'guest') return 'active-guest'
    if (registration.status === 'approved') return 'participant-approved'
    if (registration.status === 'declined') return 'participant-declined'
    return 'participant-pending'
  })()

  return {
    id: registration.id,
    eventId: registration.event?.slug ?? registration.eventId,
    registrationType: registration.registrationType,
    status,
    ticketCode: registration.ticketCode,
    checkedIn: registration.checkedIn,
  }
}
