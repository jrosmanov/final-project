import { Router } from 'express'
import * as meController from '../controllers/me.controller'
import { asyncHandler } from '../lib/async-handler'
import { requireAuth } from '../middlewares/auth.middleware'

/** Participant portal. Every route requires a `user` token. */
export const meRouter = Router()

meRouter.use(requireAuth('user'))

meRouter
  .route('/profile')
  .get(asyncHandler(meController.getProfile))
  .put(asyncHandler(meController.updateProfile))

meRouter
  .route('/registrations')
  .get(asyncHandler(meController.listRegistrations))
  .post(asyncHandler(meController.createRegistration))

meRouter.delete(
  '/registrations/:id',
  asyncHandler(meController.cancelRegistration),
)

meRouter.get(
  '/registrations/:id/payment-status',
  asyncHandler(meController.getRegistrationPaymentStatus),
)

meRouter.get('/events', asyncHandler(meController.listEvents))
meRouter.get('/approved-events', asyncHandler(meController.listApprovedEvents))

meRouter.get('/notifications', asyncHandler(meController.listNotifications))
meRouter.post('/notifications/read-all', asyncHandler(meController.markAllRead))

meRouter.post('/meetings', asyncHandler(meController.createMeeting))
meRouter.patch('/meetings/:id', asyncHandler(meController.respondToMeeting))

meRouter
  .route('/stand')
  .get(asyncHandler(meController.getStand))
  .put(asyncHandler(meController.updateStand))

meRouter.get('/directory', asyncHandler(meController.listDirectory))
