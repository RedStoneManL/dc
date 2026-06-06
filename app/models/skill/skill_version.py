"""3.2.11 skill_versions Skill 版本表（《数据中心设计-v5》§3.2.11）。"""

from datetime import datetime

from sqlalchemy import BigInteger, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db.base import Base
from app.models._helpers import now_column


class SkillVersion(Base):
    __tablename__ = "skill_versions"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    skill_pk: Mapped[int] = mapped_column(BigInteger, ForeignKey("skills.id"), nullable=False)
    version: Mapped[str] = mapped_column(String(32), nullable=False)
    change_log: Mapped[str | None] = mapped_column(Text)
    package_path: Mapped[str | None] = mapped_column(String(1024))
    published_by: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("users.id"))
    created_at: Mapped[datetime] = now_column()
