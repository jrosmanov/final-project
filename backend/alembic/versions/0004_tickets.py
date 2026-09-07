"""add issued_tickets table

Revision ID: 0004_tickets
Revises: 0003_reconcile
Create Date: 2026-09-05

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = "0004_tickets"
down_revision: Union[str, None] = "0003_reconcile"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "issued_tickets",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("order_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("event_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("ticket_type_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("position", sa.Integer(), nullable=False),
        sa.Column("attendee_name", sa.String(length=255), nullable=False),
        sa.Column("qr_code", sa.String(length=512), nullable=False),
        sa.Column("pdf_path", sa.String(length=512), nullable=False),
        sa.Column(
            "status",
            sa.Enum("ACTIVE", "CANCELLED", name="issued_ticket_status"),
            nullable=False,
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["order_id"], ["orders.id"]),
        sa.ForeignKeyConstraint(["event_id"], ["events.id"]),
        sa.ForeignKeyConstraint(["ticket_type_id"], ["tickets.id"]),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "order_id", "position", name="uq_issued_tickets_order_position"
        ),
    )
    op.create_index(op.f("ix_issued_tickets_order_id"), "issued_tickets", ["order_id"])
    op.create_index(op.f("ix_issued_tickets_event_id"), "issued_tickets", ["event_id"])
    op.create_index(
        op.f("ix_issued_tickets_ticket_type_id"), "issued_tickets", ["ticket_type_id"]
    )


def downgrade() -> None:
    op.drop_index(op.f("ix_issued_tickets_ticket_type_id"), table_name="issued_tickets")
    op.drop_index(op.f("ix_issued_tickets_event_id"), table_name="issued_tickets")
    op.drop_index(op.f("ix_issued_tickets_order_id"), table_name="issued_tickets")
    op.drop_table("issued_tickets")
    # Postgres enum types survive DROP TABLE; drop it explicitly so a later
    # re-upgrade does not collide on CREATE TYPE.
    op.execute("DROP TYPE IF EXISTS issued_ticket_status")