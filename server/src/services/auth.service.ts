import {
  hashPassword,
  signRefreshToken,
  signToken,
  verifyRefreshToken,
  verifyPassword,
  type AccountType,
} from '../middlewares/auth.middleware'
import { toCompanyProfile } from '../dto/company.dto'
import { toPersonalStand } from '../dto/stand.dto'
import { prisma } from '../lib/prisma'
import { conflict, unauthorized } from '../lib/http-error'
import { mapAuthenticatedUser } from './authenticated-user.service'
import type {
  ChangePasswordInput,
  LoginInput,
  RegisterInput,
  SupporterLoginInput,
} from '../validators/auth.schema'

const userInclude = {
  personalStand: true,
  registrations: { include: { event: true } },
} as const

function createSession(payload: Parameters<typeof signToken>[0]) {
  return {
    token: signToken(payload),
    refreshToken: signRefreshToken(payload),
  }
}

export async function registerUser(input: RegisterInput) {
  const username = input.username.toLowerCase()

  const existing = await prisma.user.findUnique({ where: { username } })
  if (existing) throw conflict('Bu istifadəçi adı artıq mövcuddur.')

  const user = await prisma.user.create({
    data: {
      name: input.nameSurname,
      username,
      email: input.email,
      passwordHash: await hashPassword(input.password),
      age: input.age,
      role: input.role,
      bio: input.bio,
      company: input.company,
      location: input.location,
      linkedin: input.linkedin,
      github: input.github,
      instagram: input.instagram,
      facebook: input.facebook,
      personalStand: { create: { email: input.email } },
    },
    include: userInclude,
  })

  return {
    ...createSession({ sub: user.id, type: 'user' }),
    account: { type: 'user', ...(await mapAuthenticatedUser(user)) },
  }
}

export async function loginUser(input: LoginInput) {
  const user = await prisma.user.findUnique({
    where: { username: input.username.toLowerCase() },
    include: userInclude,
  })

  if (!user || !(await verifyPassword(input.password, user.passwordHash))) {
    throw unauthorized('İstifadəçi adı və ya şifrə yanlışdır.')
  }

  return {
    ...createSession({ sub: user.id, type: 'user' }),
    account: { type: 'user', ...(await mapAuthenticatedUser(user)) },
  }
}

export async function loginCompany(input: LoginInput) {
  const identifier = input.username.toLowerCase()
  const company = await prisma.company.findFirst({
    where: {
      OR: [{ username: identifier }, { contactEmail: identifier }],
    },
  })

  if (
    !company ||
    !(await verifyPassword(input.password, company.passwordHash))
  ) {
    throw unauthorized('Login ID və ya şifrə yanlışdır.')
  }
  if (company.status === 'suspended') {
    throw unauthorized('Hesab dayandırılıb. Super admin ilə əlaqə saxlayın.')
  }

  return {
    ...createSession({ sub: company.id, type: 'company' }),
    account: {
      type: 'company',
      id: company.id,
      name: company.name,
      username: company.username,
      email: company.contactEmail,
      organization: company.name,
      temporary: false,
      profile: toCompanyProfile(company),
    },
  }
}

export async function loginSupporter(input: SupporterLoginInput) {
  const identifier = input.id.trim()
  const supporter = await prisma.supporter.findFirst({
    where: {
      OR: [
        { id: identifier },
        { token: identifier },
        { email: identifier.toLowerCase() },
      ],
    },
  })

  if (
    !supporter ||
    !(await verifyPassword(input.password, supporter.passwordHash))
  ) {
    throw unauthorized('Dəstəkçi ID və ya şifrə yanlışdır.')
  }

  await prisma.supporter.update({
    where: { id: supporter.id },
    data: { lastActiveAt: new Date(), status: 'active' },
  })

  return {
    ...createSession({
      sub: supporter.id,
      type: 'supporter',
      companyId: supporter.companyId,
    }),
    account: {
      type: 'supporter',
      supporterId: supporter.id,
      name: supporter.name,
      companyId: supporter.companyId,
    },
  }
}

export async function loginSuperAdmin(input: LoginInput) {
  const admin = await prisma.superAdmin.findUnique({
    where: { username: input.username.toLowerCase() },
  })

  if (!admin || !(await verifyPassword(input.password, admin.passwordHash))) {
    throw unauthorized('Super admin məlumatları yanlışdır.')
  }

  return {
    ...createSession({ sub: admin.id, type: 'super-admin' }),
    account: {
      type: 'super-admin',
      id: admin.id,
      name: admin.name,
      username: admin.username,
    },
  }
}

/** Exchanges a valid refresh credential for a fresh access-token session. */
export async function refreshSession(token: string) {
  const payload = verifyRefreshToken(token)
  return {
    token: signToken(payload),
    // Refresh credentials are intentionally non-rotating in this stateless
    // implementation, so concurrent exchanges cannot invalidate each other.
    refreshToken: token,
    account: await describeAccount(payload.type, payload.sub),
  }
}

/** Resolves the full account payload behind the current token. */
export async function describeAccount(type: AccountType, id: string) {
  if (type === 'user') {
    const user = await prisma.user.findUniqueOrThrow({
      where: { id },
      include: userInclude,
    })
    return {
      type,
      ...(await mapAuthenticatedUser(user)),
      personalStand: toPersonalStand(user.personalStand ?? null),
    }
  }

  if (type === 'company') {
    const company = await prisma.company.findUniqueOrThrow({ where: { id } })
    return {
      type,
      id: company.id,
      name: company.name,
      username: company.username,
      email: company.contactEmail,
      organization: company.name,
      temporary: false,
      profile: toCompanyProfile(company),
    }
  }

  if (type === 'supporter') {
    const supporter = await prisma.supporter.findUniqueOrThrow({
      where: { id },
    })
    return {
      type,
      supporterId: supporter.id,
      name: supporter.name,
      companyId: supporter.companyId,
    }
  }

  const admin = await prisma.superAdmin.findUniqueOrThrow({ where: { id } })
  return {
    type,
    id: admin.id,
    name: admin.name,
    username: admin.username,
  }
}

export async function changeUserPassword(
  userId: string,
  input: ChangePasswordInput,
) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } })

  if (!(await verifyPassword(input.currentPassword, user.passwordHash))) {
    throw unauthorized('Cari şifrə yanlışdır.')
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: await hashPassword(input.newPassword) },
  })

  return { ok: true as const }
}
