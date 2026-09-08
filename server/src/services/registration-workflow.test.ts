import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import type { Company } from '@prisma/client'
import { env } from '../config/env'
import { toMyRegistration } from '../dto/registration.dto'
import { prisma } from '../lib/prisma'
import * as companyService from './company.service'
import * as registrationService from './registration.service'
import * as standService from './stand.service'

const restores: Array<() => void> = []

function mockMethod(target: object, key: string, implementation: unknown) {
  const record = target as Record<string, unknown>
  const original = record[key]
  record[key] = implementation
  restores.push(() => {
    record[key] = original
  })
}

afterEach(() => {
  while (restores.length) restores.pop()?.()
})

const company = {
  id: 'company-a',
  name: 'Company A',
  maxStandsPerEvent: 40,
} as Company

const user = {
  id: 'user-a',
  name: 'Real User',
  email: 'real.user@example.com',
  company: 'User Company',
  role: 'Founder',
}

const event = {
  id: 'event-a',
  slug: 'event-a-slug',
  companyId: company.id,
  title: 'Free Event A',
  priceAmount: 0,
  capacity: 100,
  _count: { registrations: 0 },
}

test('free participant application stays pending and has no active ticket', async () => {
  let createdData: Record<string, unknown> | undefined
  let holderData: Record<string, unknown> | undefined
  const tier = {
    id: 'tier-free',
    eventId: event.id,
    name: 'Free',
    price: 0,
    allocation: 100,
    active: true,
    privileges: [],
    createdAt: new Date(),
  }

  mockMethod(
    prisma,
    '$transaction',
    async (callback: (tx: unknown) => unknown) =>
      callback({
        user: { findUniqueOrThrow: async () => user },
        event: { findFirst: async () => event },
        registration: {
          findUnique: async () => null,
          create: async ({ data }: { data: Record<string, unknown> }) => {
            createdData = data
            return {
              ...data,
              id: 'registration-a',
              user,
              event,
              ticketTier: tier,
              checkedIn: false,
              checkedInAt: null,
              createdAt: new Date(),
              updatedAt: new Date(),
            }
          },
        },
        ticketTier: { findFirst: async () => tier },
        ticketHolder: {
          count: async () => 0,
          create: async ({ data }: { data: Record<string, unknown> }) => {
            holderData = data
            return data
          },
        },
        notification: { create: async () => ({}) },
      }),
  )

  const result = await registrationService.createRegistration(user.id, {
    eventId: event.id,
    ticketTypeId: tier.id,
    registrationType: 'participant',
    email: 'real.user@example.com',
    company: '',
    jobRole: 'Founder',
  })

  assert.equal(createdData?.status, 'pending')
  assert.equal(createdData?.registrationType, 'participant')
  assert.equal(createdData?.eventId, event.id)
  assert.equal(createdData?.ticketTierId, tier.id)
  assert.equal(createdData?.paymentStatus, 'not_required')
  assert.equal(createdData?.paidAmount, 0)
  assert.equal(createdData?.email, 'real.user@example.com')
  assert.match(String(createdData?.qrToken), /^[A-Za-z0-9_-]{43}$/)
  assert.equal(holderData?.tierId, tier.id)
  assert.equal(holderData?.email, 'real.user@example.com')
  assert.equal(result.status, 'participant-pending')
  assert.equal(result.ticketActive, false)
  assert.equal(result.ticketCode, '')
  assert.equal(result.qrToken, '')
  assert.equal(result.ticketHolderName, user.name)
  assert.equal(result.email, 'real.user@example.com')
})

test('approved event selector query excludes pending and declined registrations', async () => {
  let queryWhere: unknown
  mockMethod(
    prisma.registration,
    'findMany',
    async ({ where }: { where: unknown }) => {
      queryWhere = where
      return []
    },
  )

  assert.deepEqual(await registrationService.listMyApprovedEvents(user.id), [])
  assert.deepEqual(queryWhere, {
    userId: user.id,
    status: { in: ['approved', 'completed'] },
  })
})

