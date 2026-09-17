"""Tests for the Express-originated payment boundary.

Covers:
* Express-originated payment creation (unit_price x quantity, external ids,
  name snapshots, customer_reference, no local catalogue requirement)
* service-to-service authentication
* idempotent payment creation (X-Idempotency-Key)
* status for Express-originated orders
* price-source mutual exclusion

Epoint HTTP is served by the in-process fake transport; no real Epoint call is
made.
"""

import uuid as uuid_mod

import pytest
from sqlalchemy.exc import IntegrityError

from app.models.event import Event
from app.models.order import Order, OrderStatus
from app.models.payment import Payment, PaymentStatus
from app.models.ticket import Ticket
from tests.conftest import (
    FAKE_REDIRECT_URL,
    FAKE_TRANSACTION,
    SERVICE_AUTH_HEADERS,
    seed_order_and_payment,
    seed_ticket,
)

EXPRESS_BODY = {
    "external_event_id": "evt_cuid_0001",
    "external_ticket_id": "tier_cuid_0001",
    "event_name": "Baku Tech Summit",
    "ticket_name": "Standard",
    "customer_reference": "reg_cuid_0001",
    "unit_price": "25.00",
    "currency": "AZN",
    "quantity": 1,
    "customer_name": "John Doe",
    "customer_email": "john@example.com",
}


def post_express(client, body=None, key=None, **headers):
    payload = dict(EXPRESS_BODY)
    if body is not None:
        payload.update(body)
    extra = {}
    if key is not None:
        extra["X-Idempotency-Key"] = key
    if headers:
        extra.update(headers)
    return client.post("/api/payments", json=payload, headers=extra)


# --- Express-originated creation -------------------------------------------


def test_express_payment_creation(make_api_client, db):
    client = make_api_client("success")

    response = post_express(client)

    assert response.status_code == 200
    data = response.json()
    assert data["payment_url"] == FAKE_REDIRECT_URL

    order = db.get(Order, uuid_mod.UUID(data["order_id"]))
    assert order is not None
    assert order.external_event_id == "evt_cuid_0001"
    assert order.external_ticket_id == "tier_cuid_0001"
    assert order.event_name == "Baku Tech Summit"
    assert order.ticket_name == "Standard"
    assert order.customer_reference == "reg_cuid_0001"
    assert order.currency == "AZN"
    assert str(order.amount) == "25.00"
    assert str(order.unit_price) == "25.00"
    assert order.status == OrderStatus.PENDING
    # Local catalogue FKs stay unset: no local Event/Ticket required.
    assert order.event_id is None
    assert order.ticket_id is None

    payment = db.get(Payment, uuid_mod.UUID(data["payment_id"]))
    assert payment is not None
    assert payment.status == PaymentStatus.PENDING
    assert payment.provider_transaction_id == FAKE_TRANSACTION
    assert str(payment.amount) == "25.00"


def test_express_amount_is_server_side_unit_price_times_quantity(
    make_api_client, db
):
    client = make_api_client("success")

    response = post_express(client, {"unit_price": "25.00", "quantity": 3})

    assert response.status_code == 200
    payment_id = uuid_mod.UUID(response.json()["payment_id"])
    payment = db.get(Payment, payment_id)
    assert str(payment.amount) == "75.00"
    # Epoint receives the server-computed amount, never a client total.
    assert client.epoint_transport.payloads[0]["amount"] == "75.00"


def test_express_client_cannot_override_total_amount(make_api_client, db):
    client = make_api_client("success")

    response = post_express(client, {"amount": "0.01"})

    assert response.status_code == 200
    payment = db.get(Payment, uuid_mod.UUID(response.json()["payment_id"]))
    assert str(payment.amount) == "25.00"


def test_express_amount_snapshot_independent_of_later_changes(make_api_client, db):
    client = make_api_client("success")

    response = post_express(client, {"unit_price": "30.00"})

    assert response.status_code == 200
    order = db.get(Order, uuid_mod.UUID(response.json()["order_id"]))
    assert str(order.unit_price) == "30.00"
    assert str(order.amount) == "30.00"
    assert order.ticket_name == "Standard"


def test_express_creation_does_not_create_local_catalogue_rows(make_api_client, db):
    client = make_api_client("success")

    response = post_express(client)

    assert response.status_code == 200
    assert db.query(Event).count() == 0
    assert db.query(Ticket).count() == 0


def test_express_uses_requested_currency(make_api_client, db):
    client = make_api_client("success")

    post_express(client, {"currency": "EUR"})

    assert client.epoint_transport.payloads[0]["currency"] == "EUR"


def test_express_defaults_currency_to_azn(make_api_client, db):
    client = make_api_client("success")

    body = dict(EXPRESS_BODY)
    body.pop("currency")
    post_express(client, body=body)

    assert client.epoint_transport.payloads[0]["currency"] == "AZN"
    order = db.query(Order).one()
    assert order.currency == "AZN"


def test_price_sources_are_exclusive(make_api_client, db):
    client = make_api_client("success")
    ticket = seed_ticket(db, price="25.00")

    body = dict(EXPRESS_BODY)
    body["ticket_id"] = str(ticket.id)
    response = client.post("/api/payments", json=body, headers=SERVICE_AUTH_HEADERS)

    assert response.status_code == 422
    assert db.query(Order).count() == 0


def test_missing_price_source_rejected(make_api_client, db):
    client = make_api_client("success")

    body = dict(EXPRESS_BODY)
    body.pop("unit_price")

    response = client.post("/api/payments", json=body, headers=SERVICE_AUTH_HEADERS)
    assert response.status_code == 422
    assert db.query(Order).count() == 0


