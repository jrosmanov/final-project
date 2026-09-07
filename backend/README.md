# E-Bilet Payment Backend

FastAPI + PostgreSQL payment microservice for the **TƏMAS** event platform (and
the legacy E-Bilet React project). It owns **payment processing and Epoint
integration**: database models (Order, Payment, IssuedTicket), Alembic
migrations, Epoint payment creation/callbacks/status reconciliation, and ticket
issuance (secure HMAC-signed QR + PDF).

Since the TƏMAS Express backend is the application/business source of truth,
FastAPI can also act as a pure payment service for it: Express-originated
payments do **not** require a local FastAPI Event/Ticket row, and Express and
FastAPI use **separate databases** connected over HTTP.

```text
TƏMAS Frontend
      ↓
Express Backend     (source of truth: users, events, ticket tiers,
      |              registrations, check-in, analytics)
      ↓ HTTP (Bearer API key)
FastAPI Payment Service   (source of truth: orders, payments, Epoint,
      ↓                    callbacks, reconciliation)
Epoint
```

What remains **not implemented yet**: outbound webhooks (FastAPI → Express),
ticket delivery (email/SMS), QR scanning/check-in, and user-facing
authentication.

## Technology stack

- Python 3.13
- FastAPI
- PostgreSQL
- SQLAlchemy 2.x (modern declarative style)
- Alembic
- Pydantic v2 + pydantic-settings
- httpx (Epoint HTTP client)
- pytest

## Project structure

```text
backend/
├── app/
│   ├── main.py              # FastAPI application
│   ├── config.py            # Pydantic settings (env vars)
│   ├── database.py          # Engine, session factory, get_db dependency
│   ├── api/
│   │   ├── dependencies.py  # Service-to-service Bearer API-key auth
│   │   ├── health.py        # GET /health
│   │   ├── payments.py      # POST /api/payments, callback, status, issue-ticket
│   │   └── tickets.py       # Ticket retrieval + PDF download
│   ├── models/              # Event, Ticket, Order, Payment, IssuedTicket
│   ├── schemas/
│   │   ├── payment.py       # Payment request/response schemas
│   │   ├── epoint_callback.py  # Epoint callback payload schema
│   │   └── ticket.py        # Ticket response schemas
│   └── services/
│       ├── epoint.py        # Signature/encoding helpers (data + signature)
│       ├── epoint_client.py # EpointClient (signing + HTTP to Epoint)
│       ├── payment.py       # PaymentService (business/database logic)
│       ├── payment_reconciliation.py  # status reconciliation
│       ├── ticket_issuance.py         # paid order -> issued tickets
│       ├── ticket_qr.py               # HMAC-signed ticket QR payloads
│       ├── ticket_pdf.py              # reportlab ticket PDF rendering
│       └── ticket_storage.py          # isolated PDF storage
├── alembic/                 # Migrations
├── tests/
├── requirements.txt
├── .env.example
└── pytest.ini
```

## 1. Create the PostgreSQL database

With PostgreSQL running locally:

```sql
CREATE DATABASE e_bilet;
```

Adjust the credentials in `.env` if needed (see below).

## 2. Configure `.env`

```bash
cp .env.example .env
```

Edit `.env`:

```env
DATABASE_URL=postgresql+psycopg://postgres:postgres@localhost:5432/e_bilet
EPOINT_PUBLIC_KEY=
EPOINT_PRIVATE_KEY=
EPOINT_API_URL=https://epoint.az/api/1/request
EPOINT_CURRENCY=AZN
EPOINT_LANGUAGE=az
EPOINT_SUCCESS_REDIRECT_URL=
EPOINT_ERROR_REDIRECT_URL=
```

`EPOINT_*` are the Epoint merchant credentials and payment defaults used for
request signing (`data` + `signature`) and for building the payment request.
Never commit real credentials.

