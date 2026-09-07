"""Tests for payment reconciliation and the GET /status endpoint.

Epoint status calls are served by the in-process fake transport; no real
Epoint interaction happens.
"""

from datetime import datetime, timedelta, timezone
from decimal import Decimal

import pytest

from app.models.order import Order, OrderStatus
from app.models.payment import Payment, PaymentStatus
from app.services.epoint_client import EpointClient
from app.services.payment import PaymentService
from app.services.payment_reconciliation import (
    PaymentReconciliationService,
)
from tests.conftest import (
    TEST_PRIVATE_KEY,
    TEST_PUBLIC_KEY,
    FakeEpointTransport,
    seed_order_and_payment,
)

TRANSACTION = "te_0000000001"
AMOUNT = "50.00"


def status_body(order, *, amount=AMOUNT, status="success", transaction=None,
                order_id=None):
    return {
        "status": status,
        "order_id": order_id if order_id is not None else str(order.id),
        "amount": amount,
        "transaction": transaction or TRANSACTION,
        "bank_transaction": "bt_bank000001",
        "rrn": "123456789012",
        "trace_id": "tr_123",
    }


def seed_pending(db, *, amount=AMOUNT, transaction=TRANSACTION,
                 order_status="PENDING", payment_status="PENDING",
                 created_minutes_ago=None):
    order, payment = seed_order_and_payment(
        db, amount=amount, order_status=order_status,
        payment_status=payment_status,
    )
    payment.provider_transaction_id = transaction
    if created_minutes_ago is not None:
        payment.created_at = datetime.now(timezone.utc) - timedelta(
            minutes=created_minutes_ago
        )
    db.commit()
    db.refresh(payment)
    return order, payment


def get_status(status_api_client, order):
    return status_api_client.get(f"/api/payments/{order.id}/status")


def make_recon(db, body):
    epoint = EpointClient(
        TEST_PUBLIC_KEY, TEST_PRIVATE_KEY,
        transport=FakeEpointTransport(body=body),
    )
    svc = PaymentService(db, epoint)
    return PaymentReconciliationService(db, epoint, payment_service=svc), epoint


# --- Status endpoint --------------------------------------------------------


def test_existing_pending_payment_reconciled_to_paid(status_client, db):
    order, payment = seed_pending(db)
    client = status_client(status_body(order))

    response = get_status(client, order)

    assert response.status_code == 200
    data = response.json()
    assert data["payment_status"] == "PAID"
    assert data["order_status"] == "PAID"
    assert data["provider_status"] == "success"
    assert data["reconciliation"] == "finalized"
    assert Decimal(data["amount"]) == Decimal(AMOUNT)
    db.expire_all()
    assert db.get(Payment, payment.id).status == PaymentStatus.PAID


def test_unknown_order_404(status_client):
    client = status_client(None)
    import uuid as uuid_mod

    response = client.get(f"/api/payments/{uuid_mod.uuid4()}/status")
    assert response.status_code == 404


def test_unknown_payment_404(status_client, db):
    from app.models.order import Order
    from tests.conftest import seed_ticket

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

    client = status_client(None)
    response = client.get(f"/api/payments/{order.id}/status")
    assert response.status_code == 404


def test_pending_failed_status_finalizes_failed(status_client, db):
    order, payment = seed_pending(db)
    client = status_client(status_body(order, status="failed"))

    data = get_status(client, order).json()

    assert data["payment_status"] == "FAILED"
    assert data["order_status"] == "FAILED"
    assert data["reconciliation"] == "finalized"


def test_pending_returned_status_is_ignored(status_client, db):
    order, payment = seed_pending(db)
    client = status_client(status_body(order, status="returned"))

    data = get_status(client, order).json()

    assert data["payment_status"] == "PENDING"
    assert data["reconciliation"] == "conflict_ignored"


def test_already_paid_success_is_noop(status_client, db):
    order, payment = seed_pending(db, order_status="PAID", payment_status="PAID")
    client = status_client(status_body(order))

    data = get_status(client, order).json()

    assert data["payment_status"] == "PAID"
    assert data["order_status"] == "PAID"
    assert data["reconciliation"] == "duplicate"


def test_paid_failed_is_protected(status_client, db):
    order, payment = seed_pending(db, order_status="PAID", payment_status="PAID")
    client = status_client(status_body(order, status="failed"))

    data = get_status(client, order).json()

    assert data["payment_status"] == "PAID"
    assert data["order_status"] == "PAID"
    assert data["reconciliation"] == "conflict_ignored"


def test_paid_returned_becomes_refunded(status_client, db):
    order, payment = seed_pending(db, order_status="PAID", payment_status="PAID")
    client = status_client(status_body(order, status="returned"))

    data = get_status(client, order).json()

    assert data["payment_status"] == "REFUNDED"
    assert data["order_status"] == "REFUNDED"


def test_failed_success_recovers_paid(status_client, db):
    order, payment = seed_pending(db, order_status="FAILED", payment_status="FAILED")
    client = status_client(status_body(order))

    data = get_status(client, order).json()

    assert data["payment_status"] == "PAID"
    assert data["order_status"] == "PAID"


