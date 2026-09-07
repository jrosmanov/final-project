import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import type { Company, PaymentStatus } from '@prisma/client'
import { toMyRegistration } from '../dto/registration.dto'
import { prisma } from '../lib/prisma'
import * as companyService from './company.service'
import { paymentServiceClient } from './payment-client.service'
import { paymentStatusService } from './payment-status.service'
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

const otherCompany = {
  id: 'company-b',
  name: 'Company B',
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

function registrationRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'registration-a',
    eventId: event.id,
    userId: user.id,
    ticketTierId: tier.id,
    registrationType: 'guest',
    status: 'pending',
    paymentStatus: 'not_required' as PaymentStatus,
    paidAmount: 0,
    paymentOrderId: null,
    paymentUrl: null,
    providerTransactionId: null,
    paidAt: null,
    ticketCode: 'EVENT-A-001',
    qrToken: 'qr-token',
    email: null,
    companyName: 'User Company',
    jobRole: 'Founder',
    checkedIn: false,
    checkedInAt: null,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
    event,
    user,
    ticketTier: tier,
    ...overrides,
  }
}

/** tx supplied to every mocked $transaction in this file. */
function makeTx(
  row: ReturnType<typeof registrationRow>,
  track: {
    updateData?: Record<string, unknown>
    deleteCalls?: { count: number }
    roleUpdate?: unknown
    notifications?: Array<Record<string, unknown>>
  } = {},
) {
  const t = {
    updateData: track.updateData,
    deleteCalls: track.deleteCalls ?? { count: 0 },
    roleUpdate: track.roleUpdate,
    notifications: track.notifications ?? [],
    tx: {
      registration: {
        update: async ({ data }: { data: Record<string, unknown> }) => {
          t.updateData = data
          return { ...row, ...data }
        },
        delete: async () => {
          t.deleteCalls.count += 1
          return row
        },
        count: async () => 0,
      },
      ticketHolder: { deleteMany: async () => ({ count: 1 }) },
      stand: { updateMany: async () => ({ count: 0 }) },
      personalStand: { updateMany: async () => ({ count: 0 }) },
      user: {
        update: async ({ data }: { data: unknown }) => {
          t.roleUpdate = data
          return user
        },
      },
      notification: {
        create: async ({ data }: { data: Record<string, unknown> }) => {
          t.notifications.push(data)
          return { id: 'n1' }
        },
      },
    },
  }
  return t
}

function mockTransaction(t: ReturnType<typeof makeTx>) {
  mockMethod(prisma, '$transaction', async (cb: (tx: unknown) => unknown) =>
    cb(t.tx),
  )
}

// ---------------------------------------------------------------------------
// Paid participant approval
// ---------------------------------------------------------------------------

test('paid participant creation keeps the registration pending (no auto-approval)', async () => {
  let createdData: Record<string, unknown> | undefined
  mockMethod(
    prisma,
    '$transaction',
    async (cb: (tx: unknown) => unknown) =>
      cb({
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
        ticketHolder: { count: async () => 0, create: async () => ({}) },
        notification: { create: async () => ({ id: 'n1' }) },
      }),
  )
  mockMethod(paymentServiceClient, 'createPayment', async () => ({
    order_id: 'order-1',
    payment_id: 'pay-1',
    payment_url: 'https://epoint.example/checkout/1',
  }))
  mockMethod(prisma.registration, 'update', async () => ({}))

  const result = await registrationService.createRegistration(user.id, {
    eventId: event.id,
    ticketTypeId: tier.id,
    registrationType: 'participant',
    email: 'real.user@example.com',
    company: '',
    jobRole: 'Developer',
  })

  assert.equal(createdData?.status, 'pending')
  assert.equal(createdData?.paymentStatus, 'pending')
  assert.equal(result.status, 'payment-pending')
  assert.equal(result.ticketActive, false)
})

test('organizer approving a paid participant makes the ticket eligible', async () => {
  const row = registrationRow({
    registrationType: 'participant',
    status: 'pending',
    paymentStatus: 'paid',
    paidAmount: 49,
  })
  mockMethod(prisma.registration, 'findFirst', async () => row)
  const track: Record<string, unknown> = {}
  const t = makeTx(row)
  t.tx.registration.update = async ({ data }: { data: Record<string, unknown> }) => {
    track.data = data
    return { ...row, status: 'approved' }
  }
  t.tx.registration.count = async () => 1
  mockTransaction(t)

  const result = await companyService.reviewApplication(company, row.id, {
    status: 'approved',
  })

  assert.deepEqual(track.data, { status: 'approved' })
  assert.equal(result.status, 'approved')
  assert.equal(result.paymentStatus, 'paid')
  const ticket = toMyRegistration({ ...row, status: 'approved' } as never)
  assert.equal(ticket.ticketActive, true)
  assert.equal(ticket.qrToken, row.qrToken)
})