## 3. Install dependencies

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate        # Windows
source .venv/bin/activate     # macOS/Linux
pip install -r requirements.txt
```

## 4. Run Alembic migrations

From `backend/`:

```bash
alembic upgrade head
```

Optional round-trip check:

```bash
alembic downgrade base
alembic upgrade head
```

## 5. Start FastAPI

```bash
uvicorn app.main:app --reload
```

Verify the health endpoint:

```bash
curl http://127.0.0.1:8000/health
# {"status":"ok"}
```

## 6. Run tests

```bash
pytest
```

The test suite runs against a dedicated `e_bilet_test` database (derived from
`DATABASE_URL`) and replaces the Epoint HTTP layer with an in-process fake
transport. No real Epoint requests are made by the automated tests.

## Create a payment

```bash
curl -X POST http://127.0.0.1:8000/api/payments \
  -H "Content-Type: application/json" \
  -d '{"ticket_id":"<uuid>","quantity":2,"customer_name":"John Doe","customer_email":"john@example.com"}'
```

The amount is always computed server-side as `ticket.price x quantity` and the
`order_id`/`amount` are never trusted from the client. On success the response
contains `order_id`, `payment_id` and `payment_url` (the Epoint redirect URL).

## Epoint integration

The architecture isolates Epoint-specific logic:

```text
API
↓
PaymentService  (business/database logic)
↓
EpointClient    (signing + HTTP to Epoint)
↓
Epoint API
```

Implemented so far:

- Epoint `data` + `signature` helpers (`app/services/epoint.py`)
- `EpointClient.create_payment` → POST `https://epoint.az/api/1/request`
  (`app/services/epoint_client.py`)
- `EpointClient.get_payment_status` → POST `https://epoint.az/api/1/get-status`
- `PaymentService.create_payment` creates a PENDING Order + PENDING Payment,
  calls Epoint, saves the transaction ID/redirect URL, and returns the URL
  (`app/services/payment.py`)

Not yet implemented (later tasks): ticket delivery (email/SMS), QR
scanning/check-in, frontend integration, authentication.

## Epoint callback (`POST /api/payments/epoint/callback`)

After payment, Epoint sends a server-to-server POST to your `result_url` with
`data` and `signature` form fields. **The browser success/error redirect is NOT
trusted; this callback is the authoritative payment confirmation.**

The callback URL is configured in the **Epoint merchant panel** (not per
payment).

Flow:

1. Form fields `data` + `signature` are required.
2. The signature is verified with the Piece-2 helpers (`verify_signature`),
   used with the private key from `EPOINT_PRIVATE_KEY`.
3. `data` is Base64-decoded and checked to be a JSON object.
4. The payload is validated against a Pydantic schema (`order_id`, `status`,
   `amount`, optional provider fields).
5. The internal `Order` is located via `order_id` (a server-generated UUID).
6. For `success`, the callback `amount` must equal `Order.amount`/`Payment.amount`
   (exact `Decimal` comparison); a mismatch is rejected and nothing is marked PAID.
7. The payment/order are finalized atomically (single commit).
8. Returns `HTTP 200` with body `OK` (Epoint retries on non-200).

Currencies are not stored on the models, so only the amount is validated;
callback `currency` is accepted and ignored.

### Epoint status → internal status mapping

| Epoint status    | Payment / Order status |
|------------------|------------------------|
| `success`        | `PAID`                 |
| `failed`         | `FAILED`               |
| `error`          | `FAILED`               |
| `server_error`   | `FAILED`               |
| `returned`       | `REFUNDED`             |
| `new`            | unchanged (`PENDING`)  |

### Idempotency / state machine

A callback with the same status as the current internal state is a no-op
(duplicate callbacks are harmless). Final states are protected:

- `PAID` is never downgraded by a later `failed`/`error` callback.
- A verified `success` may finalize from `PENDING` or `FAILED`.
- `returned` transitions `PAID → REFUNDED` (legitimate refund event).
- `REFUNDED` is protected against further `success`/`failed` callbacks.
- Unknown order or order without an Epoint payment returns an error and marks
  nothing.

