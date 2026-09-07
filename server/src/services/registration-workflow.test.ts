import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import type { Company } from '@prisma/client'
import { toMyRegistration } from '../dto/registration.dto'
import { prisma } from '../lib/prisma'
import * as companyService from './company.service'
import { paymentServiceClient } from './payment-client.service'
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
          findMany: async () => [],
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

test('paid guest registration creates a pending registration and a real payment order', async () => {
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
          findMany: async () => [],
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
        notification: { create: async () => ({ id: 'notif-paid' }) },
      }),
  )

  let paymentInput: unknown
  let idempotencyKey: string | undefined
  mockMethod(
    paymentServiceClient,
    'createPayment',
    async (input: unknown, key: string) => {
      paymentInput = input
      idempotencyKey = key
      return {
        order_id: 'order-123',
        payment_id: 'pay-123',
        payment_url: 'https://epoint.example/checkout/order-123',
      }
    },
  )
  let updateData: Record<string, unknown> | undefined
  mockMethod(
    prisma.registration,
    'update',
    async ({ data }: { data: Record<string, unknown> }) => {
      updateData = data
      return { ...tier, ...data }
    },
  )

  const result = await registrationService.createRegistration(user.id, {
    eventId: paidEvent.id,
    ticketTypeId: tier.id,
    registrationType: 'guest',
    email: 'real.user@example.com',
    company: '',
    jobRole: '',
  })

  assert.equal(createdData?.eventId, paidEvent.id)
  assert.equal(createdData?.status, 'approved')
  assert.equal(createdData?.paymentStatus, 'pending')
  assert.equal(createdData?.paidAmount, 0)
  assert.equal(holderData?.tierId, tier.id)

  // FastAPI was called exactly once with the authoritative catalog data and
  // the Registration id as the idempotency key.
  assert.deepEqual(paymentInput, {
    external_event_id: paidEvent.id,
    external_ticket_id: tier.id,
    event_name: paidEvent.title,
    ticket_name: tier.name,
    unit_price: tier.price,
    currency: 'AZN',
    quantity: 1,
    customer_name: user.name,
    customer_email: 'real.user@example.com',
    customer_reference: 'registration-paid',
  })
  assert.equal(idempotencyKey, 'registration-paid')
  assert.deepEqual(updateData, {
    paymentOrderId: 'order-123',
    paymentUrl: 'https://epoint.example/checkout/order-123',
  })

  assert.equal(result.eventId, paidEvent.slug)
  assert.equal(result.paymentStatus, 'pending')
  assert.equal(result.paymentOrderId, 'order-123')
  assert.equal(result.paymentUrl, 'https://epoint.example/checkout/order-123')
  // A pending payment must not expose a usable ticket/QR, even for an
  // auto-approved guest. The ticket only becomes active once payment is paid.
  assert.equal(result.ticketActive, false)
  assert.equal(result.ticketCode, '')
  assert.equal(result.qrToken, '')
})

test('retrying a pending paid registration reuses its payment order without exposing a ticket', async () => {
  const paidEvent = {
    ...event,
    id: 'event-paid-retry',
    slug: 'event-paid-retry-slug',
    title: 'Paid Retry Event',
    priceAmount: 49,
  }
  const tier = {
    id: 'tier-paid-retry',
    eventId: paidEvent.id,
    name: 'Standard',
    price: 49,
    allocation: 50,
    active: true,
    privileges: [],
    createdAt: new Date(),
  }
  const existing = {
    id: 'registration-pending-retry',
    eventId: paidEvent.id,
    userId: user.id,
    ticketTierId: tier.id,
    registrationType: 'guest',
    status: 'approved',
    paymentStatus: 'pending',
    paidAmount: 0,
    paymentOrderId: 'order-pending-retry',
    paymentUrl: 'https://epoint.example/checkout/order-pending-retry',
    ticketCode: 'PAID-RETRY-001',
    qrToken: 'qr-pending-retry',
    user,
    event: paidEvent,
    ticketTier: tier,
  }

  mockMethod(
    prisma,
    '$transaction',
    async (callback: (tx: unknown) => unknown) =>
      callback({
        user: { findUniqueOrThrow: async () => user },
        event: { findFirst: async () => paidEvent },
        registration: { findUnique: async () => existing },
      }),
  )

  let paymentCreationCalls = 0
  mockMethod(paymentServiceClient, 'createPayment', async () => {
    paymentCreationCalls += 1
    throw new Error('a retry must not create a second payment order')
  })

  const result = await registrationService.createRegistration(user.id, {
    eventId: paidEvent.id,
    ticketTypeId: tier.id,
    registrationType: 'guest',
    email: 'real.user@example.com',
    company: '',
    jobRole: '',
  })

  assert.equal(paymentCreationCalls, 0)
  assert.equal(result.id, existing.id)
  assert.equal(result.paymentStatus, 'pending')
  assert.equal(result.paymentOrderId, existing.paymentOrderId)
  assert.equal(result.paymentUrl, existing.paymentUrl)
  assert.equal(result.ticketActive, false)
  assert.equal(result.ticketCode, '')
  assert.equal(result.qrToken, '')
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
          findMany: async () => [],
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
          findMany: async () => [],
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

test('approval activates participant role and ticket eligibility atomically', async () => {
  const pending = {
    id: 'registration-a',
    eventId: event.id,
    userId: user.id,
    registrationType: 'participant',
    status: 'pending',
    paymentStatus: 'not_required',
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
          update: async (args: { data: unknown }) => {
            reviewUpdate = args.data
            return { ...pending, status: 'approved' }
          },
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
          update: async () => ({ ...approved, status: 'declined' }),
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
