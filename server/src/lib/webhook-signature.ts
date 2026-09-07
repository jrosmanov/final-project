import { createHmac, timingSafeEqual } from 'node:crypto'

export const PAYMENT_WEBHOOK_SIGNATURE_HEADER = 'x-payment-webhook-signature'

/**
 * Hex-encoded HMAC-SHA256 of the raw request body using the configured
 * PAYMENT_WEBHOOK_SECRET. The signature must be computed over the exact raw
 * bytes (never re-serialized JSON).
 */
export function computeWebhookSignature(rawBody: Buffer | string, secret: string): string {
  return createHmac('sha256', secret).update(rawBody).digest('hex')
}

/**
 * Timing-safe verification of the supplied signature header.
 *
 * Returns false (never throws) for missing secrets, missing headers and
 * malformed signatures, so callers can reject with 401 without an uncaught
 * exception.
 */
export function verifyWebhookSignature(
  rawBody: Buffer | string,
  signatureHeader: string | undefined,
  secret: string,
): boolean {
  if (!secret) return false
  if (!signatureHeader) return false
  const provided = signatureHeader.trim()
  // A valid SHA-256 hex digest is exactly 64 hex characters.
  if (!/^[0-9a-fA-F]{64}$/.test(provided)) return false

  const expected = computeWebhookSignature(rawBody, secret)
  const expectedBuffer = Buffer.from(expected, 'hex')
  const providedBuffer = Buffer.from(provided, 'hex')
  if (expectedBuffer.length !== providedBuffer.length) return false
  return timingSafeEqual(expectedBuffer, providedBuffer)
}