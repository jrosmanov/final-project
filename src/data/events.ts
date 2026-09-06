export type EventStatus = 'active' | 'upcoming' | 'past'
export type EventPricing = 'free' | 'paid'

export interface EventTicketType {
  id: string
  eventId: string
  name: string
  price: number
  privileges: string[]
  allocation: number
  issued: number
  remaining: number | null
  soldOut: boolean
}

export interface EventAgendaItem {
  time: string
  title: string
  description: string
  speaker?: string
}

export interface EventSpeaker {
  name: string
  role: string
  initials: string
  avatarUrl?: string
}

export interface EventRecord {
  id: string
  eventId?: string
  title: string
  category: string
  categories?: string[]
  status: EventStatus
  pricing: EventPricing
  price: number
  priceLabel?: string
  dateLabel: string
  date?: string
  endDate?: string
  timeLabel: string
  venue: string
  location: string
  organizer: string
  organizerDetail: string
  banner: string
  bannerAlt: string
  shortDescription: string
  description: string[]
  capacity?: number
  registered?: number
  agenda: EventAgendaItem[]
  speakers: EventSpeaker[]
  mapNote: string
  mapUrl?: string
}

export function formatEventPrice(event: EventRecord) {
  return event.pricing === 'free' ? 'Ödənişsiz' : `₼${event.price}`
}

export function findEvent(events: EventRecord[], id: string | undefined) {
  if (!id) return undefined
  return events.find((event) => event.id === id || event.eventId === id)
}
