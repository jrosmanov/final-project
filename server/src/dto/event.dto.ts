/** Event -> API response mappers. */
import type { AgendaSlot, Company, Event, Speaker } from '@prisma/client'
import { formatDateLabel, publicStatusFor } from '../utils/format.util'
import { initialsOf } from '../utils/id.util'
import { jsonStringArray } from '../utils/json.util'

export type EventWithRelations = Event & {
  agenda?: AgendaSlot[]
  speakers?: Speaker[]
  company?: Company | null
  _count?: { registrations: number }
}

/** Public catalogue shape consumed by EventCard / EventDetailPage. */
export function toPublicEvent(event: EventWithRelations) {
  const categories = jsonStringArray(event.categories)
  const timeLabel =
    event.startTime && event.endTime
      ? `${event.startTime}-${event.endTime}`
      : event.startTime || ''

  return {
    id: event.slug,
    eventId: event.id,
    title: event.title,
    category: categories[0] ?? 'Tədbir',
    categories,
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
    categories: jsonStringArray(event.categories),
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
