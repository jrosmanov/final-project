import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { prisma } from '../lib/prisma'
import { PaymentServiceUnavailableError } from './payment-client.service'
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

const USER_ID = 'user-a'
const OTHER_USER_ID = 'user-b'
const REGISTRATION_ID = 'registration-a'
const ORDER_ID = '0f8fad5b-d9cb-469f-a165-70867728950e'

function registrationRow(overrides: Record<string, unknown> = {}) {
  return {
    id: REGISTRATION_ID,
    userId: USER_ID,
    status: 'approved',
    registrationType: 'guest',
    ...overrides,
  }
}

test('payment status is returned for a registration owned by the user', async () => {
  mockMethod(
    prisma.registration,
    'findFirst',
    async () => registrationRow(),
  )
  mockMethod(
    paymentStatusService,
    'refreshPaymentStatus',
    async () => ({
      registrationId: REGISTRATION_ID,
      paymentStatus: 'paid',
      paidAt: new Date('2026-03-01T00:00:00Z'),
      paidAmount: 49,
      providerTransactionId: 'te_123',
      updated: true,
      notApplicable: false,
    }),
  )

  const result = await registrationService.getPaymentStatus(USER_ID, REGISTRATION_ID)

  assert.equal(result.registrationId, REGISTRATION_ID)
  assert.equal(result.paymentStatus, 'paid')
  assert.equal(result.registrationStatus, 'approved')
  assert.equal(result.registrationType, 'guest')
  assert.equal(result.paidAmount, 49)
  assert.equal(result.paidAt?.toISOString(), '2026-03-01T00:00:00.000Z')
  assert.equal(result.updated, true)
})

test("another user's registration is treated as not found", async () => {
  mockMethod(prisma.registration, 'findFirst', async () => null)

  await assert.rejects(
    registrationService.getPaymentStatus(OTHER_USER_ID, REGISTRATION_ID),
    (error: { status?: number }) => error.status === 404,
  )
})

test('an unknown registration id is not found', async () => {
  mockMethod(prisma.registration, 'findFirst', async () => null)

  await assert.rejects(
    registrationService.getPaymentStatus(USER_ID, 'missing'),
    (error: { status?: number }) => error.status === 404,
  )
})

test('a free registration (no payment order) reports its state without erroring', async () => {
  mockMethod(
    prisma.registration,
    'findFirst',
    async () => registrationRow({ status: 'approved' }),
  )
  mockMethod(
    paymentStatusService,
    'refreshPaymentStatus',
    async () => ({
      registrationId: REGISTRATION_ID,
      paymentStatus: 'not_required',
      paidAt: null,
      paidAmount: 0,
      providerTransactionId: null,
      updated: false,
      notApplicable: true,
    }),
  )

  const result = await registrationService.getPaymentStatus(USER_ID, REGISTRATION_ID)

  assert.equal(result.paymentStatus, 'not_required')
  assert.equal(result.notApplicable, true)
})

test('a payment-service failure surfaces as a retryable 503 without internals', async () => {
  mockMethod(
    prisma.registration,
    'findFirst',
    async () => registrationRow(),
  )
  mockMethod(
    paymentStatusService,
    'refreshPaymentStatus',
    async () => {
      throw new PaymentServiceUnavailableError('getOrderStatus', 'payment service down', 503)
    },
  )

  await assert.rejects(
    registrationService.getPaymentStatus(USER_ID, REGISTRATION_ID),
    (error: { status?: number; message?: string }) => {
      assert.equal(error.status, 503)
      assert.match(error.message ?? '', /Ödəniş xidməti/)
      assert.ok(!(error.message ?? '').includes('payment service down'))
      return true
    },
  )
})

test('the endpoint refreshes from FastAPI using the payment order id', async () => {
  mockMethod(
    prisma.registration,
    'findFirst',
    async () => registrationRow(),
  )
  let refreshedId: string | undefined
  mockMethod(
    paymentStatusService,
    'refreshPaymentStatus',
    async (registrationId: string) => {
      refreshedId = registrationId as string
      return {
        registrationId,
        paymentStatus: 'pending',
        paidAt: null,
        paidAmount: 0,
        providerTransactionId: ORDER_ID,
        updated: false,
        notApplicable: false,
      }
    },
  )

  await registrationService.getPaymentStatus(USER_ID, REGISTRATION_ID)

  assert.equal(refreshedId, REGISTRATION_ID)
})