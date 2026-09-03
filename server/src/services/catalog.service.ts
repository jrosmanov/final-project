import { toPublicEvent } from '../dto/event.dto'
import { toDirectoryStand } from '../dto/stand.dto'
import { toPublicUser } from '../dto/user.dto'
import { notFound } from '../lib/http-error'
import { prisma } from '../lib/prisma'

export const eventInclude = {
  agenda: true,
  speakers: true,
  company: true,
  _count: { select: { registrations: true } },
} as const

/** Only live/scheduled events of active companies are publicly visible. */
const publishedFilter = {
  status: { in: ['live', 'scheduled'] as const },
  company: { status: 'active' as const },
}

interface ListEventsQuery {
  status?: string
  category?: string
  search?: string
}

export async function listEvents(query: ListEventsQuery) {
  const events = await prisma.event.findMany({
    where: {
      ...publishedFilter,
      ...(query.category ? { categories: { has: query.category } } : {}),
      ...(query.search
        ? { title: { contains: query.search, mode: 'insensitive' as const } }
        : {}),
    },
    include: eventInclude,
    orderBy: { date: 'asc' },
  })

  const mapped = events.map(toPublicEvent)
  return query.status
    ? mapped.filter((event) => event.status === query.status)
    : mapped
}

export async function getEvent(idOrSlug: string) {
  const event = await prisma.event.findFirst({
    where: { OR: [{ slug: idOrSlug }, { id: idOrSlug }], ...publishedFilter },
    include: eventInclude,
  })
  if (!event) throw notFound('Tədbir tapılmadı.')
  return toPublicEvent(event)
}

export async function listEventStands(idOrSlug: string) {
  const event = await prisma.event.findFirst({
    where: { OR: [{ slug: idOrSlug }, { id: idOrSlug }] },
  })
  if (!event) throw notFound('Tədbir tapılmadı.')

  const stands = await prisma.stand.findMany({
    where: { eventId: event.id, status: 'published' },
    include: {
      hall: true,
      event: true,
      participant: { include: { personalStand: true } },
    },
    orderBy: { number: 'asc' },
  })

  return stands.map(toDirectoryStand)
}

export async function listStands(eventSlug?: string) {
  const stands = await prisma.stand.findMany({
    where: {
      status: 'published',
      ...(eventSlug
        ? { event: { OR: [{ slug: eventSlug }, { id: eventSlug }] } }
        : {}),
    },
    include: {
      hall: true,
      event: true,
      participant: { include: { personalStand: true } },
    },
    orderBy: { number: 'asc' },
  })

  return stands.map(toDirectoryStand)
}

export async function getPublicUser(identifier: string) {
  const handle = identifier.replace(/^@/, '')
  const user = await prisma.user.findFirst({
    where: { OR: [{ id: handle }, { username: handle.toLowerCase() }] },
    include: {
      personalStand: true,
      registrations: {
        where: { status: { in: ['approved', 'completed'] } },
        include: { event: true },
        orderBy: { createdAt: 'desc' },
      },
    },
  })
  if (!user) throw notFound('İstifadəçi tapılmadı.')
  return toPublicUser(user)
}
