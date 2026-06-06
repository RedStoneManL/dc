"""initial schema：按 ORM metadata 建全部表（15 张，《数据中心设计-v5》§3.2）。

Revision ID: 0001_initial
Revises:
Create Date: 2026-06-05
"""

from alembic import op

from app.core.db.registry import Base  # 导入即触发全部模型注册到 metadata

revision = "0001_initial"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    Base.metadata.create_all(bind=bind)


def downgrade() -> None:
    bind = op.get_bind()
    Base.metadata.drop_all(bind=bind)
