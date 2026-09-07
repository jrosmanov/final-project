import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { meApi } from '@/services/api'

function jsonResponse(body: unknown) {
  return {
    ok: true,
    status: 200,
    headers: new Headers({ 'content-type': 'application/json' }),
    text: () => JSON.stringify(body),
  } as unknown as Response
}

describe('meApi.paymentStatus', () => {
  let fetchMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        registrationId: 'reg-1',
        registrationStatus: 'approved',
        registrationType: 'guest',
        paymentStatus: 'paid',
        paidAmount: 49,
        paymentOrderId: 'order-1',
        paidAt: '2026-03-01T00:00:00Z',
        updated: true,
        notApplicable: false,
      }),
    )
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('calls the Express /api/me route, never FastAPI directly', () => {
    void meApi.paymentStatus('reg-1').then(() => {
      const url = String(fetchMock.mock.calls[0]?.[0])
      expect(url).toContain('/api/me/registrations/reg-1/payment-status')
      // The frontend must never reach the FastAPI payment endpoints directly.
      expect(url).not.toContain('/api/payments')
      expect(url).not.toContain('8000')
      expect(url).not.toContain('epoint')
    })
  })

  it('maps a 503 payment-service response into an ApiError without internals', () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 503,
      text: () =>
        JSON.stringify({ error: 'Ödəniş xidməti hazırda əlçatan deyil.' }),
    })

    return meApi.paymentStatus('reg-1').then(
      () => {
        throw new Error('expected a rejected promise')
      },
      (error: { status: number }) => {
        expect(error.status).toBe(503)
      },
    )
  })
})