def test_amount_mismatch_does_not_mark_paid(status_client, db):
    order, payment = seed_pending(db)
    client = status_client(status_body(order, amount="49.00"))

    data = get_status(client, order).json()

    assert data["payment_status"] == "PENDING"
    assert data["reconciliation"] == "amount_mismatch"
    db.expire_all()
    assert db.get(Payment, payment.id).status == PaymentStatus.PENDING


def test_order_mismatch_rejected(status_client, db):
    order, payment = seed_pending(db)
    client = status_client(status_body(order, order_id=str(_fresh_uuid())))

    data = get_status(client, order).json()

    assert data["payment_status"] == "PENDING"
    assert data["reconciliation"] == "order_mismatch"


def test_transaction_mismatch_rejected(status_client, db):
    order, payment = seed_pending(db)
    client = status_client(status_body(order, transaction="te_other"))

    data = get_status(client, order).json()

    assert data["payment_status"] == "PENDING"
    assert data["reconciliation"] == "transaction_mismatch"


def test_epoint_unavailable_leaves_payment_unchanged(status_client, db):
    order, payment = seed_pending(db)
    client = status_client(None)
    client.epoint_transport.scenario = "network"

    data = client.get(f"/api/payments/{order.id}/status").json()

    assert data["payment_status"] == "PENDING"
    assert data["reconciliation"] == "unavailable"
    assert data["provider_status"] is None
    db.expire_all()
    assert db.get(Payment, payment.id).status == PaymentStatus.PENDING


def test_repeated_status_calls_are_idempotent(status_client, db):
    order, payment = seed_pending(db)
    client = status_client(status_body(order))

    get_status(client, order)
    data = get_status(client, order).json()

    assert data["payment_status"] == "PAID"
    assert data["reconciliation"] == "duplicate"
    assert db.query(Payment).count() == 1
    assert db.query(Order).count() == 1


# --- Reconciliation service ------------------------------------------------


def test_reconcile_pending_selects_old_but_not_fresh(db):
    recon, _ = make_recon(db, status_body(seed_order_and_payment(db)[0]))
    old_order, old_payment = seed_pending(db, created_minutes_ago=30)
    fresh_order, fresh_payment = seed_pending(db, created_minutes_ago=1,
                                              transaction="te_fresh")
    db.expire_all()

    due = recon.find_reconcilable_payments(older_than=timedelta(minutes=10))

    due_ids = {p.id for p in due}
    assert old_payment.id in due_ids
    assert fresh_payment.id not in due_ids


@pytest.mark.anyio
async def test_reconcile_pending_finalizes_success(db):
    order, payment = seed_pending(db, created_minutes_ago=30)
    recon, _ = make_recon(db, status_body(order))

    results = await recon.reconcile_pending(older_than=timedelta(minutes=10))

    assert len(results) == 1
    assert results[0].outcome == "finalized"
    db.expire_all()
    assert db.get(Payment, payment.id).status == PaymentStatus.PAID
    assert db.get(Order, order.id).status == OrderStatus.PAID


@pytest.mark.anyio
async def test_reconcile_pending_does_not_requery_recently_reconciled(db):
    order, payment = seed_pending(db, created_minutes_ago=30)
    # Epoint says "new": payment stays PENDING but gets reconciled_at set.
    recon, _ = make_recon(db, status_body(order, status="new"))

    first = await recon.reconcile_pending(older_than=timedelta(minutes=10))
    second = await recon.reconcile_pending(older_than=timedelta(minutes=10))

    assert len(first) == 1
    assert second == []
    assert payment.status == PaymentStatus.PENDING


@pytest.mark.anyio
async def test_db_failure_rolls_back(db):
    order, payment = seed_pending(db)
    recon, _ = make_recon(db, status_body(order))

    def _boom():
        raise RuntimeError("commit failed")

    original = db.commit
    db.commit = _boom
    try:
        with pytest.raises(RuntimeError):
            await recon.reconcile_payment(order, payment)
    finally:
        db.commit = original

    db.expire_all()
    assert db.get(Payment, payment.id).status == PaymentStatus.PENDING
    assert db.get(Order, order.id).status == OrderStatus.PENDING


# --- Cross-path consistency ------------------------------------------------


@pytest.mark.anyio
async def test_callback_and_reconciliation_converge(db):
    order, payment = seed_pending(db)
    recon, epoint = make_recon(db, status_body(order))

    # Path 1: reconciliation finalizes to PAID.
    await recon.reconcile_payment(order, payment)

    # Path 2: a duplicate callback arrives afterwards -> no-op.
    again = recon.payment_service.finalize_from_provider(
        order,
        payment,
        epoint_status="success",
        amount=Decimal(AMOUNT),
        transaction=TRANSACTION,
        bank_transaction=None,
        rrn=None,
    )

    assert again.outcome == "duplicate"
    db.expire_all()
    payment = db.get(Payment, payment.id)
    order = db.get(Order, order.id)
    assert payment.status == PaymentStatus.PAID
    assert order.status == OrderStatus.PAID
    assert db.query(Payment).count() == 1
    assert db.query(Order).count() == 1


def _fresh_uuid():
    import uuid as uuid_mod

    return uuid_mod.uuid4()