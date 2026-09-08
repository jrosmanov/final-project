import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { env } from '../config/env'
import { prisma } from '../lib/prisma'
import {
  sendTicketApprovedEmail,
  sendTicketCreatedEmail,
} from './ticket-email.service'

const restores: Array<() => void> = []

function mockMethod(target: object, key: string, implementation: unknown) {
  const record = target as Record<string, unknown>
  const original = record[key]
  record[key] = implementation
  restores.push(() => {
    record[key] = original
  })
}

function configureResend() {
  const original = { ...env.resend }
  env.resend.apiKey = 're_test_key'
  env.resend.fromEmail = 'TƏMAS Tickets <tickets@updates.example.com>'
  env.resend.replyToEmail = 'novruzzadetunar44@gmail.com'
  restores.push(() => Object.assign(env.resend, original))
}

afterEach(() => {
  while (restores.length) restores.pop()?.()
})

const now = new Date('2026-09-07T12:00:00.000Z')
const registration = {
  id: 'registration-email-a',
  eventId: 'event-a',
  userId: 'user-a',
  ticketTierId: 'tier-a',
  registrationType: 'participant',
  status: 'approved',
  paymentStatus: 'paid',
  paidAmount: 49,
  ticketCode: 'EVENT-A-001',
  qrToken: 'A'.repeat(43),
  email: 'checkout@example.com',
  companyName: '',
  jobRole: '',
  checkedIn: false,
  checkedInAt: null,
  createdEmailSentAt: null,
  approvedEmailSentAt: null,
  createdEmailId: null,
  approvedEmailId: null,
  createdAt: now,
  updatedAt: now,
  user: {
    id: 'user-a',
    name: 'Əmin Novruzov',
    email: 'registered@example.com',
  },
  event: {
    id: 'event-a',
    title: 'Rəqəmsal Tədbir',
    date: '2026-10-01',
    startTime: '10:00',
    venue: 'Bakı Konqres Mərkəzi',
    location: 'Bakı',
  },
  ticketTier: { name: 'İştirakçı' },
} as never

