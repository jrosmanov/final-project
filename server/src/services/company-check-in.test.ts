import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import type { Company } from '@prisma/client'
import { HttpError } from '../lib/http-error'
import { prisma } from '../lib/prisma'
import * as companyService from './company.service'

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

const company = { id: 'company-a', name: 'Company A' } as Company
const qrToken = 'A'.repeat(43)
const registration = {
  id: 'registration-a',
  eventId: 'event-a',
  userId: 'user-a',
  ticketTierId: null,
  registrationType: 'participant',
  status: 'approved',
  paymentStatus: 'not_required',
  paidAmount: 0,
  ticketCode: 'EVENT-A-001',
  qrToken,
  email: 'user@example.com',
  companyName: '',
  jobRole: '',
  checkedIn: false,
  checkedInAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  user: { id: 'user-a', name: 'User A', username: 'user-a' },
  event: { id: 'event-a', title: 'Event A', companyId: company.id },
}

function mockTransaction(tx: object) {
  mockMethod(
    prisma,
    '$transaction',
    async (callback: (transaction: object) => unknown) => callback(tx),
  )
}

test('check-in resolves an approved registration by its QR token', async () => {
  let lookupWhere: unknown
  let updateData: Record<string, unknown> | undefined
  let supporterUpdated = false
  const checkedInAt = new Date()

  mockTransaction({
    registration: {
      findFirst: async ({ where }: { where: unknown }) => {
        lookupWhere = where
        return registration
      },
      updateMany: async ({ data }: { data: Record<string, unknown> }) => {
        updateData = data
        return { count: 1 }
      },
      findUniqueOrThrow: async () => ({
        ...registration,
        checkedIn: true,
        checkedInAt,
      }),
    },
    supporter: {
      update: async () => {
        supporterUpdated = true
      },
    },
  })

  const result = await companyService.checkIn(
    company,
    { qrToken },
    'supporter-a',
  )

  assert.deepEqual(lookupWhere, {
    event: { companyId: company.id },
    qrToken,
  })
  assert.equal(result.result, 'success')
  assert.equal(result.attendee.id, registration.id)
  assert.equal(result.attendee.checkedIn, true)
  assert.equal(updateData?.checkedIn, true)
  assert.ok(updateData?.checkedInAt instanceof Date)
  assert.equal(supporterUpdated, true)
})

test('check-in returns 404 when the QR token has no eligible registration', async () => {
  mockTransaction({
    registration: { findFirst: async () => null },
  })

  await assert.rejects(
    companyService.checkIn(company, { qrToken }),
    (error: unknown) =>
      error instanceof HttpError &&
      error.status === 404 &&
      error.message === 'Belə bir istifadəçi yoxdur',
  )
})

test('check-in rejects QR tokens whose payment state invalidates the ticket', async () => {
  for (const paymentStatus of ['pending', 'failed', 'refunded']) {
    mockMethod(
      prisma,
      '$transaction',
      async (callback: (tx: object) => unknown) =>
        callback({
          registration: {
            findFirst: async () => ({ ...registration, paymentStatus }),
          },
        }),
    )

    await assert.rejects(
      companyService.checkIn(company, { qrToken }),
      (error: unknown) =>
        error instanceof HttpError &&
        error.status === 404 &&
        error.message === 'Belə bir istifadəçi yoxdur',
      `expected check-in to reject paymentStatus=${paymentStatus}`,
    )
  }
})

test('check-in returns 409 without another write when QR was already used', async () => {
  let updateCalled = false
  mockTransaction({
    registration: {
      findFirst: async () => ({ ...registration, checkedIn: true }),
      updateMany: async () => {
        updateCalled = true
        return { count: 1 }
      },
    },
  })

  await assert.rejects(
    companyService.checkIn(company, { qrToken }),
    (error: unknown) =>
      error instanceof HttpError &&
      error.status === 409 &&
      error.message === 'İstifadəçi artıq qeydiyyatdan keçib',
  )
  assert.equal(updateCalled, false)
})

test('concurrent duplicate check-in is rejected atomically', async () => {
  mockTransaction({
    registration: {
      findFirst: async () => registration,
      updateMany: async () => ({ count: 0 }),
    },
  })

  await assert.rejects(
    companyService.checkIn(company, { qrToken }),
    (error: unknown) => error instanceof HttpError && error.status === 409,
  )
})
