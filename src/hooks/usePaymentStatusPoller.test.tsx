import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'

vi.mock('@/services/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/api')>()
  return {
    ...actual,
    meApi: {
      ...actual.meApi,
      paymentStatus: vi.fn(),
    },
  }
})

import { meApi, type PaymentStatusInfo, type PaymentStatusValue } from '@/services/api'
import { usePaymentStatusPoller } from '@/hooks/usePaymentStatusPoller'
import { MAX_POLL_ATTEMPTS, POLL_INTERVAL_MS } from '@/utils/paymentResult'

const paymentStatusMock = vi.mocked(meApi.paymentStatus)

function info(status: string): PaymentStatusInfo {
  return {
    registrationId: 'reg-1',
    registrationStatus: 'approved',
    registrationType: 'guest',
    paymentStatus: status as PaymentStatusValue,
    paidAmount: 0,
    paymentOrderId: 'order-1',
    paidAt: null,
    updated: false,
    notApplicable: false,
  }
}

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
  vi.clearAllMocks()
})

describe('usePaymentStatusPoller', () => {
  it('polls the Express endpoint and stops immediately on paid', async () => {
    paymentStatusMock.mockResolvedValue(info('paid'))

    const { result } = renderHook(() => usePaymentStatusPoller('reg-1'))
    await act(async () => {
      await Promise.resolve()
    })

    expect(result.current.phase).toBe('settled')
    expect(result.current.status).toBe('paid')
    expect(paymentStatusMock).toHaveBeenCalledTimes(1)
  })

  it('stops immediately on failed', async () => {
    paymentStatusMock.mockResolvedValue(info('failed'))

    const { result } = renderHook(() => usePaymentStatusPoller('reg-1'))
    await act(async () => {
      await Promise.resolve()
    })

    expect(result.current.phase).toBe('settled')
    expect(result.current.status).toBe('failed')
    expect(paymentStatusMock).toHaveBeenCalledTimes(1)
  })

  it('stops immediately on refunded', async () => {
    paymentStatusMock.mockResolvedValue(info('refunded'))

    const { result } = renderHook(() => usePaymentStatusPoller('reg-1'))
    await act(async () => {
      await Promise.resolve()
    })

    expect(result.current.phase).toBe('settled')
    expect(result.current.status).toBe('refunded')
    expect(paymentStatusMock).toHaveBeenCalledTimes(1)
  })

  it('keeps polling while pending', async () => {
    paymentStatusMock.mockResolvedValue(info('pending'))

    const { result } = renderHook(() => usePaymentStatusPoller('reg-1'))
    await act(async () => {
      await Promise.resolve()
    })
    expect(result.current.phase).toBe('polling')
    expect(paymentStatusMock).toHaveBeenCalledTimes(1)

    await act(async () => {
      await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS)
    })
    expect(paymentStatusMock).toHaveBeenCalledTimes(2)
    expect(result.current.phase).toBe('polling')
  })

  it('switches to paid mid-polling and stops', async () => {
    paymentStatusMock
      .mockResolvedValueOnce(info('pending'))
      .mockResolvedValueOnce(info('paid'))

    const { result } = renderHook(() => usePaymentStatusPoller('reg-1'))
    await act(async () => {
      await Promise.resolve()
    })
    expect(result.current.phase).toBe('polling')

    await act(async () => {
      await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS)
    })
    expect(result.current.phase).toBe('settled')
    expect(result.current.status).toBe('paid')
    expect(paymentStatusMock).toHaveBeenCalledTimes(2)

    // No further polls after the terminal state.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS * 3)
    })
    expect(paymentStatusMock).toHaveBeenCalledTimes(2)
  })

  it('reports a timeout (never failed) after the polling window elapses', async () => {
    paymentStatusMock.mockResolvedValue(info('pending'))

    const { result } = renderHook(() => usePaymentStatusPoller('reg-1'))
    await act(async () => {
      await Promise.resolve()
    })

    await act(async () => {
      await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS * (MAX_POLL_ATTEMPTS - 1))
    })

    expect(result.current.phase).toBe('timeout')
    expect(result.current.status).toBe('pending')
    expect(paymentStatusMock).toHaveBeenCalledTimes(MAX_POLL_ATTEMPTS)
  })

  it('a transient endpoint failure keeps polling instead of stopping', async () => {
    paymentStatusMock
      .mockRejectedValueOnce(new Error('network down'))
      .mockResolvedValueOnce(info('paid'))

    const { result } = renderHook(() => usePaymentStatusPoller('reg-1'))
    await act(async () => {
      await Promise.resolve()
    })
    expect(result.current.phase).toBe('polling')
    expect(result.current.status).toBeNull()

    await act(async () => {
      await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS)
    })
    expect(result.current.phase).toBe('settled')
    expect(result.current.status).toBe('paid')
  })

  it('does not poll when there is no registration id', () => {
    renderHook(() => usePaymentStatusPoller(null))
    expect(paymentStatusMock).not.toHaveBeenCalled()
  })
})