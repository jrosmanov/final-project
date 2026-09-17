"""Integration tests for POST /api/payments with a mocked Epoint API.

The Epoint HTTP layer is replaced by an in-process fake transport, so no real
Epoint call is made and no test credentials are used.
"""

import uuid as uuid_mod

from app.models.order import Order, OrderStatus
from app.models.payment import Payment, PaymentStatus
from tests.conftest import FAKE_REDIRECT_URL, FAKE_TRANSACTION, seed_ticket

PAYMENT_BODY = {
    "customer_name": "John Doe",
    "customer_email": "john@example.com",
}


def post_payment(client, ticket_id, quantity, **overrides):
    body = {"ticket_id": str(ticket_id), "quantity": quantity, **PAYMENT_BODY}
    body.update(overrides)
    return client.post("/api/payments", json=body)


# --- Successful creation --------------------------------------------------


def test_successful_payment_creation(make_api_client, db):
    client = make_api_client("success")
    ticket = seed_ticket(db, price="25.00")

    response = post_payment(client, ticket.id, 2)

    assert response.status_code == 200
    data = response.json()
    assert data["payment_url"] == FAKE_REDIRECT_URL
    assert data["order_id"]
    assert data["payment_id"]

    payment = db.get(Payment, uuid_mod.UUID(data["payment_id"]))
    assert payment is not None
    assert payment.status == PaymentStatus.PENDING
    assert payment.provider_transaction_id == FAKE_TRANSACTION
    assert payment.payment_url == FAKE_REDIRECT_URL
    assert str(payment.amount) == "50.00"

    order = db.get(Order, uuid_mod.UUID(data["order_id"]))
    assert order.status == OrderStatus.PENDING
    assert str(order.amount) == "50.00"
    assert order.quantity == 2


# --- Server-side amount ---------------------------------------------------


def test_amount_is_price_times_quantity(make_api_client, db):
    client = make_api_client("success")
    ticket = seed_ticket(db, price="25.00")

    response = post_payment(client, ticket.id, 3)

    assert response.status_code == 200
    payment_id = uuid_mod.UUID(response.json()["payment_id"])
    payment = db.get(Payment, payment_id)
    assert str(payment.amount) == "75.00"


def test_client_cannot_override_amount(make_api_client, db):
    client = make_api_client("success")
    ticket = seed_ticket(db, price="25.00")

    response = post_payment(client, ticket.id, 2, amount="0.01")

    assert response.status_code == 200
    payment_id = uuid_mod.UUID(response.json()["payment_id"])
    payment = db.get(Payment, payment_id)
    assert str(payment.amount) == "50.00"


def test_rejects_zero_price_catalogue_ticket(make_api_client, db):
    """A paid order must never be created for a zero catalogue price.

    Regression guard for the price-fallback bug: a missing/zero price must
    fail the request instead of silently creating a free Epoint order.
    """
    client = make_api_client("success")
    ticket = seed_ticket(db, price="0.00")

    response = post_payment(client, ticket.id, 1)

    assert response.status_code == 400
    assert db.query(Order).count() == 0
    assert db.query(Payment).count() == 0
    assert client.epoint_transport.payloads == [], (
        "Epoint must not be called for a zero-amount order"
    )


# --- Quantity validation --------------------------------------------------


def test_rejects_zero_quantity(make_api_client, db):
    client = make_api_client("success")
    ticket = seed_ticket(db)

    response = post_payment(client, ticket.id, 0)

    assert response.status_code == 422
    assert db.query(Order).count() == 0
    assert db.query(Payment).count() == 0


def test_rejects_negative_quantity(make_api_client, db):
    client = make_api_client("success")
    ticket = seed_ticket(db)

    response = post_payment(client, ticket.id, -1)

    assert response.status_code == 422
    assert db.query(Order).count() == 0


def test_rejects_invalid_quantity_type(make_api_client, db):
    client = make_api_client("success")
    ticket = seed_ticket(db)

    response = post_payment(client, ticket.id, "two")

    assert response.status_code == 422


# --- Unknown ticket -------------------------------------------------------


def test_unknown_ticket_returns_404(make_api_client, db):
    client = make_api_client("success")

    response = post_payment(client, uuid_mod.uuid4(), 1)

    assert response.status_code == 404
    assert db.query(Order).count() == 0
    assert db.query(Payment).count() == 0


