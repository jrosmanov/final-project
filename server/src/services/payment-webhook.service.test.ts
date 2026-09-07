import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import type { PaymentStatus, Registration } from '@prisma/client'
import { handlePaymentWebhook } from '../controllers/payment.controller'
import { env } from '../config/env'
import { prisma } from '../lib/prisma'
import { computeWebhookSignature, verifyWebhookSignature } from '../lib/webhook-signature'
import { PaymentWebhookService } from './payment-webhook.service'

const restores: Array<() => void> = []

function mockMethod(target: object, key: string, implementation: unknown) {
  const record = target as Record<string, unknown>
  const original = record[key]
  record[key] = implementation
  restores.push(() => {
    record[key] = original
  })
}

function mockPrismaRegistration(reg: Registration | null) {
  mockMethod(prisma.registration, 'findUnique', async () => reg)
}

afterEach(() => {
  while (restores.length) restores.pop()?.()
})

const SECRET = 'test-webhook-secret'
const ORDER_ID = '0f8fad5b-d9cb-469f-a165-70867728950e'
const EVENT_ID = 'evt-0001'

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

function validPayload(overrides: Record<string, unknown> = {}) {
  return {
    event_id: EVENT_ID,
    event_type: 'payment.status_changed',
    order_id: ORDER_ID,
    payment_id: 'pay_0001',
    status: 'PAID',
    amount: '50.00',
    provider_transaction_id: 'te_123',
    ...overrides,
  }
}

// --- signature primitives --------------------------------------------------

test('verifyWebhookSignature computes a valid HMAC-SHA256 over the raw body', () => {
  const raw = Buffer.from(JSON.stringify(validPayload()))
  const sig = computeWebhookSignature(raw, SECRET)
  assert.match(sig, /^[0-9a-f]{64}$/)
  assert.equal(verifyWebhookSignature(raw, sig, SECRET), true)
})

test('verifyWebhookSignature is computed over raw bytes, not re-serialized JSON', () => {
  const body = `{"status": "PAID", "amount": "50.00"}` // note the spaces
  const sig = computeWebhookSignature(Buffer.from(body), SECRET)
  // Re-serialized (pretty) JSON would differ -> different signature.
  const reserialized = JSON.stringify(JSON.parse(body))
  assert.notEqual(computeWebhookSignature(Buffer.from(body), SECRET), computeWebhookSignature(Buffer.from(reserialized), SECRET))
  assert.equal(verifyWebhookSignature(Buffer.from(body), sig, SECRET), true)
})

test('verifyWebhookSignature rejects missing / invalid / malformed signatures', () => {
  const raw = Buffer.from(JSON.stringify(validPayload()))
  assert.equal(verifyWebhookSignature(raw, undefined, SECRET), false)
  assert.equal(verifyWebhookSignature(raw, '', SECRET), false)
  assert.equal(verifyWebhookSignature(raw, 'not-hex', SECRET), false)
  assert.equal(verifyWebhookSignature(raw, 'abc123', SECRET), false)
  assert.equal(verifyWebhookSignature(raw, computeWebhookSignature(raw, 'wrong-secret'), SECRET), false)
  // Missing secret never verifies (safe failure).
  assert.equal(verifyWebhookSignature(raw, computeWebhookSignature(raw, SECRET), ''), false)
})

// --- controller-level webhook behavior -------------------------------------

interface FakeResponse {
  statusCode: number
  body: unknown
}

function invokeController(req: Partial<Record<string, unknown>>): Promise<FakeResponse> {
  const fakeRes: FakeResponse = { statusCode: 200, body: undefined }
  return handlePaymentWebhook(req as never, {
    status: (code: number) => {
      fakeRes.statusCode = code
      return fakeRes
    },
    json: (body: unknown) => {
      fakeRes.body = body
      return fakeRes
    },
  } as never).then(() => fakeRes)
}

async function expectHttpStatus(promise: Promise<unknown>, status: number) {
  try {
    await promise
    assert.fail('expected an HTTP error to be thrown')
  } catch (error) {
    assert.equal((error as { status?: number }).status, status)
  }
}

async function sendWebhook(
  opts: {
    raw?: Buffer
    signature?: string
    payload?: Record<string, unknown>
    secret?: string
  } = {},
): Promise<FakeResponse> {
  const raw = opts.raw ?? Buffer.from(JSON.stringify(opts.payload ?? validPayload()))
  const signature =
    opts.signature ?? computeWebhookSignature(raw, opts.secret ?? SECRET)
  const secret = opts.secret ?? SECRET
  const savedSecret = env.paymentWebhookSecret
  env.paymentWebhookSecret = secret
  try {
    return await invokeController({
      body: raw,
      header: () => signature,
    })
  } finally {
    env.paymentWebhookSecret = savedSecret
  }
}

