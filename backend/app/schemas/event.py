from datetime import datetime
from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel


class EventSummary(BaseModel):
    id: UUID
    slug: str | None
    name: str


class TicketTypeSummary(BaseModel):
    id: UUID
    event_id: UUID
    name: str
    price: Decimal