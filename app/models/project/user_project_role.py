"""3.2.6 user_project_roles 用户-项目-角色表（《数据中心设计-v5》§3.2.6）。

project_id 为空表示全局角色（如管理员）。PostgreSQL 唯一约束不约束 NULL，
故用两条部分唯一索引分别保证项目内与全局分配的唯一性。
"""

from datetime import datetime

from sqlalchemy import BigInteger, ForeignKey, Index, text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db.base import Base
from app.models._helpers import now_column


class UserProjectRole(Base):
    __tablename__ = "user_project_roles"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("users.id"), nullable=False)
    project_id: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("projects.id"))  # NULL = 全局角色
    role_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("roles.id"), nullable=False)
    created_at: Mapped[datetime] = now_column()

    __table_args__ = (
        Index(
            "uq_upr_proj",
            "user_id",
            "project_id",
            "role_id",
            unique=True,
            postgresql_where=text("project_id IS NOT NULL"),
        ),
        Index(
            "uq_upr_global",
            "user_id",
            "role_id",
            unique=True,
            postgresql_where=text("project_id IS NULL"),
        ),
    )