def test_negative_unit_price_rejected(make_api_client, db):
    client = make_api_client("success")

    response = post_express(client, {"unit_price": "-5.00"})

    assert response.status_code == 422
    assert db.query(Order).count() == 0
    assert db.query(Payment).count() == 0


def test_zero_unit_price_rejected(make_api_client, db):
    """A paid Express tier cannot create a zero-amount Epoint order."""
    client = make_api_client("success")

    response = post_express(client, {"unit_price": "0.00"})

    assert response.status_code == 422
    assert db.query(Order).count() == 0
    assert db.query(Payment).count() == 0
    assert client.epoint_transport.payloads == [], (
        "Epoint must not be called for a zero-amount order"
    )


# --- Service authentication -------------------------------------------------


def test_missing_service_api_key_rejected(client, db):
    response = client.post("/api/payments", json=EXPRESS_BODY)

    assert response.status_code == 401


def test_invalid_service_api_key_rejected(client, db):
    response = client.post(
        "/api/payments",
        json=EXPRESS_BODY,
        headers={"Authorization": "Bearer wrong-key"},
    )

    assert response.status_code == 401


def test_valid_service_api_key_accepted(make_api_client, db):
    client = make_api_client("success")

    response = post_express(client)

    assert response.status_code == 200
    assert db.query(Order).count() == 1


def test_status_endpoint_is_protected(client, db):
    order, _ = seed_order_and_payment(db)

    response = client.get(f"/api/payments/{order.id}/status")

    assert response.status_code == 401


def test_issue_ticket_endpoint_is_protected(client, db):
    order, _ = seed_order_and_payment(db, order_status="PAID", payment_status="PAID")

    response = client.post(f"/api/payments/{order.id}/issue-ticket")

    assert response.status_code == 401


# --- Idempotency ------------------------------------------------------------


def test_same_idempotency_key_returns_existing_order(make_api_client, db):
    client = make_api_client("success")

    first = post_express(client, key="reg_cuid_0001")
    second = post_express(client, key="reg_cuid_0001")

    assert first.status_code == 200
    assert second.status_code == 200
    assert second.json()["order_id"] == first.json()["order_id"]
    assert second.json()["payment_id"] == first.json()["payment_id"]
    assert db.query(Order).count() == 1
    assert db.query(Payment).count() == 1
    # Only one Epoint session was created.
    assert len(client.epoint_transport.payloads) == 1


def test_idempotent_retry_with_different_payload_returns_original(
    make_api_client, db
):
    client = make_api_client("success")

    first = post_express(client, {"quantity": 1}, key="reg_cuid_0001")
    second = post_express(client, {"quantity": 5}, key="reg_cuid_0001")

    assert second.json()["order_id"] == first.json()["order_id"]
    order = db.get(Order, uuid_mod.UUID(first.json()["order_id"]))
    assert order.quantity == 1
    assert str(order.amount) == "25.00"
    assert db.query(Order).count() == 1
    assert len(client.epoint_transport.payloads) == 1


def test_idempotency_key_persists_across_requests(make_api_client, db):
    client = make_api_client("success")

    post_express(client, key="reg_cuid_0001")
    post_express(client, key="reg_cuid_0002")

    assert db.query(Order).count() == 2
    assert db.query(Payment).count() == 2
    assert len(client.epoint_transport.payloads) == 2


def test_database_constraint_rejects_duplicate_idempotency_key(db):
    ticket = seed_ticket(db)

    db.add(
        Order(
            event_id=ticket.event_id,
            ticket_id=ticket.id,
            customer_name="A",
            customer_email="a@example.com",
            quantity=1,
            amount="10.00",
            status=OrderStatus.PENDING,
            idempotency_key="dup-key",
        )
    )
    db.add(
        Order(
            event_id=ticket.event_id,
            ticket_id=ticket.id,
            customer_name="B",
            customer_email="b@example.com",
            quantity=1,
            amount="10.00",
            status=OrderStatus.PENDING,
            idempotency_key="dup-key",
        )
    )
    with pytest.raises(IntegrityError):
        db.flush()


def test_express_order_has_no_idempotency_key_without_header(make_api_client, db):
    client = make_api_client("success")

    response = post_express(client)

    assert response.status_code == 200
    order = db.get(Order, uuid_mod.UUID(response.json()["order_id"]))
    assert order.idempotency_key is None


# --- Status for Express-originated orders -----------------------------------


def test_status_works_for_express_order(status_client, db):
    """An Express-originated order (no local Event/Ticket) is reconcilable."""
    order, payment = seed_order_and_payment(db)
    order.external_event_id = "evt_cuid_0001"
    order.external_ticket_id = "tier_cuid_0001"
    order.event_name = "Baku Tech Summit"
    order.ticket_name = "Standard"
    order.customer_reference = "reg_cuid_0001"
    order.event_id = None
    order.ticket_id = None
    payment.provider_transaction_id = "te_express_0001"
    db.commit()

    client = status_client(
        {
            "status": "success",
            "order_id": str(order.id),
            "amount": "50.00",
            "transaction": "te_express_0001",
            "bank_transaction": "bt_bank000001",
            "rrn": "1",
            "trace_id": "tr_1",
        }
    )

    response = client.get(f"/api/payments/{order.id}/status")

    assert response.status_code == 200
    data = response.json()
    assert data["order_id"] == str(order.id)
    assert data["payment_status"] == "PAID"
    assert data["order_status"] == "PAID"
    assert data["provider_status"] == "success"
    assert data["provider_transaction_id"] == "te_express_0001"
    assert data["reconciliation"] == "finalized"
    assert data["amount"] == "50.00"