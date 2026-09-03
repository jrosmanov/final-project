import { toNotification } from '../dto/notification.dto'
import { toPersonalStand } from '../dto/stand.dto'
import { notFound } from '../lib/http-error'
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
    where: { userId },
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
  // Resolve the counterpart from the stand when the caller did not supply one.
  let targetUserId = input.targetUserId ?? null
  if (!targetUserId) {
    const stand = await prisma.stand.findFirst({
      where: { OR: [{ id: input.standId }, { number: input.standId }] },
    })
    targetUserId = stand?.participantId ?? null
  }

  const meeting = await prisma.meetingRequest.create({
    data: {
      fromUserId: userId,
      toUserId: targetUserId,
      company: input.company,
      standId: input.standId,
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
    notification?.meetingRequestId ??
    (
      await prisma.meetingRequest.findFirst({
        where: { id, toUserId: userId },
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
