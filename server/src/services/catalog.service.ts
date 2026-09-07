import type { Prisma } from '@prisma/client'
import type { TokenPayload } from '../middlewares/auth.middleware'
import { toPublicEvent } from '../dto/event.dto'
import { toDirectoryStand } from '../dto/stand.dto'
import { toPublicTicketTier } from '../dto/ticket.dto'
import { toPublicUser } from '../dto/user.dto'
import { forbidden, notFound } from '../lib/http-error'
import { prisma } from '../lib/prisma'

export const capacityRegistrationWhere = {
  paymentStatus: { in: ['paid', 'not_required'] },
  status: { not: 'declined' },
} satisfies Prisma.RegistrationWhereInput

export const eventInclude = {
  agenda: true,
  speakers: true,
  company: true,
  _count: {
    select: {
      registrations: {
        where: capacityRegistrationWhere,
      },
    },
  },
} as const

const publicUserSelect = {
  id: true,
  name: true,
  username: true,
  age: true,
  role: true,
  bio: true,
  company: true,
  location: true,
  linkedin: true,
  github: true,
  instagram: true,
  facebook: true,
  personalStand: {
    select: {
      standNumber: true,
      companyName: true,
      hall: true,
      category: true,
    },
  },
  registrations: {
    where: { status: { in: ['approved', 'completed'] } },
    select: {
      registrationType: true,
      status: true,
      checkedIn: true,
      event: {
        select: {
          slug: true,
          title: true,
          date: true,
          endDate: true,
          venue: true,
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  },
} satisfies Prisma.UserSelect

export async function listEvents() {
  const events = await prisma.event.findMany({
    include: eventInclude,
    orderBy: { date: 'asc' },
  })
  return events.map(toPublicEvent)
}

export async function getEvent(idOrSlug: string) {
  const event = await prisma.event.findFirst({
    where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }] },
    include: eventInclude,
  })
  if (!event) throw notFound('Tədbir tapılmadı.')
  return toPublicEvent(event)
}

export async function listEventTicketTypes(idOrSlug: string) {
  const event = await prisma.event.findFirst({
    where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }] },
    select: { id: true },
  })
  if (!event) throw notFound('Tədbir tapılmadı.')

  // Registration-created holders exist for older pending payment rows. They
  // must not consume tier capacity until payment is confirmed.
  const blockedTicketCodes = (
    await prisma.registration.findMany({
      where: {
        eventId: event.id,
        OR: [
          { status: 'declined' },
          { paymentStatus: { notIn: ['paid', 'not_required'] } },
        ],
      },
      select: { ticketCode: true },
    })
  ).map((registration) => registration.ticketCode)

  const tiers = await prisma.ticketTier.findMany({
    where: { eventId: event.id, active: true },
    include: {
      _count: {
        select: {
          holders: {
            where: { ticketId: { notIn: blockedTicketCodes } },
          },
        },
      },
    },
    orderBy: [{ price: 'asc' }, { createdAt: 'asc' }],
  })

  return tiers.map(toPublicTicketTier)
}

const approvedRegistrationStatuses = ['approved', 'completed'] as const

export async function resolveAccessibleStandEvent(
  viewer: TokenPayload,
  idOrSlug: string,
) {
  const eventIdentity = { OR: [{ slug: idOrSlug }, { id: idOrSlug }] }

  if (viewer.type === 'user') {
    const registration = await prisma.registration.findFirst({
      where: {
        userId: viewer.sub,
        status: { in: [...approvedRegistrationStatuses] },
        event: eventIdentity,
      },
      select: { eventId: true },
    })
    if (!registration) {
      throw forbidden('Bu tədbirin stend məlumatlarına giriş icazəniz yoxdur.')
    }
    return registration.eventId
  }

  if (viewer.type !== 'company' && viewer.type !== 'super-admin') {
    throw forbidden('Bu tədbirin stend məlumatlarına giriş icazəniz yoxdur.')
  }

  const event = await prisma.event.findFirst({
    where: {
      ...eventIdentity,
      ...(viewer.type === 'company' ? { companyId: viewer.sub } : {}),
    },
    select: { id: true },
  })
  if (!event) {
    if (viewer.type === 'company') {
      throw forbidden('Bu tədbirin stend məlumatlarına giriş icazəniz yoxdur.')
    }
    throw notFound('Tədbir tapılmadı.')
  }
  return event.id
}

export async function listEventStands(viewer: TokenPayload, idOrSlug: string) {
  const eventId = await resolveAccessibleStandEvent(viewer, idOrSlug)

  const stands = await prisma.stand.findMany({
    where: { eventId, status: 'published' },
    include: {
      hall: true,
      event: true,
      participant: { include: { personalStand: true } },
    },
    orderBy: { number: 'asc' },
  })

  return stands.map(toDirectoryStand)
}

export async function listStands(viewer: TokenPayload, eventSlug?: string) {
  const eventId = eventSlug
    ? await resolveAccessibleStandEvent(viewer, eventSlug)
    : undefined
  const stands = await prisma.stand.findMany({
    where: {
      status: 'published',
      ...(eventId ? { eventId } : {}),
      ...(!eventId && viewer.type === 'user'
        ? {
            event: {
              registrations: {
                some: {
                  userId: viewer.sub,
                  status: { in: [...approvedRegistrationStatuses] },
                },
              },
            },
          }
        : {}),
      ...(!eventId && viewer.type === 'company'
        ? { event: { companyId: viewer.sub } }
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

export async function getPublicUser(identifier: string, viewer?: TokenPayload) {
  const handle = identifier.replace(/^@/, '')
  const user = await prisma.user.findFirst({
    where: {
      OR: [
        { id: handle },
        { username: handle.toLowerCase() },
        // Compatibility for profile URLs generated by the former attendee
        // link, which accidentally used Registration.id instead of User.id.
        { registrations: { some: { id: handle } } },
      ],
    },
    select: publicUserSelect,
  })
  if (!user) throw notFound('İstifadəçi tapılmadı.')

  const accessibleStand =
    viewer && viewer.type !== 'supporter'
      ? await prisma.stand.findFirst({
          where: {
            participantId: user.id,
            status: 'published',
            ...(viewer.type === 'user'
              ? {
                  event: {
                    registrations: {
                      some: {
                        userId: viewer.sub,
                        status: { in: [...approvedRegistrationStatuses] },
                      },
                    },
                  },
                }
              : viewer.type === 'company'
                ? { event: { companyId: viewer.sub } }
                : viewer.type === 'super-admin'
                  ? {}
                  : { id: '__not_accessible__' }),
          },
          include: { hall: true },
          orderBy: { createdAt: 'desc' },
        })
      : null
  const profile = toPublicUser(user)

  return {
    ...profile,
    activeStand: accessibleStand
      ? {
          company: user.personalStand?.companyName || user.company,
          standId: accessibleStand.number,
          hall: accessibleStand.hall.name,
          focus: user.personalStand?.category ?? '',
        }
      : null,
  }
}
