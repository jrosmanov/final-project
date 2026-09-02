import type {
  AgendaSlot,
  Company,
  Event,
  ExhibitionHall,
  MeetingRequest,
  Notification,
  PersonalStand,
  Registration,
  Speaker,
  Stand,
  Supporter,
  TicketHolder,
  TicketTier,
  User,
} from '@prisma/client'
import {
  formatDateLabel,
  initialsOf,
  publicStatusFor,
  relativeTimeAz,
} from './utils'

export type EventWithRelations = Event & {
  agenda?: AgendaSlot[]
  speakers?: Speaker[]
  company?: Company | null
  _count?: { registrations: number }
}

/** Public catalogue shape consumed by EventCard / EventDetailPage. */
export function toPublicEvent(event: EventWithRelations) {
  const timeLabel =
    event.startTime && event.endTime
      ? `${event.startTime}-${event.endTime}`
      : event.startTime || ''

  return {
    id: event.slug,
    eventId: event.id,
    title: event.title,
    category: event.categories?.[0] ?? 'Tədbir',
    categories: event.categories ?? [],
    status: publicStatusFor(event.date, event.endDate),
    pricing: event.priceAmount > 0 ? 'paid' : 'free',
    price: event.priceAmount,
    priceLabel: event.price,
    dateLabel: formatDateLabel(event.date, event.endDate),
    date: event.date,
    endDate: event.endDate,
    timeLabel,
    venue: event.venue,
    location: event.location || event.venue,
    organizer: event.company?.name ?? '',
    organizerDetail: event.organizerDetail,
    banner: event.bannerDataUrl,
    bannerAlt: event.bannerAlt || event.title,
    shortDescription: event.shortDescription || event.subtitle,
    description: event.description
      ? event.description.split('\n').filter(Boolean)
      : [],
    capacity: event.capacity,
    registered: event._count?.registrations ?? 0,
    agenda: (event.agenda ?? [])
      .slice()
      .sort((a, b) => a.position - b.position)
      .map((slot) => ({
        time: slot.time,
        title: slot.title,
        description: slot.description,
        speaker: slot.speaker || undefined,
      })),
    speakers: (event.speakers ?? [])
      .slice()
      .sort((a, b) => a.position - b.position)
      .map((speaker) => ({
        name: speaker.name,
        role: speaker.role,
        initials: initialsOf(speaker.name),
        avatarUrl: speaker.avatarUrl,
      })),
    mapNote: event.mapNote,
    mapUrl: event.mapUrl,
  }
}

/** Organiser dashboard shape (CompanyEventRecord). */
export function toCompanyEvent(event: EventWithRelations) {
  return {
    id: event.id,
    slug: event.slug,
    companyId: event.companyId,
    title: event.title,
    date: event.date,
    endDate: event.endDate,
    venue: event.venue,
    price: event.price,
    capacity: event.capacity,
    registered: event._count?.registrations ?? 0,
    status: event.status,
    subtitle: event.subtitle,
    bannerDataUrl: event.bannerDataUrl,
    startTime: event.startTime,
    endTime: event.endTime,
    description: event.description,
    hall: event.hall,
    zone: event.zone,
    mapUrl: event.mapUrl,
    categories: event.categories ?? [],
    agenda: (event.agenda ?? [])
      .slice()
      .sort((a, b) => a.position - b.position)
      .map((slot) => ({
        id: slot.id,
        time: slot.time,
        title: slot.title,
        speaker: slot.speaker,
      })),
    speakers: (event.speakers ?? [])
      .slice()
      .sort((a, b) => a.position - b.position)
      .map((speaker) => ({
        id: speaker.id,
        name: speaker.name,
        role: speaker.role,
        avatarUrl: speaker.avatarUrl,
      })),
    standAssignments: (event.standAssignments as unknown[]) ?? [],
  }
}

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

export function toSupporter(supporter: Supporter) {
  return {
    id: supporter.id,
    companyId: supporter.companyId,
    name: supporter.name,
    email: supporter.email,
    token: supporter.token,
    password: supporter.passwordPlain ?? '',
    createdAt: formatDateLabel(supporter.createdAt.toISOString().slice(0, 10)),
    lastActive: supporter.lastActiveAt
      ? relativeTimeAz(supporter.lastActiveAt)
      : 'Heç vaxt',
    status: supporter.status,
  }
}

export function toTicketTier(tier: TicketTier) {
  return {
    id: tier.id,
    eventId: tier.eventId,
    name: tier.name,
    price: tier.price,
    allocation: tier.allocation,
    privileges: tier.privileges,
    active: tier.active,
  }
}

