import { Router } from 'express'
import * as catalogController from '../controllers/catalog.controller'
import { asyncHandler } from '../lib/async-handler'

/** Public, unauthenticated endpoints. */
export const catalogRouter = Router()

catalogRouter.get('/events', asyncHandler(catalogController.listEvents))
catalogRouter.get('/events/:id', asyncHandler(catalogController.getEvent))
catalogRouter.get(
  '/events/:id/stands',
  asyncHandler(catalogController.listEventStands),
)
catalogRouter.get('/stands', asyncHandler(catalogController.listStands))
catalogRouter.get('/users/:id', asyncHandler(catalogController.getUser))
catalogRouter.get('/settings', asyncHandler(catalogController.getSettings))
catalogRouter.post('/contact', asyncHandler(catalogController.submitContact))
