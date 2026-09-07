"""Tests for the Epoint callback endpoint and idempotent finalization.

Callbacks are signed locally with the test private key and POSTed as form data.
No outbound Epoint call is made.
"""

import base64
import uuid as uuid_mod

import pytest

from app.models.order import Order, OrderStatus
from app.models.payment import Payment, PaymentStatus
from app.services.epoint import encode_data, generate_signature
from app.services.epoint_client import EpointClient
from app.services.payment import PaymentService
from tests.conftest import (
    TEST_PRIVATE_KEY,
    TEST_PUBLIC_KEY,
    seed_order_and_payment,
    seed_ticket,
)

OTHER_PRIVATE_KEY = "8f16220a82ec9e1c0d3b4d5e7f90123a456b7890"

CALLBACK_URL = "/api/payments/epoint/callback"


def signed(data: str, private_key: str = TEST_PRIVATE_KEY) -> str:
    return generate_signature(data, private_key)


def callback_fields(payload: dict, private_key: str = TEST_PRIVATE_KEY):
    data = encode_data(payload)
    return {"data": data, "signature": signed(data, private_key)}


def success_payload(order, amount="50.00", **overrides):
    payload = {
        "order_id": str(order.id),
        "status": "success",
        "amount": amount,
        "transaction": "te_0000000001",
        "bank_transaction": "bt_bank000001",
        "rrn": "123456789012",
        "code": "00",
        "message": "Success",
        "trace_id": "tr_123",
    }
    payload.update(overrides)
    return payload


def post_callback(client, payload, private_key=TEST_PRIVATE_KEY):
    return client.post(
        CALLBACK_URL, data=callback_fields(payload, private_key=private_key)
    )


def reload(db, order, payment):
    db.expire_all()
    return db.get(Order, order.id), db.get(Payment, payment.id)


# --- Signature -------------------------------------------------------------


def test_valid_signature_accepted(callback_client, db):
    order, payment = seed_order_and_payment(db, amount="50.00")
    response = post_callback(callback_client, success_payload(order))

    assert response.status_code == 200
    assert response.text == "OK"
    order, payment = reload(db, order, payment)
    assert payment.status == PaymentStatus.PAID


def test_invalid_signature_rejected(callback_client, db):
    order, payment = seed_order_and_payment(db)
    data = encode_data(success_payload(order))
    fields = {"data": data, "signature": "tampered-signature"}
    response = callback_client.post(CALLBACK_URL, data=fields)

    assert response.status_code == 400
    _, payment = reload(db, order, payment)
    assert payment.status == PaymentStatus.PENDING


def test_modified_data_rejected(callback_client, db):
    order, payment = seed_order_and_payment(db, amount="50.00")
    original = encode_data(success_payload(order))
    tampered = encode_data(success_payload(order, amount="1000.00"))

    response = callback_client.post(
        CALLBACK_URL, data={"data": tampered, "signature": signed(original)}
    )

    assert response.status_code == 400
    _, payment = reload(db, order, payment)
    assert payment.status == PaymentStatus.PENDING


def test_wrong_private_key_rejected(callback_client, db):
    order, payment = seed_order_and_payment(db)
    response = post_callback(callback_client, success_payload(order),
                             private_key=OTHER_PRIVATE_KEY)

    assert response.status_code == 400
    _, payment = reload(db, order, payment)
    assert payment.status == PaymentStatus.PENDING


def test_missing_signature_rejected(callback_client, db):
    order, _ = seed_order_and_payment(db)
    data = encode_data(success_payload(order))
    response = callback_client.post(CALLBACK_URL, data={"data": data})

    assert response.status_code == 422


def test_missing_data_rejected(callback_client, db):
    order, _ = seed_order_and_payment(db)
    response = callback_client.post(CALLBACK_URL, data={"signature": "x"})

    assert response.status_code == 422


# --- Decoding --------------------------------------------------------------


def test_malformed_base64_rejected(callback_client, db):
    order, payment = seed_order_and_payment(db)
    bad = "%%%not-base64%%%"
    response = callback_client.post(
        CALLBACK_URL, data={"data": bad, "signature": signed(bad)}
    )

    assert response.status_code == 400
    _, payment = reload(db, order, payment)
    assert payment.status == PaymentStatus.PENDING


def test_invalid_json_rejected(callback_client, db):
    order, payment = seed_order_and_payment(db)
    data = base64.b64encode(b"this is not json").decode()
    response = callback_client.post(
        CALLBACK_URL, data={"data": data, "signature": signed(data)}
    )

    assert response.status_code == 400
    _, payment = reload(db, order, payment)
    assert payment.status == PaymentStatus.PENDING


def test_non_object_json_rejected(callback_client, db):
    order, payment = seed_order_and_payment(db)
    for raw in (b"[1, 2, 3]", b'"just a string"'):
        data = base64.b64encode(raw).decode()
        response = callback_client.post(
            CALLBACK_URL, data={"data": data, "signature": signed(data)}
        )
        assert response.status_code == 400
        _, payment = reload(db, order, payment)
        assert payment.status == PaymentStatus.PENDING


