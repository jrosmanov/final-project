import type { User } from '@prisma/client'
import { toAuthenticatedUser, type UserWithRelations } from '../dto/user.dto'
import { prisma } from '../lib/prisma'

type AuthenticatedUserRecord = UserWithRelations & Pick<User, 'email'>

/**
 * Builds the private user shape used by login, session restore, and /api/me/profile.
 * User.email is canonical. Registration.email only supports legacy accounts that
 * predate the account email column and is always scoped to the same user ID.
 */
export async function mapAuthenticatedUser(user: AuthenticatedUserRecord) {
  const accountEmail = user.email?.trim()
  if (accountEmail) return toAuthenticatedUser(user)

  const registration = await prisma.registration.findFirst({
    where: {
      userId: user.id,
      email: { not: '' },
    },
    orderBy: { createdAt: 'desc' },
    select: { email: true },
  })

  return {
    ...toAuthenticatedUser(user),
    email: registration?.email?.trim() ?? '',
  }
}
