import type { Company } from '@prisma/client'
import type { Request } from 'express'
import { Router } from 'express'
import { z } from 'zod'
import { currentCompany, hashPassword, requireAuth } from '../auth'
import { prisma } from '../prisma'
import {
  toApplication,
  toCompanyEvent,
  toCompanyProfile,
  toHall,
  toStand,
  toSupporter,
  toTicketHolder,
  toTicketTier,
} from '../serializers'
import {
  asyncHandler,
  badRequest,
  conflict,
  eventTicketCode,
  forbidden,
  generatePassword,
  generateToken,
  notFound,
  parseBody,
  randomCode,
  slugify,
} from '../utils'

export const companyRouter = Router()

companyRouter.use(requireAuth('company', 'supporter'))

const eventInclude = {
  agenda: true,
  speakers: true,
  company: true,
  _count: { select: { registrations: true } },
} as const

async function ownedEvent(company: Company, eventId: string) {
  const event = await prisma.event.findFirst({
    where: { id: eventId, companyId: company.id },
    include: eventInclude,
  })
  if (!event) throw notFound('Tədbir tapılmadı.')
  return event
}

async function recordAudit(
  action: string,
  actor: string,
  target: string,
  level = 'Əməliyyat',
) {
  await prisma.auditLog.create({ data: { action, actor, target, level } })
}

/** Blocks write access for supporter tokens, which are check-in only. */
function assertOrganiser(req: Request) {
  if (req.auth?.type !== 'company') {
    throw forbidden('Dəstəkçi hesabı yalnız qeydiyyat skanı üçündür.')
  }
}

// ---------------------------------------------------------------------------
// Overview bundle — one call powers the whole organiser dashboard.
// ---------------------------------------------------------------------------