def test_invalid_schema_rejected(callback_client, db):
    order, payment = seed_order_and_payment(db)
    response = post_callback(callback_client, {"unexpected": "shape"})

    assert response.status_code == 400
    _, payment = reload(db, order, payment)
    assert payment.status == PaymentStatus.PENDING


def test_unknown_status_rejected(callback_client, db):
    order, payment = seed_order_and_payment(db)
    payload = {"order_id": str(order.id), "status": "mystery", "amount": "50.00"}
    response = post_callback(callback_client, payload)

    assert response.status_code == 400
    _, payment = reload(db, order, payment)
    assert payment.status == PaymentStatus.PENDING


# --- Order/payment lookup --------------------------------------------------


def test_unknown_order_rejected(callback_client, db):
    order, _ = seed_order_and_payment(db)
    payload = success_payload(order, amount="50.00")
    payload["order_id"] = str(uuid_mod.uuid4())

    response = post_callback(callback_client, payload)

    assert response.status_code == 404


def test_unknown_payment_rejected(callback_client, db):
    ticket = seed_ticket(db)
    order = Order(
        event_id=ticket.event_id,
        ticket_id=ticket.id,
        customer_name="John Doe",
        customer_email="john@example.com",
        quantity=1,
        amount="25.00",
        status=OrderStatus.PENDING,
    )
    db.add(order)
    db.commit()
    db.refresh(order)

    response = post_callback(callback_client, success_payload(order))
    assert response.status_code == 404


# --- Amount validation -----------------------------------------------------


def test_matching_amount_succeeds(callback_client, db):
    order, payment = seed_order_and_payment(db, amount="50.00")
    response = post_callback(callback_client, success_payload(order, amount="50.00"))

    assert response.status_code == 200
    _, payment = reload(db, order, payment)
    assert payment.status == PaymentStatus.PAID


def test_amount_mismatch_not_marked_paid(callback_client, db):
    order, payment = seed_order_and_payment(db, amount="50.00")
    response = post_callback(callback_client, success_payload(order, amount="49.00"))

    assert response.status_code == 400
    _, payment = reload(db, order, payment)
    assert payment.status == PaymentStatus.PENDING


def test_decimal_amount_comparison(callback_client, db):
    order, payment = seed_order_and_payment(db, amount="50.00")
    response = post_callback(callback_client, success_payload(order, amount="50.0"))
    assert response.status_code == 200

    _, payment = reload(db, order, payment)
    assert payment.status == PaymentStatus.PAID


def test_amount_missing_on_success_rejected(callback_client, db):
    order, payment = seed_order_and_payment(db, amount="50.00")
    payload = success_payload(order)
    payload.pop("amount")
    response = post_callback(callback_client, payload)

    assert response.status_code == 400
    _, payment = reload(db, order, payment)
    assert payment.status == PaymentStatus.PENDING


def test_currency_not_validated_when_not_stored(callback_client, db):
    # The Payment model does not store currency, so amount is the authoritative
    # anti-tamper check; currency from the callback is not rejected.
    order, payment = seed_order_and_payment(db, amount="50.00")
    response = post_callback(callback_client, success_payload(order, currency="USD"))

    assert response.status_code == 200
    _, payment = reload(db, order, payment)
    assert payment.status == PaymentStatus.PAID


# --- Successful payment ----------------------------------------------------


def test_successful_payment_stores_provider_details(callback_client, db):
    order, payment = seed_order_and_payment(db, amount="50.00")
    response = post_callback(callback_client, success_payload(order))

    assert response.status_code == 200
    order, payment = reload(db, order, payment)
    assert payment.status == PaymentStatus.PAID
    assert order.status == OrderStatus.PAID
    assert payment.paid_at is not None
    assert payment.provider_transaction_id == "te_0000000001"
    assert payment.bank_transaction_id == "bt_bank000001"
    assert payment.rrn == "123456789012"


def test_payment_and_order_consistent_on_success(callback_client, db):
    order, payment = seed_order_and_payment(db)
    post_callback(callback_client, success_payload(order))

    order, payment = reload(db, order, payment)
    assert payment.status == PaymentStatus.PAID
    assert order.status == OrderStatus.PAID


# --- Failed payment --------------------------------------------------------


@pytest.mark.parametrize("epoint_status", ["failed", "error", "server_error"])
def test_failure_statuses_map_to_failed(callback_client, db, epoint_status):
    order, payment = seed_order_and_payment(db)
    payload = {
        "order_id": str(order.id),
        "status": epoint_status,
        "amount": "50.00",
        "message": "Declined",
    }
    response = post_callback(callback_client, payload)

    assert response.status_code == 200
    order, payment = reload(db, order, payment)
    assert payment.status == PaymentStatus.FAILED
    assert order.status == OrderStatus.FAILED


# --- Idempotency / conflicts -----------------------------------------------


