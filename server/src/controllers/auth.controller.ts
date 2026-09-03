import type { Request, Response } from 'express'
import { validate } from '../middlewares/validate.middleware'
import * as authService from '../services/auth.service'
import {
  changePasswordSchema,
  loginSchema,
  registerSchema,
  supporterLoginSchema,
} from '../validators/auth.schema'

export async function register(req: Request, res: Response) {
  const input = validate(registerSchema, req.body)
  res.status(201).json(await authService.registerUser(input))
}

export async function login(req: Request, res: Response) {
  const input = validate(loginSchema, req.body)
  res.json(await authService.loginUser(input))
}

export async function companyLogin(req: Request, res: Response) {
  const input = validate(loginSchema, req.body)
  res.json(await authService.loginCompany(input))
}

export async function supporterLogin(req: Request, res: Response) {
  const input = validate(supporterLoginSchema, req.body)
  res.json(await authService.loginSupporter(input))
}

export async function superAdminLogin(req: Request, res: Response) {
  const input = validate(loginSchema, req.body)
  res.json(await authService.loginSuperAdmin(input))
}

export async function me(req: Request, res: Response) {
  res.json(await authService.describeAccount(req.auth!.type, req.auth!.sub))
}

export async function changePassword(req: Request, res: Response) {
  const input = validate(changePasswordSchema, req.body)
  res.json(await authService.changeUserPassword(req.auth!.sub, input))
}
