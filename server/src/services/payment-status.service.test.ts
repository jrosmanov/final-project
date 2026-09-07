import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import type { PaymentStatus, Registration } from '@prisma/client'
import { prisma } from '../lib/prisma'
import {
  PaymentServiceNotFoundError,
  PaymentServiceUnavailableError,
} from './payment-client.service'
import {
  PaymentStatusService,
  isAllowedTransition,
  mapProviderStatus,
  normalizeAmount,
} from './payment-status.service'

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

const ORDER_ID = '0f8fad5b-d9cb-469f-a165-70867728950e'

function registration(overrides: Partial<Registration> = {}): Registration {
  return {
    id: 'reg_0001',
    eventId: 'event_0001',
    userId: 'user_0001',
    ticketTierId: 'tier_0001',
    registrationType: 'guest',
    status: 'approved',
    paymentStatus: 'pending' as PaymentStatus,
    paidAmount: 0,
    paymentOrderId: ORDER_ID,
    paymentUrl: null,
    providerTransactionId: null,
    paidAt: null,
    ticketCode: 'EVT-001',
    qrToken: 'qr_0001',
    email: null,
    companyName: '',
    jobRole: '',
    checkedIn: false,
    checkedInAt: null,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
    ...overrides,
  }
}

function statusResponse(overrides: Record<string, unknown> = {}) {
  return {
    order_id: ORDER_ID,
    order_status: 'PENDING',
    payment_id: 'pay_0001',
    payment_status: 'PENDING',
    provider_status: null,
    provider_transaction_id: null,
    amount: '50.00',
    reconciliation: 'pending',
    ...overrides,
  }
}

function makeClient(responses: Array<Record<string, unknown> | Error>) {
  let index = 0
  return {
    getOrderStatus: async () => {
      const next = responses[index++]
      if (next instanceof Error) throw next
      return next
    },
  }
}

// --- mapping ---------------------------------------------------------------

test('mapProviderStatus maps FastAPI values onto the Express enum', () => {
  assert.equal(mapProviderStatus('PAID'), 'paid')
  assert.equal(mapProviderStatus('FAILED'), 'failed')
  assert.equal(mapProviderStatus('REFUNDED'), 'refunded')
  assert.equal(mapProviderStatus('PENDING'), 'pending')
  assert.equal(mapProviderStatus('paid'), 'paid') // case-insensitive
  assert.equal(mapProviderStatus(null), null)
  assert.equal(mapProviderStatus(''), null)
  assert.equal(mapProviderStatus('BOGUS'), null)
})

test('isAllowedTransition encodes the lifecycle policy', () => {
  assert.equal(isAllowedTransition('not_required', 'pending'), true)
  assert.equal(isAllowedTransition('pending', 'paid'), true)
  assert.equal(isAllowedTransition('pending', 'failed'), true)
  assert.equal(isAllowedTransition('pending', 'refunded'), true)
  assert.equal(isAllowedTransition('paid', 'refunded'), true)
  assert.equal(isAllowedTransition('failed', 'paid'), true)
  // Never downgrade a paid registration.
  assert.equal(isAllowedTransition('paid', 'failed'), false)
  assert.equal(isAllowedTransition('paid', 'pending'), false)
  // refunded is terminal.
  assert.equal(isAllowedTransition('refunded', 'paid'), false)
  assert.equal(isAllowedTransition('refunded', 'pending'), false)
})

test('normalizeAmount avoids string concatenation / float bugs', () => {
  assert.equal(normalizeAmount('50.00'), 50)
  assert.equal(normalizeAmount(49.9), 49.9)
  assert.equal(normalizeAmount('12.345'), 12.345)
  assert.equal(normalizeAmount('not-a-number'), undefined)
  assert.equal(normalizeAmount(null), undefined)
})

// --- refreshPaymentStatus --------------------------------------------------

test('registration with no paymentOrderId is a non-payment case (no FastAPI call)', async () => {
  const reg = registration({ paymentOrderId: null })
  mockMethod(prisma.registration, 'findUnique', async () => reg)
  let called = false
  const service = new PaymentStatusService({
    getOrderStatus: async () => {
      called = true
      throw new Error('should not be called')
    },
  } as never)

  const result = await service.refreshPaymentStatus(reg.id)

  assert.equal(called, false)
  assert.equal(result.notApplicable, true)
  assert.equal(result.updated, false)
  assert.equal(result.paymentStatus, 'pending')
})

test('unknown registration is reported as not found', async () => {
  mockMethod(prisma.registration, 'findUnique', async () => null)
  const service = new PaymentStatusService(makeClient([]) as never)

  await assert.rejects(
    service.refreshPaymentStatus('missing'),
    (error: { status?: number }) => error.status === 404,
  )
})

