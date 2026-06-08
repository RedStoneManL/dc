"""3.2.8 files 文件元数据表（《数据中心设计-v5》§3.2.8）。

登记文件存储中每个文件（版本）的元数据，不存内容本身。物理删除，无软删除。
"""

from datetime import datetime

from sqlalchemy import BigInteger, ForeignKey, Index, String, Text, text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db.base import Base
from app.models._helpers import now_column


class File(Base):
    __tablename__ = "files"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    project_id: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("projects.id"))  # NULL = 组织资产
    module_code: Mapped[str | None] = mapped_column(String(64))
    module_name: Mapped[str | None] = mapped_column(String(128))
    file_stage: Mapped[str | None] = mapped_column(String(16))
    file_logical_name: Mapped[str] = mapped_column(String(256), nullable=False)
    file_name: Mapped[str] = mapped_column(String(256), nullable=False)
    logical_path: Mapped[str] = mapped_column(String(1024), nullable=False)
    storage_path: Mapped[str] = mapped_column(String(1024), nullable=False)
    mime_type: Mapped[str | None] = mapped_column(String(128))
    ext: Mapped[str | None] = mapped_column(String(16))
    size_bytes: Mapped[int | None] = mapped_column(BigInteger)
    version: Mapped[str | None] = mapped_column(String(32))
    source: Mapped[str | None] = mapped_column(String(16))  # auto_parse / manual
    checksum: Mapped[str | None] = mapped_column(String(128))
    uploader_id: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("users.id"))
    maintainer_id: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("users.id"))
    asset_status: Mapped[str | None] = mapped_column(String(16), server_default=text("'draft'"))
    description: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = now_column()
    updated_at: Mapped[datetime] = now_column()

    __table_args__ = (
        Index("idx_files_project_module", "project_id", "module_code", "file_stage"),
        Index("idx_files_logical_path", "logical_path"),
    )