test('paid guest registration uses the server event and activates its ticket', async () => {
  const paidEvent = {
    ...event,
    id: 'event-paid',
    slug: 'event-paid-slug',
    title: 'Paid Event',
    priceAmount: 49,
  }
  let createdData: Record<string, unknown> | undefined
  let holderData: Record<string, unknown> | undefined
  const tier = {
    id: 'tier-paid',
    eventId: paidEvent.id,
    name: 'Standard',
    price: 49,
    allocation: 50,
    active: true,
    privileges: [],
    createdAt: new Date(),
  }

  mockMethod(
    prisma,
    '$transaction',
    async (callback: (tx: unknown) => unknown) =>
      callback({
        user: { findUniqueOrThrow: async () => user },
        event: { findFirst: async () => paidEvent },
        registration: {
          findUnique: async () => null,
          create: async ({ data }: { data: Record<string, unknown> }) => {
            createdData = data
            return {
              ...data,
              id: 'registration-paid',
              user,
              event: paidEvent,
              ticketTier: tier,
              checkedIn: false,
              checkedInAt: null,
              createdAt: new Date(),
              updatedAt: new Date(),
            }
          },
        },
        ticketTier: { findFirst: async () => tier },
        ticketHolder: {
          count: async () => 0,
          create: async ({ data }: { data: Record<string, unknown> }) => {
            holderData = data
            return data
          },
        },
        notification: { create: async () => ({}) },
      }),
  )

  const result = await registrationService.createRegistration(user.id, {
    eventId: paidEvent.id,
    ticketTypeId: tier.id,
    registrationType: 'guest',
    email: 'real.user@example.com',
    company: '',
    jobRole: '',
    paymentToken: 'demo_payment_approved',
  })

  assert.equal(createdData?.eventId, paidEvent.id)
  assert.equal(createdData?.status, 'approved')
  assert.equal(createdData?.paidAmount, tier.price)
  assert.equal(createdData?.paymentStatus, 'paid')
  assert.equal(holderData?.tierId, tier.id)
  assert.equal(result.eventId, paidEvent.slug)
  assert.equal(result.ticketActive, true)
  assert.match(result.ticketCode, /\S/)
  assert.match(result.qrToken, /^[A-Za-z0-9_-]{43}$/)
})

test('registration rejects a ticket type from another event', async () => {
  let registrationCreated = false
  mockMethod(
    prisma,
    '$transaction',
    async (callback: (tx: unknown) => unknown) =>
      callback({
        user: { findUniqueOrThrow: async () => user },
        event: { findFirst: async () => event },
        registration: {
          findUnique: async () => null,
          create: async () => {
            registrationCreated = true
          },
        },
        ticketTier: { findFirst: async () => null },
      }),
  )

  await assert.rejects(
    registrationService.createRegistration(user.id, {
      eventId: event.id,
      ticketTypeId: 'tier-from-event-b',
      registrationType: 'guest',
      email: 'real.user@example.com',
      company: '',
      jobRole: '',
    }),
    (error: { status?: number }) => error.status === 400,
  )
  assert.equal(registrationCreated, false)
})

test('registration rejects a sold-out ticket type', async () => {
  let registrationCreated = false
  const soldOutTier = {
    id: 'tier-sold-out',
    eventId: event.id,
    name: 'Sold out',
    price: 0,
    allocation: 2,
    active: true,
  }
  mockMethod(
    prisma,
    '$transaction',
    async (callback: (tx: unknown) => unknown) =>
      callback({
        user: { findUniqueOrThrow: async () => user },
        event: { findFirst: async () => event },
        registration: {
          findUnique: async () => null,
          create: async () => {
            registrationCreated = true
          },
        },
        ticketTier: { findFirst: async () => soldOutTier },
        ticketHolder: { count: async () => soldOutTier.allocation },
      }),
  )

  await assert.rejects(
    registrationService.createRegistration(user.id, {
      eventId: event.id,
      ticketTypeId: soldOutTier.id,
      registrationType: 'guest',
      email: 'real.user@example.com',
      company: '',
      jobRole: '',
    }),
    (error: { status?: number }) => error.status === 400,
  )
  assert.equal(registrationCreated, false)
})

