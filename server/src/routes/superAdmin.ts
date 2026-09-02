import { Router } from 'express'
import { z } from 'zod'
import { hashPassword, requireAuth } from '../auth'
import { prisma } from '../prisma'
import {
  toApplication,
  toCompanyEvent,
  toManagedCompany,
  toPublicUser,
  toStand,
  toSupporter,
  toTicketHolder,
} from '../serializers'
import {
  asyncHandler,
  conflict,
  generatePassword,
  notFound,
  parseBody,
  relativeTimeAz,
  slugify,
} from '../utils'

export const superAdminRouter = Router()

superAdminRouter.use(requireAuth('super-admin'))

async function audit(
  action: string,
  target: string,
  level = 'Əməliyyat',
  actor = 'Super Admin',
) {
  await prisma.auditLog.create({ data: { action, actor, target, level } })
}

// ---------------------------------------------------------------------------
// Companies
// ---------------------------------------------------------------------------

superAdminRouter.get(
  '/companies',
  asyncHandler(async (_req, res) => {
    const companies = await prisma.company.findMany({
      orderBy: { createdAt: 'desc' },
    })
    res.json(companies.map(toManagedCompany))
  }),
)

superAdminRouter.post(
  '/companies',
  asyncHandler(async (req, res) => {
    const input = parseBody(
      z.object({
        name: z.string().trim().min(2),
        contactEmail: z.string().trim().email(),
        logoDataUrl: z.string().optional().default(''),
        industry: z.string().trim().optional().default(''),
        plan: z.enum(['Free', 'Pro', 'Enterprise']).optional().default('Free'),
        username: z.string().trim().optional(),
        password: z.string().trim().optional(),
      }),
      req.body,
    )

    const username = (
      input.username?.trim() || `${slugify(input.name)}.admin`
    ).toLowerCase()

    const existing = await prisma.company.findUnique({ where: { username } })
    if (existing) throw conflict('Bu login ID artıq istifadə olunur.')

    const password = input.password?.trim() || generatePassword()

    const company = await prisma.company.create({
      data: {
        name: input.name,
        contactEmail: input.contactEmail,
        logoDataUrl: input.logoDataUrl,
        industry: input.industry,
        plan: input.plan,
        username,
        passwordHash: await hashPassword(password),
        passwordPlain: password,
        legalName: input.name,
        // Plan-based defaults; the super admin can refine them afterwards.
        maxEventCount:
          input.plan === 'Enterprise' ? null : input.plan === 'Pro' ? 12 : 3,
        maxStandsPerEvent:
          input.plan === 'Enterprise' ? 250 : input.plan === 'Pro' ? 60 : 12,
        allowPaidTickets: input.plan !== 'Free',
        commissionRate:
          input.plan === 'Enterprise' ? 1.5 : input.plan === 'Pro' ? 3 : 5,
      },
    })

    await audit('Təşkilatçı hesabı yaradıldı', company.name, 'Giriş')
    res.status(201).json(toManagedCompany(company))
  }),
)

superAdminRouter.post(
  '/companies/:id/reset-password',
  asyncHandler(async (req, res) => {
    const company = await prisma.company.findUnique({
      where: { id: req.params.id },
    })
    if (!company) throw notFound('Təşkilatçı tapılmadı.')

    const password = generatePassword()
    const updated = await prisma.company.update({
      where: { id: company.id },
      data: {
        passwordHash: await hashPassword(password),
        passwordPlain: password,
      },
    })

    await audit('Şifrə sıfırlandı', company.name, 'Təhlükəsizlik')
    res.json({ password, company: toManagedCompany(updated) })
  }),
)

superAdminRouter.patch(
  '/companies/:id/status',
  asyncHandler(async (req, res) => {
    const company = await prisma.company.findUnique({
      where: { id: req.params.id },
    })
    if (!company) throw notFound('Təşkilatçı tapılmadı.')

    const nextStatus = company.status === 'active' ? 'suspended' : 'active'
    const updated = await prisma.company.update({
      where: { id: company.id },
      data: { status: nextStatus },
    })

    await audit(
      nextStatus === 'active'
        ? 'Təşkilatçı hesabı aktivləşdirildi'
        : 'Təşkilatçı hesabı dayandırıldı',
      company.name,
      'Giriş',
    )
    res.json(toManagedCompany(updated))
  }),
)

