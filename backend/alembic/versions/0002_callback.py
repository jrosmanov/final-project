"""add REFUNDED statuses and provider callback detail columns

Revision ID: 0002_callback
Revises: 0001_initial
Create Date: 2026-09-05

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = "0002_callback"
down_revision: Union[str, None] = "0001_initial"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "payments",
        sa.Column("bank_transaction_id", sa.String(length=255), nullable=True),
    )
    op.add_column(
        "payments", sa.Column("rrn", sa.String(length=255), nullable=True)
    )
    op.execute("ALTER TYPE payment_status ADD VALUE 'REFUNDED'")
    op.execute("ALTER TYPE order_status ADD VALUE 'REFUNDED'")


def downgrade() -> None:
    # PostgreSQL does not support removing enum values, so the REFUNDED enum
    # values are intentionally left in place.
    op.drop_column("payments", "rrn")
    op.drop_column("payments", "bank_transaction_id")