test('declined demo payment creates neither registration nor ticket', async () => {
  let registrationCreated = false
  let ticketCreated = false
  const paidTier = {
    id: 'tier-paid',
    eventId: event.id,
    name: 'Paid',
    price: 45,
    allocation: 10,
    active: true,
  }
  mockMethod(
    prisma,
    '$transaction',
    async (callback: (tx: unknown) => unknown) =>
      callback({
        user: { findUniqueOrThrow: async () => user },
        event: { findFirst: async () => event },
        registration: {
          findUnique: async () => null,
          create: async () => {
            registrationCreated = true
          },
        },
        ticketTier: { findFirst: async () => paidTier },
        ticketHolder: {
          count: async () => 0,
          create: async () => {
            ticketCreated = true
          },
        },
      }),
  )

  await assert.rejects(
    registrationService.createRegistration(user.id, {
      eventId: event.id,
      ticketTypeId: paidTier.id,
      registrationType: 'guest',
      email: 'real.user@example.com',
      company: '',
      jobRole: '',
      paymentToken: 'demo_payment_declined',
    }),
    (error: { status?: number }) => error.status === 400,
  )
  assert.equal(registrationCreated, false)
  assert.equal(ticketCreated, false)
})

test('approval activates participant role and ticket eligibility atomically', async () => {
  const pending = {
    id: 'registration-a',
    eventId: event.id,
    userId: user.id,
    registrationType: 'participant',
    status: 'pending',
    ticketCode: 'EVENT-A-001',
    companyName: user.company,
    jobRole: user.role,
    checkedIn: false,
    checkedInAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    event,
    user,
  } as const
  let roleUpdate: unknown
  let reviewUpdate: unknown

  mockMethod(prisma.registration, 'findFirst', async () => pending)
  mockMethod(
    prisma,
    '$transaction',
    async (callback: (tx: unknown) => unknown) =>
      callback({
        registration: {
          updateMany: async (args: { data: unknown }) => {
            reviewUpdate = args.data
            return { count: 1 }
          },
          findUniqueOrThrow: async () => ({
            ...pending,
            status: 'approved',
            ticketTier: null,
          }),
          count: async () => 1,
        },
        stand: { updateMany: async () => ({ count: 0 }) },
        personalStand: { updateMany: async () => ({ count: 0 }) },
        user: {
          update: async (args: { data: unknown }) => {
            roleUpdate = args.data
            return user
          },
        },
        notification: { create: async () => ({}) },
      }),
  )

  const result = await companyService.reviewApplication(company, pending.id, {
    status: 'approved',
  })
  const ticket = toMyRegistration({
    ...pending,
    status: 'approved',
  } as never)

  assert.deepEqual(reviewUpdate, { status: 'approved' })
  assert.deepEqual(roleUpdate, { portalRole: 'participant' })
  assert.equal(result.status, 'approved')
  assert.equal(ticket.ticketActive, true)
  assert.equal(ticket.ticketCode, pending.ticketCode)
})

test('repeated approval creates no duplicate notification or email work', async () => {
  const alreadyApproved = {
    id: 'registration-approved',
    eventId: event.id,
    userId: user.id,
    registrationType: 'participant',
    status: 'approved',
    ticketCode: 'EVENT-A-002',
    approvedEmailSentAt: new Date(),
    companyName: user.company,
    jobRole: user.role,
    checkedIn: false,
    checkedInAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    event,
    user,
    ticketTier: null,
  } as const
  let transactionCalled = false

  mockMethod(prisma.registration, 'findFirst', async () => alreadyApproved)
  mockMethod(prisma, '$transaction', async () => {
    transactionCalled = true
    throw new Error('duplicate approval must not start transactional work')
  })

  const result = await companyService.reviewApplication(
    company,
    alreadyApproved.id,
    { status: 'approved' },
  )

  assert.equal(result.status, 'approved')
  assert.equal(transactionCalled, false)
})

