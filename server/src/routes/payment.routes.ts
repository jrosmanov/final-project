import express, { Router } from 'express'
import * as paymentController from '../controllers/payment.controller'
import { asyncHandler } from '../lib/async-handler'

/**
 * FastAPI -> Express payment webhook.
 *
 * The route carries its own `express.raw` parser so it sees the exact raw
 * request bytes for HMAC verification. This router is mounted before the
 * global `express.json()` in `app.ts`; other routes are unaffected.
 */
export const paymentWebhookRouter = Router()

paymentWebhookRouter.post(
  '/webhook',
  // `type: () => true` parses any content type into a Buffer (req.body),
  // preserving the exact bytes the sender signed.
  express.raw({ type: () => true, limit: '64kb' }),
  asyncHandler(paymentController.handlePaymentWebhook),
)