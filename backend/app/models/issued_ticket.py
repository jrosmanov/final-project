import enum
from uuid import UUID

from sqlalchemy import Enum, ForeignKey, Integer, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base
from app.models.base import TimestampMixin, uuid_pk


class IssuedTicketStatus(str, enum.Enum):
    ACTIVE = "ACTIVE"
    CANCELLED = "CANCELLED"


class IssuedTicket(TimestampMixin, Base):
    """A single issued ticket produced from a paid order.

    One order with ``quantity=N`` produces exactly N issued tickets (one per
    ``position``). The ``(order_id, position)`` uniqueness constraint both
    enforces the correct count and makes issuance idempotent.
    """

    __tablename__ = "issued_tickets"
    __table_args__ = (
        UniqueConstraint(
            "order_id", "position", name="uq_issued_tickets_order_position"
        ),
    )

    id: Mapped[UUID] = uuid_pk()
    order_id: Mapped[UUID] = mapped_column(
        ForeignKey("orders.id"), nullable=False, index=True
    )
    event_id: Mapped[UUID] = mapped_column(
        ForeignKey("events.id"), nullable=False, index=True
    )
    ticket_type_id: Mapped[UUID] = mapped_column(
        ForeignKey("tickets.id"), nullable=False, index=True
    )
    position: Mapped[int] = mapped_column(Integer, nullable=False)
    attendee_name: Mapped[str] = mapped_column(String(255), nullable=False)
    qr_code: Mapped[str] = mapped_column(String(512), nullable=False)
    pdf_path: Mapped[str] = mapped_column(String(512), nullable=False)
    status: Mapped[IssuedTicketStatus] = mapped_column(
        Enum(
            IssuedTicketStatus,
            name="issued_ticket_status",
            values_callable=lambda e: [m.value for m in e],
        ),
        nullable=False,
        default=IssuedTicketStatus.ACTIVE,
    )

    order = relationship("Order", back_populates="issued_tickets")
    event = relationship("Event")
    ticket_type = relationship("Ticket")