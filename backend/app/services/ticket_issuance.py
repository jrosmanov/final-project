"""Ticket issuance: turn a paid order into issued ticket artifacts.

Only PAID orders can produce tickets. Issuance is idempotent and quantity
aware: an order with ``quantity=N`` produces exactly N issued tickets (one per
position). The operation is transactional: ticket rows and their PDF files are
created together, and any failure rolls the database back and removes any PDF
files written during the failed attempt.
"""

from __future__ import annotations

import logging
from datetime import datetime, timedelta, timezone
from uuid import UUID

from fastapi import Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.event import Event
from app.models.issued_ticket import IssuedTicket, IssuedTicketStatus
from app.models.order import Order, OrderStatus
from app.models.ticket import Ticket
from app.services.payment import OrderNotFoundError
from app.services.ticket_pdf import render_ticket_pdf
from app.services.ticket_qr import generate_ticket_qr_payload
from app.services.ticket_storage import TicketStorage, get_ticket_storage

logger = logging.getLogger(__name__)


class TicketingError(Exception):
    """Base class for ticket issuance errors."""


class OrderNotPaidError(TicketingError):
    pass


class TicketIssuanceError(TicketingError):
    pass


class TicketIssuanceService:
    def __init__(
        self,
        db: Session,
        *,
        storage: TicketStorage,
        qr_secret: str,
        expiry_days: int = 365,
    ) -> None:
        self.db = db
        self.storage = storage
        self.qr_secret = qr_secret
        self.expiry_days = expiry_days

    def issue_tickets_for_order(self, order_id: UUID) -> list[IssuedTicket]:
        """Issue (or return existing) tickets for a paid order. Idempotent."""
        order = self._load_and_lock_order(order_id)

        if order.status != OrderStatus.PAID:
            raise OrderNotPaidError(f"order {order_id} is not paid")

        quantity = max(1, order.quantity)
        existing = self._existing_tickets(order.id)
        if existing:
            if len(existing) == quantity:
                return existing
            raise TicketIssuanceError(
                f"order {order_id} has {len(existing)} issued tickets, "
                f"expected {quantity}"
            )

        event = self.db.get(Event, order.event_id)
        ticket_type = self.db.get(Ticket, order.ticket_id)
        if event is None or ticket_type is None:
            raise TicketIssuanceError("linked event or ticket type is missing")

        expires_at = datetime.now(timezone.utc) + timedelta(days=self.expiry_days)
        issued: list[IssuedTicket] = []
        written_files: list[UUID] = []

        try:
            for position in range(1, quantity + 1):
                ticket = IssuedTicket(
                    order_id=order.id,
                    event_id=order.event_id,
                    ticket_type_id=order.ticket_id,
                    position=position,
                    attendee_name=order.customer_name,
                    qr_code="",
                    pdf_path="",
                    status=IssuedTicketStatus.ACTIVE,
                )
                self.db.add(ticket)
                self.db.flush()

                qr = generate_ticket_qr_payload(
                    ticket_id=ticket.id,
                    event_id=event.id,
                    secret=self.qr_secret,
                    expires_at=expires_at,
                )
                pdf = render_ticket_pdf(
                    event_name=event.name,
                    ticket_type_name=ticket_type.name,
                    attendee_name=order.customer_name,
                    ticket_id=ticket.id,
                    qr_value=qr,
                )
                pdf_name = self.storage.save(ticket.id, pdf)
                written_files.append(ticket.id)

                ticket.qr_code = qr
                ticket.pdf_path = pdf_name
                issued.append(ticket)

            self.db.commit()
        except Exception:
            self.db.rollback()
            for ticket_id in written_files:
                self.storage.remove(ticket_id)
            raise

        for ticket in issued:
            self.db.refresh(ticket)

        logger.info("Issued %s ticket(s) for order=%s", len(issued), order.id)
        return issued

    def _load_and_lock_order(self, order_id: UUID) -> Order:
        order = self.db.get(Order, order_id)
        if order is None:
            raise OrderNotFoundError(f"order {order_id} not found")
        # Lock the order row to serialize concurrent issuance attempts.
        locked = self.db.execute(
            select(Order).where(Order.id == order_id).with_for_update()
        ).scalar_one_or_none()
        if locked is None:
            raise OrderNotFoundError(f"order {order_id} not found")
        return locked

    def _existing_tickets(self, order_id: UUID) -> list[IssuedTicket]:
        return (
            self.db.query(IssuedTicket)
            .filter(IssuedTicket.order_id == order_id)
            .order_by(IssuedTicket.position.asc())
            .all()
        )


def get_ticket_issuance(
    db: Session = Depends(get_db),
    storage: TicketStorage = Depends(get_ticket_storage),
) -> TicketIssuanceService:
    from app.config import settings

    return TicketIssuanceService(
        db,
        storage=storage,
        qr_secret=settings.QR_SECRET,
        expiry_days=settings.TICKET_EXPIRY_DAYS,
    )