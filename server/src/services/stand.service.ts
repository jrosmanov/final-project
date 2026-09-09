import type { Company } from '@prisma/client'
import { toHall, toStand } from '../dto/stand.dto'
import { badRequest, conflict, forbidden, notFound } from '../lib/http-error'
import { prisma } from '../lib/prisma'
import { ownedEvent } from './event.service'
import type {
  AssignStandInput,
  HallInput,
  PublishStandsInput,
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

  const hall = await prisma.exhibitionHall.findFirst({
    where: {
      id: input.hallId,
      eventId: input.eventId,
      event: { companyId: company.id },
    },
  })
  if (!hall) throw badRequest('Zal bu tədbirə aid deyil.')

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

  if (input.participantId) {
    const eligibleRegistration = await prisma.registration.findFirst({
      where: {
        userId: input.participantId,
        eventId: existing.eventId,
        status: 'approved',
        registrationType: 'participant',
        event: { companyId: company.id },
      },
    })
    if (!eligibleRegistration) {
      throw badRequest(
        'Yalnız bu tədbir üçün təsdiqlənmiş iştirakçı stendə təyin edilə bilər.',
      )
    }
  }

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

export async function publishStands(
  company: Company,
  input: PublishStandsInput,
) {
  const event = await ownedEvent(company, input.eventId)
  const stands = await prisma.stand.findMany({
    where: { eventId: event.id },
    include: { hall: true },
  })
  const standById = new Map(stands.map((stand) => [stand.id, stand]))
  const assignmentByStand = new Map(
    input.assignments.map((assignment) => [
      assignment.standId,
      assignment.participantId,
    ]),
  )

  if (
    assignmentByStand.size !== input.assignments.length ||
    assignmentByStand.size !== stands.length ||
    input.assignments.some((assignment) => !standById.has(assignment.standId))
  ) {
    throw badRequest(
      'Stend xəritəsi tədbirin cari stend siyahısına uyğun deyil.',
    )
  }

  const participantIds = input.assignments.flatMap((assignment) =>
    assignment.participantId ? [assignment.participantId] : [],
  )
  if (new Set(participantIds).size !== participantIds.length) {
    throw badRequest('Bir iştirakçı yalnız bir stendə təyin edilə bilər.')
  }

  if (participantIds.length > 0) {
    const eligibleCount = await prisma.registration.count({
      where: {
        eventId: event.id,
        userId: { in: participantIds },
        status: 'approved',
        registrationType: 'participant',
        event: { companyId: company.id },
      },
    })
    if (eligibleCount !== participantIds.length) {
      throw badRequest(
        'Xəritədə yalnız bu tədbir üçün təsdiqlənmiş iştirakçılar ola bilər.',
      )
    }
  }

  const changedAssignments = stands.filter(
    (stand) =>
      stand.participantId !== (assignmentByStand.get(stand.id) ?? null),
  )

  await prisma.$transaction(async (tx) => {
    for (const stand of stands) {
      const participantId = assignmentByStand.get(stand.id) ?? null
      await tx.stand.update({
        where: { id: stand.id },
        data: {
          participantId,
          status: participantId ? 'published' : 'empty',
        },
      })
    }

    const removedParticipantIds = changedAssignments.flatMap((stand) =>
      stand.participantId ? [stand.participantId] : [],
    )
    if (removedParticipantIds.length > 0) {
      await tx.personalStand.updateMany({
        where: {
          userId: { in: removedParticipantIds },
          eventName: event.title,
        },
        data: { standNumber: '', hall: '', location: '', eventName: '' },
      })
    }

    for (const stand of changedAssignments) {
      const participantId = assignmentByStand.get(stand.id) ?? null
      if (!participantId) continue

      const standDetails = {
        standNumber: stand.number,
        hall: stand.hall.name,
        eventName: event.title,
        location: stand.hall.location,
      }
      await tx.personalStand.upsert({
        where: { userId: participantId },
        update: standDetails,
        create: { userId: participantId, ...standDetails },
      })
      await tx.notification.create({
        data: {
          userId: participantId,
          kind: 'event',
          title: 'Stend təyin edildi',
          message: `Sizə ${stand.number} nömrəli stend ayrıldı (${stand.hall.name}).`,
          eventName: event.title,
        },
      })
    }

    await tx.auditLog.create({
      data: {
        action: 'Stend planı yayımlandı',
        actor: company.name,
        target: `${event.title} · ${participantIds.length} stend`,
        level: 'Əməliyyat',
      },
    })
  })

  const published = participantIds.length

  return { published }
}