test('unauthorized organizer cannot approve another company registration', async () => {
  mockMethod(prisma.registration, 'findFirst', async () => null)

  await assert.rejects(
    companyService.reviewApplication(otherCompany, 'registration-a', {
      status: 'approved',
    }),
    (error: { status?: number }) => error.status === 404,
  )
})

// ---------------------------------------------------------------------------
// Paid guest
// ---------------------------------------------------------------------------

test('paid guest registration is automatically approved (guest rule preserved)', async () => {
  let createdData: Record<string, unknown> | undefined
  mockMethod(
    prisma,
    '$transaction',
    async (cb: (tx: unknown) => unknown) =>
      cb({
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
        ticketHolder: { count: async () => 0, create: async () => ({}) },
        notification: { create: async () => ({ id: 'n1' }) },
      }),
  )
  mockMethod(paymentServiceClient, 'createPayment', async () => ({
    order_id: 'order-1',
    payment_id: 'pay-1',
    payment_url: 'https://epoint.example/checkout/1',
  }))
  mockMethod(prisma.registration, 'update', async () => ({}))

  await registrationService.createRegistration(user.id, {
    eventId: event.id,
    ticketTypeId: tier.id,
    registrationType: 'guest',
    email: 'real.user@example.com',
    company: '',
    jobRole: '',
  })

  assert.equal(createdData?.status, 'approved')
  assert.equal(createdData?.paymentStatus, 'pending')

  // Once the payment becomes paid the guest ticket is immediately usable.
  const ticket = toMyRegistration(
    registrationRow({
      registrationType: 'guest',
      status: 'approved',
      paymentStatus: 'paid',
      paidAmount: 49,
    }) as never,
  )
  assert.equal(ticket.ticketActive, true)
  assert.equal(ticket.qrToken, 'qr-token')
})

// ---------------------------------------------------------------------------
// Decline of a paid registration
// ---------------------------------------------------------------------------

test('declining a paid registration keeps it preserved and paid (no delete, no refund mark)', async () => {
  const row = registrationRow({
    registrationType: 'participant',
    status: 'approved',
    paymentStatus: 'paid',
    paidAmount: 49,
  })
  mockMethod(prisma.registration, 'findFirst', async () => row)
  const t = makeTx(row)
  t.tx.personalStand.updateMany = async () => ({ count: 1 })
  mockTransaction(t)

  const result = await companyService.reviewApplication(company, row.id, {
    status: 'declined',
  })

  // The registration record itself is never deleted.
  assert.equal(t.deleteCalls.count, 0)
  // Only the registration status changes; paymentStatus is NOT touched.
  assert.deepEqual(t.updateData, { status: 'declined' })
  assert.equal(result.status, 'declined')
  assert.equal(result.paymentStatus, 'paid')

  const ticket = toMyRegistration({ ...row, status: 'declined' } as never)
  assert.equal(ticket.ticketActive, false)

  // The decline notification mentions the manual refund.
  assert.equal(t.notifications.length, 1)
  assert.match(
    t.notifications[0].message as string,
    /Qaytarılacaq|geri qaytarılacaq/i,
  )
})

test('a later REFUNDED status transitions a declined paid registration to refunded', async () => {
  const row = registrationRow({
    registrationType: 'participant',
    status: 'declined',
    paymentStatus: 'paid',
    paidAmount: 49,
  })
  mockMethod(prisma.registration, 'findUnique', async () => row)
  let updateWhere: Record<string, unknown> | undefined
  mockMethod(
    prisma.registration,
    'updateMany',
    async ({ where }: { where: Record<string, unknown> }) => {
      updateWhere = where
      return { count: 1 }
    },
  )

  const result = await paymentStatusService.applyPaymentStatus(row.id, {
    paymentStatus: 'refunded',
  })

  assert.equal(result.paymentStatus, 'refunded')
  assert.deepEqual(updateWhere, {
    id: row.id,
    paymentStatus: 'paid',
  })
  // The registration status is left to the workflow layer (declined).
})

// ---------------------------------------------------------------------------
// Cancellation
// ---------------------------------------------------------------------------

test('free registration cancellation keeps deleting the registration', async () => {
  const row = registrationRow({ paymentStatus: 'not_required' })
  mockMethod(prisma.registration, 'findFirst', async () => row)
  const t = makeTx(row)
  mockTransaction(t)

  await registrationService.cancelRegistration(user.id, row.id)

  assert.equal(t.deleteCalls.count, 1)
  assert.equal(t.updateData, undefined)
})

test('cancellation of a pending payment deletes without refunding', async () => {
  const row = registrationRow({
    registrationType: 'participant',
    paymentStatus: 'pending',
  })
  mockMethod(prisma.registration, 'findFirst', async () => row)
  const t = makeTx(row)
  mockTransaction(t)

  await registrationService.cancelRegistration(user.id, row.id)

  assert.equal(t.deleteCalls.count, 1)
  assert.equal(t.updateData, undefined)
})

