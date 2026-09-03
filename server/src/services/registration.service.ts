import { toPublicEvent } from '../dto/event.dto'
import { toMyRegistration } from '../dto/registration.dto'
import { toPublicUser } from '../dto/user.dto'
import { badRequest, conflict, notFound } from '../lib/http-error'
import { prisma } from '../lib/prisma'
import { eventTicketCode } from '../utils/id.util'
import { eventInclude } from './catalog.service'
import type {
  CreateRegistrationInput,
  ProfileUpdateInput,
} from '../validators/registration.schema'

const userInclude = {
  personalStand: true,
  registrations: { include: { event: true } },
} as const

export async function getProfile(userId: string) {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    include: userInclude,
  })
  return toPublicUser(user)
}

export async function updateProfile(userId: string, input: ProfileUpdateInput) {
  const user = await prisma.user.update({
    where: { id: userId },
    data: input,
    include: userInclude,
  })
  return toPublicUser(user)
}

export async function listMyRegistrations(userId: string) {
  const registrations = await prisma.registration.findMany({
    where: { userId },
    include: { event: true },
    orderBy: { createdAt: 'desc' },
  })
  return registrations.map(toMyRegistration)
}

export async function listMyEvents(userId: string) {
  const registrations = await prisma.registration.findMany({
    where: { userId },
    include: { event: { include: eventInclude } },
    orderBy: { createdAt: 'desc' },
  })

  return registrations
    .filter((registration) => registration.event)
    .map((registration) => ({
      registration: toMyRegistration(registration),
      event: toPublicEvent(registration.event),
    }))
}

export async function createRegistration(
  userId: string,
  input: CreateRegistrationInput,
) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } })

  const event = await prisma.event.findFirst({
    where: {
      OR: [{ slug: input.eventId }, { id: input.eventId }],
      status: { in: ['live', 'scheduled'] },
    },
    include: { _count: { select: { registrations: true } } },
  })
  if (!event) throw notFound('Tədbir tapılmadı.')

  const existing = await prisma.registration.findUnique({
    where: { eventId_userId: { eventId: event.id, userId } },
  })
  if (existing) throw conflict('Bu tədbirə artıq qeydiyyatdan keçmisiniz.')

  if (event._count.registrations >= event.capacity) {
    throw badRequest('Tədbirdə boş yer qalmayıb.')
  }

  const registration = await prisma.registration.create({
    data: {
      eventId: event.id,
      userId,
      registrationType: input.registrationType,
      // Guests are confirmed instantly; participants need organiser review.
      status: input.registrationType === 'guest' ? 'approved' : 'pending',
      ticketCode: eventTicketCode(event.title, user.name),
      companyName: input.company || user.company,
      jobRole: input.jobRole || user.role,
    },
    include: { event: true },
  })

  if (input.registrationType === 'participant') {
    await prisma.user.update({
      where: { id: userId },
      data: { portalRole: 'participant' },
    })
  }

  await prisma.notification.create({
    data: {
      userId,
      kind: 'event',
      title: 'Qeydiyyat tamamlandı',
      message:
        input.registrationType === 'guest'
          ? `${event.title} tədbirinə qonaq bileti yaradıldı.`
          : `${event.title} üçün iştirakçı müraciətiniz təşkilatçıya göndərildi.`,
      eventName: event.title,
    },
  })

  return toMyRegistration(registration)
}

export async function cancelRegistration(userId: string, id: string) {
  const registration = await prisma.registration.findFirst({
    where: { id, userId },
  })
  if (!registration) throw notFound('Qeydiyyat tapılmadı.')

  await prisma.registration.delete({ where: { id: registration.id } })
  return { ok: true as const }
}

export async function listDirectory(userId: string, eventId?: string) {
  const approved = { status: { in: ['approved', 'completed'] } }

  const users = await prisma.user.findMany({
    where: {
      id: { not: userId },
      registrations: {
        some: eventId
          ? { ...approved, event: { OR: [{ slug: eventId }, { id: eventId }] } }
          : approved,
      },
    },
    include: {
      personalStand: true,
      registrations: { where: approved, include: { event: true } },
    },
    orderBy: { name: 'asc' },
    take: 200,
  })

  return users.map(toPublicUser)
}
