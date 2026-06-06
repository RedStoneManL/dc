"""3.2.9 fs_nodes 目录/文件节点表（《数据中心设计-v5》§3.2.9）。

业务文件目录树的权威来源（邻接表）。目录与文件统一为节点，记父节点 parent_id。
"""

from datetime import datetime

from sqlalchemy import BigInteger, Boolean, ForeignKey, Index, String, text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db.base import Base
from app.models._helpers import now_column


class FsNode(Base):
    __tablename__ = "fs_nodes"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    project_id: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("projects.id"))  # NULL = 组织资产
    parent_id: Mapped[int | None] = mapped_column(
        BigInteger, ForeignKey("fs_nodes.id", ondelete="CASCADE")
    )  # NULL = 一级目录
    node_type: Mapped[str] = mapped_column(String(8), nullable=False)  # dir / file
    name: Mapped[str] = mapped_column(String(256), nullable=False)
    module_code: Mapped[str | None] = mapped_column(String(64))
    file_stage: Mapped[str | None] = mapped_column(String(16))
    phase: Mapped[str | None] = mapped_column(String(8))  # 本期 / 暂不
    is_system: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=text("false"))
    file_id: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("files.id"))
    logical_path: Mapped[str] = mapped_column(String(1024), nullable=False)
    created_at: Mapped[datetime] = now_column()
    updated_at: Mapped[datetime] = now_column()

    __table_args__ = (
        Index("idx_fs_nodes_parent", "parent_id"),
        Index("idx_fs_nodes_project", "project_id"),
        Index("idx_fs_nodes_logical_path", "logical_path"),
    )
