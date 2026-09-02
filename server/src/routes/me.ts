import { Router } from 'express'
import { z } from 'zod'
import { currentUser, requireAuth } from '../auth'
import { prisma } from '../prisma'
import {
  toMyRegistration,
  toNotification,
  toPersonalStand,
  toPublicEvent,
  toPublicUser,
} from '../serializers'
import {
  asyncHandler,
  badRequest,
  conflict,
  eventTicketCode,
  notFound,
  parseBody,
} from '../utils'

export const meRouter = Router()

meRouter.use(requireAuth('user'))

// ---------------------------------------------------------------------------
// Profile
// ---------------------------------------------------------------------------

meRouter.get(
  '/profile',
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUniqueOrThrow({
      where: { id: req.auth!.sub },
      include: {
        personalStand: true,
        registrations: { include: { event: true } },
      },
    })
    res.json(toPublicUser(user))
  }),
)

meRouter.put(
  '/profile',
  asyncHandler(async (req, res) => {
    const input = parseBody(
      z.object({
        name: z.string().trim().min(3).optional(),
        age: z.coerce.number().int().min(16).max(100).optional(),
        role: z.string().trim().optional(),
        bio: z.string().trim().optional(),
        company: z.string().trim().optional(),
        location: z.string().trim().optional(),
        linkedin: z.string().trim().optional(),
        github: z.string().trim().optional(),
        instagram: z.string().trim().optional(),
        facebook: z.string().trim().optional(),
      }),
      req.body,
    )

    const user = await prisma.user.update({
      where: { id: req.auth!.sub },
      data: input,
      include: {
        personalStand: true,
        registrations: { include: { event: true } },
      },
    })
    res.json(toPublicUser(user))
  }),
)

// ---------------------------------------------------------------------------
// Registrations
// ---------------------------------------------------------------------------

meRouter.get(
  '/registrations',
  asyncHandler(async (req, res) => {
    const registrations = await prisma.registration.findMany({
      where: { userId: req.auth!.sub },
      include: { event: true },
      orderBy: { createdAt: 'desc' },
    })
    res.json(registrations.map(toMyRegistration))
  }),
)

