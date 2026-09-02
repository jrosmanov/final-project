import { Router } from 'express'
import { z } from 'zod'
import { prisma } from '../prisma'
import { toDirectoryStand, toPublicEvent, toPublicUser } from '../serializers'
import { asyncHandler, notFound, parseBody } from '../utils'

export const publicRouter = Router()

const eventInclude = {
  agenda: true,
  speakers: true,
  company: true,
  _count: { select: { registrations: true } },
} as const

/** Only live/scheduled events are visible in the public catalogue. */
const publishedFilter = {
  status: { in: ['live', 'scheduled'] as const },
  company: { status: 'active' as const },
}

publicRouter.get(
  '/events',
  asyncHandler(async (req, res) => {
    const { status, category, search } = req.query as Record<string, string>

    const events = await prisma.event.findMany({
      where: {
        ...publishedFilter,
        ...(category ? { categories: { has: category } } : {}),
        ...(search
          ? { title: { contains: search, mode: 'insensitive' as const } }
          : {}),
      },
      include: eventInclude,
      orderBy: { date: 'asc' },
    })

    const mapped = events.map(toPublicEvent)
    res.json(
      status ? mapped.filter((event) => event.status === status) : mapped,
    )
  }),
)

publicRouter.get(
  '/events/:id',
  asyncHandler(async (req, res) => {
    const event = await prisma.event.findFirst({
      where: {
        OR: [{ slug: req.params.id }, { id: req.params.id }],
        ...publishedFilter,
      },
      include: eventInclude,
    })
    if (!event) throw notFound('Tədbir tapılmadı.')
    res.json(toPublicEvent(event))
  }),
)

publicRouter.get(
  '/events/:id/stands',
  asyncHandler(async (req, res) => {
    const event = await prisma.event.findFirst({
      where: { OR: [{ slug: req.params.id }, { id: req.params.id }] },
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

    res.json(stands.map(toDirectoryStand))
  }),
)

publicRouter.get(
  '/stands',
  asyncHandler(async (req, res) => {
    const eventSlug = (req.query.eventId as string) || undefined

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

    res.json(stands.map(toDirectoryStand))
  }),
)

publicRouter.get(
  '/users/:id',
  asyncHandler(async (req, res) => {
    const identifier = req.params.id.replace(/^@/, '')
    const user = await prisma.user.findFirst({
      where: {
        OR: [{ id: identifier }, { username: identifier.toLowerCase() }],
      },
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
    res.json(toPublicUser(user))
  }),
)

publicRouter.get(
  '/settings',
  asyncHandler(async (_req, res) => {
    const settings = await prisma.platformSettings.upsert({
      where: { id: 'singleton' },
      update: {},
      create: { id: 'singleton' },
    })

    res.json({
      allowGuestNetworking: settings.allowGuestNetworking,
      modules: {
        qrScanner: settings.qrScanner,
        pdfBuilder: settings.pdfBuilder,
        notifications: settings.notifications,
      },
    })
  }),
)

publicRouter.post(
  '/contact',
  asyncHandler(async (req, res) => {
    const input = parseBody(
      z.object({
        name: z.string().trim().min(2),
        email: z.string().trim().email(),
        company: z.string().trim().optional().default(''),
        message: z.string().trim().min(10),
      }),
      req.body,
    )

    await prisma.contactMessage.create({ data: input })
    res.status(201).json({ ok: true })
  }),
)
