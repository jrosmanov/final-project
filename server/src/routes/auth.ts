import { Router } from 'express'
import { z } from 'zod'
import {
  currentCompany,
  currentSupporter,
  currentUser,
  hashPassword,
  requireAuth,
  signToken,
  verifyPassword,
} from '../auth'
import { prisma } from '../prisma'
import { toCompanyProfile, toPersonalStand, toPublicUser } from '../serializers'
import { asyncHandler, conflict, parseBody, unauthorized } from '../utils'

export const authRouter = Router()

const registerSchema = z.object({
  nameSurname: z.string().trim().min(3),
  username: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9._]{3,24}$/, 'İstifadəçi adı 3-24 simvol olmalıdır.'),
  password: z
    .string()
    .min(8)
    .regex(/[a-zA-Z]/)
    .regex(/\d/),
  age: z.coerce.number().int().min(16).max(100),
  role: z.string().trim().min(1),
  bio: z.string().trim().min(20),
  company: z.string().trim().optional().default(''),
  location: z.string().trim().optional().default('Bakı, Azərbaycan'),
  linkedin: z.string().trim().url(),
  github: z.string().trim().url().or(z.literal('')).optional().default(''),
  instagram: z.string().trim().url().or(z.literal('')).optional().default(''),
  facebook: z.string().trim().url().or(z.literal('')).optional().default(''),
})

authRouter.post(
  '/register',
  asyncHandler(async (req, res) => {
    const input = parseBody(registerSchema, req.body)

    const existing = await prisma.user.findUnique({
      where: { username: input.username.toLowerCase() },
    })
    if (existing) throw conflict('Bu istifadəçi adı artıq mövcuddur.')

    const user = await prisma.user.create({
      data: {
        name: input.nameSurname,
        username: input.username.toLowerCase(),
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
        personalStand: { create: { email: `${input.username}@temas.az` } },
      },
      include: {
        personalStand: true,
        registrations: { include: { event: true } },
      },
    })

    res.status(201).json({
      token: signToken({ sub: user.id, type: 'user' }),
      account: { type: 'user', ...toPublicUser(user) },
    })
  }),
)

const loginSchema = z.object({
  username: z.string().trim().min(1),
  password: z.string().min(1),
})

authRouter.post(
  '/login',
  asyncHandler(async (req, res) => {
    const input = parseBody(loginSchema, req.body)
    const user = await prisma.user.findUnique({
      where: { username: input.username.toLowerCase() },
      include: {
        personalStand: true,
        registrations: { include: { event: true } },
      },
    })
    if (!user || !(await verifyPassword(input.password, user.passwordHash))) {
      throw unauthorized('İstifadəçi adı və ya şifrə yanlışdır.')
    }

    res.json({
      token: signToken({ sub: user.id, type: 'user' }),
      account: { type: 'user', ...toPublicUser(user) },
    })
  }),
)

authRouter.post(
  '/company/login',
  asyncHandler(async (req, res) => {
    const input = parseBody(loginSchema, req.body)
    const company = await prisma.company.findUnique({
      where: { username: input.username.toLowerCase() },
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

    res.json({
      token: signToken({ sub: company.id, type: 'company' }),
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
    })
  }),
)

authRouter.post(
  '/supporter/login',
  asyncHandler(async (req, res) => {
    const input = parseBody(
      z.object({ id: z.string().trim().min(1), password: z.string().min(1) }),
      req.body,
    )

    const supporter = await prisma.supporter.findFirst({
      where: { OR: [{ id: input.id }, { token: input.id.toUpperCase() }] },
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

    res.json({
      token: signToken({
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
    })
  }),
)

authRouter.post(
  '/super-admin/login',
  asyncHandler(async (req, res) => {
    const input = parseBody(loginSchema, req.body)
    const admin = await prisma.superAdmin.findUnique({
      where: { username: input.username.toLowerCase() },
    })
    if (!admin || !(await verifyPassword(input.password, admin.passwordHash))) {
      throw unauthorized('Super admin məlumatları yanlışdır.')
    }

    res.json({
      token: signToken({ sub: admin.id, type: 'super-admin' }),
      account: {
        type: 'super-admin',
        id: admin.id,
        name: admin.name,
        username: admin.username,
      },
    })
  }),
)

authRouter.get(
  '/me',
  requireAuth(),
  asyncHandler(async (req, res) => {
    const type = req.auth!.type

    if (type === 'user') {
      const user = await prisma.user.findUniqueOrThrow({
        where: { id: req.auth!.sub },
        include: {
          personalStand: true,
          registrations: { include: { event: true } },
        },
      })
      return res.json({
        type,
        ...toPublicUser(user),
        personalStand: toPersonalStand(user.personalStand ?? null),
      })
    }

    if (type === 'company') {
      const company = await currentCompany(req)
      return res.json({
        type,
        id: company.id,
        name: company.name,
        username: company.username,
        email: company.contactEmail,
        organization: company.name,
        temporary: false,
        profile: toCompanyProfile(company),
      })
    }

    if (type === 'supporter') {
      const supporter = await currentSupporter(req)
      return res.json({
        type,
        supporterId: supporter.id,
        name: supporter.name,
        companyId: supporter.companyId,
      })
    }

    const admin = await prisma.superAdmin.findUniqueOrThrow({
      where: { id: req.auth!.sub },
    })
    return res.json({
      type,
      id: admin.id,
      name: admin.name,
      username: admin.username,
    })
  }),
)

authRouter.post(
  '/change-password',
  requireAuth('user'),
  asyncHandler(async (req, res) => {
    const input = parseBody(
      z.object({
        currentPassword: z.string().min(1),
        newPassword: z
          .string()
          .min(8)
          .regex(/[a-zA-Z]/)
          .regex(/\d/),
      }),
      req.body,
    )

    const user = await currentUser(req)
    if (!(await verifyPassword(input.currentPassword, user.passwordHash))) {
      throw unauthorized('Cari şifrə yanlışdır.')
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await hashPassword(input.newPassword) },
    })

    res.json({ ok: true })
  }),
)