### Testing the callback locally

The automated tests build signed callbacks with test keys and POST them to the
endpoint, so no real Epoint interaction is needed:

```bash
pytest tests/test_callback.py
```

To simulate a callback manually, add a real `e_bilet` order via
`POST /api/payments`, then send a signed callback (see `tests/test_callback.py`
for the exact signing recipe) to `http://127.0.0.1:8000/api/payments/epoint/callback`.

No new environment variables are required for the callback; it reuses
`EPOINT_PUBLIC_KEY` / `EPOINT_PRIVATE_KEY`.

## Payment status & reconciliation

> The callback is the normal, authoritative payment-confirmation mechanism.
> Reconciliation is the **recovery** mechanism used when callback processing is
> delayed, lost, or otherwise incomplete.

### Status check API (`EpointClient`)

`EpointClient.get_payment_status(transaction_id)` POSTs
`https://epoint.az/api/1/get-status` (configurable via `EPOINT_STATUS_URL`) with
`public_key` + `transaction` signed exactly like payment creation, and returns a
validated `EpointStatusResponse` (status, order_id, amount, transaction,
bank_transaction, rrn, bank_response, etc.). Network/timeout/HTTP errors raise
`EpointConnectionError`; malformed/unexpected bodies raise
`EpointInvalidResponseError`.

### Status endpoint (`GET /api/payments/{order_id}/status`)

Returns the internal state and reconciles it against Epoint when a provider
transaction ID exists:

```json
{
  "order_id": "...",
  "order_status": "PAID",
  "payment_id": "...",
  "payment_status": "PAID",
  "provider_status": "success",
  "provider_transaction_id": "te_...",
  "amount": "50.00",
  "reconciliation": "finalized"
}
```

- `provider_status` is the Epoint-reported status (or `null` when Epoint could
  not be reached).
- `reconciliation` is the outcome: `finalized`, `duplicate`, `noop`,
  `conflict_ignored`, `unavailable`, `invalid_response`, `amount_mismatch`,
  `order_mismatch`, `transaction_mismatch`, `validation_error`, or `skipped`.
- A temporary Epoint/network failure leaves the internal payment unchanged
  (still PENDING) — "could not determine status" is never treated as FAILED.
- Unknown order / order without an Epoint payment → `404`.

### Status → internal status mapping

Same as callbacks:

| Epoint status  | Payment / Order status |
|----------------|------------------------|
| `success`      | `PAID`                 |
| `failed`       | `FAILED`               |
| `error`        | `FAILED`               |
| `server_error` | `FAILED`               |
| `returned`     | `REFUNDED`             |
| `new`          | unchanged (`PENDING`)  |

### Reconciliation service

`PaymentReconciliationService` (`app/services/payment_reconciliation.py`):

- `find_reconcilable_payments()` selects Epoint payments that are PENDING, have
  a provider transaction ID, are older than `RECONCILIATION_PENDING_MINUTES`
  (default `5`), and were last reconciled before that window (`reconciled_at`
  is tracked on the `payments` table, migration `0003`). This bounds Epoint
  queries instead of polling forever.
- `reconcile_pending()` checks each due payment against Epoint and feeds the
  result into the **same** finalization/state machine used by callbacks
  (`PaymentService.finalize_from_provider`); it never creates Orders/Payments.
- `reconcile_payment(order, payment)` reconciles a single payment (used by the
  status endpoint).

Validation before finalization: the provider `order_id` must match (when
present), the provider `transaction` must match, and for `success` the provider
`amount` must equal `Payment.amount` exactly (`Decimal`). If Epoint cannot be
reached the payment is left untouched for the next retry.

