import type { Request, Response } from 'express'
import { validate } from '../middlewares/validate.middleware'
import * as notificationService from '../services/notification.service'
import * as registrationService from '../services/registration.service'
import {
  createRegistrationSchema,
  meetingResponseSchema,
  meetingSchema,
  personalStandSchema,
  profileUpdateSchema,
} from '../validators/registration.schema'

/** Every handler here runs behind requireAuth('user'). */
const userId = (req: Request) => req.auth!.sub

export async function getProfile(req: Request, res: Response) {
  res.json(await registrationService.getProfile(userId(req)))
}

export async function updateProfile(req: Request, res: Response) {
  const input = validate(profileUpdateSchema, req.body)
  res.json(await registrationService.updateProfile(userId(req), input))
}

export async function listRegistrations(req: Request, res: Response) {
  res.json(await registrationService.listMyRegistrations(userId(req)))
}

export async function listEvents(req: Request, res: Response) {
  res.json(await registrationService.listMyEvents(userId(req)))
}

export async function listApprovedEvents(req: Request, res: Response) {
  res.json(await registrationService.listMyApprovedEvents(userId(req)))
}

export async function createRegistration(req: Request, res: Response) {
  const input = validate(createRegistrationSchema, req.body)
  res
    .status(201)
    .json(await registrationService.createRegistration(userId(req), input))
}

export async function cancelRegistration(req: Request, res: Response) {
  res.json(
    await registrationService.cancelRegistration(userId(req), req.params.id),
  )
}

export async function getRegistrationPaymentStatus(req: Request, res: Response) {
  res.json(
    await registrationService.getPaymentStatus(userId(req), req.params.id),
  )
}

export async function listNotifications(req: Request, res: Response) {
  res.json(await notificationService.listNotifications(userId(req)))
}

export async function markAllRead(req: Request, res: Response) {
  res.json(await notificationService.markAllRead(userId(req)))
}

export async function createMeeting(req: Request, res: Response) {
  const input = validate(meetingSchema, req.body)
  res
    .status(201)
    .json(await notificationService.createMeeting(userId(req), input))
}

export async function respondToMeeting(req: Request, res: Response) {
  const input = validate(meetingResponseSchema, req.body)
  res.json(
    await notificationService.respondToMeeting(
      userId(req),
      req.params.id,
      input,
    ),
  )
}

export async function getStand(req: Request, res: Response) {
  res.json(await notificationService.getPersonalStand(userId(req)))
}

export async function updateStand(req: Request, res: Response) {
  const input = validate(personalStandSchema, req.body)
  res.json(await notificationService.updatePersonalStand(userId(req), input))
}

export async function listDirectory(req: Request, res: Response) {
  const eventId =
    typeof req.query.eventId === 'string' ? req.query.eventId : undefined
  res.json(await registrationService.listDirectory(userId(req), eventId))
}
