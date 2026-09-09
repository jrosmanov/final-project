import { Router } from 'express'
import * as authController from '../controllers/auth.controller'
import { asyncHandler } from '../lib/async-handler'
import { requireAuth } from '../middlewares/auth.middleware'

export const authRouter = Router()

authRouter.post('/register', asyncHandler(authController.register))
authRouter.post('/login', asyncHandler(authController.login))
authRouter.post('/company/login', asyncHandler(authController.companyLogin))
authRouter.post('/supporter/login', asyncHandler(authController.supporterLogin))
authRouter.post(
  '/super-admin/login',
  asyncHandler(authController.superAdminLogin),
)
authRouter.post('/refresh', asyncHandler(authController.refresh))
authRouter.post('/logout', authController.logout)

authRouter.get('/me', requireAuth(), asyncHandler(authController.me))
authRouter.post(
  '/change-password',
  requireAuth('user'),
  asyncHandler(authController.changePassword),
)
