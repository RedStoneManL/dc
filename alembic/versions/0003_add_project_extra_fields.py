"""projects 表增加 stage/progress/risk/description/delivery_traits 字段。

Revision ID: 0003_add_project_extra_fields
Revises: 0002_add_last_login_at
Create Date: 2026-06-06
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB

revision = "0003_add_project_extra_fields"
down_revision = "0002_add_last_login_at"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("projects", sa.Column("stage", sa.String(32), nullable=True))
    op.add_column("projects", sa.Column("progress", sa.Integer(), server_default=sa.text("0"), nullable=True))
    op.add_column("projects", sa.Column("risk", sa.String(16), server_default=sa.text("'low'"), nullable=True))
    op.add_column("projects", sa.Column("description", sa.Text(), nullable=True))
    op.add_column("projects", sa.Column("delivery_traits", JSONB(), nullable=True))


def downgrade() -> None:
    op.drop_column("projects", "delivery_traits")
    op.drop_column("projects", "description")
    op.drop_column("projects", "risk")
    op.drop_column("projects", "progress")
    op.drop_column("projects", "stage")