Idempotency/concurrency: reconciliation is idempotent (already-finalized states
are no-ops) and the Epoint payment row is locked (`SELECT ... FOR UPDATE`)
during lookup so concurrent callback + reconciliation runs on the same payment
serialize into a consistent state.

### Invoking reconciliation locally

Status of a single payment (also reconciles):

```bash
curl http://127.0.0.1:8000/api/payments/<order-uuid>/status
```

Batch reconciliation (e.g. future cron trigger):

```bash
python -c "
import asyncio
from app.database import SessionLocal
from app.services.epoint_client import get_epoint_client
from app.services.payment import PaymentService
from app.services.payment_reconciliation import PaymentReconciliationService

async def run():
    db = SessionLocal()
    epoint = get_epoint_client()
    service = PaymentService(db, epoint)
    recon = PaymentReconciliationService(db, epoint, payment_service=service)
    try:
        results = await recon.reconcile_pending()
        for r in results:
            print(r.outcome, r.order_id, r.transaction_id)
    finally:
        db.close()

asyncio.run(run())
"
```

New environment variables: `EPOINT_STATUS_URL` and
`RECONCILIATION_PENDING_MINUTES` (see `.env.example`).

## Ticket issuance, secure QR & PDF

> A ticket can only be issued for a successfully paid order.
>
> The QR code is cryptographically signed and must be verified server-side by
> the future scanning/check-in system.

Flow:

```text
Payment = PAID
   ↓
issue_tickets_for_order(order_id)
   ↓
N issued tickets (N = order.quantity)
   ↓
HMAC-SHA256 signed QR per ticket
   ↓
reportlab PDF per ticket → storage
```

### Ticket model

`IssuedTicket` (new table `issued_tickets`) represents a concrete issued ticket
(distinct from `Ticket`, which is the ticket type/product). Fields: `id` (UUID),
`order_id`, `event_id`, `ticket_type_id`, `position` (1..N within the order),
`attendee_name`, `qr_code`, `pdf_path`, `status` (`ACTIVE`/`CANCELLED`),
timestamps. A `UNIQUE(order_id, position)` constraint enforces exactly
`quantity` tickets per order and makes issuance idempotent.

### Quantity behavior

An order with `quantity = N` produces **N** issued tickets, each with its own
UUID and signed QR (`position` 1..N). Re-issuing the same order returns the
existing tickets and never creates duplicates. `attendee_name` is copied from
the order's `customer_name`.

### QR format & signing

QR payload format:

```text
<base64url(json)>.<base64url(hmac_sha256(secret, base64url(json)))>
```

where the JSON claims are `{"v": 1, "tid": <ticket_id>, "eid": <event_id>,
"exp": <unix expiry>}`. Only the ticket ID, event ID and optional expiry are in
the QR — no card data, no Epoint keys, no payment credentials. Verification
(`app/services/ticket_qr.py`) validates the version, the HMAC with
`hmac.compare_digest` (constant time), the optional expiration, and (when
requested) the ticket/event IDs; every failure returns `None`.

Configure the secret via `QR_SECRET` (see `.env.example`). Issuance fails
safely if it is empty/missing. `TICKET_EXPIRY_DAYS` (default `365`) controls
the QR expiry. The future check-in system will consume `verify_ticket_qr`.

### PDF generation & storage

`app/services/ticket_pdf.py` renders an A5 PDF (reportlab) with the issuer
name, event name, ticket type, attendee name, ticket ID, the signed QR, and a
print date. `app/services/ticket_storage.py` writes files to
`TICKET_STORAGE_DIR` as `<ticket_id>.pdf` (never from client input) behind a
small interface that can later be swapped for S3/R2.

### Issuance service & transaction safety

`TicketIssuanceService.issue_tickets_for_order(order_id)`:

1. Loads and locks the order (`SELECT ... FOR UPDATE`), rejects non-`PAID`
   orders (`OrderNotPaidError`), reads `quantity` from the database.
