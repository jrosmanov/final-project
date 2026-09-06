import type { CookieOptions, Request, Response } from 'express'
import { env, isProduction } from '../config/env'
import { unauthorized } from '../lib/http-error'
import { validate } from '../middlewares/validate.middleware'
import * as authService from '../services/auth.service'
import {
  changePasswordSchema,
  loginSchema,
  registerSchema,
  supporterLoginSchema,
} from '../validators/auth.schema'

const refreshCookieOptions: CookieOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: isProduction ? 'none' : 'lax',
  path: '/api/auth',
  maxAge: env.refreshCookieMaxAgeMs,
}

function readCookie(req: Request, name: string) {
  const encoded = req.headers.cookie
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`))
    ?.slice(name.length + 1)
  if (!encoded) return null
  try {
    return decodeURIComponent(encoded)
  } catch {
    return null
  }
}

function sendSession(
  res: Response,
  session: {
    token: string
    refreshToken: string
    account: unknown
  },
  status = 200,
) {
  const { refreshToken, ...body } = session
  res.cookie(env.refreshCookieName, refreshToken, refreshCookieOptions)
  res.status(status).json(body)
}

export async function register(req: Request, res: Response) {
  const input = validate(registerSchema, req.body)
  sendSession(res, await authService.registerUser(input), 201)
}

export async function login(req: Request, res: Response) {
  const input = validate(loginSchema, req.body)
  sendSession(res, await authService.loginUser(input))
}

export async function companyLogin(req: Request, res: Response) {
  const input = validate(loginSchema, req.body)
  sendSession(res, await authService.loginCompany(input))
}

export async function supporterLogin(req: Request, res: Response) {
  const input = validate(supporterLoginSchema, req.body)
  sendSession(res, await authService.loginSupporter(input))
}

export async function superAdminLogin(req: Request, res: Response) {
  const input = validate(loginSchema, req.body)
  sendSession(res, await authService.loginSuperAdmin(input))
}

export async function refresh(req: Request, res: Response) {
  const token = readCookie(req, env.refreshCookieName)
  if (!token) throw unauthorized('Yeniləmə sessiyası tapılmadı.')
  sendSession(res, await authService.refreshSession(token))
}

export function logout(_req: Request, res: Response) {
  res.clearCookie(env.refreshCookieName, {
    ...refreshCookieOptions,
    maxAge: undefined,
  })
  res.status(204).end()
}

export async function me(req: Request, res: Response) {
  res.json(await authService.describeAccount(req.auth!.type, req.auth!.sub))
}

export async function changePassword(req: Request, res: Response) {
  const input = validate(changePasswordSchema, req.body)
  res.json(await authService.changeUserPassword(req.auth!.sub, input))
}
