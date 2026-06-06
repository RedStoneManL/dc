"""3.2.14 file_lineage 文件血缘表（《数据中心设计-v5》§3.2.14）。"""

from datetime import datetime

from sqlalchemy import BigInteger, ForeignKey, Index, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db.base import Base
from app.models._helpers import now_column


class FileLineage(Base):
    __tablename__ = "file_lineage"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    upstream_id: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("files.id"))
    downstream_id: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("files.id"))
    relation: Mapped[str | None] = mapped_column(String(64))  # derived_from / referenced_by
    created_at: Mapped[datetime] = now_column()

    __table_args__ = (
        Index("idx_lineage_up", "upstream_id"),
        Index("idx_lineage_down", "downstream_id"),
    )
