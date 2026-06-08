"""3.2.2 projects 项目表（《数据中心设计-v5》§3.2.2）。"""

from datetime import datetime

from sqlalchemy import BigInteger, ForeignKey, Index, Integer, String, Text, text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db.base import Base
from app.models._helpers import now_column


class Project(Base):
    __tablename__ = "projects"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    project_id: Mapped[str] = mapped_column(String(32), nullable=False, unique=True)
    project_name: Mapped[str] = mapped_column(String(256), nullable=False, unique=True)
    bid_code: Mapped[str | None] = mapped_column(String(128))
    customer_name: Mapped[str | None] = mapped_column(String(256))
    project_code: Mapped[str | None] = mapped_column(String(128))
    creator_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("users.id"), nullable=False)
    td_user_id: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("users.id"))
    pd_user_id: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("users.id"))
    pcm_user_id: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("users.id"))
    status: Mapped[str] = mapped_column(String(32), nullable=False, server_default=text("'PENDING_APPROVAL'"))
    root_path: Mapped[str | None] = mapped_column(String(512))
    stage: Mapped[str | None] = mapped_column(String(32))
    progress: Mapped[int | None] = mapped_column(Integer, server_default=text("0"))
    risk: Mapped[str | None] = mapped_column(String(16), server_default=text("'low'"))
    description: Mapped[str | None] = mapped_column(Text)
    delivery_traits: Mapped[list | None] = mapped_column(JSONB)
    created_at: Mapped[datetime] = now_column()
    updated_at: Mapped[datetime] = now_column()

    __table_args__ = (Index("idx_projects_status", "status"),)
