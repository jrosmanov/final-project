from uuid import UUID

from sqlalchemy import String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base
from app.models.base import TimestampMixin, uuid_pk


class Event(TimestampMixin, Base):
    __tablename__ = "events"

    id: Mapped[UUID] = uuid_pk()
    slug: Mapped[str | None] = mapped_column(
        String(255), nullable=True, unique=True, index=True
    )
    name: Mapped[str] = mapped_column(String(255), nullable=False)

    tickets = relationship("Ticket", back_populates="event")
    orders = relationship("Order", back_populates="event")
