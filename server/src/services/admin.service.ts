import { toManagedCompany } from '../dto/company.dto'
import { toCompanyEvent } from '../dto/event.dto'
import { toApplication } from '../dto/registration.dto'
import { toStand } from '../dto/stand.dto'
import { toSupporter } from '../dto/supporter.dto'
import { toTicketHolder } from '../dto/ticket.dto'
import { toPublicUser } from '../dto/user.dto'
import { hashPassword } from '../middlewares/auth.middleware'
import { conflict, notFound } from '../lib/http-error'
import { prisma } from '../lib/prisma'
import { generatePassword, slugify } from '../utils/id.util'
import { eventInclude } from './catalog.service'
import { recordAudit } from './platform.service'
import type {
  CreateCompanyInput,
  PermissionsInput,
  UpdateCompanyInput,
} from '../validators/company.schema'

const AUDIT_ACTOR = 'Super Admin'

/** Plan-based defaults applied when a company account is created. */
function planDefaults(plan: CreateCompanyInput['plan']) {
  return {
    maxEventCount: plan === 'Enterprise' ? null : plan === 'Pro' ? 12 : 3,
    maxStandsPerEvent: plan === 'Enterprise' ? 250 : plan === 'Pro' ? 60 : 12,
    allowPaidTickets: plan !== 'Free',
    commissionRate: plan === 'Enterprise' ? 1.5 : plan === 'Pro' ? 3 : 5,
  }
}

export async function listCompanies() {
  const companies = await prisma.company.findMany({
    orderBy: { createdAt: 'desc' },
  })
  return companies.map(toManagedCompany)
}

export async function createCompany(input: CreateCompanyInput) {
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
      description: '',
      ...planDefaults(input.plan),
    },
  })

  await recordAudit(
    'Təşkilatçı hesabı yaradıldı',
    AUDIT_ACTOR,
    company.name,
    'Giriş',
  )
  return toManagedCompany(company)
}

export async function updateCompany(id: string, input: UpdateCompanyInput) {
  const company = await prisma.company.update({ where: { id }, data: input })
  await recordAudit(
    'Təşkilatçı məlumatları yeniləndi',
    AUDIT_ACTOR,
    company.name,
    'Məzmun',
  )
  return toManagedCompany(company)
}

export async function deleteCompany(id: string) {
  const company = await prisma.company.findUnique({ where: { id } })
  if (!company) throw notFound('Təşkilatçı tapılmadı.')

  await prisma.company.delete({ where: { id: company.id } })
  await recordAudit(
    'Təşkilatçı hesabı silindi',
    AUDIT_ACTOR,
    company.name,
    'Təhlükəsizlik',
  )
  return { ok: true as const }
}

export async function resetCompanyPassword(id: string) {
  const company = await prisma.company.findUnique({ where: { id } })
  if (!company) throw notFound('Təşkilatçı tapılmadı.')

  const password = generatePassword()
  const updated = await prisma.company.update({
    where: { id: company.id },
    data: {
      passwordHash: await hashPassword(password),
      passwordPlain: password,
    },
  })

  await recordAudit(
    'Şifrə sıfırlandı',
    AUDIT_ACTOR,
    company.name,
    'Təhlükəsizlik',
  )
  return { password, company: toManagedCompany(updated) }
}

export async function toggleCompanyStatus(id: string) {
  const company = await prisma.company.findUnique({ where: { id } })
  if (!company) throw notFound('Təşkilatçı tapılmadı.')

  const nextStatus = company.status === 'active' ? 'suspended' : 'active'
  const updated = await prisma.company.update({
    where: { id: company.id },
    data: { status: nextStatus },
  })

  await recordAudit(
    nextStatus === 'active'
      ? 'Təşkilatçı hesabı aktivləşdirildi'
      : 'Təşkilatçı hesabı dayandırıldı',
    AUDIT_ACTOR,
    company.name,
    'Giriş',
  )
  return toManagedCompany(updated)
}