companyRouter.get(
  '/overview',
  asyncHandler(async (req, res) => {
    const company = await currentCompany(req)

    const [
      events,
      registrations,
      supporters,
      ticketTiers,
      ticketHolders,
      halls,
      stands,
    ] = await Promise.all([
      prisma.event.findMany({
        where: { companyId: company.id },
        include: eventInclude,
        orderBy: { date: 'asc' },
      }),
      prisma.registration.findMany({
        where: { event: { companyId: company.id } },
        include: { user: true, event: true },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.supporter.findMany({
        where: { companyId: company.id },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.ticketTier.findMany({
        where: { event: { companyId: company.id } },
        orderBy: { createdAt: 'asc' },
      }),
      prisma.ticketHolder.findMany({
        where: { event: { companyId: company.id } },
        orderBy: { issuedAt: 'desc' },
      }),
      prisma.exhibitionHall.findMany({
        where: { event: { companyId: company.id } },
      }),
      prisma.stand.findMany({
        where: { event: { companyId: company.id } },
        orderBy: { number: 'asc' },
      }),
    ])

    res.json({
      profile: toCompanyProfile(company),
      permissions: {
        allowPaidTickets: company.allowPaidTickets,
        maxEventCount: company.maxEventCount,
        maxStandsPerEvent: company.maxStandsPerEvent,
        allowStandMeetings: company.allowStandMeetings,
        allowGuestNetworking: company.allowGuestNetworking,
        commissionRate: company.commissionRate,
      },
      events: events.map(toCompanyEvent),
      applications: registrations.map(toApplication),
      supporters: supporters.map(toSupporter),
      ticketTiers: ticketTiers.map(toTicketTier),
      ticketHolders: ticketHolders.map(toTicketHolder),
      exhibitionHalls: halls.map(toHall),
      companyStands: stands.map(toStand),
      publishedStandEventIds: [
        ...new Set(
          stands
            .filter((stand) => stand.status === 'published')
            .map((stand) => stand.eventId),
        ),
      ],
    })
  }),
)

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------

const eventSchema = z.object({
  title: z.string().trim().min(3),
  subtitle: z.string().trim().optional().default(''),
  date: z.string().trim().min(4),
  endDate: z.string().trim().optional().default(''),
  startTime: z.string().trim().optional().default(''),
  endTime: z.string().trim().optional().default(''),
  venue: z.string().trim().optional().default(''),
  location: z.string().trim().optional().default(''),
  hall: z.string().trim().optional().default(''),
  zone: z.string().trim().optional().default(''),
  mapUrl: z.string().trim().optional().default(''),
  mapNote: z.string().trim().optional().default(''),
  price: z.string().trim().optional().default('Ödənişsiz'),
  capacity: z.coerce.number().int().min(1).max(100000),
  status: z.enum(['draft', 'scheduled', 'live']).optional().default('draft'),
  description: z.string().optional().default(''),
  shortDescription: z.string().optional().default(''),
  bannerDataUrl: z.string().optional().default(''),
  bannerAlt: z.string().optional().default(''),
  organizerDetail: z.string().optional().default(''),
  categories: z.array(z.string()).optional().default([]),
  agenda: z
    .array(
      z.object({
        time: z.string().trim().default(''),
        title: z.string().trim().default(''),
        speaker: z.string().trim().optional().default(''),
        description: z.string().trim().optional().default(''),
      }),
    )
    .optional()
    .default([]),
  speakers: z
    .array(
      z.object({
        name: z.string().trim().default(''),
        role: z.string().trim().optional().default(''),
        avatarUrl: z.string().trim().optional().default(''),
      }),
    )
    .optional()
    .default([]),
  standAssignments: z
    .array(
      z.object({
        id: z.string().optional(),
        hall: z.string().trim(),
        count: z.coerce.number().int().min(0),
      }),
    )
    .optional()
    .default([]),
})

/** '₼49' / '49 AZN' / 'Ödənişsiz' -> numeric amount. */
function priceToAmount(price: string) {
  const match = price.replace(',', '.').match(/\d+(\.\d+)?/)
  return match ? Number(match[0]) : 0
}

async function uniqueSlug(title: string, ignoreId?: string) {
  const base = slugify(title)
  let slug = base
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const existing = await prisma.event.findUnique({ where: { slug } })
    if (!existing || existing.id === ignoreId) return slug
    slug = `${base}-${randomCode(3).toLowerCase()}`
  }
  return `${base}-${Date.now()}`
}

companyRouter.get(
  '/events',
  asyncHandler(async (req, res) => {
    const company = await currentCompany(req)
    const events = await prisma.event.findMany({
      where: { companyId: company.id },
      include: eventInclude,
      orderBy: { date: 'asc' },
    })
    res.json(events.map(toCompanyEvent))
  }),
)

companyRouter.post(
  '/events',
  asyncHandler(async (req, res) => {
    assertOrganiser(req)
    const company = await currentCompany(req)
    const input = parseBody(eventSchema, req.body)

    if (company.maxEventCount !== null) {
      const count = await prisma.event.count({
        where: { companyId: company.id },
      })
      if (count >= company.maxEventCount) {
        throw forbidden(
          `Planınız maksimum ${company.maxEventCount} tədbirə icazə verir.`,
        )
      }
    }

    const amount = priceToAmount(input.price)
    if (amount > 0 && !company.allowPaidTickets) {
      throw forbidden('Ödənişli bilet satışı üçün icazəniz yoxdur.')
    }

    const event = await prisma.event.create({
      data: {
        companyId: company.id,
        slug: await uniqueSlug(input.title),
        title: input.title,
        subtitle: input.subtitle,
        date: input.date,
        endDate: input.endDate,
        startTime: input.startTime,
        endTime: input.endTime,
        venue: input.venue,
        location: input.location || input.venue,
        hall: input.hall,
        zone: input.zone,
        mapUrl: input.mapUrl,
        mapNote: input.mapNote,
        price: input.price,
        priceAmount: amount,
        capacity: input.capacity,
        status: input.status,
        description: input.description,
        shortDescription: input.shortDescription || input.subtitle,
        bannerDataUrl: input.bannerDataUrl,
        bannerAlt: input.bannerAlt,
        organizerDetail: input.organizerDetail || company.description,
        categories: input.categories,
        standAssignments: input.standAssignments,
        agenda: {
          create: input.agenda.map((slot, index) => ({
            ...slot,
            position: index,
          })),
        },
        speakers: {
          create: input.speakers.map((speaker, index) => ({
            ...speaker,
            position: index,
          })),
        },
      },
      include: eventInclude,
    })

    await recordAudit('Tədbir yaradıldı', company.name, event.title, 'Məzmun')
    res.status(201).json(toCompanyEvent(event))
  }),
)

companyRouter.put(
  '/events/:id',
  asyncHandler(async (req, res) => {
    assertOrganiser(req)
    const company = await currentCompany(req)
    await ownedEvent(company, req.params.id)
    const input = parseBody(eventSchema, req.body)

    const amount = priceToAmount(input.price)
    if (amount > 0 && !company.allowPaidTickets) {
      throw forbidden('Ödənişli bilet satışı üçün icazəniz yoxdur.')
    }

    await prisma.agendaSlot.deleteMany({ where: { eventId: req.params.id } })
    await prisma.speaker.deleteMany({ where: { eventId: req.params.id } })

    const event = await prisma.event.update({
      where: { id: req.params.id },
      data: {
        title: input.title,
        slug: await uniqueSlug(input.title, req.params.id),
        subtitle: input.subtitle,
        date: input.date,
        endDate: input.endDate,
        startTime: input.startTime,
        endTime: input.endTime,
        venue: input.venue,
        location: input.location || input.venue,
        hall: input.hall,
        zone: input.zone,
        mapUrl: input.mapUrl,
        mapNote: input.mapNote,
        price: input.price,
        priceAmount: amount,
        capacity: input.capacity,
        status: input.status,
        description: input.description,
        shortDescription: input.shortDescription || input.subtitle,
        bannerDataUrl: input.bannerDataUrl,
        bannerAlt: input.bannerAlt,
        organizerDetail: input.organizerDetail,
        categories: input.categories,
        standAssignments: input.standAssignments,
        agenda: {
          create: input.agenda.map((slot, index) => ({
            ...slot,
            position: index,
          })),
        },
        speakers: {
          create: input.speakers.map((speaker, index) => ({
            ...speaker,
            position: index,
          })),
        },
      },
      include: eventInclude,
    })

    await recordAudit('Tədbir yeniləndi', company.name, event.title, 'Məzmun')
    res.json(toCompanyEvent(event))
  }),
)

companyRouter.delete(
  '/events/:id',
  asyncHandler(async (req, res) => {
    assertOrganiser(req)
    const company = await currentCompany(req)
    const event = await ownedEvent(company, req.params.id)

    await prisma.event.delete({ where: { id: event.id } })
    await recordAudit('Tədbir silindi', company.name, event.title, 'Məzmun')
    res.json({ ok: true })
  }),
)

// ---------------------------------------------------------------------------
// Applications
// ---------------------------------------------------------------------------

companyRouter.get(
  '/applications',
  asyncHandler(async (req, res) => {
    const company = await currentCompany(req)
    const registrations = await prisma.registration.findMany({
      where: { event: { companyId: company.id } },
      include: { user: true, event: true },
      orderBy: { createdAt: 'desc' },
    })
    res.json(registrations.map(toApplication))
  }),
)

companyRouter.patch(
  '/applications/:id',
  asyncHandler(async (req, res) => {
    assertOrganiser(req)
    const company = await currentCompany(req)
    const input = parseBody(
      z.object({ status: z.enum(['approved', 'declined']) }),
      req.body,
    )

    const registration = await prisma.registration.findFirst({
      where: { id: req.params.id, event: { companyId: company.id } },
      include: { event: true, user: true },
    })
    if (!registration) throw notFound('Müraciət tapılmadı.')

    const updated = await prisma.registration.update({
      where: { id: registration.id },
      data: { status: input.status },
      include: { event: true, user: true },
    })

    await prisma.notification.create({
      data: {
        userId: registration.userId,
        kind: 'event',
        title:
          input.status === 'approved'
            ? 'Müraciətiniz təsdiqləndi'
            : 'Müraciətiniz rədd edildi',
        message:
          input.status === 'approved'
            ? `${registration.event?.title} üçün iştirakçı statusunuz aktivdir. Bilet kodu: ${registration.ticketCode}`
            : `${registration.event?.title} üçün müraciətiniz təsdiqlənmədi.`,
        eventName: registration.event?.title ?? '',
      },
    })

    res.json(toApplication(updated))
  }),
)

// ---------------------------------------------------------------------------
// Check-in (used by the supporter QR scanner too)
// ---------------------------------------------------------------------------

const checkInResult = z.object({
  ticketId: z.string().trim().optional(),
  registrationId: z.string().trim().optional(),
})

companyRouter.post(
  '/check-in',
  asyncHandler(async (req, res) => {
    const company = await currentCompany(req)
    const input = parseBody(checkInResult, req.body)

    const registration = await prisma.registration.findFirst({
      where: {
        event: { companyId: company.id },
        ...(input.registrationId
          ? { id: input.registrationId }
          : { ticketCode: (input.ticketId ?? '').toUpperCase() }),
      },
      include: { user: true, event: true },
    })

    if (!registration) return res.json({ result: 'invalid' })
    if (
      registration.status !== 'approved' &&
      registration.status !== 'completed'
    ) {
      return res.json({ result: 'invalid', reason: 'not-approved' })
    }
    if (registration.checkedIn) {
      return res.json({
        result: 'already',
        attendee: toApplication(registration),
      })
    }

    const updated = await prisma.registration.update({
      where: { id: registration.id },
      data: { checkedIn: true, checkedInAt: new Date() },
      include: { user: true, event: true },
    })

    if (req.auth?.type === 'supporter') {
      await prisma.supporter.update({
        where: { id: req.auth.sub },
        data: { lastActiveAt: new Date(), status: 'active' },
      })
    }

    res.json({ result: 'success', attendee: toApplication(updated) })
  }),
)

// ---------------------------------------------------------------------------
// Supporters
// ---------------------------------------------------------------------------

companyRouter.get(
  '/supporters',
  asyncHandler(async (req, res) => {
    const company = await currentCompany(req)
    const supporters = await prisma.supporter.findMany({
      where: { companyId: company.id },
      orderBy: { createdAt: 'desc' },
    })
    res.json(supporters.map(toSupporter))
  }),
)

companyRouter.post(
  '/supporters',
  asyncHandler(async (req, res) => {
    assertOrganiser(req)
    const company = await currentCompany(req)
    const input = parseBody(
      z.object({
        name: z.string().trim().min(2),
        email: z.string().trim().email(),
      }),
      req.body,
    )

    const password = generatePassword()
    const supporter = await prisma.supporter.create({
      data: {
        companyId: company.id,
        name: input.name,
        email: input.email,
        token: generateToken('GATE'),
        passwordHash: await hashPassword(password),
        passwordPlain: password,
      },
    })

    await recordAudit(
      'Dəstəkçi hesabı yaradıldı',
      company.name,
      supporter.name,
      'Təhlükəsizlik',
    )
    res.status(201).json(toSupporter(supporter))
  }),
)

companyRouter.delete(
  '/supporters/:id',
  asyncHandler(async (req, res) => {
    assertOrganiser(req)
    const company = await currentCompany(req)
    const supporter = await prisma.supporter.findFirst({
      where: { id: req.params.id, companyId: company.id },
    })
    if (!supporter) throw notFound('Dəstəkçi tapılmadı.')

    await prisma.supporter.delete({ where: { id: supporter.id } })
    await recordAudit(
      'Dəstəkçi hesabı silindi',
      company.name,
      supporter.name,
      'Təhlükəsizlik',
    )
    res.json({ ok: true })
  }),
)

// ---------------------------------------------------------------------------
// Ticket tiers & holders
// ---------------------------------------------------------------------------

const tierSchema = z.object({
  eventId: z.string().trim().min(1),
  name: z.string().trim().min(1),
  price: z.coerce.number().min(0),
  allocation: z.coerce.number().int().min(0),
  privileges: z.array(z.string()).optional().default([]),
  active: z.boolean().optional().default(true),
})

companyRouter.post(
  '/ticket-tiers',
  asyncHandler(async (req, res) => {
    assertOrganiser(req)
    const company = await currentCompany(req)
    const input = parseBody(tierSchema, req.body)
    await ownedEvent(company, input.eventId)

    if (input.price > 0 && !company.allowPaidTickets) {
      throw forbidden('Ödənişli bilet üçün icazəniz yoxdur.')
    }

    const tier = await prisma.ticketTier.create({ data: input })
    res.status(201).json(toTicketTier(tier))
  }),
)

companyRouter.put(
  '/ticket-tiers/:id',
  asyncHandler(async (req, res) => {
    assertOrganiser(req)
    const company = await currentCompany(req)
    const input = parseBody(tierSchema, req.body)

    const existing = await prisma.ticketTier.findFirst({
      where: { id: req.params.id, event: { companyId: company.id } },
    })
    if (!existing) throw notFound('Bilet tipi tapılmadı.')

    if (input.price > 0 && !company.allowPaidTickets) {
      throw forbidden('Ödənişli bilet üçün icazəniz yoxdur.')
    }

    const tier = await prisma.ticketTier.update({
      where: { id: existing.id },
      data: input,
    })
    res.json(toTicketTier(tier))
  }),
)

companyRouter.post(
  '/ticket-holders',
  asyncHandler(async (req, res) => {
    assertOrganiser(req)
    const company = await currentCompany(req)
    const input = parseBody(
      z.object({
        eventId: z.string().trim().min(1),
        tierId: z.string().trim().min(1),
        name: z.string().trim().min(2),
        email: z.string().trim().email(),
      }),
      req.body,
    )

    const event = await ownedEvent(company, input.eventId)
    const tier = await prisma.ticketTier.findFirst({
      where: { id: input.tierId, eventId: event.id },
    })
    if (!tier) throw badRequest('Bilet tipi bu tədbirə aid deyil.')

    const issued = await prisma.ticketHolder.count({
      where: { tierId: tier.id },
    })
    if (tier.allocation > 0 && issued >= tier.allocation) {
      throw badRequest('Bu bilet tipi üzrə kvota dolub.')
    }

    const holder = await prisma.ticketHolder.create({
      data: {
        eventId: event.id,
        tierId: tier.id,
        name: input.name,
        email: input.email,
        ticketId: eventTicketCode(event.title, input.name),
      },
    })

    res.status(201).json(toTicketHolder(holder))
  }),
)

companyRouter.patch(
  '/ticket-holders/:id/deliver',
  asyncHandler(async (req, res) => {
    assertOrganiser(req)
    const company = await currentCompany(req)
    const existing = await prisma.ticketHolder.findFirst({
      where: { id: req.params.id, event: { companyId: company.id } },
    })
    if (!existing) throw notFound('Bilet tapılmadı.')

    const holder = await prisma.ticketHolder.update({
      where: { id: existing.id },
      data: { deliveryStatus: 'sent' },
    })
    res.json(toTicketHolder(holder))
  }),
)

// ---------------------------------------------------------------------------
// Halls & stands
// ---------------------------------------------------------------------------

const hallSchema = z.object({
  eventId: z.string().trim().min(1),
  name: z.string().trim().min(1),
  zone: z.string().trim().min(1),
  location: z.string().trim().optional().default(''),
})

companyRouter.post(
  '/halls',
  asyncHandler(async (req, res) => {
    assertOrganiser(req)
    const company = await currentCompany(req)
    const input = parseBody(hallSchema, req.body)
    await ownedEvent(company, input.eventId)

    const hall = await prisma.exhibitionHall.create({ data: input })
    res.status(201).json(toHall(hall))
  }),
)

companyRouter.put(
  '/halls/:id',
  asyncHandler(async (req, res) => {
    assertOrganiser(req)
    const company = await currentCompany(req)
    const input = parseBody(hallSchema, req.body)

    const existing = await prisma.exhibitionHall.findFirst({
      where: { id: req.params.id, event: { companyId: company.id } },
    })
    if (!existing) throw notFound('Zal tapılmadı.')

    const hall = await prisma.exhibitionHall.update({
      where: { id: existing.id },
      data: input,
    })
    res.json(toHall(hall))
  }),
)

companyRouter.post(
  '/stands',
  asyncHandler(async (req, res) => {
    assertOrganiser(req)
    const company = await currentCompany(req)
    const input = parseBody(
      z.object({
        eventId: z.string().trim().min(1),
        hallId: z.string().trim().min(1),
        number: z.string().trim().min(1),
      }),
      req.body,
    )

    await ownedEvent(company, input.eventId)

    const count = await prisma.stand.count({
      where: { eventId: input.eventId },
    })
    if (count >= company.maxStandsPerEvent) {
      throw forbidden(
        `Tədbir başına maksimum ${company.maxStandsPerEvent} stend yarada bilərsiniz.`,
      )
    }

    const duplicate = await prisma.stand.findFirst({
      where: { eventId: input.eventId, number: input.number },
    })
    if (duplicate) throw conflict('Bu nömrəli stend artıq mövcuddur.')

    const stand = await prisma.stand.create({ data: input })
    res.status(201).json(toStand(stand))
  }),
)

companyRouter.patch(
  '/stands/:id/assign',
  asyncHandler(async (req, res) => {
    assertOrganiser(req)
    const company = await currentCompany(req)
    const input = parseBody(
      z.object({ participantId: z.string().trim().nullable() }),
      req.body,
    )

    const existing = await prisma.stand.findFirst({
      where: { id: req.params.id, event: { companyId: company.id } },
    })
    if (!existing) throw notFound('Stend tapılmadı.')

    const stand = await prisma.stand.update({
      where: { id: existing.id },
      data: {
        participantId: input.participantId,
        status: input.participantId
          ? existing.status === 'published'
            ? 'published'
            : 'assigned'
          : 'empty',
      },
    })

    if (input.participantId) {
      const event = await prisma.event.findUnique({
        where: { id: existing.eventId },
      })
      const hall = await prisma.exhibitionHall.findUnique({
        where: { id: existing.hallId },
      })

      await prisma.personalStand.upsert({
        where: { userId: input.participantId },
        update: {
          standNumber: stand.number,
          hall: hall?.name ?? '',
          eventName: event?.title ?? '',
          location: hall?.location ?? '',
        },
        create: {
          userId: input.participantId,
          standNumber: stand.number,
          hall: hall?.name ?? '',
          eventName: event?.title ?? '',
          location: hall?.location ?? '',
        },
      })

      await prisma.notification.create({
        data: {
          userId: input.participantId,
          kind: 'event',
          title: 'Stend təyin edildi',
          message: `Sizə ${stand.number} nömrəli stend ayrıldı (${hall?.name ?? ''}).`,
          eventName: event?.title ?? '',
        },
      })
    }

    res.json(toStand(stand))
  }),
)

companyRouter.post(
  '/stands/publish',
  asyncHandler(async (req, res) => {
    assertOrganiser(req)
    const company = await currentCompany(req)
    const input = parseBody(
      z.object({ eventId: z.string().trim().min(1) }),
      req.body,
    )

    const event = await ownedEvent(company, input.eventId)
    const result = await prisma.stand.updateMany({
      where: { eventId: event.id, status: 'assigned' },
      data: { status: 'published' },
    })

    await recordAudit(
      'Stend planı yayımlandı',
      company.name,
      `${event.title} · ${result.count} stend`,
    )
    res.json({ published: result.count })
  }),
)

// ---------------------------------------------------------------------------
// Participant lookup (for stand assignment)
// ---------------------------------------------------------------------------

companyRouter.get(
  '/participants',
  asyncHandler(async (req, res) => {
    const company = await currentCompany(req)
    const eventId = (req.query.eventId as string) || undefined

    const registrations = await prisma.registration.findMany({
      where: {
        event: { companyId: company.id },
        status: 'approved',
        registrationType: 'participant',
        ...(eventId ? { eventId } : {}),
      },
      include: { user: true, event: true },
    })

    res.json(registrations.map(toApplication))
  }),
)

// ---------------------------------------------------------------------------
// Profile
// ---------------------------------------------------------------------------

companyRouter.put(
  '/profile',
  asyncHandler(async (req, res) => {
    assertOrganiser(req)
    const company = await currentCompany(req)
    const input = parseBody(
      z.object({
        organization: z.string().trim().min(2),
        legalName: z.string().trim().optional().default(''),
        email: z.string().trim().email(),
        phone: z.string().trim().optional().default(''),
        website: z.string().trim().optional().default(''),
        address: z.string().trim().optional().default(''),
        description: z.string().trim().optional().default(''),
        logoDataUrl: z.string().optional().default(''),
      }),
      req.body,
    )

    const updated = await prisma.company.update({
      where: { id: company.id },
      data: {
        name: input.organization,
        legalName: input.legalName,
        contactEmail: input.email,
        phone: input.phone,
        website: input.website,
        address: input.address,
        description: input.description,
        logoDataUrl: input.logoDataUrl,
      },
    })

    res.json(toCompanyProfile(updated))
  }),
)

// ---------------------------------------------------------------------------
// Analytics
// ---------------------------------------------------------------------------

companyRouter.get(
  '/analytics',
  asyncHandler(async (req, res) => {
    const company = await currentCompany(req)

    const events = await prisma.event.findMany({
      where: { companyId: company.id },
      include: { _count: { select: { registrations: true } } },
    })

    const registrations = await prisma.registration.findMany({
      where: { event: { companyId: company.id } },
      include: { event: true },
    })

    const revenue = registrations
      .filter((registration) => registration.status !== 'declined')
      .reduce(
        (total, registration) => total + (registration.event?.priceAmount ?? 0),
        0,
      )

    res.json({
      totalEvents: events.length,
      liveEvents: events.filter((event) => event.status === 'live').length,
      totalRegistrations: registrations.length,
      approved: registrations.filter((r) => r.status === 'approved').length,
      pending: registrations.filter((r) => r.status === 'pending').length,
      checkedIn: registrations.filter((r) => r.checkedIn).length,
      capacity: events.reduce((total, event) => total + event.capacity, 0),
      revenue,
      commission: Number(((revenue * company.commissionRate) / 100).toFixed(2)),
      perEvent: events.map((event) => ({
        id: event.id,
        title: event.title,
        registered: event._count.registrations,
        capacity: event.capacity,
        status: event.status,
      })),
    })
  }),
)
