"""files 表增加 maintainer_id/asset_status/description 用于组织资产元数据。

Revision ID: 0004_add_file_asset_metadata
Revises: 0003_add_project_extra_fields
Create Date: 2026-06-06
"""

import sqlalchemy as sa
from alembic import op

revision = "0004_add_file_asset_metadata"
down_revision = "0003_add_project_extra_fields"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("files", sa.Column("maintainer_id", sa.BigInteger(), sa.ForeignKey("users.id"), nullable=True))
    op.add_column("files", sa.Column("asset_status", sa.String(16), server_default=sa.text("'draft'"), nullable=True))
    op.add_column("files", sa.Column("description", sa.Text(), nullable=True))


def downgrade() -> None:
    op.drop_column("files", "description")
    op.drop_column("files", "asset_status")
    op.drop_column("files", "maintainer_id")
