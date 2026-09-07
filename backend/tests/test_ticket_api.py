"""Endpoint tests for ticket issuance, retrieval and PDF download."""

import uuid as uuid_mod

from app.models.issued_ticket import IssuedTicket
from app.services.ticket_qr import verify_ticket_qr
from tests.conftest import seed_order_and_payment

TEST_QR_SECRET = "test-qr-secret"


def seed_paid(db, quantity=2):
    return seed_order_and_payment(
        db,
        quantity=quantity,
        order_status="PAID",
        payment_status="PAID",
    )


def test_issue_endpoint_creates_tickets(ticket_client, db):
    order, _ = seed_paid(db, quantity=2)

    response = ticket_client.post(f"/api/payments/{order.id}/issue-ticket")

    assert response.status_code == 200
    data = response.json()
    assert data["order_id"] == str(order.id)
    assert len(data["tickets"]) == 2
    for ticket in data["tickets"]:
        assert ticket["status"] == "ACTIVE"
        assert ticket["pdf_url"].startswith("/api/tickets/")
        assert ticket["qr"]
    assert db.query(IssuedTicket).count() == 2


def test_issue_endpoint_rejects_unpaid_order(ticket_client, db):
    for status in ("PENDING", "FAILED", "REFUNDED"):
        order, _ = seed_order_and_payment(
            db, order_status=status, payment_status=status
        )
        response = ticket_client.post(f"/api/payments/{order.id}/issue-ticket")
        assert response.status_code == 409
        assert db.query(IssuedTicket).count() == 0


def test_issue_endpoint_unknown_order_404(ticket_client):
    response = ticket_client.post(f"/api/payments/{uuid_mod.uuid4()}/issue-ticket")
    assert response.status_code == 404


def test_issue_endpoint_duplicate_is_idempotent(ticket_client, db):
    order, _ = seed_paid(db, quantity=3)

    first = ticket_client.post(f"/api/payments/{order.id}/issue-ticket")
    second = ticket_client.post(f"/api/payments/{order.id}/issue-ticket")

    assert first.status_code == 200
    assert second.status_code == 200
    ids1 = [t["id"] for t in first.json()["tickets"]]
    ids2 = [t["id"] for t in second.json()["tickets"]]
    assert ids1 == ids2
    assert len(ids1) == 3
    assert db.query(IssuedTicket).count() == 3


def test_issued_ticket_qr_verifies(ticket_client, db):
    order, _ = seed_paid(db, quantity=1)
    response = ticket_client.post(f"/api/payments/{order.id}/issue-ticket")

    ticket = response.json()["tickets"][0]
    verified = verify_ticket_qr(
        ticket["qr"],
        secret=TEST_QR_SECRET,
        expected_ticket_id=uuid_mod.UUID(ticket["id"]),
        expected_event_id=order.event_id,
    )
    assert verified is not None


def test_retrieve_ticket(ticket_client, db):
    order, _ = seed_paid(db, quantity=1)
    issue = ticket_client.post(f"/api/payments/{order.id}/issue-ticket")
    ticket = issue.json()["tickets"][0]

    response = ticket_client.get(ticket["pdf_url"].replace("/pdf", ""))

    assert response.status_code == 200
    data = response.json()
    assert data["id"] == ticket["id"]
    assert data["event"] == "Test Event"
    assert data["ticket_type"] == "Standard"
    assert data["attendee_name"] == "John Doe"
    assert data["status"] == "ACTIVE"
    assert data["qr"] == ticket["qr"]


def test_retrieve_unknown_ticket_404(ticket_client):
    response = ticket_client.get(f"/api/tickets/{uuid_mod.uuid4()}")
    assert response.status_code == 404


def test_pdf_download(ticket_client, db):
    order, _ = seed_paid(db, quantity=1)
    issue = ticket_client.post(f"/api/payments/{order.id}/issue-ticket")
    ticket = issue.json()["tickets"][0]

    response = ticket_client.get(f"/api/tickets/{ticket['id']}/pdf")

    assert response.status_code == 200
    assert response.headers["content-type"].startswith("application/pdf")
    assert response.content[:5] == b"%PDF-"


def test_pdf_missing_returns_404(ticket_client, db):
    order, _ = seed_paid(db, quantity=1)
    issue = ticket_client.post(f"/api/payments/{order.id}/issue-ticket")
    ticket = issue.json()["tickets"][0]

    ticket_client.ticket_storage.remove(ticket["id"])

    response = ticket_client.get(f"/api/tickets/{ticket['id']}/pdf")
    assert response.status_code == 404