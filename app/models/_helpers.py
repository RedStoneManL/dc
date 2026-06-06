"""模型公共构件，避免在各表文件重复声明。"""

from datetime import datetime

from sqlalchemy import func
from sqlalchemy.dialects.postgresql import TIMESTAMP
from sqlalchemy.orm import Mapped, mapped_column


def now_column() -> Mapped[datetime]:
    """带时区、默认 now() 的时间戳列。"""
    return mapped_column(TIMESTAMP(timezone=True), nullable=False, server_default=func.now())