test('missing signature header -> 401', async () => {
  const raw = Buffer.from(JSON.stringify(validPayload()))
  await expectHttpStatus(
    invokeController({ body: raw, header: () => undefined }),
    401,
  )
})

test('invalid signature -> 401 (before business processing)', async () => {
  const raw = Buffer.from(JSON.stringify(validPayload()))
  await expectHttpStatus(
    invokeController({ body: raw, header: () => computeWebhookSignature(raw, 'wrong') }),
    401,
  )
})

test('malformed signature -> 401', async () => {
  const raw = Buffer.from(JSON.stringify(validPayload()))
  await expectHttpStatus(
    invokeController({ body: raw, header: () => 'not-a-valid-signature' }),
    401,
  )
})

test('wrong secret -> 401', async () => {
  await expectHttpStatus(sendWebhook({ secret: 'server-secret', signature: computeWebhookSignature(Buffer.from(JSON.stringify(validPayload())), 'sender-secret') }), 401)
})

test('missing webhook secret configuration fails safely (500, not bearing an auth error)', async () => {
  const raw = Buffer.from(JSON.stringify(validPayload()))
  const sig = computeWebhookSignature(raw, SECRET)
  const saved = env.paymentWebhookSecret
  env.paymentWebhookSecret = ''
  try {
    await expectHttpStatus(
      invokeController({ body: raw, header: () => sig }),
      500,
    )
  } finally {
    env.paymentWebhookSecret = saved
  }
})

test('malformed JSON -> 400', async () => {
  await expectHttpStatus(
    sendWebhook({ raw: Buffer.from('{not valid json') }),
    400,
  )
})

test('invalid payload (missing fields) -> 400', async () => {
  await expectHttpStatus(
    sendWebhook({ payload: { event_id: EVENT_ID } }),
    400,
  )
})

test('webhook does not require a user JWT: a signed request with no Authorization header succeeds', async () => {
  mockPrismaRegistration(registration({ paymentStatus: 'pending' }))
  mockMethod(prisma.paymentWebhookEvent, 'create', async () => ({ id: '1' }))
  mockMethod(prisma.paymentWebhookEvent, 'update', async () => ({ id: '1' }))
  mockMethod(prisma.registration, 'updateMany', async () => ({ count: 1 }))

  const raw = Buffer.from(JSON.stringify(validPayload()))
  const sig = computeWebhookSignature(raw, SECRET)
  const saved = env.paymentWebhookSecret
  env.paymentWebhookSecret = SECRET
  try {
    // No authorization header at all — the only auth is the HMAC signature.
    const result = await invokeController({ body: raw, header: () => sig })

    assert.equal(result.statusCode, 200)
    assert.equal((result.body as { handled: boolean }).handled, true)
  } finally {
    env.paymentWebhookSecret = saved
  }
})

// --- webhook business processing ------------------------------------------

test('valid PAID event synchronizes the registration to paid', async () => {
  mockPrismaRegistration(registration())
  mockMethod(prisma.paymentWebhookEvent, 'create', async () => ({ id: '1' }))
  let updateData: Record<string, unknown> | undefined
  mockMethod(prisma.registration, 'updateMany', async ({ data }: { data: Record<string, unknown> }) => {
    updateData = data
    return { count: 1 }
  })
  let processedWith: unknown
  mockMethod(prisma.paymentWebhookEvent, 'update', async (args: { data: unknown }) => {
    processedWith = args.data
    return { id: '1' }
  })

  const result = await sendWebhook()

  assert.equal(result.statusCode, 200)
  const body = result.body as { handled: boolean; result: { paymentStatus: string; paidAmount: number } }
  assert.equal(body.handled, true)
  assert.equal(body.result.paymentStatus, 'paid')
  assert.equal(body.result.paidAmount, 50)
  assert.equal(updateData?.paymentStatus, 'paid')
  assert.equal(updateData?.paidAmount, 50)
  assert.ok((processedWith as { processedAt: Date }).processedAt)
})

test('valid FAILED event synchronizes the registration to failed', async () => {
  mockPrismaRegistration(registration())
  mockMethod(prisma.paymentWebhookEvent, 'create', async () => ({ id: '1' }))
  let updateData: Record<string, unknown> | undefined
  mockMethod(prisma.registration, 'updateMany', async ({ data }: { data: Record<string, unknown> }) => {
    updateData = data
    return { count: 1 }
  })
  mockMethod(prisma.paymentWebhookEvent, 'update', async () => ({ id: '1' }))

  const result = await sendWebhook({ payload: validPayload({ status: 'FAILED' }) })

  assert.equal(result.statusCode, 200)
  assert.equal((result.body as { result: { paymentStatus: string } }).result.paymentStatus, 'failed')
  assert.equal(updateData?.paymentStatus, 'failed')
})

