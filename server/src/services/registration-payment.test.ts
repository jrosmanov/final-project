import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import type { Company } from '@prisma/client'
import { prisma } from '../lib/prisma'
import {
  PaymentServiceConfigError,
  PaymentServiceProviderError,
  PaymentServiceRequestError,
  PaymentServiceUnavailableError,
  paymentServiceClient,
} from './payment-client.service'
import * as registrationService from './registration.service'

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
  id: 'event-paid',
  slug: 'event-paid-slug',
  companyId: company.id,
  title: 'Paid Event',
  priceAmount: 49,
  capacity: 100,
  _count: { registrations: 0 },
}

const tier = {
  id: 'tier-paid',
  eventId: event.id,
  name: 'Standard',
  price: 49,
  allocation: 50,
  active: true,
  privileges: [],
  createdAt: new Date(),
}

interface TxStub {
  user: { findUniqueOrThrow: () => Promise<typeof user> }
  event: { findFirst: () => Promise<typeof event> }
  registration: {
    findUnique: () => Promise<null>
    create: (args: { data: Record<string, unknown> }) => Promise<Record<string, unknown>>
  }
  ticketTier: { findFirst: () => Promise<typeof tier> }
  ticketHolder: { count: () => Promise<number>; create: () => Promise<unknown> }
  notification: { create: () => Promise<{ id: string }> }
}

/** Mocks the mocks needed for a successful paid registration creation. */
function mockPaidRegistrationFlow(tx: Partial<TxStub> = {}) {
  mockMethod(
    prisma,
    '$transaction',
    async (callback: (t: unknown) => unknown) =>
      callback({
        user: { findUniqueOrThrow: async () => user },
        event: { findFirst: async () => event },
        registration: {
          findUnique: async () => null,
          findMany: async () => [],
          create: async ({ data }: { data: Record<string, unknown> }) => ({
            ...data,
            id: 'registration-paid',
            user,
            event,
            ticketTier: tier,
            checkedIn: false,
            checkedInAt: null,
            createdAt: new Date(),
            updatedAt: new Date(),
          }),
        },
        ticketTier: { findFirst: async () => tier },
        ticketHolder: { count: async () => 0, create: async () => ({}) },
        notification: { create: async () => ({ id: 'notif-paid' }) },
        ...tx,
      }),
  )
}

const REGISTRATION_ID = 'registration-paid'

function registrationInput() {
  return {
    eventId: event.id,
    ticketTypeId: tier.id,
    registrationType: 'guest' as const,
    email: 'real.user@example.com',
    company: '',
    jobRole: '' as const,
  }
}

// --- free registration -----------------------------------------------------

test('free registration never calls FastAPI and stays not_required', async () => {
  const freeEvent = {
    ...event,
    id: 'event-free',
    title: 'Free Event',
    priceAmount: 0,
  }
  const freeTier = {
    ...tier,
    id: 'tier-free',
    eventId: freeEvent.id,
    name: 'Free',
    price: 0,
  }
  let createdData: Record<string, unknown> | undefined
  mockMethod(
    prisma,
    '$transaction',
    async (callback: (t: unknown) => unknown) =>
      callback({
        user: { findUniqueOrThrow: async () => user },
        event: { findFirst: async () => freeEvent },
        registration: {
          findUnique: async () => null,
          findMany: async () => [],
          create: async ({ data }: { data: Record<string, unknown> }) => {
            createdData = data
            return {
              ...data,
              id: 'registration-free',
              user,
              event: freeEvent,
              ticketTier: freeTier,
              checkedIn: false,
              checkedInAt: null,
              createdAt: new Date(),
              updatedAt: new Date(),
            }
          },
        },
        ticketTier: { findFirst: async () => freeTier },
        ticketHolder: { count: async () => 0, create: async () => ({}) },
        notification: { create: async () => ({ id: 'notif-free' }) },
      }),
  )
  let paymentCalled = false
  mockMethod(paymentServiceClient, 'createPayment', async () => {
    paymentCalled = true
    throw new Error('should not be called')
  })

  const result = await registrationService.createRegistration(user.id, {
    ...registrationInput(),
    eventId: freeEvent.id,
    ticketTypeId: freeTier.id,
  })

  assert.equal(paymentCalled, false)
  assert.equal(createdData?.paymentStatus, 'not_required')
  assert.equal(createdData?.paidAmount, 0)
  assert.equal(result.paymentStatus, 'not_required')
  assert.equal(result.paymentUrl, null)
  // A genuine free ticket still resolves to 0 and stays bookable.
  assert.equal(result.ticketPrice, 0)
  assert.match(result.ticketCode, /\S/)
  assert.match(result.qrToken, /^[A-Za-z0-9_-]{43}$/)
})