test('repeated approval retries an email that has no successful delivery receipt', async () => {
  const approvedWithoutEmail = {
    id: 'registration-approved-without-email',
    eventId: event.id,
    userId: user.id,
    registrationType: 'participant',
    status: 'approved',
    paymentStatus: 'not_required',
    paidAmount: 0,
    ticketCode: 'EVENT-A-003',
    qrToken: 'R'.repeat(43),
    email: 'event-address@example.com',
    approvedEmailSentAt: null,
    companyName: user.company,
    jobRole: user.role,
    checkedIn: false,
    checkedInAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    event: {
      ...event,
      date: '2026-10-01',
      startTime: '10:00',
      venue: 'Baku Convention Center',
      location: 'Baku',
    },
    user,
    ticketTier: null,
  } as const
  let emailRequest: RequestInit | undefined
  let transactionCalled = false
  const originalResend = { ...env.resend }
  env.resend.apiKey = 're_test_key'
  env.resend.fromEmail = 'TEMAS Tickets <tickets@updates.example.com>'
  env.resend.replyToEmail = 'support@example.com'
  restores.push(() => Object.assign(env.resend, originalResend))

  mockMethod(prisma.registration, 'findFirst', async () => approvedWithoutEmail)
  mockMethod(prisma, '$transaction', async () => {
    transactionCalled = true
    throw new Error('email retry must not repeat approval transaction work')
  })
  mockMethod(globalThis, 'fetch', async (_url: string, init: RequestInit) => {
    emailRequest = init
    return new Response(JSON.stringify({ id: 'resend-retry-a' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  })
  mockMethod(prisma.registration, 'updateMany', async () => ({ count: 1 }))

  const result = await companyService.reviewApplication(
    company,
    approvedWithoutEmail.id,
    { status: 'approved' },
  )

  assert.equal(result.status, 'approved')
  assert.equal(transactionCalled, false)
  const emailPayload = JSON.parse(String(emailRequest?.body)) as { to: string }
  assert.equal(emailPayload.to, approvedWithoutEmail.email)
})

test('rejection deactivates ticket and removes same-event stand assignment', async () => {
  const approved = {
    id: 'registration-a',
    eventId: event.id,
    userId: user.id,
    registrationType: 'participant',
    status: 'approved',
    ticketCode: 'EVENT-A-001',
    companyName: user.company,
    jobRole: user.role,
    checkedIn: false,
    checkedInAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    event,
    user,
  } as const
  let clearedStandWhere: unknown
  let roleUpdate: unknown

  mockMethod(prisma.registration, 'findFirst', async () => approved)
  mockMethod(
    prisma,
    '$transaction',
    async (callback: (tx: unknown) => unknown) =>
      callback({
        registration: {
          updateMany: async () => ({ count: 1 }),
          findUniqueOrThrow: async () => ({
            ...approved,
            status: 'declined',
            ticketTier: null,
          }),
          count: async () => 0,
        },
        stand: {
          updateMany: async (args: { where: unknown }) => {
            clearedStandWhere = args.where
            return { count: 1 }
          },
        },
        personalStand: { updateMany: async () => ({ count: 1 }) },
        user: {
          update: async (args: { data: unknown }) => {
            roleUpdate = args.data
            return user
          },
        },
        notification: { create: async () => ({}) },
      }),
  )

  await companyService.reviewApplication(company, approved.id, {
    status: 'declined',
  })
  const ticket = toMyRegistration({
    ...approved,
    status: 'declined',
  } as never)

  assert.deepEqual(clearedStandWhere, {
    eventId: event.id,
    participantId: user.id,
  })
  assert.deepEqual(roleUpdate, { portalRole: 'guest' })
  assert.equal(ticket.ticketActive, false)
  assert.equal(ticket.ticketCode, '')
})

test('participant endpoint and assignment are isolated to the exact event', async () => {
  let participantWhere: Record<string, unknown> | undefined
  let eligibilityWhere: Record<string, unknown> | undefined
  let standWasUpdated = false

  mockMethod(prisma.event, 'findFirst', async () => event)
  mockMethod(
    prisma.registration,
    'findMany',
    async ({ where }: { where: Record<string, unknown> }) => {
      participantWhere = where
      return []
    },
  )
  await companyService.listParticipants(company, event.id)

  assert.equal(participantWhere?.eventId, event.id)
  assert.equal(participantWhere?.status, 'approved')
  assert.equal(participantWhere?.registrationType, 'participant')
  assert.deepEqual(participantWhere?.event, { companyId: company.id })

  mockMethod(prisma.stand, 'findFirst', async () => ({
    id: 'stand-a',
    eventId: event.id,
    hallId: 'hall-a',
    status: 'empty',
  }))
  mockMethod(
    prisma.registration,
    'findFirst',
    async ({ where }: { where: Record<string, unknown> }) => {
      eligibilityWhere = where
      return null
    },
  )
  mockMethod(prisma.stand, 'update', async () => {
    standWasUpdated = true
  })

  await assert.rejects(
    standService.assignStand(company, 'stand-a', {
      participantId: 'user-from-event-b',
    }),
    (error: { status?: number }) => error.status === 400,
  )

  assert.equal(eligibilityWhere?.eventId, event.id)
  assert.equal(eligibilityWhere?.status, 'approved')
  assert.equal(eligibilityWhere?.registrationType, 'participant')
  assert.equal(standWasUpdated, false)
})

test('stand map can be saved repeatedly and replaces the previous assignment', async () => {
  const stands = [
    {
      id: 'stand-a',
      eventId: event.id,
      hallId: 'hall-a',
      number: 'A01',
      participantId: null as string | null,
      status: 'empty',
      hall: { name: 'Hall A', location: 'Floor 1' },
    },
    {
      id: 'stand-b',
      eventId: event.id,
      hallId: 'hall-a',
      number: 'A02',
      participantId: null as string | null,
      status: 'empty',
      hall: { name: 'Hall A', location: 'Floor 1' },
    },
  ]
  const notifications: string[] = []

  mockMethod(prisma.event, 'findFirst', async () => event)
  mockMethod(prisma.stand, 'findMany', async () => stands)
  mockMethod(
    prisma.registration,
    'count',
    async ({ where }: { where: { userId?: { in?: string[] } } }) =>
      where.userId?.in?.length ?? 0,
  )
  mockMethod(
    prisma,
    '$transaction',
    async (callback: (tx: unknown) => unknown) =>
      callback({
        stand: {
          update: async ({
            where,
            data,
          }: {
            where: { id: string }
            data: { participantId: string | null; status: string }
          }) => {
            const stand = stands.find((item) => item.id === where.id)
            if (stand) Object.assign(stand, data)
            return stand
          },
        },
        personalStand: {
          updateMany: async () => ({ count: 1 }),
          upsert: async () => ({}),
        },
        notification: {
          create: async ({ data }: { data: { userId: string } }) => {
            notifications.push(data.userId)
            return {}
          },
        },
        auditLog: { create: async () => ({}) },
      }),
  )

  const first = await standService.publishStands(company, {
    eventId: event.id,
    assignments: [
      { standId: 'stand-a', participantId: user.id },
      { standId: 'stand-b', participantId: null },
    ],
  })
  const second = await standService.publishStands(company, {
    eventId: event.id,
    assignments: [
      { standId: 'stand-a', participantId: null },
      { standId: 'stand-b', participantId: user.id },
    ],
  })

  assert.equal(first.published, 1)
  assert.equal(second.published, 1)
  assert.equal(stands[0].participantId, null)
  assert.equal(stands[0].status, 'empty')
  assert.equal(stands[1].participantId, user.id)
  assert.equal(stands[1].status, 'published')
  assert.deepEqual(notifications, [user.id, user.id])
})
