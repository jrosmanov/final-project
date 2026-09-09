import type { Request, Response } from 'express'
import { validate } from '../middlewares/validate.middleware'
import * as catalogService from '../services/catalog.service'
import * as platformService from '../services/platform.service'
import { contactSchema } from '../validators/platform.schema'

export async function listEvents(_req: Request, res: Response) {
  res.json(await catalogService.listEvents())
}

export async function getEvent(req: Request, res: Response) {
  res.json(await catalogService.getEvent(req.params.id))
}

export async function listEventTicketTypes(req: Request, res: Response) {
  res.json(await catalogService.listEventTicketTypes(req.params.id))
}

export async function listEventStands(req: Request, res: Response) {
  res.json(await catalogService.listEventStands(req.auth!, req.params.id))
}

export async function listStands(req: Request, res: Response) {
  const eventId =
    typeof req.query.eventId === 'string' ? req.query.eventId : undefined
  res.json(await catalogService.listStands(req.auth!, eventId))
}

export async function getUser(req: Request, res: Response) {
  res.json(await catalogService.getPublicUser(req.params.id, req.auth))
}

export async function getSettings(_req: Request, res: Response) {
  res.json(await platformService.getSettings())
}

export async function submitContact(req: Request, res: Response) {
  const input = validate(contactSchema, req.body)
  res.status(201).json(await platformService.saveContactMessage(input))
}
