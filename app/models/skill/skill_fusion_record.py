"""3.2.13 skill_fusion_records Skill 融合记录表（《数据中心设计-v5》§3.2.13）。"""

from datetime import datetime

from sqlalchemy import BigInteger, ForeignKey, String
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db.base import Base
from app.models._helpers import now_column


class SkillFusionRecord(Base):
    __tablename__ = "skill_fusion_records"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    skill_id: Mapped[str] = mapped_column(String(128), nullable=False)
    source_skill_pks: Mapped[dict] = mapped_column(JSONB, nullable=False)
    target_scope: Mapped[str] = mapped_column(String(16), nullable=False)
    result_version: Mapped[str | None] = mapped_column(String(32))
    merged_diff: Mapped[dict | None] = mapped_column(JSONB)
    approved_by: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("users.id"))
    created_at: Mapped[datetime] = now_column()
