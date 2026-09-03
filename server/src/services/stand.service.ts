import type { Company } from '@prisma/client'
import { toHall, toStand } from '../dto/stand.dto'
import { conflict, forbidden, notFound } from '../lib/http-error'
import { prisma } from '../lib/prisma'
import { ownedEvent } from './event.service'
import { recordAudit } from './platform.service'
import type {
  AssignStandInput,
  HallInput,
  StandInput,
} from '../validators/stand.schema'

export async function createHall(company: Company, input: HallInput) {
  await ownedEvent(company, input.eventId)
  const hall = await prisma.exhibitionHall.create({ data: input })
  return toHall(hall)
}

export async function updateHall(
  company: Company,
  id: string,
  input: HallInput,
) {
  const existing = await prisma.exhibitionHall.findFirst({
    where: { id, event: { companyId: company.id } },
  })
  if (!existing) throw notFound('Zal tapılmadı.')

  const hall = await prisma.exhibitionHall.update({
    where: { id: existing.id },
    data: input,
  })
  return toHall(hall)
}

export async function createStand(company: Company, input: StandInput) {
  await ownedEvent(company, input.eventId)

  const count = await prisma.stand.count({ where: { eventId: input.eventId } })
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
  return toStand(stand)
}

export async function assignStand(
  company: Company,
  id: string,
  input: AssignStandInput,
) {
  const existing = await prisma.stand.findFirst({
    where: { id, event: { companyId: company.id } },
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

    const standDetails = {
      standNumber: stand.number,
      hall: hall?.name ?? '',
      eventName: event?.title ?? '',
      location: hall?.location ?? '',
    }

    await prisma.personalStand.upsert({
      where: { userId: input.participantId },
      update: standDetails,
      create: { userId: input.participantId, ...standDetails },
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

  return toStand(stand)
}

export async function publishStands(company: Company, eventId: string) {
  const event = await ownedEvent(company, eventId)

  const result = await prisma.stand.updateMany({
    where: { eventId: event.id, status: 'assigned' },
    data: { status: 'published' },
  })

  await recordAudit(
    'Stend planı yayımlandı',
    company.name,
    `${event.title} · ${result.count} stend`,
  )

  return { published: result.count }
}