test('created email includes ticket details and has no PDF attachment', async () => {
  configureResend()
  let requestInit: RequestInit | undefined
  mockMethod(globalThis, 'fetch', async (_url: string, init: RequestInit) => {
    requestInit = init
    return new Response(JSON.stringify({ id: 'resend-created-a' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  })
  mockMethod(prisma.registration, 'updateMany', async () => ({ count: 1 }))

  const result = await sendTicketCreatedEmail(registration)
  const payload = JSON.parse(String(requestInit?.body)) as {
    html: string
    subject: string
    attachments?: unknown[]
  }

  assert.deepEqual(result, { status: 'sent', id: 'resend-created-a' })
  assert.match(payload.subject, /yaradıldı/i)
  assert.match(payload.html, /Əmin Novruzov/)
  assert.match(payload.html, /Rəqəmsal Tədbir/)
  assert.match(payload.html, /İştirakçı/)
  assert.match(payload.html, /EVENT-A-001/)
  assert.match(payload.html, /Təsdiqlənib/)
  assert.equal(payload.attachments, undefined)
})

test('approved email uses event-registration address, PDF attachment and idempotency key', async () => {
  configureResend()
  let requestUrl = ''
  let requestInit: RequestInit | undefined
  let storedDelivery: Record<string, unknown> | undefined

  mockMethod(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    requestUrl = String(url)
    requestInit = init
    return new Response(JSON.stringify({ id: 'resend-email-a' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  })
  mockMethod(
    prisma.registration,
    'updateMany',
    async ({ data }: { data: Record<string, unknown> }) => {
      storedDelivery = data
      return { count: 1 }
    },
  )

  const result = await sendTicketApprovedEmail(registration)
  const payload = JSON.parse(String(requestInit?.body)) as {
    to: string[]
    subject: string
    attachments: Array<{ filename: string; content: string }>
  }
  const headers = new Headers(requestInit?.headers)

  assert.deepEqual(result, { status: 'sent', id: 'resend-email-a' })
  assert.equal(requestUrl, 'https://api.resend.com/emails')
  assert.equal(payload.to, 'checkout@example.com')
  assert.match(payload.subject, /təsdiqləndi/i)
  assert.equal(payload.attachments.length, 1)
  assert.match(payload.attachments[0].filename, /EVENT-A-001\.pdf$/)
  assert.match(payload.attachments[0].content, /^[A-Za-z0-9+/]+=*$/)
  assert.equal(
    headers.get('Idempotency-Key'),
    'ticket-approved/registration-email-a',
  )
  assert.equal(storedDelivery?.approvedEmailId, 'resend-email-a')
  assert.ok(storedDelivery?.approvedEmailSentAt instanceof Date)
})

test('account email is used for legacy registrations without their own email', async () => {
  configureResend()
  let requestInit: RequestInit | undefined
  mockMethod(globalThis, 'fetch', async (_url: string, init: RequestInit) => {
    requestInit = init
    return new Response(JSON.stringify({ id: 'resend-legacy-a' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  })
  mockMethod(prisma.registration, 'updateMany', async () => ({ count: 1 }))

  const result = await sendTicketCreatedEmail({
    ...(registration as object),
    email: null,
  } as never)
  const payload = JSON.parse(String(requestInit?.body)) as { to: string }

  assert.deepEqual(result, { status: 'sent', id: 'resend-legacy-a' })
  assert.equal(payload.to, 'registered@example.com')
})

test('registration email works for legacy accounts without an account email', async () => {
  configureResend()
  let requestInit: RequestInit | undefined
  mockMethod(globalThis, 'fetch', async (_url: string, init: RequestInit) => {
    requestInit = init
    return new Response(JSON.stringify({ id: 'resend-registration-a' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  })
  mockMethod(prisma.registration, 'updateMany', async () => ({ count: 1 }))

  const result = await sendTicketCreatedEmail({
    ...(registration as object),
    user: { id: 'user-a', name: 'Legacy User', email: null },
  } as never)
  const payload = JSON.parse(String(requestInit?.body)) as { to: string }

  assert.deepEqual(result, { status: 'sent', id: 'resend-registration-a' })
  assert.equal(payload.to, 'checkout@example.com')
})

test('missing registration and account email is skipped without contacting Resend', async () => {
  configureResend()
  let fetchCalled = false
  mockMethod(globalThis, 'fetch', async () => {
    fetchCalled = true
    return new Response()
  })

  const result = await sendTicketCreatedEmail({
    ...(registration as object),
    email: null,
    user: { id: 'user-a', name: 'Legacy User', email: null },
  } as never)

  assert.deepEqual(result, { status: 'skipped' })
  assert.equal(fetchCalled, false)
})

test('gmail From address is rejected instead of reporting fake delivery', async () => {
  configureResend()
  env.resend.fromEmail = 'novruzzadetunar44@gmail.com'
  let fetchCalled = false
  mockMethod(globalThis, 'fetch', async () => {
    fetchCalled = true
    return new Response()
  })

  const result = await sendTicketCreatedEmail(registration)

  assert.deepEqual(result, { status: 'skipped' })
  assert.equal(fetchCalled, false)
})

test('Resend failure is returned safely and does not update delivery state', async () => {
  configureResend()
  let deliveryStateUpdated = false
  mockMethod(
    globalThis,
    'fetch',
    async () =>
      new Response(
        JSON.stringify({
          name: 'application_error',
          message: 'provider failed',
        }),
        { status: 500, headers: { 'Content-Type': 'application/json' } },
      ),
  )
  mockMethod(prisma.registration, 'updateMany', async () => {
    deliveryStateUpdated = true
    return { count: 1 }
  })

  const result = await sendTicketCreatedEmail(registration)

  assert.deepEqual(result, { status: 'failed' })
  assert.equal(deliveryStateUpdated, false)
})