// --- paid registration -----------------------------------------------------

test('paid registration calls FastAPI once with authoritative data and persists the order', async () => {
  mockPaidRegistrationFlow()
  let paymentInput: unknown
  let idempotencyKey: string | undefined
  let createCalls = 0
  mockMethod(paymentServiceClient, 'createPayment', async (input: unknown, key: string) => {
    createCalls += 1
    paymentInput = input
    idempotencyKey = key
    return {
      order_id: 'order-abc',
      payment_id: 'pay-abc',
      payment_url: 'https://epoint.example/checkout/order-abc',
    }
  })
  let updateData: Record<string, unknown> | undefined
  mockMethod(
    prisma.registration,
    'update',
    async ({ data }: { data: Record<string, unknown> }) => {
      updateData = data
      return { ...tier, ...data }
    },
  )

  const result = await registrationService.createRegistration(user.id, registrationInput())

  assert.equal(createCalls, 1)
  assert.deepEqual(paymentInput, {
    external_event_id: event.id,
    external_ticket_id: tier.id,
    event_name: event.title,
    ticket_name: tier.name,
    unit_price: tier.price,
    currency: 'AZN',
    quantity: 1,
    customer_name: user.name,
    customer_email: 'real.user@example.com',
    customer_reference: REGISTRATION_ID,
  })
  assert.equal(idempotencyKey, REGISTRATION_ID)
  assert.deepEqual(updateData, {
    paymentOrderId: 'order-abc',
    paymentUrl: 'https://epoint.example/checkout/order-abc',
  })
  assert.equal(result.paymentStatus, 'pending')
  assert.equal(result.paymentOrderId, 'order-abc')
  assert.equal(result.paymentUrl, 'https://epoint.example/checkout/order-abc')
  // The API exposes the authoritative catalogue price, not the payment
  // snapshot (which is still 0 until FastAPI confirms the payment).
  assert.equal(result.ticketPrice, tier.price)
  assert.equal(result.paidAmount, 0)
})

test('VIP tier price 129 reaches FastAPI and is exposed as ticketPrice', async () => {
  const vipTier = { ...tier, id: 'tier-vip', name: 'VIP', price: 129 }
  mockMethod(
    prisma,
    '$transaction',
    async (callback: (t: unknown) => unknown) =>
      callback({
        user: { findUniqueOrThrow: async () => user },
        event: { findFirst: async () => event },
        registration: {
          findUnique: async () => null,
          findMany: async () => [],
          create: async ({ data }: { data: Record<string, unknown> }) => ({
            ...data,
            id: 'registration-vip',
            user,
            event,
            ticketTier: vipTier,
            checkedIn: false,
            checkedInAt: null,
            createdAt: new Date(),
            updatedAt: new Date(),
          }),
        },
        ticketTier: { findFirst: async () => vipTier },
        ticketHolder: { count: async () => 0, create: async () => ({}) },
        notification: { create: async () => ({ id: 'notif-vip' }) },
      }),
  )
  let paymentInput: { unit_price?: number } | undefined
  mockMethod(
    paymentServiceClient,
    'createPayment',
    async (input: { unit_price?: number }) => {
      paymentInput = input
      return {
        order_id: 'order-vip',
        payment_id: 'pay-vip',
        payment_url: 'https://epoint.example/checkout/order-vip',
      }
    },
  )
  mockMethod(prisma.registration, 'update', async () => ({}))

  const result = await registrationService.createRegistration(user.id, {
    ...registrationInput(),
    ticketTypeId: vipTier.id,
  })

  assert.equal(paymentInput?.unit_price, 129)
  assert.equal(result.ticketPrice, 129)
  assert.equal(result.ticketTypeName, 'VIP')
  assert.equal(result.paidAmount, 0)
  assert.equal(result.paymentStatus, 'pending')
})

