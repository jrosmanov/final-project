"""add events.slug for stable frontend event linking

Revision ID: 0005_event_slug
Revises: 0004_tickets
Create Date: 2026-09-05

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = "0005_event_slug"
down_revision: Union[str, None] = "0004_tickets"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "events", sa.Column("slug", sa.String(length=255), nullable=True)
    )
    op.create_index(op.f("ix_events_slug"), "events", ["slug"], unique=True)


def downgrade() -> None:
    op.drop_index(op.f("ix_events_slug"), table_name="events")
    op.drop_column("events", "slug")