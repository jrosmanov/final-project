/** User -> API response mapper. */
import type { Event, PersonalStand, Registration, User } from '@prisma/client'
import { formatDateLabel } from '../utils/format.util'
import { initialsOf } from '../utils/id.util'

export type UserWithRelations = User & {
  personalStand?: PersonalStand | null
  registrations?: (Registration & { event?: Event | null })[]
}

/** PublicUserProfile shape. */
export function toPublicUser(user: UserWithRelations) {
  return {
    id: user.id,
    name: user.name,
    username: `@${user.username}`,
    initials: initialsOf(user.name),
    role: user.role,
    age: user.age,
    company: user.company,
    location: user.location,
    bio: user.bio,
    portalRole: user.portalRole,
    socials: {
      linkedin: user.linkedin,
      github: user.github,
      instagram: user.instagram,
      facebook: user.facebook,
    },
    events: (user.registrations ?? [])
      .filter((registration) => registration.event)
      .map((registration) => ({
        id: registration.event!.slug,
        title: registration.event!.title,
        date: formatDateLabel(
          registration.event!.date,
          registration.event!.endDate,
        ),
        venue: registration.event!.venue,
        status:
          registration.status === 'completed' || registration.checkedIn
            ? 'İştirak edib'
            : 'Qeydiyyatdan keçib',
      })),
    activeStand: user.personalStand?.standNumber
      ? {
          company: user.personalStand.companyName,
          standId: user.personalStand.standNumber,
          hall: user.personalStand.hall,
          focus: user.personalStand.category,
        }
      : null,
  }
}

/** Public stand directory record (StandRecord). */
