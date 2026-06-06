"""3.2.12 skill_bindings Skill 绑定表（《数据中心设计-v5》§3.2.12）。"""

from datetime import datetime

from sqlalchemy import BigInteger, ForeignKey, String
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db.base import Base
from app.models._helpers import now_column


class SkillBinding(Base):
    __tablename__ = "skill_bindings"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    project_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("projects.id"), nullable=False)
    module_code: Mapped[str] = mapped_column(String(64), nullable=False)
    skill_policy: Mapped[str] = mapped_column(String(32), nullable=False)
    pipeline: Mapped[dict | None] = mapped_column(JSONB)
    updated_at: Mapped[datetime] = now_column()
