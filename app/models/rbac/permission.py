"""3.2.4 permissions 权限表（《数据中心设计-v5》§3.2.4）。"""

from sqlalchemy import BigInteger, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db.base import Base


class Permission(Base):
    __tablename__ = "permissions"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    permission_code: Mapped[str] = mapped_column(String(128), nullable=False, unique=True)
    permission_name: Mapped[str] = mapped_column(String(128), nullable=False)
    resource_domain: Mapped[str | None] = mapped_column(String(128))
    action_type: Mapped[str | None] = mapped_column(String(64))
