import type { PaymentStatus, Prisma, Registration } from '@prisma/client'
import { notFound } from '../lib/http-error'
import { prisma } from '../lib/prisma'
import {
  PaymentServiceClient,
  PaymentServiceNotFoundError,
  paymentServiceClient,
} from './payment-client.service'

// ---------------------------------------------------------------------------
// Shared payment-state transition policy.
//
// Both status polling (refreshPaymentStatus) and webhook processing funnel
// through the single applyPaymentStatus() below so the two paths can never
// disagree about what transitions are legal.
// ---------------------------------------------------------------------------

export type ExpressPaymentStatus = PaymentStatus

/** Maps the FastAPI status string onto the Express PaymentStatus enum, or
 * null when the value is not recognized (e.g. a future provider value). */
const PROVIDER_TO_EXPRESS: Record<string, ExpressPaymentStatus> = {
  PAID: 'paid',
  FAILED: 'failed',
  REFUNDED: 'refunded',
  PENDING: 'pending',
}

export function mapProviderStatus(status: string | null | undefined): ExpressPaymentStatus | null {
  if (!status) return null
  return PROVIDER_TO_EXPRESS[status.toUpperCase()] ?? null
}

/**
 * Legal target states for each source state.
 *
 * The invariant is that `paid` is the strongest non-terminal-confirmed state
 * (besides the terminal `refunded`) and can never be downgraded back to
 * pending or failed. `refunded` is terminal.
 */
const ALLOWED_PAYMENT_TRANSITIONS: Record<ExpressPaymentStatus, ExpressPaymentStatus[]> = {
  not_required: ['pending'],
  pending: ['pending', 'paid', 'failed', 'refunded'],
  paid: ['paid', 'refunded'],
  failed: ['failed', 'paid'],
  refunded: ['refunded'],
}

export function isAllowedTransition(
  current: ExpressPaymentStatus,
  target: ExpressPaymentStatus,
): boolean {
  return ALLOWED_PAYMENT_TRANSITIONS[current]?.includes(target) ?? false
}

/** NFC/Double-precision-safe amount conversion for the Prisma `Float` field. */
export function normalizeAmount(value: unknown): number | undefined {
  if (typeof value === 'number') return Number.isFinite(value) ? value : undefined
  if (typeof value === 'string') {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : undefined
  }
  return undefined
}

// ---------------------------------------------------------------------------
// Result types
// ---------------------------------------------------------------------------

/** What an incoming FastAPI state reports for a single registration. */
export interface IncomingPaymentState {
  /** The mapped Express payment status (already normalized). */
  paymentStatus: ExpressPaymentStatus
  /** Authoritative paid amount from FastAPI, when known. */
  paidAmount?: number
  providerTransactionId?: string | null
}

export interface PaymentStatusResult {
  registrationId: string
  /** The resulting (persisted) Express payment status. */
  paymentStatus: ExpressPaymentStatus
  paidAt: Date | null
  paidAmount: number
  providerTransactionId: string | null
  /** True when a state transition was written to the database. */
  updated: boolean
  /** True for a registration that has no payment order (never polls FastAPI). */
  notApplicable?: boolean
  /** Machine-readable reason the incoming state was not applied. */
  skipped?: 'idempotent' | 'invalid-transition' | 'unmapped-status'
}

type TransitionPlan =
  | { action: 'noop'; result: PaymentStatusResult }
  | {
      action: 'write'
      data: Prisma.RegistrationUpdateManyMutationInput
      /** The resolved, plain values the transition writes (for the result). */
      resolved: {
        paymentStatus: ExpressPaymentStatus
        paidAt: Date | null
        paidAmount: number
        providerTransactionId: string | null
      }
    }

// ---------------------------------------------------------------------------
// Service
// ---------------------------------------------------------------------------

const MAX_RETRY_ATTEMPTS = 3

export class PaymentStatusService {
  constructor(
    private readonly client: PaymentServiceClient = paymentServiceClient,
  ) {}

  /**
   * Synchronize a Registration's payment state with FastAPI.
   *
   * Registrations without a payment order are treated as a non-payment case
   * and returned unchanged (FastAPI is never called).
   */
  async refreshPaymentStatus(registrationId: string): Promise<PaymentStatusResult> {
    const registration = await prisma.registration.findUnique({
      where: { id: registrationId },
    })
    if (!registration) throw notFound('Qeydiyyat tapılmadı.')

    // Free / historical demo-paid registrations have no provider order.
    if (!registration.paymentOrderId) {
      return this.resultFrom(registration, {
        updated: false,
        notApplicable: true,
      })
    }

    const status = await this.client.getOrderStatus(registration.paymentOrderId)

    // FastAPI reports the payment/order status; payment_status is authoritative.
    const mapped = mapProviderStatus(status.payment_status ?? status.order_status)
    if (!mapped) {
      return this.resultFrom(registration, {
        updated: false,
        skipped: 'unmapped-status',
      })
    }

    return this.applyPaymentStatus(registrationId, {
      paymentStatus: mapped,
      paidAmount: normalizeAmount(status.amount),
      providerTransactionId: status.provider_transaction_id ?? null,
    })
  }

