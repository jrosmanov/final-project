import { useEffect, useReducer, useRef } from 'react'
import { meApi } from '@/services/api'
import {
  isTerminalPaymentStatus,
  MAX_POLL_ATTEMPTS,
  POLL_INTERVAL_MS,
  paymentPollReducer,
  type PaymentPollState,
} from '@/utils/paymentResult'

const initialState: PaymentPollState = {
  phase: 'locating',
  status: null,
  attempts: 0,
  registrationId: null,
}

/**
 * Polls the authoritative Express payment-status endpoint until a terminal
 * state (or the polling window) is reached.
 *
 * - 2s interval, ~60s max window.
 * - Transient errors keep polling; a timeout is reported separately and never
 *   treated as a failed payment.
 */
export function usePaymentStatusPoller(
  registrationId: string | null,
): PaymentPollState {
  const [state, dispatch] = useReducer(paymentPollReducer, initialState)
  const attemptsRef = useRef(0)

  useEffect(() => {
    if (!registrationId) return
    const id = registrationId

    dispatch({ type: 'located', registrationId: id })

    let cancelled = false
    let timer: ReturnType<typeof setTimeout> | undefined

    async function pollOnce() {
      if (cancelled) return
      try {
        const info = await meApi.paymentStatus(id)
        if (cancelled) return
        dispatch({ type: 'polled', status: info.paymentStatus })
        // Stop immediately on a terminal state (or not_required).
        if (
          isTerminalPaymentStatus(info.paymentStatus) ||
          info.paymentStatus === 'not_required'
        ) {
          return
        }
      } catch {
        if (cancelled) return
        dispatch({ type: 'pollError' })
      }

      if (cancelled) return
      attemptsRef.current += 1
      if (attemptsRef.current >= MAX_POLL_ATTEMPTS) {
        dispatch({ type: 'timedOut' })
        return
      }
      timer = setTimeout(() => void pollOnce(), POLL_INTERVAL_MS)
    }

    attemptsRef.current = 0
    void pollOnce()

    return () => {
      cancelled = true
      if (timer) clearTimeout(timer)
    }
  }, [registrationId])

  return state
}