2. Returns existing tickets if already issued (idempotent).
3. Creates the ticket rows, signs QRs, renders PDFs, writes files, and commits
   **atomically**. On any failure it rolls back the DB and removes PDF files
   written during that attempt, so the DB and filesystem never disagree.

A future background worker can simply call
`issue_tickets_for_order(order_id)`; the design is retryable and idempotent
rather than being coupled to the Epoint callback request.

### Ticket endpoints

```text
POST /api/payments/{order_id}/issue-ticket   → { order_id, tickets: [...] }
GET  /api/tickets/{ticket_id}                → safe ticket JSON (id, event, ticket_type, attendee_name, status, position, pdf_url, qr)
GET  /api/tickets/{ticket_id}/pdf            → application/pdf download (404 if missing)
```

The issue endpoint rejects unknown orders (`404`) and unpaid orders (`409`). It
does not accept price, status, or ownership from the client, and it never marks
an order as paid. Production authorization will be added later.

### Testing locally

```bash
pytest tests/test_ticket_qr.py         # QR generation/verification security
pytest tests/test_ticket_issuance.py   # issuance rules, quantity, idempotency, failures
pytest tests/test_ticket_api.py        # issue/retrieve/pdf endpoints
```

Manual smoke test (with a real paid order in the DB):

```bash
export QR_SECRET="$(python -c 'import secrets;print(secrets.token_urlsafe(32))')"
curl -X POST http://127.0.0.1:8000/api/payments/<paid-order-uuid>/issue-ticket
curl http://127.0.0.1:8000/api/tickets/<ticket-uuid>
curl http://127.0.0.1:8000/api/tickets/<ticket-uuid>/pdf --output ticket.pdf
```

New environment variables: `QR_SECRET`, `TICKET_STORAGE_DIR`,
`TICKET_EXPIRY_DAYS` (see `.env.example`).

## TƏMAS / Express integration

### Architecture

```text
TƏMAS Frontend
      ↓
Express Backend            (source of truth: users, companies, events,
      |                     ticket tiers, registrations, check-in, analytics)
      ↓ HTTP
FastAPI Payment Service    (source of truth: orders, payments, Epoint,
      ↓                     callbacks, reconciliation)
Epoint
```

Reasoning:

* **Express is the application/business source of truth.** It owns Event and
  TicketTier data; FastAPI never reads Express prices from its own catalogue.
* **FastAPI is responsible for payment processing/Epoint.** It creates Orders +
  Payments, talks to Epoint, verifies callbacks and reconciles status.
* **Express and FastAPI use separate databases** (MySQL + Prisma on Express,
  PostgreSQL + SQLAlchemy on FastAPI). Services talk over HTTP only.
* **No FastAPI Event/Ticket row is required for Express-originated payments.**
  Orders reference Express entities by opaque external identifiers (not DB
  foreign keys) and carry name/price snapshots.
* **TƏMAS tickets remain in Express.** TƏMAS continues to use
  `Registration.ticketCode` / `Registration.qrToken` and its existing frontend
  QR/PDF behavior. FastAPI `IssuedTicket`/signed-QR/PDF is **not** part of the
  Express integration and is only kept for the legacy E-Bilet flow.

### Payment creation API — `POST /api/payments`

Express-originated request body:

```json
{
  "external_event_id": "<Express event cuid>",
  "external_ticket_id": "<Express TicketTier cuid>",
  "event_name": "Baku Tech Summit",
  "ticket_name": "Standard",
  "unit_price": "25.00",
  "currency": "AZN",
  "quantity": 2,
  "customer_name": "John Doe",
  "customer_email": "john@example.com",
  "customer_reference": "<Express Registration id>"
}
```

Required/optional fields:

