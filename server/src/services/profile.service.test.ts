import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { prisma } from '../lib/prisma'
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

const storedUser = {
  id: 'authenticated-user-id',
  name: 'Lachin M',
  username: 'lachin.mm',
  email: 'lachin1@gmail.com',
  age: 25,
  role: 'Developer',
  bio: 'Canonical biography from the User.bio column.',
  company: '',
  location: 'Bakı, Azərbaycan',
  linkedin: 'https://www.linkedin.com/in/lachin',
  github: '',
  instagram: '',
  facebook: '',
  registrations: [],
  personalStand: null,
}

test('profile uses the authenticated User account email', async () => {
  let userQuery: Record<string, unknown> | undefined
  mockMethod(
    prisma.user,
    'findUniqueOrThrow',
    async (args: Record<string, unknown>) => {
      userQuery = args
      return storedUser
    },
  )

  const profile = await registrationService.getProfile(storedUser.id)

  assert.deepEqual(userQuery?.where, { id: storedUser.id })
  assert.equal(profile.id, storedUser.id)
  assert.equal(profile.email, storedUser.email)
  assert.notEqual(profile.email, 'lachin.mm@temas.az')
  assert.equal(profile.bio, storedUser.bio)
  assert.equal(profile.socials.linkedin, storedUser.linkedin)
})

test('legacy profile email fallback stays scoped to the authenticated user', async () => {
  const legacyUser = { ...storedUser, email: null }
  let registrationQuery: Record<string, unknown> | undefined
  mockMethod(prisma.user, 'findUniqueOrThrow', async () => legacyUser)
  mockMethod(
    prisma.registration,
    'findFirst',
    async (args: Record<string, unknown>) => {
      registrationQuery = args
      return { email: 'legacy.registration@example.com' }
    },
  )

  const profile = await registrationService.getProfile(legacyUser.id)

  assert.deepEqual(registrationQuery, {
    where: {
      userId: legacyUser.id,
      email: { not: '' },
    },
    orderBy: { createdAt: 'desc' },
    select: { email: true },
  })
  assert.equal(profile.id, legacyUser.id)
  assert.equal(profile.email, 'legacy.registration@example.com')
})

test('profile update keeps Bio and LinkedIn mapped to their own columns', async () => {
  const input = {
    bio: 'Updated biography that is not a LinkedIn URL.',
    linkedin: 'https://www.linkedin.com/in/updated-lachin',
  }
  let update: Record<string, unknown> | undefined
  mockMethod(prisma.user, 'update', async (args: Record<string, unknown>) => {
    update = args
    return { ...storedUser, ...input }
  })
  const profile = await registrationService.updateProfile(storedUser.id, input)

  assert.deepEqual(update?.where, { id: storedUser.id })
  assert.deepEqual(update?.data, input)
  assert.equal(
    Object.prototype.hasOwnProperty.call(update?.data ?? {}, 'email'),
    false,
  )
  assert.equal(profile.bio, input.bio)
  assert.equal(profile.socials.linkedin, input.linkedin)
  assert.equal(profile.email, storedUser.email)
})