export async function updateCompanyPermissions(
  id: string,
  input: PermissionsInput,
) {
  const company = await prisma.company.findUnique({ where: { id } })
  if (!company) throw notFound('Təşkilatçı tapılmadı.')

  const updated = await prisma.company.update({
    where: { id: company.id },
    data: input,
  })

  await recordAudit(
    'İcazələr yeniləndi',
    AUDIT_ACTOR,
    `${company.name} · ${input.commissionRate}%`,
    'Maliyyə',
  )
  return toManagedCompany(updated)
}

export async function listAllEvents() {
  const events = await prisma.event.findMany({
    include: eventInclude,
    orderBy: { date: 'asc' },
  })
  return events.map((event) => ({
    ...toCompanyEvent(event),
    companyName: event.company?.name ?? '',
  }))
}

/** Returns any event for platform administration, including drafts. */
export async function getEvent(idOrSlug: string) {
  const event = await prisma.event.findFirst({
    where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }] },
    include: eventInclude,
  })
  if (!event) throw notFound('Tədbir tapılmadı.')
  return {
    ...toCompanyEvent(event),
    companyName: event.company?.name ?? '',
  }
}

export async function listAllParticipants() {
  const registrations = await prisma.registration.findMany({
    include: { user: true, event: true },
    orderBy: { createdAt: 'desc' },
    take: 500,
  })
  return registrations.map(toApplication)
}

export async function listAllUsers() {
  const users = await prisma.user.findMany({
    include: {
      personalStand: true,
      registrations: { include: { event: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 500,
  })
  return users.map(toPublicUser)
}

export async function deleteUser(id: string) {
  const user = await prisma.user.findUnique({ where: { id } })
  if (!user) throw notFound('İstifadəçi tapılmadı.')

  await prisma.user.delete({ where: { id: user.id } })
  await recordAudit('İstifadəçi silindi', AUDIT_ACTOR, user.name, 'Moderasiya')
  return { ok: true as const }
}

export async function listAllTickets() {
  const holders = await prisma.ticketHolder.findMany({
    include: { event: true },
    orderBy: { issuedAt: 'desc' },
    take: 500,
  })
  return holders.map((holder) => ({
    ...toTicketHolder(holder),
    eventTitle: holder.event?.title ?? '',
  }))
}

export async function listAllStands() {
  const stands = await prisma.stand.findMany({
    include: { hall: true, event: true, participant: true },
    orderBy: { number: 'asc' },
    take: 500,
  })
  return stands.map((stand) => ({
    ...toStand(stand),
    hallName: stand.hall?.name ?? '',
    eventTitle: stand.event?.title ?? '',
    participantName: stand.participant?.name ?? '',
  }))
}

export async function listAllSupporters() {
  const supporters = await prisma.supporter.findMany({
    include: { company: true },
    orderBy: { createdAt: 'desc' },
  })
  return supporters.map((supporter) => ({
    ...toSupporter(supporter),
    companyName: supporter.company?.name ?? '',
  }))
}

export async function getFinancials() {
  const companies = await prisma.company.findMany({
    include: {
      events: { include: { _count: { select: { registrations: true } } } },
    },
  })

  const rows = companies.map((company) => {
    const revenue = company.events.reduce(
      (
        total: number,
        event: { priceAmount: number; _count: { registrations: number } },
      ) => total + event.priceAmount * event._count.registrations,
      0,
    )
    return {
      companyId: company.id,
      company: company.name,
      plan: company.plan,
      commissionRate: company.commissionRate,
      events: company.events.length,
      revenue: Number(revenue.toFixed(2)),
      commission: Number(((revenue * company.commissionRate) / 100).toFixed(2)),
    }
  })

  return {
    rows,
    totals: {
      revenue: Number(
        rows.reduce((total, row) => total + row.revenue, 0).toFixed(2),
      ),
      commission: Number(
        rows.reduce((total, row) => total + row.commission, 0).toFixed(2),
      ),
    },
  }
}

export async function getStats() {
  const [companies, events, users, registrations, supporters, stands] =
    await Promise.all([
      prisma.company.count(),
      prisma.event.count(),
      prisma.user.count(),
      prisma.registration.count(),
      prisma.supporter.count(),
      prisma.stand.count(),
    ])

  return { companies, events, users, registrations, supporters, stands }
}