| Field | Required | Notes |
|-------|----------|-------|
| `external_event_id` | no | Express Event id (identifier only, not a FK) |
| `external_ticket_id` | no | Express TicketTier id (identifier only, not a FK) |
| `event_name` | no | snapshot of the event title |
| `ticket_name` | no | snapshot of the ticket tier name |
| `unit_price` | **yes (Express flow)** | authoritative unit price from Express |
| `currency` | no | defaults to `EPOINT_CURRENCY` |
| `quantity` | yes | positive integer |
| `customer_name` | yes | |
| `customer_email` | yes | |
| `customer_reference` | no | Express Registration id (also used as `X-Idempotency-Key`) |

Required headers:

* `Authorization: Bearer <PAYMENT_SERVICE_API_KEY>` (service-to-service auth)
* `X-Idempotency-Key: <Express Registration id>` (optional but recommended)

**Pricing rule:** Express supplies the authoritative `unit_price`; FastAPI
calculates the final amount as `unit_price × quantity` **server-side**.
A client-provided total `amount` is never trusted. If Express later changes a
ticket tier's name/price, the historical order still keeps the snapshots that
were used when the payment was created.

**Response (`201`/`200`):**

```json
{
  "order_id": "...",
  "payment_id": "...",
  "payment_url": "https://epoint.az/..."
}
```

**Error behavior:**

* `401` — missing/invalid service API key
* `422` — invalid payload (e.g. `ticket_id` and `unit_price` both supplied,
  or neither)
* `404` — legacy flow only: unknown `ticket_id`
* `502` — Epoint unavailable / rejected the payment

**Backwards compatibility:** the legacy catalogue flow still works by sending
`ticket_id` instead of `unit_price`. In that mode the price is read from the
local FastAPI Ticket row. `ticket_id` and `unit_price` are mutually exclusive.

### Payment status API — `GET /api/payments/{order_id}/status`

Requires `Authorization: Bearer <PAYMENT_SERVICE_API_KEY>`. Reconciles the
payment against Epoint (when a provider transaction exists) using the same
finalization logic as the callback, and returns the internal + provider state:

```json
{
  "order_id": "...",
  "order_status": "PENDING | PAID | FAILED | REFUNDED",
  "payment_id": "...",
  "payment_status": "PENDING | PAID | FAILED | REFUNDED",
  "provider_status": "success|failed|error|server_error|returned|new|null",
  "provider_transaction_id": "te_...",
  "amount": "50.00",
  "reconciliation": "finalized|duplicate|noop|conflict_ignored|unavailable|..."
}
```

Works for Express-originated orders that have no local FastAPI Event/Ticket.
A temporary Epoint/network failure leaves the internal state unchanged.

### Service authentication

Internal payment endpoints (`POST /api/payments`,
`GET /api/payments/{order_id}/status`,
`POST /api/payments/{order_id}/issue-ticket`) require:

```text
Authorization: Bearer <PAYMENT_SERVICE_API_KEY>
```

This is **service-to-service authentication** between Express and FastAPI. The
`PAYMENT_SERVICE_API_KEY` must match the value configured on the Express
backend. The Epoint provider callback
(`POST /api/payments/epoint/callback`) and `/health` are deliberately **NOT**
protected by this key — the callback uses Epoint's own signature-verification
mechanism.

### Idempotency

`POST /api/payments` is idempotent when the caller sends `X-Idempotency-Key`.
The recommended key is the Express **Registration id**, which is also stored as
`orders.customer_reference`.

* First request → creates Order, Payment, an Epoint payment session, and
  returns the redirect info.
* Retry with the **same** key → returns the existing order/payment result and
  **never** creates another Epoint session or Order.
* Concurrent requests with the same key are handled by a **database unique
  constraint** on `orders.idempotency_key` plus an `INSERT`-race replay in the
  service, so two simultaneous requests cannot create duplicate orders.
* Idempotency survives process restarts (persisted in PostgreSQL, not in
  memory).

### External identifiers

