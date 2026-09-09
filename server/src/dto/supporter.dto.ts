/** Supporter -> API response mapper. */
import type { Supporter } from '@prisma/client'
import { formatDateLabel, relativeTimeAz } from '../utils/format.util'

export function toSupporter(supporter: Supporter) {
  return {
    id: supporter.id,
    companyId: supporter.companyId,
    name: supporter.name,
    email: supporter.email,
    token: supporter.token,
    password: supporter.passwordPlain ?? '',
    createdAt: formatDateLabel(supporter.createdAt.toISOString().slice(0, 10)),
    lastActive: supporter.lastActiveAt
      ? relativeTimeAz(supporter.lastActiveAt)
      : 'Heç vaxt',
    status: supporter.status,
  }
}
