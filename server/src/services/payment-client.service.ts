import { env } from '../config/env'

// ---------------------------------------------------------------------------
// Types: the exact FastAPI contract from the payment-service integration.
// ---------------------------------------------------------------------------

/** Input to `POST /api/payments` (Express-originated order). */
export interface PaymentCreationInput {
  external_event_id: string
  external_ticket_id: string
  event_name: string
  ticket_name: string
  /** Authoritative unit price supplied by Express; FastAPI computes the total. */
  unit_price: number | string
  currency: string
  quantity: number
  customer_name: string
  customer_email: string
  customer_reference: string
}

/** Response from `POST /api/payments`. */
export interface PaymentCreationResponse {
  order_id: string
  payment_id: string
  payment_url: string | null
}

/** Response from `GET /api/payments/{order_id}/status`. */
export interface PaymentOrderStatus {
  order_id: string
  order_status: string
  payment_id: string
  payment_status: string
  provider_status: string | null
  provider_transaction_id: string | null
  amount: string
  reconciliation: string
}

// ---------------------------------------------------------------------------
// Errors: structured classification so callers can react appropriately.
// ---------------------------------------------------------------------------

export type PaymentServiceOperation = 'createPayment' | 'getOrderStatus'

/** Base error for every payment-service failure. */
export class PaymentServiceError extends Error {
  readonly operation: PaymentServiceOperation
  readonly status?: number

  constructor(operation: PaymentServiceOperation, message: string, status?: number) {
    super(`Payment service ${operation} failed: ${message}`)
    this.name = new.target.name
    this.operation = operation
    this.status = status
  }
}

/**
 * Configuration is missing (e.g. no API key) so no request was sent.
 * Never thrown because the remote service rejected something.
 */
export class PaymentServiceConfigError extends PaymentServiceError {}

/**
 * The payment service could not reliably process/check the request:
 * network/DNS failures, timeouts, malformed responses, and FastAPI 401/503/5xx.
 * This is NOT an Epoint payment failure.
 */
export class PaymentServiceUnavailableError extends PaymentServiceError {}

/** FastAPI rejected the request payload (400/422) or returned an unknown 4xx. */
export class PaymentServiceRequestError extends PaymentServiceError {}

/** FastAPI returned 404 for an unknown order. */
export class PaymentServiceNotFoundError extends PaymentServiceError {}

/** FastAPI successfully handled the request but its provider (Epoint)
 * reported an application-level failure (FastAPI 502). */
export class PaymentServiceProviderError extends PaymentServiceError {}

/** FastAPI returned something whose shape does not match the expected contract. */
export class PaymentServiceInvalidResponseError extends PaymentServiceUnavailableError {}

// ---------------------------------------------------------------------------
// Client
// ---------------------------------------------------------------------------

const DEFAULT_TIMEOUT_MS = 10_000

export interface PaymentServiceClientOptions {
  baseUrl?: string
  apiKey?: string
  timeoutMs?: number
  /** Injectable for tests; defaults to the global `fetch`. */
  fetchImpl?: typeof fetch
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function readString(record: Record<string, unknown>, key: string): string | null {
  const value = record[key]
  return typeof value === 'string' ? value : null
}

function isPaymentCreationResponse(value: unknown): value is PaymentCreationResponse {
  if (!isRecord(value)) return false
  return (
    typeof value.order_id === 'string' &&
    typeof value.payment_id === 'string' &&
    (typeof value.payment_url === 'string' || value.payment_url === null)
  )
}

function isPaymentOrderStatus(value: unknown): value is PaymentOrderStatus {
  if (!isRecord(value)) return false
  return (
    typeof value.order_id === 'string' &&
    typeof value.order_status === 'string' &&
    typeof value.payment_id === 'string' &&
    typeof value.payment_status === 'string' &&
    (typeof value.provider_status === 'string' || value.provider_status === null) &&
    (typeof value.provider_transaction_id === 'string' ||
      value.provider_transaction_id === null) &&
    typeof value.amount === 'string' &&
    typeof value.reconciliation === 'string'
  )
}

/** Extract a short, safe diagnostic (e.g. FastAPI `detail`) from a response. */
function safeErrorDetail(raw: string): string {
  if (!raw) return ''
  try {
    const parsed: unknown = JSON.parse(raw)
    if (isRecord(parsed)) {
      const detail = readString(parsed, 'detail')
      if (detail) return detail
    }
  } catch {
    // Not JSON; fall back to a short snippet of the raw body when it holds text.
  }
  const trimmed = raw.trim()
  return trimmed && trimmed.length <= 120 ? trimmed : ''
}

/** Classifies non-2xx FastAPI responses without ever treating them as an
 * Epoint FAILED payment. */
function classifyError(
  operation: PaymentServiceOperation,
  status: number,
  detail: string,
): PaymentServiceError {
  if (status === 404) {
    return new PaymentServiceNotFoundError(operation, detail || 'order not found', status)
  }
  if (status === 502) {
    return new PaymentServiceProviderError(
      operation,
      detail || 'payment provider rejected the request',
      status,
    )
  }
  if (status >= 500 || status === 401 || status === 503) {
    return new PaymentServiceUnavailableError(
      operation,
      detail || `payment service is unavailable (HTTP ${status})`,
      status,
    )
  }
  return new PaymentServiceRequestError(operation, detail || `request rejected (HTTP ${status})`, status)
}

export class PaymentServiceClient {
  private readonly baseUrl: string
  private readonly apiKey: string
  private readonly timeoutMs: number
  private readonly fetchImpl: typeof fetch

