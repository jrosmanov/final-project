import type { Company } from '@prisma/client'
import { toSupporter } from '../dto/supporter.dto'
import { hashPassword } from '../middlewares/auth.middleware'
import { notFound } from '../lib/http-error'
import { prisma } from '../lib/prisma'
import { generatePassword, generateToken } from '../utils/id.util'
import { recordAudit } from './platform.service'
import type { SupporterInput } from '../validators/company.schema'

export async function listSupporters(company: Company) {
  const supporters = await prisma.supporter.findMany({
    where: { companyId: company.id },
    orderBy: { createdAt: 'desc' },
  })
  return supporters.map(toSupporter)
}

export async function createSupporter(company: Company, input: SupporterInput) {
  const password = generatePassword()

  const supporter = await prisma.supporter.create({
    data: {
      companyId: company.id,
      name: input.name,
      email: input.email,
      token: generateToken('GATE'),
      passwordHash: await hashPassword(password),
      passwordPlain: password,
    },
  })

  await recordAudit(
    'Dəstəkçi hesabı yaradıldı',
    company.name,
    supporter.name,
    'Təhlükəsizlik',
  )

  return toSupporter(supporter)
}

export async function deleteSupporter(company: Company, id: string) {
  const supporter = await prisma.supporter.findFirst({
    where: { id, companyId: company.id },
  })
  if (!supporter) throw notFound('Dəstəkçi tapılmadı.')

  await prisma.supporter.delete({ where: { id: supporter.id } })
  await recordAudit(
    'Dəstəkçi hesabı silindi',
    company.name,
    supporter.name,
    'Təhlükəsizlik',
  )

  return { ok: true as const }
}
