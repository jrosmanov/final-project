import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  PaymentServiceClient,
  PaymentServiceConfigError,
  PaymentServiceError,
  PaymentServiceInvalidResponseError,
  PaymentServiceNotFoundError,
  PaymentServiceProviderError,
  PaymentServiceRequestError,
  PaymentServiceUnavailableError,
  type PaymentCreationInput,
} from './payment-client.service'

const BASE_URL = 'http://payments.example.test'
const API_KEY = 'test-shared-api-key'
const REGISTRATION_ID = 'reg_cuid_0001'
const ORDER_ID = '0f8fad5b-d9cb-469f-a165-70867728950e'

function input(): PaymentCreationInput {
  return {
    external_event_id: 'evt_cuid_0001',
    external_ticket_id: 'tier_cuid_0001',
    event_name: 'Baku Tech Summit',
    ticket_name: 'Standard',
    unit_price: '25.00',
    currency: 'AZN',
    quantity: 2,
    customer_name: 'John Doe',
    customer_email: 'john@example.com',
    customer_reference: REGISTRATION_ID,
  }
}

interface RecordedRequest {
  url: string
  method: string
  headers: Record<string, string>
  body: string | null
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

/** Builds a fetch stub that records every request and returns queued responses. */
function stubFetch(recorded: RecordedRequest[], responses: Response[]) {
  type FetchArgs = Parameters<typeof fetch>
  const mock = async (url: FetchArgs[0], init?: FetchArgs[1]): Promise<Response> => {
    recorded.push({
      url: String(url),
      method: init?.method ?? 'GET',
      headers: toHeaderMap(init?.headers),
      body: typeof init?.body === 'string' ? init.body : null,
    })
    const response = responses.shift()
    if (!response) throw new Error('unexpected fetch call')
    return response
  }
  return mock as unknown as typeof fetch
}

/** A fetch stub that hangs until the request is aborted, then rejects with an
 * AbortError exactly like the real fetch would on timeout. */
function abortingFetch(): typeof fetch {
  type FetchArgs = Parameters<typeof fetch>
  return (async (_url: FetchArgs[0], init?: FetchArgs[1]): Promise<Response> => {
    return new Promise<Response>((_resolve, reject) => {
      const signal = init?.signal
      if (signal?.aborted) {
        reject(abortError())
        return
      }
      signal?.addEventListener('abort', () => reject(abortError()))
    })
  }) as unknown as typeof fetch
}

function abortError(): Error {
  return Object.assign(new Error('The operation was aborted.'), { name: 'AbortError' })
}

function toHeaderMap(headers: RequestInit['headers'] | undefined): Record<string, string> {
  const map: Record<string, string> = {}
  if (!headers) return map
  if (headers instanceof Headers) {
    headers.forEach((value, key) => {
      map[key.toLowerCase()] = value
    })
    return map
  }
  if (Array.isArray(headers)) {
    for (const [key, value] of headers) map[key.toLowerCase()] = value
    return map
  }
  for (const [key, value] of Object.entries(headers)) {
    map[key.toLowerCase()] = String(value)
  }
  return map
}

function makeClient(recorded: RecordedRequest[], ...responses: Response[]) {
  return new PaymentServiceClient({
    baseUrl: BASE_URL,
    apiKey: API_KEY,
    timeoutMs: 5000,
    fetchImpl: stubFetch(recorded, responses),
  })
}

// --- createPayment ---------------------------------------------------------

test('createPayment sends POST to the payments endpoint with JSON body', async () => {
  const recorded: RecordedRequest[] = []
  const client = makeClient(
    recorded,
    jsonResponse({
      order_id: ORDER_ID,
      payment_id: 'pay_0001',
      payment_url: 'https://epoint.example/pay',
    }),
  )

  const result = await client.createPayment(input(), REGISTRATION_ID)

  assert.equal(recorded.length, 1)
  assert.equal(recorded[0].url, `${BASE_URL}/api/payments`)
  assert.equal(recorded[0].method, 'POST')
  assert.match(recorded[0].headers['content-type'] ?? '', /application\/json/)
  assert.equal(recorded[0].body, JSON.stringify(input()))
  assert.equal(result.order_id, ORDER_ID)
  assert.equal(result.payment_url, 'https://epoint.example/pay')
})

test('createPayment sends Authorization and X-Idempotency-Key headers', async () => {
  const recorded: RecordedRequest[] = []
  const client = makeClient(
    recorded,
    jsonResponse({ order_id: ORDER_ID, payment_id: 'pay_0001', payment_url: null }),
  )

  await client.createPayment(input(), REGISTRATION_ID)

  assert.equal(recorded[0].headers.authorization, `Bearer ${API_KEY}`)
  assert.equal(recorded[0].headers['x-idempotency-key'], REGISTRATION_ID)
})

test('createPayment returns null payment_url when FastAPI has none', async () => {
  const recorded: RecordedRequest[] = []
  const client = makeClient(
    recorded,
    jsonResponse({ order_id: ORDER_ID, payment_id: 'pay_0001', payment_url: null }),
  )

  const result = await client.createPayment(input(), REGISTRATION_ID)

  assert.equal(result.payment_url, null)
})

test('createPayment rejects a request without an idempotency key', async () => {
  const recorded: RecordedRequest[] = []
  const client = makeClient(recorded)

  await assert.rejects(
    client.createPayment(input(), ''),
    (error) =>
      error instanceof PaymentServiceRequestError &&
      error.operation === 'createPayment',
  )
  assert.equal(recorded.length, 0)
})

// --- createPayment errors --------------------------------------------------

test('createPayment maps 4xx to a request error', async () => {
  const recorded: RecordedRequest[] = []
  const client = makeClient(
    recorded,
    jsonResponse({ detail: 'either ticket_id or unit_price is required' }, 422),
  )

  await assert.rejects(
    client.createPayment(input(), REGISTRATION_ID),
    (error) =>
      error instanceof PaymentServiceRequestError &&
      error.status === 422 &&
      /ticket_id or unit_price/.test(error.message),
  )
})

test('createPayment maps 5xx to an unavailable error', async () => {
  const recorded: RecordedRequest[] = []
  const client = makeClient(
    recorded,
    jsonResponse({ detail: 'internal error' }, 500),
  )

  await assert.rejects(
    client.createPayment(input(), REGISTRATION_ID),
    (error) =>
      error instanceof PaymentServiceUnavailableError && error.status === 500,
  )
})

test('createPayment maps FastAPI 503 (key not configured) to unavailable', async () => {
  const recorded: RecordedRequest[] = []
  const client = makeClient(
    recorded,
    jsonResponse({ detail: 'Service authentication is not configured' }, 503),
  )

  await assert.rejects(
    client.createPayment(input(), REGISTRATION_ID),
    (error) =>
      error instanceof PaymentServiceUnavailableError &&
      error.status === 503,
  )
})

test('createPayment maps FastAPI 502 (Epoint provider) to provider error', async () => {
  const recorded: RecordedRequest[] = []
  const client = makeClient(
    recorded,
    jsonResponse({ detail: 'Payment provider is temporarily unavailable' }, 502),
  )

  await assert.rejects(
    client.createPayment(input(), REGISTRATION_ID),
    (error) =>
      error instanceof PaymentServiceProviderError && error.status === 502,
  )
})

test('createPayment maps 401 (auth) to unavailable, not provider failure', async () => {
  const recorded: RecordedRequest[] = []
  const client = makeClient(
    recorded,
    jsonResponse({ detail: 'Invalid service API key' }, 401),
  )

  await assert.rejects(
    client.createPayment(input(), REGISTRATION_ID),
    (error) =>
      error instanceof PaymentServiceUnavailableError &&
      !(error instanceof PaymentServiceProviderError) &&
      error.status === 401,
  )
})

// --- timeouts / network ----------------------------------------------------

test('createPayment times out and reports unavailable', async () => {
  const recorded: RecordedRequest[] = []
  const client = new PaymentServiceClient({
    baseUrl: BASE_URL,
    apiKey: API_KEY,
    timeoutMs: 60,
    fetchImpl: abortingFetch(),
  })

  await assert.rejects(
    client.createPayment(input(), REGISTRATION_ID),
    (error) =>
      error instanceof PaymentServiceUnavailableError &&
      /timed out/.test(error.message),
  )
  assert.equal(recorded.length, 0)
})

test('createPayment maps a network failure to unavailable', async () => {
  const failing = new PaymentServiceClient({
    baseUrl: BASE_URL,
    apiKey: API_KEY,
    timeoutMs: 1000,
    fetchImpl: (async () => {
      throw new TypeError('fetch failed')
    }) as unknown as typeof fetch,
  })

  await assert.rejects(
    failing.createPayment(input(), REGISTRATION_ID),
    (error) =>
      error instanceof PaymentServiceUnavailableError &&
      /network failure/.test(error.message),
  )
})

// --- malformed / invalid responses -----------------------------------------

test('createPayment rejects a non-JSON success response', async () => {
  const recorded: RecordedRequest[] = []
  const client = makeClient(recorded, new Response('not json at all', { status: 200 }))

  await assert.rejects(
    client.createPayment(input(), REGISTRATION_ID),
    (error) => error instanceof PaymentServiceInvalidResponseError,
  )
})

test('createPayment rejects a response with an unexpected shape', async () => {
  const recorded: RecordedRequest[] = []
  const client = makeClient(recorded, jsonResponse({ nope: true }))

  await assert.rejects(
    client.createPayment(input(), REGISTRATION_ID),
    (error) => error instanceof PaymentServiceInvalidResponseError,
  )
})

// --- getOrderStatus --------------------------------------------------------

test('getOrderStatus sends GET to the order status endpoint', async () => {
  const recorded: RecordedRequest[] = []
  const client = makeClient(
    recorded,
    jsonResponse({
      order_id: ORDER_ID,
      order_status: 'PAID',
      payment_id: 'pay_0001',
      payment_status: 'PAID',
      provider_status: 'success',
      provider_transaction_id: 'te_123',
      amount: '50.00',
      reconciliation: 'finalized',
    }),
  )

  const result = await client.getOrderStatus(ORDER_ID)

  assert.equal(recorded.length, 1)
  assert.equal(recorded[0].url, `${BASE_URL}/api/payments/${ORDER_ID}/status`)
  assert.equal(recorded[0].method, 'GET')
  assert.equal(recorded[0].headers.authorization, `Bearer ${API_KEY}`)
  assert.equal(result.order_status, 'PAID')
  assert.equal(result.payment_status, 'PAID')
  assert.equal(result.provider_status, 'success')
  assert.equal(result.provider_transaction_id, 'te_123')
})

test('getOrderStatus maps 404 to a not-found error', async () => {
  const recorded: RecordedRequest[] = []
  const client = makeClient(
    recorded,
    jsonResponse({ detail: 'Payment not found' }, 404),
  )

  await assert.rejects(
    client.getOrderStatus(ORDER_ID),
    (error) =>
      error instanceof PaymentServiceNotFoundError &&
      error.operation === 'getOrderStatus' &&
      error.status === 404,
  )
})

test('getOrderStatus maps 5xx to an unavailable error', async () => {
  const recorded: RecordedRequest[] = []
  const client = makeClient(
    recorded,
    jsonResponse({ detail: 'boom' }, 500),
  )

  await assert.rejects(
    client.getOrderStatus(ORDER_ID),
    (error) =>
      error instanceof PaymentServiceUnavailableError && error.status === 500,
  )
})

test('getOrderStatus maps a network failure to unavailable', async () => {
  const failing = new PaymentServiceClient({
    baseUrl: BASE_URL,
    apiKey: API_KEY,
    timeoutMs: 1000,
    fetchImpl: (async () => {
      throw new TypeError('fetch failed')
    }) as unknown as typeof fetch,
  })

  await assert.rejects(
    failing.getOrderStatus(ORDER_ID),
    (error) =>
      error instanceof PaymentServiceUnavailableError &&
      /network failure/.test(error.message),
  )
})

// --- security --------------------------------------------------------------

test('errors never expose the API key', async () => {
  const secretKey = 'super-secret-api-key-value'
  const scenarios: Array<[Response, new (...args: never[]) => PaymentServiceError]> =
    [
      [jsonResponse({ detail: 'auth' }, 401), PaymentServiceUnavailableError],
      [jsonResponse({ detail: 'provider' }, 502), PaymentServiceProviderError],
      [jsonResponse({ detail: 'bad request' }, 422), PaymentServiceRequestError],
      [jsonResponse({ detail: 'missing' }, 404), PaymentServiceNotFoundError],
      [jsonResponse({ detail: 'internal' }, 500), PaymentServiceUnavailableError],
      [new Response('raw error text', { status: 500 }), PaymentServiceUnavailableError],
    ]

  for (const [response, ErrorClass] of scenarios) {
    const recorded: RecordedRequest[] = []
    const client = new PaymentServiceClient({
      baseUrl: BASE_URL,
      apiKey: secretKey,
      timeoutMs: 1000,
      fetchImpl: stubFetch(recorded, [response]),
    })
    let thrown: unknown
    try {
      await client.createPayment(input(), REGISTRATION_ID)
    } catch (error) {
      thrown = error
    }
    assert.ok(thrown instanceof ErrorClass, `expected ${ErrorClass.name}`)
    assert.ok(
      !String(thrown.message).includes(secretKey),
      'error leaked the API key',
    )
  }
})

test('unconfigured API key fails clearly without calling fetch', async () => {
  const recorded: RecordedRequest[] = []
  const client = new PaymentServiceClient({
    baseUrl: BASE_URL,
    apiKey: '',
    timeoutMs: 1000,
    fetchImpl: stubFetch(recorded, []),
  })

  await assert.rejects(
    client.createPayment(input(), REGISTRATION_ID),
    (error) =>
      error instanceof PaymentServiceConfigError &&
      /PAYMENT_SERVICE_API_KEY/.test(error.message),
  )
  assert.equal(recorded.length, 0)
})

test('timeout error is not a provider failure', async () => {
  const client = new PaymentServiceClient({
    baseUrl: BASE_URL,
    apiKey: API_KEY,
    timeoutMs: 60,
    fetchImpl: abortingFetch(),
  })

  await assert.rejects(
    client.getOrderStatus(ORDER_ID),
    (error) =>
      error instanceof PaymentServiceUnavailableError &&
      !(error instanceof PaymentServiceProviderError),
  )
})