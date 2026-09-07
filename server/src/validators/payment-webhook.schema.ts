import { z } from 'zod'

/**
 * Inbound FastAPI -> Express payment webhook payload.
 *
 * FastAPI owns the payment/order state and sends this after a state change;
 * Express only synchronizes its Registration.paymentStatus. `status` uses the
 * FastAPI PaymentStatus enum values (PENDING / PAID / FAILED / REFUNDED). The
 * contract is kept intentionally minimal — no customer/PII fields.
 */
export const paymentWebhookSchema = z.object({
  // Unique, durable idempotency key supplied by FastAPI.
  event_id: z.string().trim().min(1).max(64),
  event_type: z
    .string()
    .trim()
    .min(1)
    .max(64)
    .default('payment.status_changed'),
  // The FastAPI order id; matched against Registration.paymentOrderId.
  order_id: z.string().trim().min(1).max(64),
  payment_id: z.string().trim().min(1).max(64).optional(),
  // FastAPI PaymentStatus enum value.
  status: z.string().trim().min(1).max(32),
  // Authoritative paid amount (FastAPI computes it from the unit price).
  amount: z.coerce.number().optional(),
  provider_transaction_id: z.string().trim().max(255).nullable().optional(),
})

export type PaymentWebhookPayload = z.infer<typeof paymentWebhookSchema>