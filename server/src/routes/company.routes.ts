import { Router } from 'express'
import * as companyController from '../controllers/company.controller'
import { asyncHandler } from '../lib/async-handler'
import { requireAuth } from '../middlewares/auth.middleware'

/** Organiser panel. Supporter tokens are accepted for check-in only. */
export const companyRouter = Router()

companyRouter.use(requireAuth('company', 'supporter', 'super-admin'))

companyRouter.get('/overview', asyncHandler(companyController.getOverview))
companyRouter.get('/analytics', asyncHandler(companyController.getAnalytics))
companyRouter.get(
  '/event-options',
  asyncHandler(companyController.listEventOptions),
)

companyRouter
  .route('/events')
  .get(asyncHandler(companyController.listEvents))
  .post(asyncHandler(companyController.createEvent))

companyRouter
  .route('/events/:id')
  .get(asyncHandler(companyController.getEvent))
  .put(asyncHandler(companyController.updateEvent))
  .delete(asyncHandler(companyController.deleteEvent))

companyRouter.get(
  '/applications',
  asyncHandler(companyController.listApplications),
)
companyRouter.patch(
  '/applications/:id',
  asyncHandler(companyController.reviewApplication),
)

companyRouter.post('/check-in', asyncHandler(companyController.checkIn))

companyRouter
  .route('/supporters')
  .get(asyncHandler(companyController.listSupporters))
  .post(asyncHandler(companyController.createSupporter))

companyRouter.delete(
  '/supporters/:id',
  asyncHandler(companyController.deleteSupporter),
)

companyRouter.post(
  '/ticket-tiers',
  asyncHandler(companyController.createTicketTier),
)
companyRouter.put(
  '/ticket-tiers/:id',
  asyncHandler(companyController.updateTicketTier),
)

companyRouter.post(
  '/ticket-holders',
  asyncHandler(companyController.createTicketHolder),
)
companyRouter.patch(
  '/ticket-holders/:id/deliver',
  asyncHandler(companyController.markTicketDelivered),
)

companyRouter.post('/halls', asyncHandler(companyController.createHall))
companyRouter.put('/halls/:id', asyncHandler(companyController.updateHall))

companyRouter.post('/stands', asyncHandler(companyController.createStand))
companyRouter.patch(
  '/stands/:id/assign',
  asyncHandler(companyController.assignStand),
)
companyRouter.post(
  '/stands/publish',
  asyncHandler(companyController.publishStands),
)

companyRouter.get(
  '/participants',
  asyncHandler(companyController.listParticipants),
)
companyRouter.put('/profile', asyncHandler(companyController.updateProfile))
