import { prisma } from '../lib/prisma'
import { isPrismaUniqueViolation } from '../lib/prisma-error'
import type { PaymentWebhookPayload } from '../validators/payment-webhook.schema'
import {
  mapProviderStatus,
  normalizeAmount,
  PaymentStatusService,
  paymentStatusService,
  type PaymentStatusResult,
} from './payment-status.service'

export interface WebhookProcessingResult {
  event_id: string
  handled: boolean
  /** True when this event_id was already claimed (duplicate delivery). */
  duplicate?: boolean
  order_id: string
  registrationId: string | null
  /** Present only when the event was applied or evaluated. */
  result?: PaymentStatusResult
  /** Machine-readable reason an otherwise-valid event changed nothing. */
  skipped?: 'unmapped-status' | 'invalid-transition' | 'idempotent'
  /** Set for a valid signature whose order has no Registration. */
  unknownOrder?: boolean
}

/**
 * Business processing for the FastAPI -> Express payment webhook.
 *
 * The route stays thin: verify signature + validate payload, then delegate
 * here for durable idempotency and the shared payment-state transition logic.
 */
export class PaymentWebhookService {
  constructor(private readonly statusService: PaymentStatusService = paymentStatusService) {}

  /**
   * Process a single validated webhook payload. Idempotent by `event_id`:
   * the first valid delivery claims the event and applies its state; every
   * later duplicate returns a successful no-op result.
   */
  async processWebhook(payload: PaymentWebhookPayload): Promise<WebhookProcessingResult> {
    const { event_id, event_type, order_id, status, amount, provider_transaction_id } = payload

    // 1. Durable, atomic claim. Only one request can ever claim an event_id.
    const claimed = await this.claimEvent(event_id, order_id, event_type)
    if (!claimed) {
      return {
        event_id,
        handled: true,
        duplicate: true,
        order_id,
        registrationId: null,
      }
    }

    // 2. Resolve the Registration by its unique payment order id.
    const registration = await prisma.registration.findUnique({
      where: { paymentOrderId: order_id },
    })
    if (!registration) {
      // FastAPI is not the owner of TƏMAS registrations; never invent one.
      return {
        event_id,
        handled: true,
        order_id,
        registrationId: null,
        unknownOrder: true,
      }
    }

    // 3. Map FastAPI status and apply the shared transition rules.
    const mapped = mapProviderStatus(status)
    if (!mapped) {
      return {
        event_id,
        handled: true,
        order_id,
        registrationId: registration.id,
        skipped: 'unmapped-status',
      }
    }

    const result = await this.statusService.applyPaymentStatus(registration.id, {
      paymentStatus: mapped,
      paidAmount: normalizeAmount(amount),
      providerTransactionId: provider_transaction_id ?? null,
    })

    // 4. Mark the event processed (best effort; the claim already guards
    //    against any duplicate effect).
    await prisma.paymentWebhookEvent.update({
      where: { eventId: event_id },
      data: { processedAt: new Date() },
    })

    return {
      event_id,
      handled: true,
      order_id,
      registrationId: registration.id,
      result,
      skipped: result.skipped,
    }
  }

  private async claimEvent(
    eventId: string,
    orderId: string,
    eventType: string,
  ): Promise<boolean> {
    try {
      await prisma.paymentWebhookEvent.create({
        data: { eventId, orderId, eventType },
      })
      return true
    } catch (error) {
      // A unique-constraint violation means a concurrent/earlier delivery
      // already claimed this event: treat as duplicate.
      if (isPrismaUniqueViolation(error)) return false
      throw error
    }
  }
}

/** Default instance wired to the shared PaymentStatusService. */
export const paymentWebhookService = new PaymentWebhookService()