  constructor(options: PaymentServiceClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? env.paymentServiceUrl).replace(/\/+$/, '')
    this.apiKey = options.apiKey ?? env.paymentServiceApiKey
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS
    this.fetchImpl = options.fetchImpl ?? fetch
  }

  /** Create a payment at FastAPI (which then creates the Epoint session).
   * `idempotencyKey` is mandatory and must be the Express Registration id. */
  async createPayment(
    input: PaymentCreationInput,
    idempotencyKey: string,
  ): Promise<PaymentCreationResponse> {
    if (!idempotencyKey) {
      throw new PaymentServiceRequestError(
        'createPayment',
        'idempotency key is required',
      )
    }
    return this.request('createPayment', '/api/payments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Idempotency-Key': idempotencyKey },
      body: JSON.stringify(input),
    }, isPaymentCreationResponse)
  }

  async getOrderStatus(orderId: string): Promise<PaymentOrderStatus> {
    const encoded = encodeURIComponent(orderId)
    return this.request('getOrderStatus', `/api/payments/${encoded}/status`, {
      method: 'GET',
    }, isPaymentOrderStatus)
  }

  private async request<T>(
    operation: PaymentServiceOperation,
    path: string,
    init: RequestInit,
    validate: (value: unknown) => value is T,
  ): Promise<T> {
    if (!this.apiKey) {
      throw new PaymentServiceConfigError(
        operation,
        'PAYMENT_SERVICE_API_KEY is not configured',
      )
    }

    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), this.timeoutMs)
    let response: Response
    try {
      response = await this.fetchImpl(`${this.baseUrl}${path}`, {
        ...init,
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${this.apiKey}`,
          ...init.headers,
        },
        signal: controller.signal,
      })
    } catch (error) {
      if (controller.signal.aborted) {
        throw new PaymentServiceUnavailableError(
          operation,
          `request timed out after ${this.timeoutMs}ms`,
        )
      }
      // fetch rejects with network/DNS/TLS failures; never include the key.
      const reason = error instanceof Error ? error.message : 'network failure'
      throw new PaymentServiceUnavailableError(operation, `network failure: ${reason}`)
    } finally {
      clearTimeout(timer)
    }

    const rawBody = await this.readBody(operation, response)

    if (!response.ok) {
      const detail = safeErrorDetail(rawBody)
      throw classifyError(operation, response.status, detail)
    }

    let parsed: unknown
    try {
      parsed = rawBody ? JSON.parse(rawBody) : null
    } catch {
      throw new PaymentServiceInvalidResponseError(
        operation,
        'payment service returned a non-JSON response',
        response.status,
      )
    }

    if (!validate(parsed)) {
      throw new PaymentServiceInvalidResponseError(
        operation,
        'payment service returned an unexpected response shape',
        response.status,
      )
    }
    return parsed
  }

  private async readBody(
    operation: PaymentServiceOperation,
    response: Response,
  ): Promise<string> {
    try {
      return await response.text()
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'could not read body'
      throw new PaymentServiceUnavailableError(
        operation,
        `failed to read payment service response: ${reason}`,
      )
    }
  }
}

/** Default client wired to `env`. Later services should import this singleton. */
export const paymentServiceClient = new PaymentServiceClient()