superAdminRouter.put(
  '/companies/:id/permissions',
  asyncHandler(async (req, res) => {
    const input = parseBody(
      z.object({
        allowPaidTickets: z.boolean(),
        maxEventCount: z.coerce.number().int().min(0).nullable(),
        maxStandsPerEvent: z.coerce.number().int().min(0),
        allowStandMeetings: z.boolean(),
        allowGuestNetworking: z.boolean(),
        commissionRate: z.coerce.number().min(0).max(100),
      }),
      req.body,
    )

    const company = await prisma.company.findUnique({
      where: { id: req.params.id },
    })
    if (!company) throw notFound('Təşkilatçı tapılmadı.')

    const updated = await prisma.company.update({
      where: { id: company.id },
      data: input,
    })

    await audit(
      'İcazələr yeniləndi',
      `${company.name} · ${input.commissionRate}%`,
      'Maliyyə',
    )
    res.json(toManagedCompany(updated))
  }),
)

superAdminRouter.patch(
  '/companies/:id',
  asyncHandler(async (req, res) => {
    const input = parseBody(
      z.object({
        name: z.string().trim().min(2).optional(),
        contactEmail: z.string().trim().email().optional(),
        industry: z.string().trim().optional(),
        logoDataUrl: z.string().optional(),
        plan: z.enum(['Free', 'Pro', 'Enterprise']).optional(),
      }),
      req.body,
    )

    const company = await prisma.company.update({
      where: { id: req.params.id },
      data: input,
    })

    await audit('Təşkilatçı məlumatları yeniləndi', company.name, 'Məzmun')
    res.json(toManagedCompany(company))
  }),
)

superAdminRouter.delete(
  '/companies/:id',
  asyncHandler(async (req, res) => {
    const company = await prisma.company.findUnique({
      where: { id: req.params.id },
    })
    if (!company) throw notFound('Təşkilatçı tapılmadı.')

    await prisma.company.delete({ where: { id: company.id } })
    await audit('Təşkilatçı hesabı silindi', company.name, 'Təhlükəsizlik')
    res.json({ ok: true })
  }),
)

// ---------------------------------------------------------------------------
// Platform-wide oversight
// ---------------------------------------------------------------------------

superAdminRouter.get(
  '/events',
  asyncHandler(async (_req, res) => {
    const events = await prisma.event.findMany({
      include: {
        agenda: true,
        speakers: true,
        company: true,
        _count: { select: { registrations: true } },
      },
      orderBy: { date: 'asc' },
    })

    res.json(
      events.map((event) => ({
        ...toCompanyEvent(event),
        companyName: event.company?.name ?? '',
      })),
    )
  }),
)

superAdminRouter.get(
  '/participants',
  asyncHandler(async (_req, res) => {
    const registrations = await prisma.registration.findMany({
      include: { user: true, event: true },
      orderBy: { createdAt: 'desc' },
      take: 500,
    })
    res.json(registrations.map(toApplication))
  }),
)