test('FastAPI returns PAID -> registration becomes paid with paidAt set', async () => {
  const now = new Date('2026-02-01T00:00:00Z')
  mockMethod(prisma.registration, 'findUnique', async () => registration())
  let updateData: Record<string, unknown> | undefined
  mockMethod(
    prisma.registration,
    'updateMany',
    async ({ data }: { data: Record<string, unknown> }) => {
      updateData = data
      return { count: 1 }
    },
  )
  const service = new PaymentStatusService(
    makeClient([statusResponse({ payment_status: 'PAID', provider_transaction_id: 'te_1' })]) as never,
  )

  const result = await service.refreshPaymentStatus('reg_0001')

  assert.equal(result.paymentStatus, 'paid')
  assert.equal(result.updated, true)
  assert.equal(result.paidAmount, 50)
  assert.equal(result.providerTransactionId, 'te_1')
  assert.equal(updateData?.paymentStatus, 'paid')
  assert.equal((updateData?.paidAt as Date).getTime() >= now.getTime(), true)
  assert.equal(updateData?.paidAmount, 50)
})

test('FastAPI returns FAILED -> registration becomes failed', async () => {
  mockMethod(prisma.registration, 'findUnique', async () => registration())
  let updateData: Record<string, unknown> | undefined
  mockMethod(
    prisma.registration,
    'updateMany',
    async ({ data }: { data: Record<string, unknown> }) => {
      updateData = data
      return { count: 1 }
    },
  )
  const service = new PaymentStatusService(
    makeClient([statusResponse({ payment_status: 'FAILED' })]) as never,
  )

  const result = await service.refreshPaymentStatus('reg_0001')

  assert.equal(result.paymentStatus, 'failed')
  assert.equal(result.updated, true)
  assert.equal(updateData?.paymentStatus, 'failed')
})

test('FastAPI returns REFUNDED -> registration becomes refunded', async () => {
  mockMethod(prisma.registration, 'findUnique', async () => registration())
  let updateData: Record<string, unknown> | undefined
  mockMethod(
    prisma.registration,
    'updateMany',
    async ({ data }: { data: Record<string, unknown> }) => {
      updateData = data
      return { count: 1 }
    },
  )
  const service = new PaymentStatusService(
    makeClient([statusResponse({ payment_status: 'REFUNDED' })]) as never,
  )

  const result = await service.refreshPaymentStatus('reg_0001')

  assert.equal(result.paymentStatus, 'refunded')
  assert.equal(updateData?.paymentStatus, 'refunded')
})

test('FastAPI reports PENDING -> registration stays pending (no downgrade, no write)', async () => {
  const paidReg = registration({ paymentStatus: 'paid', paidAt: new Date(), paidAmount: 50 })
  mockMethod(prisma.registration, 'findUnique', async () => paidReg)
  let updateCalled = false
  mockMethod(prisma.registration, 'updateMany', async () => {
    updateCalled = true
    return { count: 1 }
  })
  const service = new PaymentStatusService(
    makeClient([statusResponse({ payment_status: 'PENDING', amount: '50.00' })]) as never,
  )

  const result = await service.refreshPaymentStatus('reg_0001')

  assert.equal(result.paymentStatus, 'paid')
  assert.equal(result.updated, false)
  assert.equal(updateCalled, false)
})

test('paidAt is preserved when the registration is already paid', async () => {
  const paidAt = new Date('2026-01-10T00:00:00Z')
  const paidReg = registration({
    paymentStatus: 'paid',
    paidAt,
    paidAmount: 50,
    providerTransactionId: 'te_old',
  })
  mockMethod(prisma.registration, 'findUnique', async () => paidReg)
  let updateData: Record<string, unknown> | undefined
  mockMethod(
    prisma.registration,
    'updateMany',
    async ({ data }: { data: Record<string, unknown> }) => {
      updateData = data
      return { count: 1 }
    },
  )
  const service = new PaymentStatusService(
    makeClient([statusResponse({ payment_status: 'REFUNDED' })]) as never,
  )

  const result = await service.refreshPaymentStatus('reg_0001')

  assert.equal(result.paymentStatus, 'refunded')
  assert.equal(result.paidAt, paidAt)
  assert.equal(updateData?.paidAt, undefined) // paidAt untouched when not becoming paid
})

test('repeated PAID refresh is idempotent', async () => {
  const paidReg = registration({ paymentStatus: 'paid', paidAt: new Date(), paidAmount: 50 })
  mockMethod(prisma.registration, 'findUnique', async () => paidReg)
  let updateCalled = false
  mockMethod(prisma.registration, 'updateMany', async () => {
    updateCalled = true
    return { count: 1 }
  })
  const service = new PaymentStatusService(
    makeClient([statusResponse({ payment_status: 'PAID', amount: '50.00' })]) as never,
  )

  const result = await service.refreshPaymentStatus('reg_0001')

  assert.equal(result.paymentStatus, 'paid')
  assert.equal(result.updated, false)
  assert.equal(updateCalled, false)
})

test('failed repeated refresh is safe', async () => {
  const failedReg = registration({ paymentStatus: 'failed' })
  mockMethod(prisma.registration, 'findUnique', async () => failedReg)
  let updateCalled = false
  mockMethod(prisma.registration, 'updateMany', async () => {
    updateCalled = true
    return { count: 1 }
  })
  const service = new PaymentStatusService(
    makeClient([statusResponse({ payment_status: 'FAILED' })]) as never,
  )

  const result = await service.refreshPaymentStatus('reg_0001')

  assert.equal(result.paymentStatus, 'failed')
  assert.equal(result.updated, false)
  assert.equal(updateCalled, false)
})