meRouter.get(
  '/events',
  asyncHandler(async (req, res) => {
    const registrations = await prisma.registration.findMany({
      where: { userId: req.auth!.sub },
      include: {
        event: {
          include: {
            agenda: true,
            speakers: true,
            company: true,
            _count: { select: { registrations: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    })

    res.json(
      registrations
        .filter((registration) => registration.event)
        .map((registration) => ({
          registration: toMyRegistration(registration),
          event: toPublicEvent(registration.event!),
        })),
    )
  }),
)

meRouter.post(
  '/registrations',
  asyncHandler(async (req, res) => {
    const input = parseBody(
      z.object({
        eventId: z.string().trim().min(1),
        registrationType: z.enum(['guest', 'participant']),
        company: z.string().trim().optional().default(''),
        jobRole: z.string().trim().optional().default(''),
      }),
      req.body,
    )

    const user = await currentUser(req)
    const event = await prisma.event.findFirst({
      where: {
        OR: [{ slug: input.eventId }, { id: input.eventId }],
        status: { in: ['live', 'scheduled'] },
      },
      include: { _count: { select: { registrations: true } } },
    })
    if (!event) throw notFound('Tədbir tapılmadı.')

    const existing = await prisma.registration.findUnique({
      where: { eventId_userId: { eventId: event.id, userId: user.id } },
    })
    if (existing) throw conflict('Bu tədbirə artıq qeydiyyatdan keçmisiniz.')

    if (event._count.registrations >= event.capacity) {
      throw badRequest('Tədbirdə boş yer qalmayıb.')
    }

    const registration = await prisma.registration.create({
      data: {
        eventId: event.id,
        userId: user.id,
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
        where: { id: user.id },
        data: { portalRole: 'participant' },
      })
    }

    await prisma.notification.create({
      data: {
        userId: user.id,
        kind: 'event',
        title: 'Qeydiyyat tamamlandı',
        message:
          input.registrationType === 'guest'
            ? `${event.title} tədbirinə qonaq bileti yaradıldı.`
            : `${event.title} üçün iştirakçı müraciətiniz təşkilatçıya göndərildi.`,
        eventName: event.title,
      },
    })

    res.status(201).json(toMyRegistration(registration))
  }),
)

meRouter.delete(
  '/registrations/:id',
  asyncHandler(async (req, res) => {
    const registration = await prisma.registration.findFirst({
      where: { id: req.params.id, userId: req.auth!.sub },
    })
    if (!registration) throw notFound('Qeydiyyat tapılmadı.')

    await prisma.registration.delete({ where: { id: registration.id } })
    res.json({ ok: true })
  }),
)

// ---------------------------------------------------------------------------
// Notifications
// ---------------------------------------------------------------------------

meRouter.get(
  '/notifications',
  asyncHandler(async (req, res) => {
    const notifications = await prisma.notification.findMany({
      where: { userId: req.auth!.sub },
      include: { meetingRequest: { include: { fromUser: true } } },
      orderBy: { createdAt: 'desc' },
    })
    res.json(notifications.map(toNotification))
  }),
)

meRouter.post(
  '/notifications/read-all',
  asyncHandler(async (req, res) => {
    await prisma.notification.updateMany({
      where: { userId: req.auth!.sub, read: false },
      data: { read: true },
    })
    res.json({ ok: true })
  }),
)

// ---------------------------------------------------------------------------
// Meetings
// ---------------------------------------------------------------------------

meRouter.post(
  '/meetings',
  asyncHandler(async (req, res) => {
    const input = parseBody(
      z.object({
        company: z.string().trim().min(1),
        standId: z.string().trim().min(1),
        hall: z.string().trim().optional().default(''),
        proposedTime: z.string().trim().min(1),
        location: z.enum(['my-stand', 'their-stand']),
        targetUserId: z.string().trim().optional(),
      }),
      req.body,
    )

    const user = await currentUser(req)

    // Resolve the counterpart from the stand when possible.
    let targetUserId = input.targetUserId ?? null
    if (!targetUserId) {
      const stand = await prisma.stand.findFirst({
        where: { OR: [{ id: input.standId }, { number: input.standId }] },
      })
      targetUserId = stand?.participantId ?? null
    }

    const meeting = await prisma.meetingRequest.create({
      data: {
        fromUserId: user.id,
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
        userId: user.id,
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
      where: { meetingRequestId: meeting.id, userId: user.id },
      include: { meetingRequest: { include: { fromUser: true } } },
    })

    res.status(201).json(toNotification(notification))
  }),
)

meRouter.patch(
  '/meetings/:id',
  asyncHandler(async (req, res) => {
    const input = parseBody(
      z.object({ status: z.enum(['accepted', 'declined']) }),
      req.body,
    )

    const notification = await prisma.notification.findFirst({
      where: { id: req.params.id, userId: req.auth!.sub, kind: 'meeting' },
      include: { meetingRequest: true },
    })

    const meetingId =
      notification?.meetingRequestId ??
      (
        await prisma.meetingRequest.findFirst({
          where: { id: req.params.id, toUserId: req.auth!.sub },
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
      where: { meetingRequestId: meetingId, userId: req.auth!.sub },
      include: { meetingRequest: { include: { fromUser: true } } },
    })

    res.json(toNotification(updated))
  }),
)

// ---------------------------------------------------------------------------
// Personal stand
// ---------------------------------------------------------------------------

meRouter.get(
  '/stand',
  asyncHandler(async (req, res) => {
    const stand = await prisma.personalStand.findUnique({
      where: { userId: req.auth!.sub },
    })
    res.json(toPersonalStand(stand))
  }),
)

meRouter.put(
  '/stand',
  asyncHandler(async (req, res) => {
    const input = parseBody(
      z.object({
        standNumber: z.string().trim().optional().default(''),
        hall: z.string().trim().optional().default(''),
        location: z.string().trim().optional().default(''),
        eventName: z.string().trim().optional().default(''),
        companyName: z.string().trim().optional().default(''),
        category: z.string().trim().optional().default('Texnologiya'),
        bio: z.string().trim().optional().default(''),
        products: z.array(z.string().trim()).optional().default([]),
        contacts: z
          .object({
            website: z.string().trim().optional().default(''),
            linkedin: z.string().trim().optional().default(''),
            email: z.string().trim().optional().default(''),
            phone: z.string().trim().optional().default(''),
          })
          .optional()
          .default({ website: '', linkedin: '', email: '', phone: '' }),
      }),
      req.body,
    )

    const { contacts, ...rest } = input
    const data = { ...rest, ...contacts }

    const stand = await prisma.personalStand.upsert({
      where: { userId: req.auth!.sub },
      update: data,
      create: { userId: req.auth!.sub, ...data },
    })

    res.json(toPersonalStand(stand))
  }),
)

// ---------------------------------------------------------------------------
// Attendee directory
// ---------------------------------------------------------------------------

meRouter.get(
  '/directory',
  asyncHandler(async (req, res) => {
    const eventId = (req.query.eventId as string) || undefined

    const users = await prisma.user.findMany({
      where: {
        id: { not: req.auth!.sub },
        ...(eventId
          ? {
              registrations: {
                some: {
                  status: { in: ['approved', 'completed'] },
                  event: { OR: [{ slug: eventId }, { id: eventId }] },
                },
              },
            }
          : {
              registrations: {
                some: { status: { in: ['approved', 'completed'] } },
              },
            }),
      },
      include: {
        personalStand: true,
        registrations: {
          where: { status: { in: ['approved', 'completed'] } },
          include: { event: true },
        },
      },
      orderBy: { name: 'asc' },
      take: 200,
    })

    res.json(users.map(toPublicUser))
  }),
)
