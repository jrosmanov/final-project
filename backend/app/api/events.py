import logging
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.event import Event
from app.models.ticket import Ticket
from app.schemas.event import EventSummary, TicketTypeSummary

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/events", tags=["events"])


@router.get("", response_model=list[EventSummary])
def list_events(db: Session = Depends(get_db)) -> list[EventSummary]:
    events = db.query(Event).order_by(Event.created_at.asc()).all()
    return [
        EventSummary(id=event.id, slug=event.slug, name=event.name)
        for event in events
    ]


@router.get(
    "/{event_id}/tickets",
    response_model=list[TicketTypeSummary],
    responses={404: {"description": "Event not found"}},
)
def list_event_tickets(
    event_id: UUID,
    db: Session = Depends(get_db),
) -> list[TicketTypeSummary]:
    event = db.get(Event, event_id)
    if event is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Event not found"
        )
    tickets = (
        db.query(Ticket)
        .filter(Ticket.event_id == event.id)
        .order_by(Ticket.created_at.asc())
        .all()
    )
    return [
        TicketTypeSummary(id=ticket.id, event_id=ticket.event_id, name=ticket.name, price=ticket.price)
        for ticket in tickets
    ]