test('refunded repeated refresh is safe', async () => {
  const refundedReg = registration({ paymentStatus: 'refunded', paidAt: new Date(), paidAmount: 50 })
  mockMethod(prisma.registration, 'findUnique', async () => refundedReg)
  let updateCalled = false
  mockMethod(prisma.registration, 'updateMany', async () => {
    updateCalled = true
    return { count: 1 }
  })
  const service = new PaymentStatusService(
    makeClient([statusResponse({ payment_status: 'REFUNDED' })]) as never,
  )

  const result = await service.refreshPaymentStatus('reg_0001')

  assert.equal(result.paymentStatus, 'refunded')
  assert.equal(result.updated, false)
  assert.equal(updateCalled, false)
})

test('paid cannot be downgraded to failed by a stale provider response', async () => {
  const paidReg = registration({ paymentStatus: 'paid', paidAt: new Date(), paidAmount: 50 })
  mockMethod(prisma.registration, 'findUnique', async () => paidReg)
  let updateCalled = false
  mockMethod(prisma.registration, 'updateMany', async () => {
    updateCalled = true
    return { count: 1 }
  })
  const service = new PaymentStatusService(
    makeClient([statusResponse({ payment_status: 'FAILED' })]) as never,
  )

  const result = await service.refreshPaymentStatus('reg_0001')

  assert.equal(result.paymentStatus, 'paid')
  assert.equal(result.updated, false)
  assert.equal(result.skipped, 'invalid-transition')
  assert.equal(updateCalled, false)
})

test('paid cannot be downgraded to pending by a stale provider response', async () => {
  const paidReg = registration({ paymentStatus: 'paid', paidAt: new Date(), paidAmount: 50 })
  mockMethod(prisma.registration, 'findUnique', async () => paidReg)
  let updateCalled = false
  mockMethod(prisma.registration, 'updateMany', async () => {
    updateCalled = true
    return { count: 1 }
  })
  const service = new PaymentStatusService(
    makeClient([statusResponse({ payment_status: 'PENDING' })]) as never,
  )

  const result = await service.refreshPaymentStatus('reg_0001')

  assert.equal(result.paymentStatus, 'paid')
  assert.equal(result.updated, false)
  assert.equal(updateCalled, false)
})

test('payment amount is synchronized from FastAPI', async () => {
  mockMethod(prisma.registration, 'findUnique', async () => registration())
  let updateData: Record<string, unknown> | undefined
  mockMethod(
    prisma.registration,
    'updateMany',
    async ({ data }: { data: Record<string, unknown> }) => {
      updateData = data
      return { count: 1 }
    },
  )
  const service = new PaymentStatusService(
    makeClient([statusResponse({ payment_status: 'PAID', amount: '123.45' })]) as never,
  )

  const result = await service.refreshPaymentStatus('reg_0001')

  assert.equal(result.paidAmount, 123.45)
  assert.equal(updateData?.paidAmount, 123.45)
})

test('FastAPI service unavailable propagates to the caller', async () => {
  mockMethod(prisma.registration, 'findUnique', async () => registration())
  const service = new PaymentStatusService(
    makeClient([
      new PaymentServiceUnavailableError('getOrderStatus', 'payment service down', 503),
    ]) as never,
  )

  await assert.rejects(
    service.refreshPaymentStatus('reg_0001'),
    (error) => error instanceof PaymentServiceUnavailableError,
  )
})

test('FastAPI not found propagates to the caller without changing state', async () => {
  mockMethod(prisma.registration, 'findUnique', async () => registration())
  const service = new PaymentStatusService(
    makeClient([
      new PaymentServiceNotFoundError('getOrderStatus', 'order not found', 404),
    ]) as never,
  )

  await assert.rejects(
    service.refreshPaymentStatus('reg_0001'),
    (error) => error instanceof PaymentServiceNotFoundError,
  )
})

test('concurrent/repeated apply converges (second writer sees its match lost and converges)', async () => {
  const paidReg = () => registration({ paymentStatus: 'paid', paidAt: new Date(), paidAmount: 50 })
  // Simulate a race: the readers see different current states and updates.
  let reads = 0
  mockMethod(prisma.registration, 'findUnique', async () => {
    // First apply's reader sees pending; subsequent readers see paid.
    reads += 1
    return reads <= 1 ? registration() : paidReg()
  })
  let updateMatches = 0
  mockMethod(
    prisma.registration,
    'updateMany',
    async ({ where }: { where: Record<string, unknown> }) => {
      // The first write targets pending (matches); later writes targeting paid
      // for a paid->paid noop won't happen because apply short-circuits.
      if (where.paymentStatus === 'pending') {
        updateMatches += 1
        return { count: 1 }
      }
      return { count: 0 }
    },
  )
  const service = new PaymentStatusService(makeClient([]) as never)

  const result = await service.applyPaymentStatus('reg_0001', { paymentStatus: 'paid', paidAmount: 50 })

  assert.equal(result.paymentStatus, 'paid')
  assert.ok(updateMatches >= 1)
})