import type { Request, Response } from 'express'
import { currentCompany } from '../middlewares/auth.middleware'
import { badRequest, forbidden } from '../lib/http-error'
import { validate } from '../middlewares/validate.middleware'
import * as companyService from '../services/company.service'
import * as eventService from '../services/event.service'
import * as standService from '../services/stand.service'
import * as supporterService from '../services/supporter.service'
import * as ticketService from '../services/ticket.service'
import {
  checkInSchema,
  companyProfileSchema,
  supporterSchema,
} from '../validators/company.schema'
import { companyEventSchema } from '../validators/event.schema'
import { reviewApplicationSchema } from '../validators/registration.schema'
import {
  assignStandSchema,
  hallSchema,
  publishStandsSchema,
  standSchema,
} from '../validators/stand.schema'
import {
  ticketHolderSchema,
  ticketTierSchema,
} from '../validators/ticket.schema'

/**
 * Supporter tokens reach this router for check-in only; every mutating
 * endpoint requires a full organiser session.
 */
function assertOrganiser(req: Request) {
  if (req.auth?.type !== 'company' && req.auth?.type !== 'super-admin') {
    throw forbidden('Dəstəkçi hesabı yalnız qeydiyyat skanı üçündür.')
  }
}

export async function getOverview(req: Request, res: Response) {
  res.json(await companyService.getOverview(await currentCompany(req)))
}

export async function listEvents(req: Request, res: Response) {
  res.json(await eventService.listEvents(await currentCompany(req)))
}

export async function listEventOptions(req: Request, res: Response) {
  assertOrganiser(req)
  res.json(await eventService.listEventOptions(await currentCompany(req)))
}

export async function getEvent(req: Request, res: Response) {
  res.json(
    await eventService.getEvent(await currentCompany(req), req.params.id),
  )
}

export async function createEvent(req: Request, res: Response) {
  assertOrganiser(req)
  const input = validate(companyEventSchema, req.body)
  res
    .status(201)
    .json(await eventService.createEvent(await currentCompany(req), input))
}

export async function updateEvent(req: Request, res: Response) {
  assertOrganiser(req)
  const input = validate(companyEventSchema, req.body)
  res.json(
    await eventService.updateEvent(
      await currentCompany(req),
      req.params.id,
      input,
    ),
  )
}

export async function deleteEvent(req: Request, res: Response) {
  assertOrganiser(req)
  res.json(
    await eventService.deleteEvent(await currentCompany(req), req.params.id),
  )
}

export async function listApplications(req: Request, res: Response) {
  res.json(await companyService.listApplications(await currentCompany(req)))
}

export async function reviewApplication(req: Request, res: Response) {
  assertOrganiser(req)
  const input = validate(reviewApplicationSchema, req.body)
  res.json(
    await companyService.reviewApplication(
      await currentCompany(req),
      req.params.id,
      input,
    ),
  )
}

export async function checkIn(req: Request, res: Response) {
  const input = validate(checkInSchema, req.body)
  const supporterId = req.auth?.type === 'supporter' ? req.auth.sub : undefined
  res.json(
    await companyService.checkIn(await currentCompany(req), input, supporterId),
  )
}

export async function listSupporters(req: Request, res: Response) {
  res.json(await supporterService.listSupporters(await currentCompany(req)))
}

export async function createSupporter(req: Request, res: Response) {
  assertOrganiser(req)
  const input = validate(supporterSchema, req.body)
  res
    .status(201)
    .json(
      await supporterService.createSupporter(await currentCompany(req), input),
    )
}

export async function deleteSupporter(req: Request, res: Response) {
  assertOrganiser(req)
  res.json(
    await supporterService.deleteSupporter(
      await currentCompany(req),
      req.params.id,
    ),
  )
}

export async function createTicketTier(req: Request, res: Response) {
  assertOrganiser(req)
  const input = validate(ticketTierSchema, req.body)
  res
    .status(201)
    .json(await ticketService.createTier(await currentCompany(req), input))
}

export async function updateTicketTier(req: Request, res: Response) {
  assertOrganiser(req)
  const input = validate(ticketTierSchema, req.body)
  res.json(
    await ticketService.updateTier(
      await currentCompany(req),
      req.params.id,
      input,
    ),
  )
}

export async function createTicketHolder(req: Request, res: Response) {
  assertOrganiser(req)
  const input = validate(ticketHolderSchema, req.body)
  res
    .status(201)
    .json(await ticketService.issueTicket(await currentCompany(req), input))
}

export async function markTicketDelivered(req: Request, res: Response) {
  assertOrganiser(req)
  res.json(
    await ticketService.markDelivered(await currentCompany(req), req.params.id),
  )
}

export async function createHall(req: Request, res: Response) {
  assertOrganiser(req)
  const input = validate(hallSchema, req.body)
  res
    .status(201)
    .json(await standService.createHall(await currentCompany(req), input))
}

export async function updateHall(req: Request, res: Response) {
  assertOrganiser(req)
  const input = validate(hallSchema, req.body)
  res.json(
    await standService.updateHall(
      await currentCompany(req),
      req.params.id,
      input,
    ),
  )
}

export async function createStand(req: Request, res: Response) {
  assertOrganiser(req)
  const input = validate(standSchema, req.body)
  res
    .status(201)
    .json(await standService.createStand(await currentCompany(req), input))
}

export async function assignStand(req: Request, res: Response) {
  assertOrganiser(req)
  const input = validate(assignStandSchema, req.body)
  res.json(
    await standService.assignStand(
      await currentCompany(req),
      req.params.id,
      input,
    ),
  )
}

export async function publishStands(req: Request, res: Response) {
  assertOrganiser(req)
  const input = validate(publishStandsSchema, req.body)
  res.json(await standService.publishStands(await currentCompany(req), input))
}

export async function listParticipants(req: Request, res: Response) {
  const eventId = String(req.query.eventId ?? '').trim()
  if (!eventId) throw badRequest('Tədbir ID-si tələb olunur.')
  res.json(
    await companyService.listParticipants(await currentCompany(req), eventId),
  )
}

export async function updateProfile(req: Request, res: Response) {
  assertOrganiser(req)
  const input = validate(companyProfileSchema, req.body)
  res.json(await companyService.updateProfile(await currentCompany(req), input))
}

export async function getAnalytics(req: Request, res: Response) {
  res.json(await eventService.getAnalytics(await currentCompany(req)))
}
