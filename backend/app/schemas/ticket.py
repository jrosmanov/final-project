from uuid import UUID

from pydantic import BaseModel


class TicketResponse(BaseModel):
    id: UUID
    event: str
    ticket_type: str
    attendee_name: str
    status: str
    position: int
    pdf_url: str
    qr: str


class TicketIssueResponse(BaseModel):
    order_id: UUID
    tickets: list[TicketResponse]