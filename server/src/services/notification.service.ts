import { toNotification } from '../dto/notification.dto'
import { toPersonalStand } from '../dto/stand.dto'
import { badRequest, forbidden, notFound } from '../lib/http-error'
import { prisma } from '../lib/prisma'
import type {
  MeetingInput,
  MeetingResponseInput,
  PersonalStandInput,
} from '../validators/registration.schema'

const meetingInclude = {
  meetingRequest: { include: { fromUser: true } },
} as const

export async function listNotifications(userId: string) {
  const notifications = await prisma.notification.findMany({
    where: {
      userId,
      // Legacy self-requests may already have both an outgoing and incoming
      // notification for the same user. Keep both copies out of every portal
      // view (and therefore out of the counters derived from this response).
      NOT: {
        kind: 'meeting',
        meetingRequest: {
          is: { fromUserId: userId, toUserId: userId },
        },
      },
    },
    include: meetingInclude,
    orderBy: { createdAt: 'desc' },
  })
  return notifications.map(toNotification)
}

export async function markAllRead(userId: string) {
  await prisma.notification.updateMany({
    where: { userId, read: false },
    data: { read: true },
  })
  return { ok: true as const }
}

export async function createMeeting(userId: string, input: MeetingInput) {
  // The globally unique stand id and its persisted participant assignment are
  // authoritative. Request-body identity fields never establish ownership.
  const stand = await prisma.stand.findUnique({
    where: { id: input.standId },
  })
  if (!stand?.participantId) throw notFound('Stend tapılmadı.')
  const targetUserId = stand.participantId

  if (targetUserId === userId) {
    throw badRequest('Öz stendinizə əlaqə sorğusu göndərə bilməzsiniz.')
  }

  const approvedRegistration = await prisma.registration.findFirst({
    where: {
      userId,
      eventId: stand.eventId,
      status: { in: ['approved', 'completed'] },
    },
    select: { id: true },
  })
  if (!approvedRegistration) {
    throw forbidden('Bu tədbirin stendlərinə sorğu göndərmək icazəniz yoxdur.')
  }

  const meeting = await prisma.meetingRequest.create({
    data: {
      fromUserId: userId,
      toUserId: targetUserId,
      company: input.company,
      standId: stand.number,
      hall: input.hall,
      proposedTime: input.proposedTime,
      location: input.location === 'my-stand' ? 'my_stand' : 'their_stand',
    },
  })

  // Outgoing copy for the sender.
  await prisma.notification.create({
    data: {
      userId,
      kind: 'meeting',
      meetingRequestId: meeting.id,
      direction: 'outgoing',
      read: true,
    },
  })

  // Incoming copy for the recipient.
  if (targetUserId) {
    await prisma.notification.create({
      data: {
        userId: targetUserId,
        kind: 'meeting',
        meetingRequestId: meeting.id,
        direction: 'incoming',
      },
    })
  }

  const notification = await prisma.notification.findFirstOrThrow({
    where: { meetingRequestId: meeting.id, userId },
    include: meetingInclude,
  })

  return toNotification(notification)
}

export async function respondToMeeting(
  userId: string,
  id: string,
  input: MeetingResponseInput,
) {
  const notification = await prisma.notification.findFirst({
    where: { id, userId, kind: 'meeting' },
    include: { meetingRequest: true },
  })

  const meetingId =
    (notification?.meetingRequest?.fromUserId === userId &&
    notification.meetingRequest.toUserId === userId
      ? null
      : notification?.meetingRequestId) ??
    (
      await prisma.meetingRequest.findFirst({
        where: { id, toUserId: userId, fromUserId: { not: userId } },
      })
    )?.id

  if (!meetingId) throw notFound('Görüş sorğusu tapılmadı.')

  await prisma.meetingRequest.update({
    where: { id: meetingId },
    data: { status: input.status },
  })
  await prisma.notification.updateMany({
    where: { meetingRequestId: meetingId },
    data: { read: true },
  })

  const updated = await prisma.notification.findFirstOrThrow({
    where: { meetingRequestId: meetingId, userId },
    include: meetingInclude,
  })

  return toNotification(updated)
}

export async function getPersonalStand(userId: string) {
  const stand = await prisma.personalStand.findUnique({ where: { userId } })
  return toPersonalStand(stand)
}

export async function updatePersonalStand(
  userId: string,
  input: PersonalStandInput,
) {
  const { contacts, ...rest } = input
  const data = { ...rest, ...contacts }

  const stand = await prisma.personalStand.upsert({
    where: { userId },
    update: data,
    create: { userId, ...data },
  })

  return toPersonalStand(stand)
}
