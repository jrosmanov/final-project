import { relativeTimeAz } from '../utils/format.util'
import { prisma } from '../lib/prisma'
import type { ContactInput, SettingsInput } from '../validators/platform.schema'

export async function getSettings() {
  const settings = await prisma.platformSettings.upsert({
    where: { id: 'singleton' },
    update: {},
    create: { id: 'singleton' },
  })

  return {
    allowGuestNetworking: settings.allowGuestNetworking,
    modules: {
      qrScanner: settings.qrScanner,
      pdfBuilder: settings.pdfBuilder,
      notifications: settings.notifications,
    },
  }
}

export async function updateSettings(input: SettingsInput) {
  const data = {
    ...(input.allowGuestNetworking !== undefined
      ? { allowGuestNetworking: input.allowGuestNetworking }
      : {}),
    ...(input.modules ?? {}),
  }

  await prisma.platformSettings.upsert({
    where: { id: 'singleton' },
    update: data,
    create: { id: 'singleton', ...data },
  })

  await recordAudit(
    'Sistem modulları yeniləndi',
    'Super Admin',
    'Platforma',
    'Təhlükəsizlik',
  )

  return getSettings()
}

export async function saveContactMessage(input: ContactInput) {
  await prisma.contactMessage.create({ data: input })
  return { ok: true as const }
}

/** Writes an audit entry. Shared by the company and super-admin services. */
export async function recordAudit(
  action: string,
  actor: string,
  target = '',
  level = 'Əməliyyat',
) {
  const entry = await prisma.auditLog.create({
    data: { action, actor, target, level },
  })
  return toAuditEntry(entry)
}

export function toAuditEntry(entry: {
  id: string
  action: string
  actor: string
  target: string
  level: string
  createdAt: Date
}) {
  return {
    id: entry.id,
    action: entry.action,
    actor: entry.actor,
    target: entry.target,
    level: entry.level,
    time: relativeTimeAz(entry.createdAt),
  }
}

export async function listAudit() {
  const entries = await prisma.auditLog.findMany({
    orderBy: { createdAt: 'desc' },
    take: 200,
  })
  return entries.map(toAuditEntry)
}

export async function checkDatabase() {
  await prisma.$queryRaw`SELECT 1`
}
