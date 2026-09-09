import { Router } from 'express'
import * as adminController from '../controllers/admin.controller'
import { asyncHandler } from '../lib/async-handler'
import { requireAuth } from '../middlewares/auth.middleware'

/** Platform control. Requires a `super-admin` token. */
export const adminRouter = Router()

adminRouter.use(requireAuth('super-admin'))

adminRouter
  .route('/companies')
  .get(asyncHandler(adminController.listCompanies))
  .post(asyncHandler(adminController.createCompany))

adminRouter
  .route('/companies/:id')
  .patch(asyncHandler(adminController.updateCompany))
  .delete(asyncHandler(adminController.deleteCompany))

adminRouter.post(
  '/companies/:id/reset-password',
  asyncHandler(adminController.resetPassword),
)
adminRouter.patch(
  '/companies/:id/status',
  asyncHandler(adminController.toggleStatus),
)
adminRouter.put(
  '/companies/:id/permissions',
  asyncHandler(adminController.updatePermissions),
)

adminRouter.get('/events', asyncHandler(adminController.listEvents))
adminRouter.get('/events/:id', asyncHandler(adminController.getEvent))
adminRouter.get('/participants', asyncHandler(adminController.listParticipants))
adminRouter.get('/users', asyncHandler(adminController.listUsers))
adminRouter.delete('/users/:id', asyncHandler(adminController.deleteUser))
adminRouter.get('/tickets', asyncHandler(adminController.listTickets))
adminRouter.get('/stands', asyncHandler(adminController.listStands))
adminRouter.get('/supporters', asyncHandler(adminController.listSupporters))
adminRouter.get('/financials', asyncHandler(adminController.getFinancials))
adminRouter.get('/stats', asyncHandler(adminController.getStats))

adminRouter
  .route('/audit')
  .get(asyncHandler(adminController.listAudit))
  .post(asyncHandler(adminController.createAudit))

adminRouter.put('/settings', asyncHandler(adminController.updateSettings))
