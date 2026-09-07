import enum
from decimal import Decimal
from uuid import UUID

from sqlalchemy import (
    CheckConstraint,
    Enum,
    ForeignKey,
    Integer,
    Numeric,
    String,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base
from app.models.base import TimestampMixin, uuid_pk


class OrderStatus(str, enum.Enum):
    PENDING = "PENDING"
    PAID = "PAID"
    FAILED = "FAILED"
    CANCELLED = "CANCELLED"
    REFUNDED = "REFUNDED"


class Order(TimestampMixin, Base):
    __tablename__ = "orders"
    __table_args__ = (
        CheckConstraint("quantity > 0", name="ck_orders_quantity_positive"),
        CheckConstraint("amount >= 0", name="ck_orders_amount_non_negative"),
        CheckConstraint(
            "unit_price IS NULL OR unit_price >= 0",
            name="ck_orders_unit_price_non_negative",
        ),
        # An order is either sourced from the FastAPI catalogue (ticket_id) or
        # from an external system such as Express (unit_price). Never both.
        CheckConstraint(
            "NOT (ticket_id IS NOT NULL AND unit_price IS NOT NULL)",
            name="ck_orders_one_price_source",
        ),
        UniqueConstraint(
            "idempotency_key", name="uq_orders_idempotency_key"
        ),
    )

    id: Mapped[UUID] = uuid_pk()

    # Local FastAPI catalogue references. Only set for legacy/fastapi-catalogue
    # orders. Express-originated orders leave these NULL and instead carry the
    # external identifiers + snapshots below.
    event_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("events.id"), nullable=True, index=True
    )
    ticket_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("tickets.id"), nullable=True, index=True
    )

    # External identifiers (not database foreign keys). Refer to Express
    # entities: Event, TicketTier and Registration ids.
    external_event_id: Mapped[str | None] = mapped_column(
        String(64), nullable=True, index=True
    )
    external_ticket_id: Mapped[str | None] = mapped_column(
        String(64), nullable=True, index=True
    )
    # Denormalized snapshots so the historical order keeps the names/price that
    # were used when the payment was created, independent of Express changes.
    event_name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    ticket_name: Mapped[str | None] = mapped_column(String(255), nullable=True)

    # Correlates an order with an external entity (e.g. the Express
    # Registration id). Not a foreign key.
    customer_reference: Mapped[str | None] = mapped_column(
        String(64), nullable=True, index=True
    )

    # Price snapshot. For catalogue orders it mirrors the Ticket price; for
    # Express-originated orders it is the authoritative unit_price supplied by
    # Express. amount = unit_price * quantity.
    unit_price: Mapped[Decimal | None] = mapped_column(
        Numeric(12, 2), nullable=True
    )
    currency: Mapped[str] = mapped_column(
        String(8), nullable=False, default="AZN", server_default="AZN"
    )

    # Safe-replay guard for POST /api/payments: the caller's idempotency key
    # (Express Registration id). Unique so concurrent/duplicate requests cannot
    # create two orders for the same key.
    idempotency_key: Mapped[str | None] = mapped_column(
        String(64), nullable=True
    )

    customer_name: Mapped[str] = mapped_column(String(255), nullable=False)
    customer_email: Mapped[str] = mapped_column(String(255), nullable=False)
    quantity: Mapped[int] = mapped_column(Integer, nullable=False)
    amount: Mapped[float] = mapped_column(Numeric(12, 2), nullable=False)
    status: Mapped[OrderStatus] = mapped_column(
        Enum(OrderStatus, name="order_status", values_callable=lambda e: [m.value for m in e]),
        nullable=False,
        default=OrderStatus.PENDING,
    )

    event = relationship("Event", back_populates="orders")
    ticket = relationship("Ticket", back_populates="orders")
    payments = relationship("Payment", back_populates="order")
    issued_tickets = relationship("IssuedTicket", back_populates="order")