import { describe, expect, it } from 'vitest'
import {
  isTerminalPaymentStatus,
  MAX_POLL_ATTEMPTS,
  parsePaymentOrderId,
  paymentPollReducer,
  POLL_INTERVAL_MS,
  POLL_WINDOW_MS,
  resolveRegistrationRedirect,
  type PaymentPollState,
} from '@/utils/paymentResult'

describe('parsePaymentOrderId', () => {
  it('reads order_id from the return URL', () => {
    const search = new URLSearchParams('order_id=abc-123')
    expect(parsePaymentOrderId(search)).toBe('abc-123')
  })

  it('reads the legacy `order` param used by FastAPI redirect templates', () => {
    const search = new URLSearchParams('status=success&order=abc-123')
    expect(parsePaymentOrderId(search)).toBe('abc-123')
  })

  it('never trusts the status parameter', () => {
    // Even when `status=success` is present with no order id, there is nothing
    // to poll — the payment state must come from the backend, not the URL.
    const search = new URLSearchParams('status=success')
    expect(parsePaymentOrderId(search)).toBeNull()
  })

  it('returns null when no order identifier exists', () => {
    expect(parsePaymentOrderId(new URLSearchParams(''))).toBeNull()
  })
})

describe('isTerminalPaymentStatus', () => {
  it('stops polling on paid / failed / refunded', () => {
    expect(isTerminalPaymentStatus('paid')).toBe(true)
    expect(isTerminalPaymentStatus('failed')).toBe(true)
    expect(isTerminalPaymentStatus('refunded')).toBe(true)
  })

  it('keeps polling while pending', () => {
    expect(isTerminalPaymentStatus('pending')).toBe(false)
    expect(isTerminalPaymentStatus(null)).toBe(false)
  })
})

describe('resolveRegistrationRedirect', () => {
  it('free registrations never redirect to Epoint', () => {
    expect(resolveRegistrationRedirect(null, false)).toEqual({ kind: 'confirm' })
    expect(resolveRegistrationRedirect('https://epoint.example/x', false)).toEqual({
      kind: 'confirm',
    })
  })

  it('paid registrations redirect to the exact backend-provided URL', () => {
    expect(
      resolveRegistrationRedirect('https://epoint.example/checkout/1', true),
    ).toEqual({ kind: 'redirect', url: 'https://epoint.example/checkout/1' })
  })

  it('a paid registration without a payment URL is treated as an error', () => {
    expect(resolveRegistrationRedirect(undefined, true)).toEqual({ kind: 'error' })
    expect(resolveRegistrationRedirect(null, true)).toEqual({ kind: 'error' })
  })
})

describe('paymentPollReducer', () => {
  const base: PaymentPollState = {
    phase: 'polling',
    status: null,
    attempts: 0,
    registrationId: 'reg-1',
  }

  it('paid stops polling immediately (settled)', () => {
    const next = paymentPollReducer(base, { type: 'polled', status: 'paid' })
    expect(next.phase).toBe('settled')
    expect(next.status).toBe('paid')
  })

  it('failed stops polling immediately (settled)', () => {
    const next = paymentPollReducer(base, { type: 'polled', status: 'failed' })
    expect(next.phase).toBe('settled')
    expect(next.status).toBe('failed')
  })

  it('refunded stops polling immediately (settled)', () => {
    const next = paymentPollReducer(base, { type: 'polled', status: 'refunded' })
    expect(next.phase).toBe('settled')
    expect(next.status).toBe('refunded')
  })

  it('pending continues polling', () => {
    const next = paymentPollReducer(base, { type: 'polled', status: 'pending' })
    expect(next.phase).toBe('polling')
    expect(next.status).toBe('pending')
    expect(next.attempts).toBe(1)
  })

  it('not_required settles gracefully without being an Epoint failure', () => {
    const next = paymentPollReducer(base, { type: 'polled', status: 'not_required' })
    expect(next.phase).toBe('settled')
    expect(next.status).toBe('not_required')
  })

  it('a transient poll error keeps polling and never marks the payment failed', () => {
    const next = paymentPollReducer(base, { type: 'pollError' })
    expect(next.phase).toBe('polling')
    expect(next.status).toBeNull()
    expect(next.attempts).toBe(1)
  })

  it('timedOut reports a timeout, never a failure', () => {
    const next = paymentPollReducer(base, { type: 'timedOut' })
    expect(next.phase).toBe('timeout')
    expect(next.status).toBeNull()
  })

  it('locateFailed is an error, not a payment failure', () => {
    const next = paymentPollReducer(base, { type: 'locateFailed' })
    expect(next.phase).toBe('error')
  })
})

describe('polling cadence', () => {
  it('~2s interval over ~60s window', () => {
    expect(POLL_INTERVAL_MS).toBe(2000)
    expect(POLL_WINDOW_MS).toBe(60_000)
    expect(MAX_POLL_ATTEMPTS).toBe(30)
  })
})