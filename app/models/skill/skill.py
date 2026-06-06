"""3.2.10 skills Skill 注册表（《数据中心设计-v5》§3.2.10）。"""

from datetime import datetime

from sqlalchemy import BigInteger, ForeignKey, Index, String, UniqueConstraint, text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db.base import Base
from app.models._helpers import now_column


class Skill(Base):
    __tablename__ = "skills"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    skill_id: Mapped[str] = mapped_column(String(128), nullable=False)
    skill_scope: Mapped[str] = mapped_column(String(16), nullable=False)  # org / project / personal
    skill_name: Mapped[str] = mapped_column(String(128), nullable=False)
    binds_module_code: Mapped[str | None] = mapped_column(String(64))
    project_id: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("projects.id"))
    owner_id: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("users.id"))
    extends_skill_id: Mapped[str | None] = mapped_column(String(128))
    current_version: Mapped[str | None] = mapped_column(String(32))
    status: Mapped[str | None] = mapped_column(String(16), server_default=text("'draft'"))
    package_path: Mapped[str | None] = mapped_column(String(1024))
    manifest: Mapped[dict | None] = mapped_column(JSONB)
    created_at: Mapped[datetime] = now_column()
    updated_at: Mapped[datetime] = now_column()

    __table_args__ = (
        UniqueConstraint("skill_id", "skill_scope", "project_id", "owner_id", name="uq_skill_slot"),
        Index("idx_skills_scope", "skill_scope"),
    )
