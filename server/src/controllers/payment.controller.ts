import type { Request, Response } from 'express'
import { env } from '../config/env'
import { badRequest, HttpError, unauthorized } from '../lib/http-error'
import { verifyWebhookSignature } from '../lib/webhook-signature'
import { validate } from '../middlewares/validate.middleware'
import { paymentWebhookService } from '../services/payment-webhook.service'
import { paymentWebhookSchema } from '../validators/payment-webhook.schema'

/**
 * FastAPI -> Express payment webhook.
 *
 * Authentication is exclusively the HMAC signature over the raw request
 * body — this is a server-to-server endpoint and intentionally does NOT use
 * user JWT authentication.
 */
export async function handlePaymentWebhook(req: Request, res: Response) {
  // The webhook secret is required; never silently accept unsigned webhooks.
  if (!env.paymentWebhookSecret) {
    throw new HttpError(500, 'Webhook imza məxfiliyi konfiqurasiya olunmayıb.')
  }

  const raw = req.body
  if (!Buffer.isBuffer(raw)) {
    throw badRequest('Webhook xam gövdəsi mövcud deyil.')
  }

  const signature = req.header('x-payment-webhook-signature')
  if (!verifyWebhookSignature(raw, signature, env.paymentWebhookSecret)) {
    throw unauthorized('Etibarsız webhook imzası.')
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(raw.toString('utf8'))
  } catch {
    throw badRequest('Webhook gövdəsi etibarlı JSON deyil.')
  }

  const payload = validate(paymentWebhookSchema, parsed)
  const result = await paymentWebhookService.processWebhook(payload)
  res.json(result)
}