test('valid REFUNDED event synchronizes the registration to refunded', async () => {
  mockPrismaRegistration(registration({ paymentStatus: 'paid', paidAmount: 50 }))
  mockMethod(prisma.paymentWebhookEvent, 'create', async () => ({ id: '1' }))
  let updateData: Record<string, unknown> | undefined
  mockMethod(prisma.registration, 'updateMany', async ({ data }: { data: Record<string, unknown> }) => {
    updateData = data
    return { count: 1 }
  })
  mockMethod(prisma.paymentWebhookEvent, 'update', async () => ({ id: '1' }))

  const result = await sendWebhook({ payload: validPayload({ status: 'REFUNDED' }) })

  assert.equal(result.statusCode, 200)
  assert.equal((result.body as { result: { paymentStatus: string } }).result.paymentStatus, 'refunded')
  assert.equal(updateData?.paymentStatus, 'refunded')
})

test('unknown order does not create a registration and returns a safe response', async () => {
  mockPrismaRegistration(null)
  mockMethod(prisma.paymentWebhookEvent, 'create', async () => ({ id: '1' }))
  let createCalled = false
  mockMethod(prisma.registration, 'create', async () => {
    createCalled = true
    return {}
  })

  const result = await sendWebhook()

  assert.equal(result.statusCode, 200)
  assert.equal((result.body as { unknownOrder: boolean }).unknownOrder, true)
  assert.equal(createCalled, false)
})

test('duplicate event_id is answered as a duplicate with no re-applied transition', async () => {
  // The claim fails with a unique violation because the event was already
  // claimed by an earlier delivery.
  mockMethod(prisma.paymentWebhookEvent, 'create', async () => {
    throw { code: 'P2002' }
  })
  let updateCalled = false
  mockMethod(prisma.registration, 'updateMany', async () => {
    updateCalled = true
    return { count: 1 }
  })

  const result = await sendWebhook()

  assert.equal(result.statusCode, 200)
  assert.equal((result.body as { duplicate: boolean }).duplicate, true)
  assert.equal(updateCalled, false)
})

test('duplicate webhook does not create duplicate effects', async () => {
  const service = new PaymentWebhookService()
  const applied: Array<{ eventId: string }> = []
  // First delivery claims and applies.
  mockMethod(prisma.paymentWebhookEvent, 'create', async ({ data }: { data: { eventId: string } }) => {
    applied.push({ eventId: data.eventId })
    return { id: '1' }
  })
  mockPrismaRegistration(registration({ paymentStatus: 'pending' }))
  mockMethod(prisma.registration, 'updateMany', async () => ({ count: 1 }))
  mockMethod(prisma.paymentWebhookEvent, 'update', async () => ({ id: '1' }))

  const first = await service.processWebhook(validPayload() as never)

  // Second delivery of the SAME event_id -> claim fails (P2002), duplicate.
  mockMethod(prisma.paymentWebhookEvent, 'create', async () => {
    throw { code: 'P2002' }
  })
  const second = await service.processWebhook(validPayload() as never)

  assert.equal(first.duplicate, undefined)
  assert.equal(first.result?.paymentStatus, 'paid')
  assert.equal(second.duplicate, true)
  assert.equal(applied.length, 1) // only one claim recorded
})

test('paid cannot be downgraded by a later FAILED webhook', async () => {
  mockPrismaRegistration(registration({ paymentStatus: 'paid', paidAt: new Date(), paidAmount: 50 }))
  mockMethod(prisma.paymentWebhookEvent, 'create', async () => ({ id: '1' }))
  let updateCalled = false
  mockMethod(prisma.registration, 'updateMany', async () => {
    updateCalled = true
    return { count: 1 }
  })
  mockMethod(prisma.paymentWebhookEvent, 'update', async () => ({ id: '1' }))

  const result = await sendWebhook({ payload: validPayload({ status: 'FAILED', event_id: 'evt-0002' }) })

  assert.equal(result.statusCode, 200)
  const body = result.body as { result: { paymentStatus: string; skipped: string } }
  assert.equal(body.result.paymentStatus, 'paid')
  assert.equal(body.result.skipped, 'invalid-transition')
  assert.equal(updateCalled, false)
})

// --- security --------------------------------------------------------------

test('webhook secret never appears in error responses or results', async () => {
  const raw = Buffer.from(JSON.stringify(validPayload()))
  const saved = env.paymentWebhookSecret
  env.paymentWebhookSecret = SECRET
  try {
    // Invalid signature path.
    let thrown: unknown
    try {
      await invokeController({ body: raw, header: () => 'bogus' })
    } catch (error) {
      thrown = error
    }
    assert.ok(!JSON.stringify(thrown).includes(SECRET))

    // Missing-secret path.
    env.paymentWebhookSecret = ''
    let thrown2: unknown
    try {
      await invokeController({ body: raw, header: () => computeWebhookSignature(raw, SECRET) })
    } catch (error) {
      thrown2 = error
    }
    assert.ok(!JSON.stringify(thrown2).includes(SECRET))
  } finally {
    env.paymentWebhookSecret = saved
  }
})