import { randomBytes, randomInt } from 'node:crypto'

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

/** Human-readable random code (no ambiguous characters). */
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

/** Opaque 256-bit identifier carried by a single event registration QR. */
export function registrationQrToken() {
  return randomBytes(32).toString('base64url')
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
