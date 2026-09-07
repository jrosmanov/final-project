"""express-originated orders: nullable local FKs, external ids, price snapshot

Make FastAPI Orders usable as a payment microservice for an external system
(Express) that owns the Event/TicketTier catalogue:

* local ``orders.event_id``/``orders.ticket_id`` become nullable for
  Express-originated orders
* external identifiers + name/price snapshots added (external_event_id,
  external_ticket_id, event_name, ticket_name, customer_reference)
* ``unit_price`` snapshot + ``currency`` persisted so the historical order is
  independent of future catalog changes
* unique ``idempotency_key`` so POST /api/payments cannot create duplicate
  orders for the same caller key

No tables or data are deleted.

Revision ID: 0006_express_payments
Revises: 0005_event_slug
Create Date: 2026-09-07

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = "0006_express_payments"
down_revision: Union[str, None] = "0005_event_slug"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Express-originated orders have no local FastAPI catalogue row.
    op.alter_column(
        "orders",
        "event_id",
        existing_type=postgresql.UUID(as_uuid=True),
        nullable=True,
    )
    op.alter_column(
        "orders",
        "ticket_id",
        existing_type=postgresql.UUID(as_uuid=True),
        nullable=True,
    )

    # External identifiers (not database foreign keys) + snapshots.
    op.add_column("orders", sa.Column("external_event_id", sa.String(length=64), nullable=True))
    op.add_column("orders", sa.Column("external_ticket_id", sa.String(length=64), nullable=True))
    op.add_column("orders", sa.Column("event_name", sa.String(length=255), nullable=True))
    op.add_column("orders", sa.Column("ticket_name", sa.String(length=255), nullable=True))
    op.add_column("orders", sa.Column("customer_reference", sa.String(length=64), nullable=True))

    # Price snapshot. amount = unit_price * quantity.
    op.add_column("orders", sa.Column("unit_price", sa.Numeric(precision=12, scale=2), nullable=True))
    op.add_column(
        "orders",
        sa.Column("currency", sa.String(length=8), server_default="AZN", nullable=False),
    )

    # Idempotency key for safe-replay payment creation.
    op.add_column("orders", sa.Column("idempotency_key", sa.String(length=64), nullable=True))

    op.create_index(op.f("ix_orders_external_event_id"), "orders", ["external_event_id"])
    op.create_index(op.f("ix_orders_external_ticket_id"), "orders", ["external_ticket_id"])
    op.create_index(op.f("ix_orders_customer_reference"), "orders", ["customer_reference"])
    op.create_unique_constraint("uq_orders_idempotency_key", "orders", ["idempotency_key"])

    op.create_check_constraint(
        "ck_orders_unit_price_non_negative", "orders", "unit_price IS NULL OR unit_price >= 0"
    )
    op.create_check_constraint(
        "ck_orders_one_price_source",
        "orders",
        "NOT (ticket_id IS NOT NULL AND unit_price IS NOT NULL)",
    )


def downgrade() -> None:
    op.drop_constraint("ck_orders_one_price_source", "orders", type_="check")
    op.drop_constraint("ck_orders_unit_price_non_negative", "orders", type_="check")
    op.drop_constraint("uq_orders_idempotency_key", "orders", type_="unique")
    op.drop_index(op.f("ix_orders_customer_reference"), table_name="orders")
    op.drop_index(op.f("ix_orders_external_ticket_id"), table_name="orders")
    op.drop_index(op.f("ix_orders_external_event_id"), table_name="orders")
    op.drop_column("orders", "idempotency_key")
    op.drop_column("orders", "currency")
    op.drop_column("orders", "unit_price")
    op.drop_column("orders", "customer_reference")
    op.drop_column("orders", "ticket_name")
    op.drop_column("orders", "event_name")
    op.drop_column("orders", "external_ticket_id")
    op.drop_column("orders", "external_event_id")
    op.alter_column(
        "orders",
        "ticket_id",
        existing_type=postgresql.UUID(as_uuid=True),
        nullable=False,
    )
    op.alter_column(
        "orders",
        "event_id",
        existing_type=postgresql.UUID(as_uuid=True),
        nullable=False,
    )