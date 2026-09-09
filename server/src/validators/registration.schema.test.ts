import assert from 'node:assert/strict'
import { test } from 'node:test'
import { registerSchema } from './auth.schema'
import { createRegistrationSchema } from './registration.schema'

const baseRegistration = {
  eventId: 'event-a',
  ticketTypeId: 'tier-a',
  registrationType: 'guest' as const,
  email: ' PERSON@Example.COM ',
}

test('event registration normalizes and accepts a valid email', () => {
  const result = createRegistrationSchema.parse(baseRegistration)
  assert.equal(result.email, 'person@example.com')
})

test('event registration rejects missing and malformed email values', () => {
  assert.equal(
    createRegistrationSchema.safeParse({
      eventId: baseRegistration.eventId,
      ticketTypeId: baseRegistration.ticketTypeId,
      registrationType: baseRegistration.registrationType,
    }).success,
    false,
  )
  assert.equal(
    createRegistrationSchema.safeParse({ ...baseRegistration, email: '' })
      .success,
    false,
  )
  assert.equal(
    createRegistrationSchema.safeParse({
      ...baseRegistration,
      email: 'not-an-email',
    }).success,
    false,
  )
})

test('participant registration requires a supported professional role', () => {
  assert.equal(
    createRegistrationSchema.safeParse({
      ...baseRegistration,
      registrationType: 'participant',
      jobRole: '',
    }).success,
    false,
  )
  assert.equal(
    createRegistrationSchema.safeParse({
      ...baseRegistration,
      registrationType: 'participant',
      jobRole: 'Arbitrary role',
    }).success,
    false,
  )
  assert.equal(
    createRegistrationSchema.safeParse({
      ...baseRegistration,
      registrationType: 'participant',
      jobRole: 'Backend Developer',
    }).success,
    true,
  )
})

test('account registration rejects an arbitrary professional role', () => {
  const account = {
    nameSurname: 'Test User',
    username: 'test.user',
    email: 'test.user@example.com',
    password: 'password1',
    age: 25,
    role: 'Arbitrary role',
    bio: 'A sufficiently detailed professional biography.',
    linkedin: 'https://linkedin.com/in/test-user',
  }

  assert.equal(registerSchema.safeParse(account).success, false)
  assert.equal(
    registerSchema.safeParse({ ...account, role: 'Data Engineer' }).success,
    true,
  )
})

test('account registration requires and normalizes a valid email', () => {
  const account = {
    nameSurname: 'Test User',
    username: 'test.user',
    password: 'password1',
    age: 25,
    role: 'Data Engineer',
    bio: 'A sufficiently detailed professional biography.',
    linkedin: 'https://linkedin.com/in/test-user',
  }

  assert.equal(registerSchema.safeParse(account).success, false)
  assert.equal(
    registerSchema.safeParse({ ...account, email: 'not-an-email' }).success,
    false,
  )

  const result = registerSchema.parse({
    ...account,
    email: ' Test.User@Example.COM ',
  })
  assert.equal(result.email, 'test.user@example.com')
})