`external_event_id`, `external_ticket_id` and `customer_reference` refer to
Express entities (Event, TicketTier, Registration). They are identifiers only
and are **not database foreign keys** — Express uses MySQL and FastAPI uses
PostgreSQL, so there is no cross-database constraint.

### Refunds (current MVP decision)

Automatic refunds are **not** supported:

```text
Manual refund in Epoint merchant panel
        ↓
Epoint returned / refunded status
        ↓
FastAPI payment becomes REFUNDED
```

The existing callback/status mapping for `returned` → `REFUNDED` is preserved.
A webhook will later notify Express; that step is **not implemented yet**.

### TƏMAS ticket handling

TƏMAS uses Express `Registration.ticketCode` / `Registration.qrToken` and the
existing frontend QR/PDF behavior. FastAPI `IssueTicket`/signed-QR/PDF is kept
in the codebase for the legacy flow but is **not** connected to the Express
registration flow.

### Configuration

All new environment variables (see `.env.example`; never commit real values):

```env
PAYMENT_SERVICE_API_KEY=
PAYMENT_WEBHOOK_URL=
PAYMENT_WEBHOOK_SECRET=
```

`PAYMENT_WEBHOOK_URL`/`PAYMENT_WEBHOOK_SECRET` are prepared for the future
webhook step (not yet used). `PAYMENT_SERVICE_API_KEY` is validated only when a
protected endpoint is called; leave it empty and the endpoints return `503`.

---

## Web app purchase-flow integration (legacy E-Bilet)

The React web app drives the purchase through these backend endpoints:

```text
GET  /api/events                     → list events (id, slug, name)
GET  /api/events/{id}/tickets        → ticket types (id, name, price)
POST /api/payments                   → create Epoint payment (returns payment_url)
POST /api/payments/epoint/callback   → authoritative payment confirmation
GET  /api/payments/{order_id}/status → reconcile + read state
POST /api/payments/{order_id}/issue-ticket → issue tickets (idempotent, quantity-aware)
GET  /api/tickets/{ticket_id}        → ticket JSON (QR, PDF url)
GET  /api/tickets/{ticket_id}/pdf    → ticket PDF
```

### Seeding demo events

The web app's static events are not in the backend by default. Seed them
(idempotent) so the purchase flow has real events/tickets:

```bash
python scripts/seed_demo_events.py
```

This creates the events (`slug`) and a "Standart" ticket for each paid event.
The frontend matches its static event by `slug` and uses the backend
`ticket_id`/price when paying; it never sends a price.

### Redirect URLs & local development

Set the Epoint success/error redirect URLs to the web app's payment-result
route. The `{order_id}` token is replaced with the real order UUID:

```env
EPOINT_SUCCESS_REDIRECT_URL=http://localhost:5173/dashboard/payment/result?status=success&order={order_id}
EPOINT_ERROR_REDIRECT_URL=http://localhost:5173/dashboard/payment/result?status=error&order={order_id}
CORS_ORIGINS=http://localhost:5173,http://localhost:4173
```

The result page never trusts the redirect; it polls
`GET /api/payments/{order_id}/status` and only treats the backend as
authoritative for `PAID`.

### Local origins

| Component    | Origin for local development            |
|--------------|-----------------------------------------|
| Frontend     | http://localhost:5173 (Vite dev server)  |
| Backend      | http://localhost:8000 (uvicorn)          |
| API base URL | `VITE_API_BASE_URL=http://localhost:8000` (frontend `.env`) |

### Optional manual test against Epoint

With real (merchant-panel) test credentials, you can exercise the endpoint
against Epoint directly. The automated test suite does **not** do this.

```env
EPOINT_PUBLIC_KEY=<test public key>
EPOINT_PRIVATE_KEY=<test private key>
```

Then point the request at a real `ticket_id` in your database and inspect the
returned `payment_url`; a real Epoint payment session is created but nothing is
marked PAID. Never commit these credentials.

Epoint developer documentation: https://developer.epoint.az/en