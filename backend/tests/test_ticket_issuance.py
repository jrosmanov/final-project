"""Tests for the ticket issuance service."""

import uuid as uuid_mod

import pytest
from pypdf import PdfReader

from app.models.issued_ticket import IssuedTicket, IssuedTicketStatus
from app.services.payment import OrderNotFoundError
from app.services.ticket_issuance import (
    OrderNotPaidError,
    TicketIssuanceService,
    TicketIssuanceError,
)
from app.services.ticket_qr import QRSecretNotConfiguredError
from app.services.ticket_storage import TicketStorage
from tests.conftest import seed_order_and_payment

SECRET = "unit-test-secret"


def make_service(db, storage, secret=SECRET):
    return TicketIssuanceService(
        db, storage=storage, qr_secret=secret, expiry_days=365
    )


def seed_paid(db, quantity=2, order_status="PAID"):
    return seed_order_and_payment(
        db,
        quantity=quantity,
        order_status=order_status,
        payment_status=order_status,
    )


def test_paid_order_produces_tickets(db, tmp_path):
    storage = TicketStorage(tmp_path / "tickets")
    order, _ = seed_paid(db, quantity=2)
    svc = make_service(db, storage)

    tickets = svc.issue_tickets_for_order(order.id)

    assert len(tickets) == 2
    assert [t.position for t in tickets] == [1, 2]
    assert all(t.status == IssuedTicketStatus.ACTIVE for t in tickets)
    assert all(t.order_id == order.id for t in tickets)
    assert db.query(IssuedTicket).count() == 2


def test_quantity_one_produces_one_ticket(db, tmp_path):
    storage = TicketStorage(tmp_path / "tickets")
    order, _ = seed_paid(db, quantity=1)
    svc = make_service(db, storage)

    tickets = svc.issue_tickets_for_order(order.id)

    assert len(tickets) == 1
    assert tickets[0].position == 1


def test_quantity_three_produces_three_tickets(db, tmp_path):
    storage = TicketStorage(tmp_path / "tickets")
    order, _ = seed_paid(db, quantity=3)
    svc = make_service(db, storage)

    tickets = svc.issue_tickets_for_order(order.id)

    assert len(tickets) == 3
    assert len({t.id for t in tickets}) == 3


def test_unpaid_orders_rejected(db, tmp_path):
    storage = TicketStorage(tmp_path / "tickets")
    svc = make_service(db, storage)

    for status in ("PENDING", "FAILED", "REFUNDED"):
        order, _ = seed_paid(db, order_status=status)
        with pytest.raises(OrderNotPaidError):
            svc.issue_tickets_for_order(order.id)
        assert db.query(IssuedTicket).count() == 0


def test_unknown_order_rejected(db, tmp_path):
    svc = make_service(db, TicketStorage(tmp_path / "tickets"))
    with pytest.raises(OrderNotFoundError):
        svc.issue_tickets_for_order(uuid_mod.uuid4())


def test_event_and_ticket_type_attached(db, tmp_path):
    storage = TicketStorage(tmp_path / "tickets")
    order, _ = seed_paid(db, quantity=1)
    svc = make_service(db, storage)

    ticket = svc.issue_tickets_for_order(order.id)[0]

    assert ticket.event_id == order.event_id
    assert ticket.ticket_type_id == order.ticket_id


def test_attendee_copied_from_order(db, tmp_path):
    storage = TicketStorage(tmp_path / "tickets")
    order, _ = seed_paid(db, quantity=1)
    svc = make_service(db, storage)

    ticket = svc.issue_tickets_for_order(order.id)[0]

    assert ticket.attendee_name == order.customer_name


def test_repeated_issuance_is_idempotent(db, tmp_path):
    storage = TicketStorage(tmp_path / "tickets")
    order, _ = seed_paid(db, quantity=2)
    svc = make_service(db, storage)

    first = svc.issue_tickets_for_order(order.id)
    second = svc.issue_tickets_for_order(order.id)

    assert [t.id for t in first] == [t.id for t in second]
    assert db.query(IssuedTicket).count() == 2


def test_pdf_file_generated_and_valid(db, tmp_path):
    storage = TicketStorage(tmp_path / "tickets")
    order, _ = seed_paid(db, quantity=1)
    svc = make_service(db, storage)

    ticket = svc.issue_tickets_for_order(order.id)[0]

    assert storage.exists(ticket.id)
    pdf = storage.read(ticket.id)
    assert pdf is not None
    assert pdf[:5] == b"%PDF-"


def test_pdf_contains_expected_information(db, tmp_path):
    storage = TicketStorage(tmp_path / "tickets")
    order, _ = seed_paid(db, quantity=1)
    svc = make_service(db, storage)

    ticket = svc.issue_tickets_for_order(order.id)[0]
    reader = PdfReader(storage.resolve(ticket.id))
    text = "".join(page.extract_text() or "" for page in reader.pages)

    assert "Test Event" in text
    assert "Standard" in text
    assert "John Doe" in text
    assert str(ticket.id) in text


def test_missing_qr_secret_fails_safely(db, tmp_path):
    storage = TicketStorage(tmp_path / "tickets")
    order, _ = seed_paid(db, quantity=1)
    svc = make_service(db, storage, secret="")

    with pytest.raises(QRSecretNotConfiguredError):
        svc.issue_tickets_for_order(order.id)
    assert db.query(IssuedTicket).count() == 0
    assert not storage.exists(order.id)


def test_db_failure_rolls_back_and_removes_files(db, tmp_path):
    storage = TicketStorage(tmp_path / "tickets")
    order, _ = seed_paid(db, quantity=2)
    svc = make_service(db, storage)

    def _boom():
        raise RuntimeError("commit failed")

    original = db.commit
    db.commit = _boom
    try:
        with pytest.raises(RuntimeError):
            svc.issue_tickets_for_order(order.id)
    finally:
        db.commit = original

    db.expire_all()
    assert db.query(IssuedTicket).count() == 0
    assert list(storage.base_dir.glob("*.pdf")) == []


def test_pdf_failure_leaves_no_state(db, tmp_path, monkeypatch):
    import app.services.ticket_issuance as ti_mod

    storage = TicketStorage(tmp_path / "tickets")
    order, _ = seed_paid(db, quantity=2)
    svc = make_service(db, storage)

    def _boom(**kwargs):
        raise RuntimeError("pdf generation failed")

    monkeypatch.setattr(ti_mod, "render_ticket_pdf", _boom)

    with pytest.raises(RuntimeError):
        svc.issue_tickets_for_order(order.id)

    db.expire_all()
    assert db.query(IssuedTicket).count() == 0
    assert list(storage.base_dir.glob("*.pdf")) == []


def test_retry_after_failure_succeeds(db, tmp_path, monkeypatch):
    import app.services.ticket_issuance as ti_mod

    storage = TicketStorage(tmp_path / "tickets")
    order, _ = seed_paid(db, quantity=1)
    svc = make_service(db, storage)

    def _boom(**kwargs):
        raise RuntimeError("pdf generation failed")

    monkeypatch.setattr(ti_mod, "render_ticket_pdf", _boom)
    with pytest.raises(RuntimeError):
        svc.issue_tickets_for_order(order.id)
    monkeypatch.undo()

    tickets = svc.issue_tickets_for_order(order.id)
    assert len(tickets) == 1
    assert db.query(IssuedTicket).count() == 1