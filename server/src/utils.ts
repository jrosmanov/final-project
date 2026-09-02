import type { NextFunction, Request, Response } from 'express'
import { randomBytes, randomInt } from 'node:crypto'
import { ZodError, type ZodSchema } from 'zod'

export class HttpError extends Error {
  status: number
  details?: unknown

  constructor(status: number, message: string, details?: unknown) {
    super(message)
    this.status = status
    this.details = details
  }
}

export const badRequest = (message: string, details?: unknown) =>
  new HttpError(400, message, details)
export const unauthorized = (message = 'Giriş tələb olunur') =>
  new HttpError(401, message)
export const forbidden = (message = 'İcazə yoxdur') =>
  new HttpError(403, message)
export const notFound = (message = 'Tapılmadı') => new HttpError(404, message)
export const conflict = (message: string) => new HttpError(409, message)

type AsyncHandler = (
  req: Request,
  res: Response,
  next: NextFunction,
) => Promise<unknown>

export function asyncHandler(handler: AsyncHandler) {
  return (req: Request, res: Response, next: NextFunction) => {
    handler(req, res, next).catch(next)
  }
}

export function parseBody<T>(schema: ZodSchema<T>, body: unknown): T {
  try {
    return schema.parse(body)
  } catch (error) {
    if (error instanceof ZodError) {
      throw badRequest(
        'Göndərilən məlumat düzgün deyil.',
        error.issues.map((issue) => ({
          field: issue.path.join('.'),
          message: issue.message,
        })),
      )
    }
    throw error
  }
}

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export function randomCode(length: number) {
  let out = ''
  for (let index = 0; index < length; index += 1) {
    out += ALPHABET[randomInt(ALPHABET.length)]
  }
  return out
}

export function generatePassword() {
  const words = ['Temas', 'Event', 'Baku', 'Portal', 'Stand', 'Access']
  const word = words[randomInt(words.length)]
  return `${word}#${randomInt(1000, 9999)}${randomCode(2)}`
}

export function generateToken(prefix = 'GATE') {
  return `${prefix}-${randomCode(4)}-${randomCode(4)}`
}

export function initialsOf(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('')
}

export function slugify(value: string) {
  const map: Record<string, string> = {
    ə: 'e',
    ı: 'i',
    ö: 'o',
    ü: 'u',
    ç: 'c',
    ş: 's',
    ğ: 'g',
    İ: 'i',
    Ə: 'e',
  }
  const normalized = value
    .split('')
    .map((char) => map[char] ?? char)
    .join('')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')

  const slug = normalized
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)

  return slug || `event-${randomBytes(3).toString('hex')}`
}

export function eventTicketCode(eventTitle: string, name: string) {
  const eventPart = eventTitle
    .split(/\s+/)
    .map((word) => word.charAt(0))
    .join('')
    .toUpperCase()
    .slice(0, 3)
  return `${eventPart || 'EVT'}-${initialsOf(name) || 'XX'}-${randomCode(4)}`
}

/** Derives the public catalogue status ('active' | 'upcoming' | 'past'). */
export function publicStatusFor(date: string, endDate: string) {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const start = new Date(date || Date.now())
  const end = new Date(endDate || date || Date.now())
  start.setHours(0, 0, 0, 0)
  end.setHours(23, 59, 59, 999)

  if (Number.isNaN(start.getTime())) return 'upcoming'
  if (today > end) return 'past'
  if (today >= start) return 'active'
  return 'upcoming'
}

const MONTHS_AZ = [
  'yanvar',
  'fevral',
  'mart',
  'aprel',
  'may',
  'iyun',
  'iyul',
  'avqust',
  'sentyabr',
  'oktyabr',
  'noyabr',
  'dekabr',
]

export function formatDateLabel(date: string, endDate?: string) {
  if (!date) return ''
  const start = new Date(date)
  if (Number.isNaN(start.getTime())) return date

  const startDay = start.getDate()
  const startMonth = MONTHS_AZ[start.getMonth()]
  const startYear = start.getFullYear()

  if (endDate && endDate !== date) {
    const end = new Date(endDate)
    if (!Number.isNaN(end.getTime())) {
      const endMonth = MONTHS_AZ[end.getMonth()]
      if (startMonth === endMonth && startYear === end.getFullYear()) {
        return `${startDay}-${end.getDate()} ${startMonth} ${startYear}`
      }
      return `${startDay} ${startMonth} - ${end.getDate()} ${endMonth} ${end.getFullYear()}`
    }
  }

  return `${startDay} ${startMonth} ${startYear}`
}

export function relativeTimeAz(value: Date) {
  const diffMs = Date.now() - value.getTime()
  const minutes = Math.floor(diffMs / 60000)
  if (minutes < 1) return 'İndicə'
  if (minutes < 60) return `${minutes} dəq əvvəl`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} saat əvvəl`
  const days = Math.floor(hours / 24)
  if (days === 1) return 'Dünən'
  if (days < 30) return `${days} gün əvvəl`
  return formatDateLabel(value.toISOString().slice(0, 10))
}
