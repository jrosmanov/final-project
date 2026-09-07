"""Seed the demo events + ticket types used by the web app's purchase flow.

Idempotent: safe to run multiple times. Creates Event rows keyed by slug and a
"Standart" Ticket for each paid event at the frontend's static price. The
backend Event.id / Ticket.id remain the authoritative identifiers used by the
frontend when creating payments; the frontend never sends a price.
"""

from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from sqlalchemy import select  # noqa: E402

from app.database import Base, engine, SessionLocal  # noqa: E402
from app.models.event import Event  # noqa: E402
from app.models.ticket import Ticket  # noqa: E402

# slug -> (event name, ticket name, price AZN)
PAID_EVENTS: dict[str, tuple[str, str, str]] = {
    "baku-tech-summit-2026": ("Baku Tech Summit 2026", "Standart", "25.00"),
    "cloud-native-baku": ("Cloud Native Baku", "Standart", "35.00"),
    "product-camp-baku": ("Product Camp Baku", "Standart", "20.00"),
}


def seed() -> None:
    Base.metadata.create_all(engine)
    db = SessionLocal()
    try:
        for slug, (event_name, ticket_name, price) in PAID_EVENTS.items():
            event = db.execute(
                select(Event).where(Event.slug == slug)
            ).scalar_one_or_none()
            if event is None:
                event = Event(slug=slug, name=event_name)
                db.add(event)
                db.flush()

            ticket = db.execute(
                select(Ticket).where(
                    Ticket.event_id == event.id, Ticket.name == ticket_name
                )
            ).scalar_one_or_none()
            if ticket is None:
                db.add(
                    Ticket(
                        event_id=event.id, name=ticket_name, price=price
                    )
                )
            print(f"  + {slug}: event={event.id} ticket={ticket_name} {price} AZN")
        db.commit()
    finally:
        db.close()


if __name__ == "__main__":
    seed()
    print("Done. Demo events/tickets are ready for the web app.")