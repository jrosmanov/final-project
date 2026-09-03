/**
 * Seed script.
 *
 * Creates (or updates) the single super admin account and the platform
 * settings row. No demo users, companies, events or supporters are created —
 * every other account has to be provisioned through the application itself.
 *
 * Run with RESET_DATA=true to wipe every non-super-admin record first.
 */
import bcrypt from 'bcryptjs'
import { PrismaClient } from '@prisma/client'
import { env } from '../src/config/env'

const prisma = new PrismaClient()

async function resetData() {
  console.log('RESET_DATA=true — clearing all non-super-admin records...')

  // Ordered so that foreign keys are satisfied even without cascades.
  await prisma.notification.deleteMany()
  await prisma.meetingRequest.deleteMany()
  await prisma.personalStand.deleteMany()
  await prisma.stand.deleteMany()
  await prisma.exhibitionHall.deleteMany()
  await prisma.ticketHolder.deleteMany()
  await prisma.ticketTier.deleteMany()
  await prisma.registration.deleteMany()
  await prisma.agendaSlot.deleteMany()
  await prisma.speaker.deleteMany()
  await prisma.event.deleteMany()
  await prisma.supporter.deleteMany()
  await prisma.company.deleteMany()
  await prisma.user.deleteMany()
  await prisma.contactMessage.deleteMany()
  await prisma.auditLog.deleteMany()

  console.log('All demo/user data removed.')
}

async function main() {
  if (process.env.RESET_DATA === 'true') {
    await resetData()
  }

  const username = env.superAdmin.username.toLowerCase()
  const passwordHash = await bcrypt.hash(env.superAdmin.password, 10)

  const admin = await prisma.superAdmin.upsert({
    where: { username },
    update: {
      passwordHash,
      name: env.superAdmin.name,
      email: env.superAdmin.email,
    },
    create: {
      username,
      passwordHash,
      name: env.superAdmin.name,
      email: env.superAdmin.email,
    },
  })

  // Remove any other super admin rows so exactly one stays in place.
  const removed = await prisma.superAdmin.deleteMany({
    where: { id: { not: admin.id } },
  })
  if (removed.count > 0) {
    console.log(`Removed ${removed.count} extra super admin account(s).`)
  }

  await prisma.platformSettings.upsert({
    where: { id: 'singleton' },
    update: {},
    create: { id: 'singleton' },
  })

  const counts = {
    superAdmins: await prisma.superAdmin.count(),
    companies: await prisma.company.count(),
    users: await prisma.user.count(),
    events: await prisma.event.count(),
  }

  console.log('Seed complete:', counts)
  console.log(`Super admin login: ${username}`)
}

main()
  .catch((error) => {
    console.error(error)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