test('unknown ticket type rejects without creating a registration or payment', async () => {
  let registrationCreated = false
  let paymentCalls = 0
  mockMethod(
    prisma,
    '$transaction',
    async (callback: (t: unknown) => unknown) =>
      callback({
        user: { findUniqueOrThrow: async () => user },
        event: { findFirst: async () => event },
        registration: {
          findUnique: async () => null,
          findMany: async () => [],
          create: async () => {
            registrationCreated = true
            return {}
          },
        },
        ticketTier: { findFirst: async () => null },
      }),
  )
  mockMethod(paymentServiceClient, 'createPayment', async () => {
    paymentCalls += 1
    throw new Error('payment must not be created')
  })

  await assert.rejects(
    registrationService.createRegistration(user.id, {
      ...registrationInput(),
      ticketTypeId: 'does-not-exist',
    }),
    (error: { status?: number }) => error.status === 400,
  )
  assert.equal(registrationCreated, false)
  assert.equal(paymentCalls, 0)
})

test('invalid tier price rejects instead of silently creating a free paid order', async () => {
  const brokenTier = { ...tier, price: Number.NaN }
  let registrationCreated = false
  let paymentCalls = 0
  mockMethod(
    prisma,
    '$transaction',
    async (callback: (t: unknown) => unknown) =>
      callback({
        user: { findUniqueOrThrow: async () => user },
        event: { findFirst: async () => event },
        registration: {
          findUnique: async () => null,
          findMany: async () => [],
          create: async () => {
            registrationCreated = true
            return {}
          },
        },
        ticketTier: { findFirst: async () => brokenTier },
        ticketHolder: { count: async () => 0 },
      }),
  )
  mockMethod(paymentServiceClient, 'createPayment', async () => {
    paymentCalls += 1
    throw new Error('payment must not be created')
  })

  await assert.rejects(
    registrationService.createRegistration(user.id, registrationInput()),
    (error: { status?: number }) => error.status === 500,
  )
  assert.equal(registrationCreated, false)
  assert.equal(paymentCalls, 0)
})

test('idempotent replay of an existing FastAPI order is treated as the registration order', async () => {
  mockPaidRegistrationFlow()
  mockMethod(paymentServiceClient, 'createPayment', async () => ({
    // Same order as a previous attempt for the same Registration id.
    order_id: 'order-existing',
    payment_id: 'pay-existing',
    payment_url: 'https://epoint.example/checkout/order-existing',
  }))
  let updateData: Record<string, unknown> | undefined
  mockMethod(
    prisma.registration,
    'update',
    async ({ data }: { data: Record<string, unknown> }) => {
      updateData = data
      return {}
    },
  )

  const result = await registrationService.createRegistration(user.id, registrationInput())

  assert.deepEqual(updateData, {
    paymentOrderId: 'order-existing',
    paymentUrl: 'https://epoint.example/checkout/order-existing',
  })
  assert.equal(result.paymentOrderId, 'order-existing')
  assert.equal(result.paymentUrl, 'https://epoint.example/checkout/order-existing')
  assert.equal(result.paymentStatus, 'pending')
})

// --- payment-service failures ---------------------------------------------

interface RollbackCalls {
  holderDeleted: number
  notifDeleted: number
  regDeleted: number
}

/** Mocks $transaction so the create and the rollback transactions both run
 * against a tx stub that counts the rollback deletes. */
function trackRollback(): RollbackCalls {
  const calls: RollbackCalls = { holderDeleted: 0, notifDeleted: 0, regDeleted: 0 }
  mockMethod(
    prisma,
    '$transaction',
    async (callback: (t: unknown) => unknown) =>
      callback({
        user: { findUniqueOrThrow: async () => user },
        event: { findFirst: async () => event },
        registration: {
          findUnique: async () => null,
          findMany: async () => [],
          create: async ({ data }: { data: Record<string, unknown> }) => ({
            ...data,
            id: REGISTRATION_ID,
            user,
            event,
            ticketTier: tier,
            checkedIn: false,
            checkedInAt: null,
            createdAt: new Date(),
            updatedAt: new Date(),
          }),
          delete: async () => {
            calls.regDeleted += 1
            return { id: REGISTRATION_ID }
          },
        },
        ticketTier: { findFirst: async () => tier },
        ticketHolder: {
          count: async () => 0,
          create: async () => ({}),
          deleteMany: async () => {
            calls.holderDeleted += 1
            return { count: 1 }
          },
        },
        notification: {
          create: async () => ({ id: 'notif-paid' }),
          deleteMany: async () => {
            calls.notifDeleted += 1
            return { count: 1 }
          },
        },
      }),
  )
  return calls
}

function assertOneCleanup(calls: RollbackCalls) {
  assert.deepEqual(calls, { holderDeleted: 1, notifDeleted: 1, regDeleted: 1 })
}

