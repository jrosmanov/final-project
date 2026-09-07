import logging
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.event import Event
from app.models.issued_ticket import IssuedTicket
from app.models.ticket import Ticket
from app.schemas.ticket import TicketResponse
from app.services.ticket_storage import TicketStorage, get_ticket_storage

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/tickets", tags=["tickets"])


def serialize_ticket(db: Session, issued: IssuedTicket) -> TicketResponse:
    """Build the safe public ticket representation (no secrets/payment data)."""
    event = db.get(Event, issued.event_id)
    ticket_type = db.get(Ticket, issued.ticket_type_id)
    return TicketResponse(
        id=issued.id,
        event=event.name if event else "",
        ticket_type=ticket_type.name if ticket_type else "",
        attendee_name=issued.attendee_name,
        status=issued.status.value,
        position=issued.position,
        pdf_url=f"/api/tickets/{issued.id}/pdf",
        qr=issued.qr_code,
    )


@router.get("/{ticket_id}", response_model=TicketResponse)
def get_ticket(ticket_id: UUID, db: Session = Depends(get_db)) -> TicketResponse:
    issued = db.get(IssuedTicket, ticket_id)
    if issued is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Ticket not found"
        )
    return serialize_ticket(db, issued)


@router.get("/{ticket_id}/pdf")
def get_ticket_pdf(
    ticket_id: UUID,
    db: Session = Depends(get_db),
    storage: TicketStorage = Depends(get_ticket_storage),
) -> FileResponse:
    issued = db.get(IssuedTicket, ticket_id)
    if issued is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Ticket not found"
        )
    if not storage.exists(ticket_id):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Ticket PDF not found"
        )
    return FileResponse(
        storage.resolve(ticket_id),
        media_type="application/pdf",
        filename=f"{ticket_id}.pdf",
    )