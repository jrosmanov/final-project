import type { Company } from '@prisma/client'
import { toCompanyEvent } from '../dto/event.dto'
import { forbidden, notFound } from '../lib/http-error'
import { prisma } from '../lib/prisma'
import { priceToAmount } from '../utils/format.util'
import { randomCode, slugify } from '../utils/id.util'
import { capacityRegistrationWhere, eventInclude } from './catalog.service'
import { recordAudit } from './platform.service'
import type { CompanyEventInput } from '../validators/event.schema'

/** Loads an event and verifies it belongs to the calling organiser. */
export async function ownedEvent(company: Company, eventId: string) {
  const event = await prisma.event.findFirst({
    where: { id: eventId, companyId: company.id },
    include: eventInclude,
  })
  if (!event) throw notFound('Tədbir tapılmadı.')
  return event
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

/** Shared column mapping for create and update. */
function eventColumns(input: CompanyEventInput, amount: number) {
  return {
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
    categories: input.categories,
    standAssignments: input.standAssignments,
    agenda: {
      create: input.agenda.map((slot, index) => ({ ...slot, position: index })),
    },
    speakers: {
      create: input.speakers.map((speaker, index) => ({
        ...speaker,
        position: index,
      })),
    },
  }
}

export async function listEvents(company: Company) {
  const events = await prisma.event.findMany({
    where: { companyId: company.id },
    include: eventInclude,
    orderBy: { date: 'asc' },
  })
  return events.map(toCompanyEvent)
}

/** Minimal, tenant-scoped event data used by form controls. */
export async function listEventOptions(company: Company) {
  return prisma.event.findMany({
    where: { companyId: company.id },
    select: { id: true, title: true },
    orderBy: { createdAt: 'desc' },
  })
}

/** Returns one event owned by the organiser, including unpublished drafts. */
export async function getEvent(company: Company, idOrSlug: string) {
  const event = await prisma.event.findFirst({
    where: {
      companyId: company.id,
      OR: [{ id: idOrSlug }, { slug: idOrSlug }],
    },
    include: eventInclude,
  })
  if (!event) throw notFound('Tədbir tapılmadı.')
  return toCompanyEvent(event)
}

export async function createEvent(company: Company, input: CompanyEventInput) {
  if (company.maxEventCount !== null) {
    const count = await prisma.event.count({ where: { companyId: company.id } })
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
      organizerDetail: input.organizerDetail || company.description,
      ...eventColumns(input, amount),
    },
    include: eventInclude,
  })

  await recordAudit('Tədbir yaradıldı', company.name, event.title, 'Məzmun')
  return toCompanyEvent(event)
}

export async function updateEvent(
  company: Company,
  id: string,
  input: CompanyEventInput,
) {
  await ownedEvent(company, id)

  const amount = priceToAmount(input.price)
  if (amount > 0 && !company.allowPaidTickets) {
    throw forbidden('Ödənişli bilet satışı üçün icazəniz yoxdur.')
  }

  // Agenda and speakers are replaced wholesale on every save.
  await prisma.agendaSlot.deleteMany({ where: { eventId: id } })
  await prisma.speaker.deleteMany({ where: { eventId: id } })

  const event = await prisma.event.update({
    where: { id },
    data: {
      slug: await uniqueSlug(input.title, id),
      organizerDetail: input.organizerDetail,
      ...eventColumns(input, amount),
    },
    include: eventInclude,
  })

  await recordAudit('Tədbir yeniləndi', company.name, event.title, 'Məzmun')
  return toCompanyEvent(event)
}

export async function deleteEvent(company: Company, id: string) {
  const event = await ownedEvent(company, id)
  await prisma.event.delete({ where: { id: event.id } })
  await recordAudit('Tədbir silindi', company.name, event.title, 'Məzmun')
  return { ok: true as const }
}

export async function getAnalytics(company: Company) {
  const events = await prisma.event.findMany({
    where: { companyId: company.id },
    include: {
      _count: {
        select: { registrations: { where: capacityRegistrationWhere } },
      },
    },
  })

  const registrations = await prisma.registration.findMany({
    where: { event: { companyId: company.id } },
    include: { event: true },
  })

  const revenue = registrations
    .filter(
      (registration) =>
        registration.status !== 'declined' &&
        (registration.paymentStatus === 'paid' ||
          registration.paymentStatus === 'not_required'),
    )
    .reduce(
      (total, registration) => total + (registration.event?.priceAmount ?? 0),
      0,
    )

  return {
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
  }
}
