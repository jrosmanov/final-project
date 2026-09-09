import bcrypt from 'bcryptjs'
import type { NextFunction, Request, Response } from 'express'
import jwt from 'jsonwebtoken'
import { env } from '../config/env'
import { prisma } from '../lib/prisma'
import { forbidden, unauthorized } from '../lib/http-error'

export type AccountType = 'user' | 'company' | 'supporter' | 'super-admin'

export interface TokenPayload {
  sub: string
  type: AccountType
  companyId?: string
  tokenUse?: 'access' | 'refresh'
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      auth?: TokenPayload
    }
  }
}

export function hashPassword(password: string) {
  return bcrypt.hash(password, 10)
}

export function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash)
}

export function signToken(payload: TokenPayload) {
  const { sub, type, companyId } = payload
  return jwt.sign(
    { sub, type, companyId, tokenUse: 'access' },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn } as jwt.SignOptions,
  )
}

export function signRefreshToken(payload: TokenPayload) {
  const { sub, type, companyId } = payload
  return jwt.sign(
    { sub, type, companyId, tokenUse: 'refresh' },
    env.jwtRefreshSecret,
    { expiresIn: env.jwtRefreshExpiresIn } as jwt.SignOptions,
  )
}

export function verifyRefreshToken(token: string): TokenPayload {
  let payload: TokenPayload
  try {
    payload = jwt.verify(token, env.jwtRefreshSecret) as TokenPayload
  } catch {
    throw unauthorized('Yeniləmə sessiyası bitib. Yenidən daxil olun.')
  }

  if (payload.tokenUse !== 'refresh') {
    throw unauthorized('Yeniləmə sessiyası etibarsızdır.')
  }
  return payload
}

function readToken(req: Request): string | null {
  const header = req.headers.authorization
  if (header?.startsWith('Bearer ')) return header.slice(7)
  return null
}

/** Attaches req.auth when a valid token is present, but never rejects. */
export function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  const token = readToken(req)
  if (!token) return next()
  try {
    const payload = jwt.verify(token, env.jwtSecret) as TokenPayload
    if (!payload.tokenUse || payload.tokenUse === 'access') req.auth = payload
  } catch {
    // Ignore invalid tokens on public routes.
  }
  next()
}

export function requireAuth(...types: AccountType[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const token = readToken(req)
    if (!token) return next(unauthorized())

    let payload: TokenPayload
    try {
      payload = jwt.verify(token, env.jwtSecret) as TokenPayload
    } catch {
      return next(unauthorized('Sessiya bitib. Yenidən daxil olun.'))
    }

    // `tokenUse` is optional only for access tokens issued by older builds.
    if (payload.tokenUse && payload.tokenUse !== 'access') {
      return next(unauthorized('Giriş tokeni etibarsızdır.'))
    }

    if (types.length && !types.includes(payload.type)) {
      return next(forbidden('Bu bölmə üçün icazəniz yoxdur.'))
    }

    req.auth = payload
    next()
  }
}

export async function currentUser(req: Request) {
  if (!req.auth || req.auth.type !== 'user') throw unauthorized()
  const user = await prisma.user.findUnique({ where: { id: req.auth.sub } })
  if (!user) throw unauthorized('Hesab tapılmadı.')
  return user
}

export async function currentCompany(req: Request) {
  if (!req.auth) throw unauthorized()
  const companyId =
    req.auth.type === 'company'
      ? req.auth.sub
      : req.auth.type === 'super-admin'
        ? String(req.headers['x-company-id'] ?? '')
        : req.auth.companyId
  if (!companyId) throw unauthorized()

  const company = await prisma.company.findUnique({ where: { id: companyId } })
  if (!company) throw unauthorized('Təşkilatçı hesabı tapılmadı.')
  if (company.status === 'suspended' && req.auth.type !== 'super-admin') {
    throw forbidden('Hesab dayandırılıb. Super admin ilə əlaqə saxlayın.')
  }
  return company
}

export async function currentSupporter(req: Request) {
  if (!req.auth || req.auth.type !== 'supporter') throw unauthorized()
  const supporter = await prisma.supporter.findUnique({
    where: { id: req.auth.sub },
  })
  if (!supporter) throw unauthorized('Dəstəkçi hesabı tapılmadı.')
  return supporter
}
