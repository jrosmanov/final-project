import type { PaymentStatusValue } from '@/services/api'

/**
 * Pure, framework-agnostic helpers for the Epoint payment-result flow.
 * Kept free of DOM/React so the polling rules are unit-testable.
 */

export type PaymentResultPhase =
  | 'locating'
  | 'polling'
  | 'settled'
  | 'timeout'
  | 'error'

export interface PaymentPollState {
  phase: PaymentResultPhase
  /** Latest known (authoritative) payment status. */
  status: PaymentStatusValue | null
  /** Successful poll attempts so far. */
  attempts: number
  registrationId: string | null
}

export type PaymentPollAction =
  | { type: 'located'; registrationId: string }
  | { type: 'polled'; status: PaymentStatusValue }
  | { type: 'pollError' }
  | { type: 'timedOut' }
  | { type: 'locateFailed' }

/** 60 seconds at 2s intervals. */
export const POLL_INTERVAL_MS = 2000
export const POLL_WINDOW_MS = 60_000
export const MAX_POLL_ATTEMPTS = Math.ceil(POLL_WINDOW_MS / POLL_INTERVAL_MS)

/**
 * Reads the order identifier from the Epoint return URL.
 *
 * The `status` query parameter (FastAPI's redirect example may include
 * `status=success`) is intentionally ignored — it is never trusted.
 */
export function parsePaymentOrderId(search: URLSearchParams): string | null {
  const value = search.get('order_id') ?? search.get('order')
  if (!value) return null
  const trimmed = value.trim()
  return trimmed || null
}

/** Terminal payment states that stop polling. */
export function isTerminalPaymentStatus(
  status: PaymentStatusValue | null | undefined,
): boolean {
  return status === 'paid' || status === 'failed' || status === 'refunded'
}

/** Redirects the browser to a trusted, backend-provided payment URL. */
export function redirectToPayment(url: string): void {
  window.location.assign(url)
}

/**
 * Decides what to do after a registration request:
 * - paid + paymentUrl  -> redirect to the exact backend-provided URL
 * - paid + no URL      -> error (never pretend success)
 * - free               -> confirmation screen, no redirect
 */
export function resolveRegistrationRedirect(
  paymentUrl: string | null | undefined,
  isPaid: boolean,
):
  | { kind: 'confirm' }
  | { kind: 'redirect'; url: string }
  | { kind: 'error' } {
  if (!isPaid) return { kind: 'confirm' }
  if (!paymentUrl) return { kind: 'error' }
  return { kind: 'redirect', url: paymentUrl }
}

export const initialPaymentPollState: PaymentPollState = {
  phase: 'locating',
  status: null,
  attempts: 0,
  registrationId: null,
}

/**
 * Reducer for the payment-result state machine. `polled` with a terminal
 * state settles immediately; `pending` keeps the poll alive; `pollError`
 * (transient network/service failure) preserves the latest status and never
 * turns into "failed".
 */
export function paymentPollReducer(
  state: PaymentPollState,
  action: PaymentPollAction,
): PaymentPollState {
  switch (action.type) {
    case 'located':
      return {
        ...state,
        phase: 'polling',
        registrationId: action.registrationId,
      }
    case 'polled': {
      if (action.status === 'not_required') {
        return { ...state, phase: 'settled', status: action.status }
      }
      if (isTerminalPaymentStatus(action.status)) {
        return { ...state, phase: 'settled', status: action.status }
      }
      return { ...state, status: action.status, attempts: state.attempts + 1 }
    }
    case 'pollError':
      return { ...state, attempts: state.attempts + 1 }
    case 'timedOut':
      return { ...state, phase: 'timeout' }
    case 'locateFailed':
      return { ...state, phase: 'error' }
    default:
      return state
  }
}