test('payment-service unavailable (timeout/network) -> 503 and pending registration removed', async () => {
  const calls = trackRollback()
  mockMethod(paymentServiceClient, 'createPayment', async () => {
    throw new PaymentServiceUnavailableError('createPayment', 'request timed out', 503)
  })

  await assert.rejects(
    registrationService.createRegistration(user.id, registrationInput()),
    (caught: { status?: number; message?: string }) =>
      caught.status === 503 && /Ödəniş xidməti/.test(caught.message ?? ''),
  )
  assertOneCleanup(calls)
})

test('payment-service configuration failure (missing API key) -> 503 and pending registration removed', async () => {
  const calls = trackRollback()
  mockMethod(paymentServiceClient, 'createPayment', async () => {
    throw new PaymentServiceConfigError('createPayment', 'PAYMENT_SERVICE_API_KEY is not configured')
  })

  await assert.rejects(
    registrationService.createRegistration(user.id, registrationInput()),
    (caught: { status?: number }) => caught.status === 503,
  )
  assertOneCleanup(calls)
})

test('payment-service request failure (422) -> 503 and pending registration removed', async () => {
  const calls = trackRollback()
  mockMethod(paymentServiceClient, 'createPayment', async () => {
    throw new PaymentServiceRequestError('createPayment', 'request rejected (HTTP 422)', 422)
  })

  await assert.rejects(
    registrationService.createRegistration(user.id, registrationInput()),
    (caught: { status?: number }) => caught.status === 503,
  )
  assertOneCleanup(calls)
})

test('payment-provider failure (502) -> 503 and pending registration removed', async () => {
  const calls = trackRollback()
  mockMethod(paymentServiceClient, 'createPayment', async () => {
    throw new PaymentServiceProviderError('createPayment', 'provider unavailable', 502)
  })

  await assert.rejects(
    registrationService.createRegistration(user.id, registrationInput()),
    (caught: { status?: number }) => caught.status === 503,
  )
  assertOneCleanup(calls)
})

test('FastAPI returns no payment URL -> not a successful paid registration', async () => {
  const calls = trackRollback()
  mockMethod(paymentServiceClient, 'createPayment', async () => ({
    order_id: 'order-no-url',
    payment_id: 'pay-no-url',
    payment_url: null,
  }))

  await assert.rejects(
    registrationService.createRegistration(user.id, registrationInput()),
    (caught: { status?: number }) => caught.status === 503,
  )
  assertOneCleanup(calls)
})

test('FastAPI success never marks the registration paid', async () => {
  mockPaidRegistrationFlow()
  mockMethod(paymentServiceClient, 'createPayment', async () => ({
    order_id: 'order-x',
    payment_id: 'pay-x',
    payment_url: 'https://epoint.example/checkout/order-x',
  }))
  mockMethod(prisma.registration, 'update', async () => ({}))

  const result = await registrationService.createRegistration(user.id, registrationInput())
  assert.equal(result.paymentStatus, 'pending')
})

// --- retry / no double registration ---------------------------------------

test('a payment failure does not leave a second registration behind', async () => {
  let registrationCreates = 0
  mockMethod(
    prisma,
    '$transaction',
    async (callback: (t: unknown) => unknown) =>
      callback({
        user: { findUniqueOrThrow: async () => user },
        event: { findFirst: async () => event },
        registration: {
          findUnique: async () => null,
          findMany: async () => [],
          create: async ({ data }: { data: Record<string, unknown> }) => {
            registrationCreates += 1
            return {
              ...data,
              id: REGISTRATION_ID,
              user,
              event,
              ticketTier: tier,
              checkedIn: false,
              checkedInAt: null,
              createdAt: new Date(),
              updatedAt: new Date(),
            }
          },
          delete: async () => ({ id: REGISTRATION_ID }),
        },
        ticketTier: { findFirst: async () => tier },
        ticketHolder: {
          count: async () => 0,
          create: async () => ({}),
          deleteMany: async () => ({ count: 1 }),
        },
        notification: {
          create: async () => ({ id: 'notif-paid' }),
          deleteMany: async () => ({ count: 1 }),
        },
      }),
  )
  mockMethod(paymentServiceClient, 'createPayment', async () => {
    throw new PaymentServiceUnavailableError('createPayment', 'down', 503)
  })

  await assert.rejects(
    registrationService.createRegistration(user.id, registrationInput()),
    (caught: { status?: number }) => caught.status === 503,
  )
  // Exactly one registration was ever created, and it was rolled back.
  assert.equal(registrationCreates, 1)
})