test('cancellation of a failed payment deletes without refunding', async () => {
  const row = registrationRow({
    paymentStatus: 'failed',
  })
  mockMethod(prisma.registration, 'findFirst', async () => row)
  const t = makeTx(row)
  mockTransaction(t)

  await registrationService.cancelRegistration(user.id, row.id)

  assert.equal(t.deleteCalls.count, 1)
  assert.equal(t.updateData, undefined)
})

test('cancellation of a paid registration preserves the record (soft decline)', async () => {
  const row = registrationRow({
    registrationType: 'participant',
    status: 'approved',
    paymentStatus: 'paid',
    paidAmount: 49,
  })
  mockMethod(prisma.registration, 'findFirst', async () => row)
  const t = makeTx(row)
  mockTransaction(t)

  await registrationService.cancelRegistration(user.id, row.id)

  assert.equal(t.deleteCalls.count, 0)
  assert.deepEqual(t.updateData, { status: 'declined' })
})

test('cancellation of an already-refunded registration does not refund again', async () => {
  const row = registrationRow({
    paymentStatus: 'refunded',
  })
  mockMethod(prisma.registration, 'findFirst', async () => row)
  const t = makeTx(row)
  mockTransaction(t)

  await registrationService.cancelRegistration(user.id, row.id)

  assert.equal(t.deleteCalls.count, 0)
  assert.deepEqual(t.updateData, { status: 'declined' })
})

// ---------------------------------------------------------------------------
// Payment-state safety (shared engine)
// ---------------------------------------------------------------------------

test('paid registrations cannot be downgraded by stale pending/failed info', async () => {
  const row = registrationRow({ status: 'approved', paymentStatus: 'paid', paidAmount: 49 })
  mockMethod(prisma.registration, 'findUnique', async () => row)
  let updateCalls = 0
  mockMethod(prisma.registration, 'updateMany', async () => {
    updateCalls += 1
    return { count: 1 }
  })

  const pending = await paymentStatusService.applyPaymentStatus(row.id, {
    paymentStatus: 'pending',
  })
  const failed = await paymentStatusService.applyPaymentStatus(row.id, {
    paymentStatus: 'failed',
  })

  assert.equal(pending.paymentStatus, 'paid')
  assert.equal(pending.updated, false)
  assert.equal(failed.paymentStatus, 'paid')
  assert.equal(failed.updated, false)
  assert.equal(updateCalls, 0)
})

test('refunded registrations remain refunded (never back to paid)', async () => {
  const row = registrationRow({ status: 'declined', paymentStatus: 'refunded' })
  mockMethod(prisma.registration, 'findUnique', async () => row)
  let updateCalls = 0
  mockMethod(prisma.registration, 'updateMany', async () => {
    updateCalls += 1
    return { count: 1 }
  })

  const result = await paymentStatusService.applyPaymentStatus(row.id, {
    paymentStatus: 'paid',
  })

  assert.equal(result.paymentStatus, 'refunded')
  assert.equal(result.updated, false)
  assert.equal(updateCalls, 0)
})

test('duplicate paid refresh (idempotent webhook re-delivery) is a no-op', async () => {
  const row = registrationRow({ status: 'approved', paymentStatus: 'paid', paidAmount: 49 })
  mockMethod(prisma.registration, 'findUnique', async () => row)
  let updateCalls = 0
  mockMethod(prisma.registration, 'updateMany', async () => {
    updateCalls += 1
    return { count: 1 }
  })

  const first = await paymentStatusService.applyPaymentStatus(row.id, {
    paymentStatus: 'paid',
    paidAmount: 49,
  })
  const second = await paymentStatusService.applyPaymentStatus(row.id, {
    paymentStatus: 'paid',
    paidAmount: 49,
  })

  assert.equal(first.updated, false)
  assert.equal(second.updated, false)
  assert.equal(updateCalls, 0)
})

// ---------------------------------------------------------------------------
// Failed / refunded payments never present an active ticket/QR
// ---------------------------------------------------------------------------

test('pending, failed and refunded payments never expose an active ticket/QR', () => {
  for (const paymentStatus of ['pending', 'failed', 'refunded'] as const) {
    const ticket = toMyRegistration(
      registrationRow({
        registrationType: 'guest',
        status: 'approved',
        paymentStatus,
        paidAmount: 49,
      }) as never,
    )
    assert.equal(ticket.ticketActive, false, paymentStatus)
    assert.equal(ticket.qrToken, '', paymentStatus)
    assert.equal(ticket.ticketCode, '', paymentStatus)
  }

  // Sanity: the same approved row with a paid/not_required payment stays active.
  const paid = toMyRegistration(
    registrationRow({
      registrationType: 'guest',
      status: 'approved',
      paymentStatus: 'paid',
      paidAmount: 49,
    }) as never,
  )
  assert.equal(paid.ticketActive, true)
  assert.equal(paid.qrToken, 'qr-token')
})
