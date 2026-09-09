import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { prisma } from '../lib/prisma'
import type { TokenPayload } from '../middlewares/auth.middleware'
import * as catalogService from './catalog.service'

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

const viewer: TokenPayload = {
  sub: 'user-a',
  type: 'user',
  tokenUse: 'access',
}

test('approved or completed registration grants access to event stands', async () => {
  let registrationWhere: unknown
  let standWhere: unknown

  mockMethod(
    prisma.registration,
    'findFirst',
    async ({ where }: { where: unknown }) => {
      registrationWhere = where
      return { eventId: 'event-a' }
    },
  )
  mockMethod(
    prisma.stand,
    'findMany',
    async ({ where }: { where: unknown }) => {
      standWhere = where
      return []
    },
  )

  assert.deepEqual(await catalogService.listEventStands(viewer, 'event-a'), [])
  assert.deepEqual(registrationWhere, {
    userId: viewer.sub,
    status: { in: ['approved', 'completed'] },
    event: { OR: [{ slug: 'event-a' }, { id: 'event-a' }] },
  })
  assert.deepEqual(standWhere, {
    eventId: 'event-a',
    status: 'published',
  })
})

for (const state of ['pending', 'declined', 'missing'] as const) {
  test(`${state} registration cannot access event stands`, async () => {
    let queriedStands = false

    mockMethod(prisma.registration, 'findFirst', async () => null)
    mockMethod(prisma.stand, 'findMany', async () => {
      queriedStands = true
      return []
    })

    await assert.rejects(
      catalogService.listEventStands(viewer, 'event-a'),
      (error: { status?: number }) => error.status === 403,
    )
    assert.equal(queriedStands, false)
  })
}

test('unfiltered stand query is scoped to approved user registrations', async () => {
  let standWhere: unknown
  mockMethod(
    prisma.stand,
    'findMany',
    async ({ where }: { where: unknown }) => {
      standWhere = where
      return []
    },
  )

  await catalogService.listStands(viewer)

  assert.deepEqual(standWhere, {
    status: 'published',
    event: {
      registrations: {
        some: {
          userId: viewer.sub,
          status: { in: ['approved', 'completed'] },
        },
      },
    },
  })
})

test('company access is limited to its events and super-admin remains broad', async () => {
  const eventQueries: unknown[] = []
  mockMethod(
    prisma.event,
    'findFirst',
    async ({ where }: { where: unknown }) => {
      eventQueries.push(where)
      return { id: 'event-a' }
    },
  )
  mockMethod(prisma.stand, 'findMany', async () => [])

  await catalogService.listEventStands(
    { sub: 'company-a', type: 'company' },
    'event-a',
  )
  await catalogService.listEventStands(
    { sub: 'admin-a', type: 'super-admin' },
    'event-a',
  )

  assert.deepEqual(eventQueries, [
    {
      OR: [{ slug: 'event-a' }, { id: 'event-a' }],
      companyId: 'company-a',
    },
    { OR: [{ slug: 'event-a' }, { id: 'event-a' }] },
  ])
})

test('public profile hides stand data without an authorized shared event', async () => {
  let standWasQueried = false
  mockMethod(prisma.user, 'findFirst', async () => ({
    id: 'user-b',
    name: 'User B',
    username: 'user.b',
    age: 28,
    role: 'Software Engineer',
    bio: 'Profile biography',
    company: 'Company B',
    location: 'Baku',
    linkedin: '',
    github: '',
    instagram: '',
    facebook: '',
    registrations: [],
    personalStand: {
      standNumber: 'A-1',
      companyName: 'Company B',
      hall: 'Hall A',
      category: 'Texnologiya',
    },
  }))
  mockMethod(prisma.stand, 'findFirst', async () => {
    standWasQueried = true
    return null
  })

  const profile = await catalogService.getPublicUser('user-b')

  assert.equal(profile.activeStand, null)
  assert.equal(standWasQueried, false)
})