superAdminRouter.get(
  '/users',
  asyncHandler(async (_req, res) => {
    const users = await prisma.user.findMany({
      include: {
        personalStand: true,
        registrations: { include: { event: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 500,
    })
    res.json(users.map(toPublicUser))
  }),
)

superAdminRouter.delete(
  '/users/:id',
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({ where: { id: req.params.id } })
    if (!user) throw notFound('İstifadəçi tapılmadı.')

    await prisma.user.delete({ where: { id: user.id } })
    await audit('İstifadəçi silindi', user.name, 'Moderasiya')
    res.json({ ok: true })
  }),
)

superAdminRouter.get(
  '/tickets',
  asyncHandler(async (_req, res) => {
    const holders = await prisma.ticketHolder.findMany({
      include: { event: true },
      orderBy: { issuedAt: 'desc' },
      take: 500,
    })

    res.json(
      holders.map((holder) => ({
        ...toTicketHolder(holder),
        eventTitle: holder.event?.title ?? '',
      })),
    )
  }),
)

superAdminRouter.get(
  '/stands',
  asyncHandler(async (_req, res) => {
    const stands = await prisma.stand.findMany({
      include: { hall: true, event: true, participant: true },
      orderBy: { number: 'asc' },
      take: 500,
    })

    res.json(
      stands.map((stand) => ({
        ...toStand(stand),
        hallName: stand.hall?.name ?? '',
        eventTitle: stand.event?.title ?? '',
        participantName: stand.participant?.name ?? '',
      })),
    )
  }),
)

superAdminRouter.get(
  '/supporters',
  asyncHandler(async (_req, res) => {
    const supporters = await prisma.supporter.findMany({
      include: { company: true },
      orderBy: { createdAt: 'desc' },
    })

    res.json(
      supporters.map((supporter) => ({
        ...toSupporter(supporter),
        companyName: supporter.company?.name ?? '',
      })),
    )
  }),
)

superAdminRouter.get(
  '/financials',
  asyncHandler(async (_req, res) => {
    const companies = await prisma.company.findMany({
      include: {
        events: {
          include: { _count: { select: { registrations: true } } },
        },
      },
    })

    const rows = companies.map((company) => {
      const revenue = company.events.reduce(
        (total, event) =>
          total + event.priceAmount * event._count.registrations,
        0,
      )
      return {
        companyId: company.id,
        company: company.name,
        plan: company.plan,
        commissionRate: company.commissionRate,
        events: company.events.length,
        revenue: Number(revenue.toFixed(2)),
        commission: Number(
          ((revenue * company.commissionRate) / 100).toFixed(2),
        ),
      }
    })

    res.json({
      rows,
      totals: {
        revenue: Number(
          rows.reduce((total, row) => total + row.revenue, 0).toFixed(2),
        ),
        commission: Number(
          rows.reduce((total, row) => total + row.commission, 0).toFixed(2),
        ),
      },
    })
  }),
)

superAdminRouter.get(
  '/stats',
  asyncHandler(async (_req, res) => {
    const [companies, events, users, registrations, supporters, stands] =
      await Promise.all([
        prisma.company.count(),
        prisma.event.count(),
        prisma.user.count(),
        prisma.registration.count(),
        prisma.supporter.count(),
        prisma.stand.count(),
      ])

    res.json({ companies, events, users, registrations, supporters, stands })
  }),
)

// ---------------------------------------------------------------------------
// Audit log
// ---------------------------------------------------------------------------

superAdminRouter.get(
  '/audit',
  asyncHandler(async (_req, res) => {
    const entries = await prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 200,
    })

    res.json(
      entries.map((entry) => ({
        id: entry.id,
        action: entry.action,
        actor: entry.actor,
        target: entry.target,
        level: entry.level,
        time: relativeTimeAz(entry.createdAt),
      })),
    )
  }),
)

superAdminRouter.post(
  '/audit',
  asyncHandler(async (req, res) => {
    const input = parseBody(
      z.object({
        action: z.string().trim().min(1),
        actor: z.string().trim().optional().default('Super Admin'),
        target: z.string().trim().optional().default(''),
        level: z.string().trim().optional().default('Əməliyyat'),
      }),
      req.body,
    )

    const entry = await prisma.auditLog.create({ data: input })
    res.status(201).json({
      id: entry.id,
      action: entry.action,
      actor: entry.actor,
      target: entry.target,
      level: entry.level,
      time: relativeTimeAz(entry.createdAt),
    })
  }),
)

// ---------------------------------------------------------------------------
// Platform settings / modules
// ---------------------------------------------------------------------------

superAdminRouter.put(
  '/settings',
  asyncHandler(async (req, res) => {
    const input = parseBody(
      z.object({
        allowGuestNetworking: z.boolean().optional(),
        modules: z
          .object({
            qrScanner: z.boolean().optional(),
            pdfBuilder: z.boolean().optional(),
            notifications: z.boolean().optional(),
          })
          .optional(),
      }),
      req.body,
    )

    const data = {
      ...(input.allowGuestNetworking !== undefined
        ? { allowGuestNetworking: input.allowGuestNetworking }
        : {}),
      ...(input.modules ?? {}),
    }

    const settings = await prisma.platformSettings.upsert({
      where: { id: 'singleton' },
      update: data,
      create: { id: 'singleton', ...data },
    })

    await audit('Sistem modulları yeniləndi', 'Platforma', 'Təhlükəsizlik')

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
