import type { Request, Response } from 'express'
import { validate } from '../middlewares/validate.middleware'
import * as catalogService from '../services/catalog.service'
import * as platformService from '../services/platform.service'
import { contactSchema } from '../validators/platform.schema'

export async function listEvents(req: Request, res: Response) {
  const { status, category, search } = req.query as Record<string, string>
  res.json(await catalogService.listEvents({ status, category, search }))
}

export async function getEvent(req: Request, res: Response) {
  res.json(await catalogService.getEvent(req.params.id))
}

export async function listEventStands(req: Request, res: Response) {
  res.json(await catalogService.listEventStands(req.params.id))
}

export async function listStands(req: Request, res: Response) {
  res.json(await catalogService.listStands(req.query.eventId as string))
}

export async function getUser(req: Request, res: Response) {
  res.json(await catalogService.getPublicUser(req.params.id))
}

export async function getSettings(_req: Request, res: Response) {
  res.json(await platformService.getSettings())
}

export async function submitContact(req: Request, res: Response) {
  const input = validate(contactSchema, req.body)
  res.status(201).json(await platformService.saveContactMessage(input))
}
