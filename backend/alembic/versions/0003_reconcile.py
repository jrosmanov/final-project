"""add reconciled_at tracking for status reconciliation

Revision ID: 0003_reconcile
Revises: 0002_callback
Create Date: 2026-09-05

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = "0003_reconcile"
down_revision: Union[str, None] = "0002_callback"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "payments",
        sa.Column(
            "reconciled_at",
            sa.DateTime(timezone=True),
            nullable=True,
        ),
    )
    op.create_index(op.f("ix_payments_reconciled_at"), "payments", ["reconciled_at"])


def downgrade() -> None:
    op.drop_index(op.f("ix_payments_reconciled_at"), table_name="payments")
    op.drop_column("payments", "reconciled_at")