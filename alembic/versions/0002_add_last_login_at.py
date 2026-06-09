"""users 表增加 last_login_at 列，记录最近登录时间。

Revision ID: 0002_add_last_login_at
Revises: 0001_initial
Create Date: 2026-06-06
"""

import sqlalchemy as sa
from alembic import op

revision = "0002_add_last_login_at"
down_revision = "0001_initial"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "users",
        sa.Column("last_login_at", sa.TIMESTAMP(timezone=True), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("users", "last_login_at")
