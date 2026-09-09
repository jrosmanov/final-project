import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { prisma } from '../lib/prisma'
import * as notificationService from './notification.service'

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

const meetingInput = {
  company: 'Example Company',
  standId: 'stand-a',
  hall: 'Zal A',
  proposedTime: '14:30',
  location: 'their-stand' as const,
}

test('meeting creation rejects a request to the authenticated user own stand', async () => {
  let meetingWasCreated = false

  mockMethod(prisma.stand, 'findUnique', async () => ({
    id: 'stand-a',
    eventId: 'event-a',
    number: 'A-1',
    participantId: 'user-a',
  }))
  mockMethod(prisma.meetingRequest, 'create', async () => {
    meetingWasCreated = true
  })

  await assert.rejects(
    notificationService.createMeeting('user-a', meetingInput),
    (error: unknown) => {
      const responseError = error as { status?: number; message?: string }
      assert.equal(responseError.status, 400)
      assert.equal(
        responseError.message,
        'Öz stendinizə əlaqə sorğusu göndərə bilməzsiniz.',
      )
      return true
    },
  )
  assert.equal(meetingWasCreated, false)
})

test('meeting creation uses the stand owner for a request to another user', async () => {
  let createdMeetingData: Record<string, unknown> | undefined
  const createdAt = new Date('2026-09-06T10:00:00.000Z')
  const meeting = {
    id: 'meeting-a',
    fromUserId: 'user-a',
    toUserId: 'user-b',
    company: meetingInput.company,
    standId: 'A-1',
    hall: meetingInput.hall,
    proposedTime: meetingInput.proposedTime,
    location: 'their_stand',
    status: 'pending',
    createdAt,
    updatedAt: createdAt,
  }

  mockMethod(prisma.stand, 'findUnique', async () => ({
    id: 'stand-a',
    eventId: 'event-a',
    number: 'A-1',
    participantId: 'user-b',
  }))
  mockMethod(prisma.registration, 'findFirst', async () => ({ id: 'reg-a' }))
  mockMethod(
    prisma.meetingRequest,
    'create',
    async ({ data }: { data: Record<string, unknown> }) => {
      createdMeetingData = data
      return meeting
    },
  )
  mockMethod(prisma.notification, 'create', async () => ({}))
  mockMethod(prisma.notification, 'findFirstOrThrow', async () => ({
    id: 'notification-a',
    userId: 'user-a',
    kind: 'meeting',
    title: '',
    message: '',
    eventName: '',
    meetingRequestId: meeting.id,
    direction: 'outgoing',
    read: true,
    createdAt,
    meetingRequest: {
      ...meeting,
      fromUser: { id: 'user-a', name: 'User A' },
    },
  }))

  const result = await notificationService.createMeeting('user-a', meetingInput)

  assert.equal(createdMeetingData?.toUserId, 'user-b')
  assert.equal(createdMeetingData?.standId, 'A-1')
  assert.equal(result.kind, 'meeting')
  assert.equal(result.direction, 'outgoing')
})

test('meeting creation rejects a stand from an unapproved event', async () => {
  let meetingWasCreated = false

  mockMethod(prisma.stand, 'findUnique', async () => ({
    id: 'stand-a',
    eventId: 'event-a',
    number: 'A-1',
    participantId: 'user-b',
  }))
  mockMethod(prisma.registration, 'findFirst', async () => null)
  mockMethod(prisma.meetingRequest, 'create', async () => {
    meetingWasCreated = true
  })

  await assert.rejects(
    notificationService.createMeeting('user-a', meetingInput),
    (error: { status?: number }) => error.status === 403,
  )
  assert.equal(meetingWasCreated, false)
})

test('notification listing excludes legacy self-meeting copies', async () => {
  let queryWhere: unknown

  mockMethod(
    prisma.notification,
    'findMany',
    async ({ where }: { where: unknown }) => {
      queryWhere = where
      return []
    },
  )

  assert.deepEqual(await notificationService.listNotifications('user-a'), [])
  assert.deepEqual(queryWhere, {
    userId: 'user-a',
    NOT: {
      kind: 'meeting',
      meetingRequest: {
        is: { fromUserId: 'user-a', toUserId: 'user-a' },
      },
    },
  })
})
