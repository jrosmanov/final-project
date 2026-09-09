import assert from 'node:assert/strict'
import { test } from 'node:test'
import { companyEventSchema } from './event.schema'

const requiredEventFields = {
  title: 'Map URL validation',
  date: '2026-09-05',
  capacity: 300,
}

test('event validation accepts map URLs that exceed MySQL default varchar length', () => {
  const mapUrl = `https://maps.google.com/${'x'.repeat(300)}`
  const event = companyEventSchema.parse({ ...requiredEventFields, mapUrl })

  assert.equal(event.mapUrl, mapUrl)
  assert.ok(event.mapUrl.length > 191)
})

test('event validation rejects map URLs beyond the database column limit', () => {
  assert.throws(() =>
    companyEventSchema.parse({
      ...requiredEventFields,
      mapUrl: `https://maps.google.com/${'x'.repeat(2049)}`,
    }),
  )
})
