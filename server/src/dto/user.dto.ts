/** User -> API response mapper. */
import type { Event, PersonalStand, Registration, User } from '@prisma/client'
import { formatDateLabel } from '../utils/format.util'
import { initialsOf } from '../utils/id.util'

type PublicUserFields = Pick<
  User,
  | 'id'
  | 'name'
  | 'username'
  | 'age'
  | 'role'
  | 'bio'
  | 'company'
  | 'location'
  | 'linkedin'
  | 'github'
  | 'instagram'
  | 'facebook'
>

type PublicRegistrationFields = Pick<
  Registration,
  'registrationType' | 'status' | 'checkedIn'
> & {
  event?: Pick<Event, 'slug' | 'title' | 'date' | 'endDate' | 'venue'> | null
}

export type UserWithRelations = PublicUserFields & {
  personalStand?: Pick<
    PersonalStand,
    'standNumber' | 'companyName' | 'hall' | 'category'
  > | null
  registrations?: PublicRegistrationFields[]
}

type AuthenticatedUserFields = UserWithRelations & Pick<User, 'email'>

/** PublicUserProfile shape. */
export function toPublicUser(user: UserWithRelations) {
  const approvedParticipant = (user.registrations ?? []).some(
    (registration) =>
      registration.registrationType === 'participant' &&
      (registration.status === 'approved' ||
        registration.status === 'completed'),
  )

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
    // Approval is the source of truth; pending applications grant no access.
    portalRole: approvedParticipant ? 'participant' : 'guest',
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

/** Private account/session shape. Email is intentionally excluded publicly. */
export function toAuthenticatedUser(user: AuthenticatedUserFields) {
  return {
    ...toPublicUser(user),
    email: user.email ?? '',
  }
}

/** Public stand directory record (StandRecord). */