  /**
   * The single shared entry point for every payment-state transition (polling
   * and webhooks). Reads the current state, validates the transition against
   * the transition policy, and applies it with an optimistic conditional
   * update so concurrent writers converge to the same (strongest) final state.
   */
  async applyPaymentStatus(
    registrationId: string,
    incoming: IncomingPaymentState,
  ): Promise<PaymentStatusResult> {
    for (let attempt = 0; attempt < MAX_RETRY_ATTEMPTS; attempt++) {
      const registration = await prisma.registration.findUnique({
        where: { id: registrationId },
      })
      if (!registration) throw notFound('Qeydiyyat tapılmadı.')

      const plan = this.prepareTransition(registration, incoming)
      if (plan.action === 'noop') return plan.result

      const written = await this.writeTransition(
        registrationId,
        registration.paymentStatus,
        plan.data,
      )
      if (written === 1) {
        return this.resultFrom(registration, {
          paymentStatus: plan.resolved.paymentStatus,
          paidAt: plan.resolved.paidAt,
          paidAmount: plan.resolved.paidAmount,
          providerTransactionId: plan.resolved.providerTransactionId,
          updated: true,
        })
      }
      // Another writer changed the row between read and update; retry.
    }

    // Convergence fallback: report whatever the database currently holds.
    const registration = await prisma.registration.findUnique({
      where: { id: registrationId },
    })
    if (!registration) throw notFound('Qeydiyyat tapılmadı.')
    return this.resultFrom(registration, { updated: false })
  }

  /**
   * Decide the target state for a single (current, incoming) pair.
   * Returns a no-op plan (idempotent / invalid transition) when nothing
   * should be written, or a write plan for a legal transition.
   */
  private prepareTransition(
    registration: Registration,
    incoming: IncomingPaymentState,
  ): TransitionPlan {
    const current = registration.paymentStatus
    const target = incoming.paymentStatus

    // Already in the target state: idempotent, no side effects.
    if (current === target) {
      return {
        action: 'noop',
        result: this.resultFrom(registration, {
          updated: false,
          skipped: 'idempotent',
        }),
      }
    }

    // Illegal transition (e.g. paid -> failed, or refunded -> anything).
    if (!isAllowedTransition(current, target)) {
      return {
        action: 'noop',
        result: this.resultFrom(registration, {
          updated: false,
          skipped: 'invalid-transition',
        }),
      }
    }

    const becomesPaid = target === 'paid' && current !== 'paid'
    const data: Prisma.RegistrationUpdateManyMutationInput = {
      paymentStatus: target,
    }
    const paidNow = becomesPaid ? registration.paidAt ?? new Date() : registration.paidAt
    const amount = becomesPaid ? normalizeAmount(incoming.paidAmount) : undefined
    const resolved = {
      paymentStatus: target,
      paidAt: paidNow,
      paidAmount: amount !== undefined ? amount : registration.paidAmount,
      providerTransactionId:
        incoming.providerTransactionId ??
        registration.providerTransactionId ??
        null,
    }
    // Only touch paidAt / paidAmount on the transition into paid. Non-paid
    // transitions (failed, refunded) preserve whatever is already stored.
    if (becomesPaid && paidNow) data.paidAt = paidNow
    if (amount !== undefined) data.paidAmount = amount
    if (incoming.providerTransactionId) {
      data.providerTransactionId = incoming.providerTransactionId
    }
    return { action: 'write', data, resolved }
  }

  private async writeTransition(
    registrationId: string,
    current: ExpressPaymentStatus,
    data: Prisma.RegistrationUpdateManyMutationInput,
  ): Promise<number> {
    const written = await prisma.registration.updateMany({
      where: { id: registrationId, paymentStatus: current },
      data,
    })
    return written.count
  }

  private resultFrom(
    registration: Registration,
    overrides: Partial<PaymentStatusResult>,
  ): PaymentStatusResult {
    return {
      registrationId: registration.id,
      paymentStatus: overrideOr(overrides.paymentStatus, registration.paymentStatus),
      paidAt: overrideOrNullable(overrides.paidAt, registration.paidAt),
      paidAmount: overrideOr(overrides.paidAmount, registration.paidAmount),
      providerTransactionId: overrideOrNullable(
        overrides.providerTransactionId,
        registration.providerTransactionId,
      ),
      updated: overrides.updated ?? false,
      notApplicable: overrides.notApplicable,
      skipped: overrides.skipped,
    }
  }
}

function overrideOr<T>(override: T | undefined, fallback: T): T {
  return override === undefined ? fallback : override
}

function overrideOrNullable<T>(override: T | undefined | null, fallback: T | null): T | null {
  return override === undefined ? fallback : override
}

/** Default instance wired to the env-configured PaymentServiceClient. */
export const paymentStatusService = new PaymentStatusService()

// Re-export so callers that want the typed error can use it explicitly.
export { PaymentServiceNotFoundError }