def test_duplicate_success_callback_is_harmless(callback_client, db, session_factory):
    order, payment = seed_order_and_payment(db)
    client_ref = EpointClient(TEST_PUBLIC_KEY, TEST_PRIVATE_KEY)
    svc = PaymentService(db, client_ref)

    payload = success_payload(order)
    data, sig = callback_fields(payload)["data"], callback_fields(payload)["signature"]

    first = svc.process_callback(data, sig)
    second = svc.process_callback(data, sig)

    assert first.outcome == "finalized"
    assert second.outcome == "duplicate"
    order, payment = reload(db, order, payment)
    assert payment.status == PaymentStatus.PAID
    assert order.status == OrderStatus.PAID

    from app.models.payment import Payment as P
    from app.models.order import Order as O

    assert db.query(P).count() == 1
    assert db.query(O).count() == 1


def test_endpoint_duplicate_success_returns_ok(callback_client, db):
    order, payment = seed_order_and_payment(db)
    fields = callback_fields(success_payload(order))

    first = callback_client.post(CALLBACK_URL, data=fields)
    second = callback_client.post(CALLBACK_URL, data=fields)

    assert first.status_code == 200
    assert second.status_code == 200
    order, payment = reload(db, order, payment)
    assert payment.status == PaymentStatus.PAID


def test_duplicate_failed_callback_is_harmless(callback_client, db):
    order, payment = seed_order_and_payment(db)
    payload = {"order_id": str(order.id), "status": "failed", "amount": "50.00"}
    fields = callback_fields(payload)

    first = callback_client.post(CALLBACK_URL, data=fields)
    second = callback_client.post(CALLBACK_URL, data=fields)

    assert first.status_code == 200
    assert second.status_code == 200
    _, payment = reload(db, order, payment)
    assert payment.status == PaymentStatus.FAILED


def test_already_paid_not_downgraded_by_failure(callback_client, db):
    order, payment = seed_order_and_payment(db)
    success_fields = callback_fields(success_payload(order))
    failed_fields = callback_fields(
        {"order_id": str(order.id), "status": "failed", "amount": "50.00"}
    )

    assert callback_client.post(CALLBACK_URL, data=success_fields).status_code == 200
    assert callback_client.post(CALLBACK_URL, data=failed_fields).status_code == 200

    order, payment = reload(db, order, payment)
    assert payment.status == PaymentStatus.PAID
    assert order.status == OrderStatus.PAID


def test_failed_then_success_recovers_to_paid(callback_client, db):
    # A verified success after a failure is a legitimate delayed completion.
    order, payment = seed_order_and_payment(db)
    failed_fields = callback_fields({"order_id": str(order.id), "status": "failed", "amount": "50.00"})
    success_fields = callback_fields(success_payload(order))

    assert callback_client.post(CALLBACK_URL, data=failed_fields).status_code == 200
    assert callback_client.post(CALLBACK_URL, data=success_fields).status_code == 200

    _, payment = reload(db, order, payment)
    assert payment.status == PaymentStatus.PAID


def test_new_status_keeps_pending(callback_client, db):
    order, payment = seed_order_and_payment(db)
    payload = {"order_id": str(order.id), "status": "new", "amount": "50.00"}
    response = post_callback(callback_client, payload)

    assert response.status_code == 200
    _, payment = reload(db, order, payment)
    assert payment.status == PaymentStatus.PENDING


def test_returned_after_paid_transitions_to_refunded(callback_client, db):
    order, payment = seed_order_and_payment(db, order_status="PAID",
                                             payment_status="PAID")
    payload = {"order_id": str(order.id), "status": "returned", "amount": "50.00"}
    response = post_callback(callback_client, payload)

    assert response.status_code == 200
    order, payment = reload(db, order, payment)
    assert payment.status == PaymentStatus.REFUNDED
    assert order.status == OrderStatus.REFUNDED


def test_returned_on_pending_is_ignored(callback_client, db):
    order, payment = seed_order_and_payment(db)
    payload = {"order_id": str(order.id), "status": "returned", "amount": "50.00"}
    response = post_callback(callback_client, payload)

    assert response.status_code == 200
    _, payment = reload(db, order, payment)
    assert payment.status == PaymentStatus.PENDING


def test_success_after_refund_is_ignored(callback_client, db):
    order, payment = seed_order_and_payment(db, order_status="PAID",
                                             payment_status="REFUNDED")
    payload = {"order_id": str(order.id), "status": "success", "amount": "50.00"}
    response = post_callback(callback_client, payload)

    assert response.status_code == 200
    _, payment = reload(db, order, payment)
    assert payment.status == PaymentStatus.REFUNDED


# --- Transaction safety ----------------------------------------------------


def test_db_failure_rolls_back(db):
    order, payment = seed_order_and_payment(db, amount="50.00")
    svc = PaymentService(db, EpointClient(TEST_PUBLIC_KEY, TEST_PRIVATE_KEY))
    data, sig = callback_fields(success_payload(order)).values()

    def _fail_commit():
        raise RuntimeError("commit failed")

    original = db.commit
    db.commit = _fail_commit
    try:
        with pytest.raises(RuntimeError):
            svc.process_callback(data, sig)
    finally:
        db.commit = original

    order, payment = reload(db, order, payment)
    assert payment.status == PaymentStatus.PENDING
    assert order.status == OrderStatus.PENDING