# --- Epoint failures/timeouts/invalid responses ---------------------------


def test_epoint_error_not_marked_paid(make_api_client, db):
    client = make_api_client("error")
    ticket = seed_ticket(db)

    response = post_payment(client, ticket.id, 1)

    assert response.status_code == 502
    payment = db.query(Payment).one()
    assert payment.status == PaymentStatus.FAILED, (
        "an Epoint application error must not leave the payment PENDING/PAID"
    )


def test_epoint_connection_error(make_api_client, db):
    client = make_api_client("network")
    ticket = seed_ticket(db)

    response = post_payment(client, ticket.id, 1)

    assert response.status_code == 502
    assert db.query(Order).count() == 0
    assert db.query(Payment).count() == 0


def test_epoint_timeout(make_api_client, db):
    client = make_api_client("timeout")
    ticket = seed_ticket(db)

    response = post_payment(client, ticket.id, 1)

    assert response.status_code == 502
    assert db.query(Order).count() == 0
    assert db.query(Payment).count() == 0


def test_epoint_http_500(make_api_client, db):
    client = make_api_client("http500")
    ticket = seed_ticket(db)

    response = post_payment(client, ticket.id, 1)

    assert response.status_code == 502
    assert db.query(Order).count() == 0


def test_epoint_malformed_response(make_api_client, db):
    client = make_api_client("malformed")
    ticket = seed_ticket(db)

    response = post_payment(client, ticket.id, 1)

    assert response.status_code == 502
    assert db.query(Order).count() == 0


def test_epoint_invalid_response_missing_fields(make_api_client, db):
    client = make_api_client("invalid")
    ticket = seed_ticket(db)

    response = post_payment(client, ticket.id, 1)

    assert response.status_code == 502
    assert db.query(Order).count() == 0


# --- Order uniqueness -----------------------------------------------------


def test_order_ids_are_unique(make_api_client, db):
    client = make_api_client("success")
    ticket = seed_ticket(db)

    ids = set()
    for _ in range(3):
        r = post_payment(client, ticket.id, 1)
        assert r.status_code == 200
        ids.add(r.json()["order_id"])

    assert len(ids) == 3
    assert db.query(Order).count() == 3


# --- Payload sent to Epoint ----------------------------------------------


def test_epoint_receives_server_computed_amount(make_api_client, db):
    client = make_api_client("success")
    ticket = seed_ticket(db, price="25.00")

    response = post_payment(client, ticket.id, 3)
    assert response.status_code == 200

    assert client.epoint_transport.payloads, "expected one Epoint request"
    sent = client.epoint_transport.payloads[0]
    assert sent["amount"] == "75.00"  # server-side price x quantity


def test_epoint_request_payload_is_signed_and_well_formed(make_api_client, db):
    from app.services.epoint import generate_signature
    from tests.conftest import TEST_PRIVATE_KEY

    client = make_api_client("success")
    ticket = seed_ticket(db, price="25.00")

    response = post_payment(client, ticket.id, 2)
    assert response.status_code == 200

    transport = client.epoint_transport
    assert len(transport.payloads) == 1
    assert len(transport.signatures) == 1

    sent = transport.payloads[0]
    assert sent["public_key"] == "i000000001"
    assert sent["amount"] == "50.00"
    assert sent["currency"] == "AZN"
    assert sent["language"] == "az"
    assert sent["order_id"] == response.json()["order_id"]
    assert sent["description"]

    # The outgoing signature must be the Piece 2 signature for the raw data.
    expected = generate_signature(transport.datas[0], TEST_PRIVATE_KEY)
    assert transport.signatures[0] == expected


# --- Schema/validation ----------------------------------------------------


def test_missing_required_fields_rejected(make_api_client, db):
    client = make_api_client("success")
    ticket = seed_ticket(db)

    response = client.post(
        "/api/payments",
        json={"ticket_id": str(ticket.id), "quantity": 1, "customer_name": "X"},
    )
    assert response.status_code == 422


def test_invalid_email_rejected(make_api_client, db):
    client = make_api_client("success")
    ticket = seed_ticket(db)

    response = post_payment(client, ticket.id, 1, customer_email="not-an-email")
    assert response.status_code == 422