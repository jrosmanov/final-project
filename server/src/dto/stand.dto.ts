/** Hall, stand and personal-stand -> API response mappers. */
import type {
  Event,
  ExhibitionHall,
  PersonalStand,
  Stand,
  User,
} from '@prisma/client'
import { initialsOf } from '../utils/id.util'
import { jsonStringArray } from '../utils/json.util'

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
    products: jsonStringArray(stand.products),
    contacts: {
      website: stand.website,
      linkedin: stand.linkedin,
      email: stand.email,
      phone: stand.phone,
    },
  }
}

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
    products: jsonStringArray(personal?.products),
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
