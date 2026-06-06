"""模型注册表：集中导入全部 ORM 模型，确保 Base.metadata 完整。

供 Alembic autogenerate 与 Base.metadata.create_all 使用——任何依赖
全量元数据的地方都从这里取 Base，避免遗漏拆散到各模块的表。
"""

from app.core.db.base import Base
import app.models  # noqa: F401  触发全部模型注册到 metadata

__all__ = ["Base"]
