"""Tests for the public event/ticket read endpoints used by the web app."""

import uuid as uuid_mod

from app.models.event import Event
from tests.conftest import seed_ticket


def test_list_events(client, db):
    ticket = seed_ticket(db)
    event = db.get(Event, ticket.event_id)
    event.slug = "demo-slug"
    db.commit()

    response = client.get("/api/events")

    assert response.status_code == 200
    data = response.json()
    assert any(item["id"] == str(event.id) for item in data)


def test_list_event_tickets(client, db):
    ticket = seed_ticket(db, ticket_name="Standart", price="25.00")

    response = client.get(f"/api/events/{ticket.event_id}/tickets")

    assert response.status_code == 200
    data = response.json()
    assert len(data) == 1
    assert data[0]["id"] == str(ticket.id)
    assert data[0]["name"] == "Standart"
    assert data[0]["price"] in ("25.00", 25.0)


def test_list_event_tickets_unknown_event_404(client):
    response = client.get(f"/api/events/{uuid_mod.uuid4()}/tickets")
    assert response.status_code == 404