export function toTicketHolder(holder: TicketHolder) {
  return {
    id: holder.id,
    eventId: holder.eventId,
    name: holder.name,
    email: holder.email,
    tierId: holder.tierId,
    ticketId: holder.ticketId,
    issuedAt: holder.issuedAt.toISOString(),
    deliveryStatus: holder.deliveryStatus,
  }
}

export function toHall(hall: ExhibitionHall) {
  return {
    id: hall.id,
    eventId: hall.eventId,
    name: hall.name,
    zone: hall.zone,
    location: hall.location,
  }
}

export function toStand(stand: Stand) {
  return {
    id: stand.id,
    eventId: stand.eventId,
    hallId: stand.hallId,
    number: stand.number,
    participantId: stand.participantId,
    status: stand.status,
  }
}

export function toCompanyProfile(company: Company) {
  return {
    organization: company.name,
    legalName: company.legalName,
    email: company.contactEmail,
    phone: company.phone,
    website: company.website,
    address: company.address,
    description: company.description,
    logoDataUrl: company.logoDataUrl,
  }
}

export function toManagedCompany(company: Company) {
  return {
    id: company.id,
    name: company.name,
    contactEmail: company.contactEmail,
    logoDataUrl: company.logoDataUrl,
    industry: company.industry,
    plan: company.plan,
    username: company.username,
    password: company.passwordPlain ?? '',
    status: company.status,
    createdAt: formatDateLabel(company.createdAt.toISOString().slice(0, 10)),
    permissions: {
      allowPaidTickets: company.allowPaidTickets,
      maxEventCount: company.maxEventCount,
      maxStandsPerEvent: company.maxStandsPerEvent,
      allowStandMeetings: company.allowStandMeetings,
      allowGuestNetworking: company.allowGuestNetworking,
      commissionRate: company.commissionRate,
    },
  }
}

export type NotificationWithMeeting = Notification & {
  meetingRequest?: (MeetingRequest & { fromUser?: User | null }) | null
}

export function toNotification(notification: NotificationWithMeeting) {
  const base = {
    id: notification.id,
    createdAt: relativeTimeAz(notification.createdAt),
    read: notification.read,
  }

  if (notification.kind === 'meeting' && notification.meetingRequest) {
    const meeting = notification.meetingRequest
    return {
      ...base,
      kind: 'meeting' as const,
      requester: meeting.fromUser?.name ?? 'İştirakçı',
      requesterId: meeting.fromUserId,
      company: meeting.company,
      standId: meeting.standId,
      hall: meeting.hall,
      proposedTime: meeting.proposedTime,
      location: meeting.location === 'my_stand' ? 'my-stand' : 'their-stand',
      direction: notification.direction as 'incoming' | 'outgoing',
      status: meeting.status,
      meetingId: meeting.id,
    }
  }

  return {
    ...base,
    kind: 'event' as const,
    title: notification.title,
    message: notification.message,
    eventName: notification.eventName,
  }
}

export function toPersonalStand(stand: PersonalStand | null) {
  if (!stand) {
    return {
      standNumber: '',
      hall: '',
      location: '',
      eventName: '',
      companyName: '',
      category: 'Texnologiya',
      bio: '',
      products: [],
      contacts: { website: '', linkedin: '', email: '', phone: '' },
    }
  }

  return {
    standNumber: stand.standNumber,
    hall: stand.hall,
    location: stand.location,
    eventName: stand.eventName,
    companyName: stand.companyName,
    category: stand.category,
    bio: stand.bio,
    products: stand.products,
    contacts: {
      website: stand.website,
      linkedin: stand.linkedin,
      email: stand.email,
      phone: stand.phone,
    },
  }
}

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
export function toDirectoryStand(
  stand: Stand & {
    hall?: ExhibitionHall | null
    event?: Event | null
    participant?: (User & { personalStand?: PersonalStand | null }) | null
  },
) {
  const personal = stand.participant?.personalStand
  const company =
    personal?.companyName || stand.participant?.company || 'Boş stend'

  return {
    id: stand.number,
    standId: stand.id,
    eventId: stand.event?.slug ?? stand.eventId,
    company,
    initials: initialsOf(company),
    category: personal?.category ?? stand.hall?.zone ?? 'Texnologiya',
    hall: stand.hall?.name ?? '',
    description: personal?.bio ?? '',
    products: personal?.products ?? [],
    website: personal?.website ?? '',
    participantId: stand.participantId,
    representative: {
      name: stand.participant?.name ?? '',
      role: stand.participant?.role ?? '',
      email: personal?.email ?? '',
      phone: personal?.phone ?? '',
    },
  }
}
